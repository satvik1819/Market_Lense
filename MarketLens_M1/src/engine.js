/* Algorithm implementations and experimental instrumentation. */
(function(root){
'use strict';
const now=()=>typeof performance!=='undefined'?performance.now():Date.now();
const med=a=>{const sorted=[...a].sort((x,y)=>x-y);return sorted.length?sorted[Math.floor(sorted.length/2)]:0;};
const sortedIds=xs=>[...xs].sort();
function queryMatches(p,q){return (!q.category||q.category==='All'||p.category===q.category)&&(!q.inStock||p.stock>0)&&(q.maxPrice==null||p.price<=q.maxPrice)&&(!q.text||`${p.title} ${p.description}`.toLowerCase().includes(q.text.toLowerCase()));}
function scan(products,query={category:'Laptops',maxPrice:60000,inStock:true},blockSize=8){
  const matches=[];const trace=[];let predicates=0;
  for(let i=0;i<products.length;i++){
    const p=products[i];let reason='match';predicates++;
    if(query.category&&query.category!=='All'&&p.category!==query.category)reason='category';
    else{predicates++;if(query.maxPrice!=null&&p.price>query.maxPrice)reason='price';
      else{predicates++;if(query.inStock&&p.stock<=0)reason='stock';
        else if(query.text){predicates++;if(!(`${p.title} ${p.description}`.toLowerCase().includes(query.text.toLowerCase())))reason='text';}
      }
    }
    if(reason==='match')matches.push(p);
    if(i<24)trace.push({id:p.id,category:p.category,price:p.price,stock:p.stock,result:reason});
  }
  const n=products.length;
  return {matches,ids:matches.map(p=>p.id),visited:n,predicateChecks:predicates,blockReads:Math.ceil(n/blockSize),trace};
}
function oracle(products,q){return products.filter(p=>queryMatches(p,q)).map(p=>p.id);}
function costModels(n,blockSize=8,workers=4){const w=Math.max(1,workers);return {ramOperations:n,externalBlockReads:Math.ceil(n/blockSize),pramWork:n,idealSpan:Math.ceil(n/w)+Math.ceil(Math.log2(w)),cacheObliviousNote:'Sequential traversal has good locality without cache-specific tuning; modelled block transfers still depend on B.'};}
function createPriceIndex(products){
  const buckets=new Map();
  for(const p of products){if(!buckets.has(p.category))buckets.set(p.category,[]);buckets.get(p.category).push(p);}
  for(const list of buckets.values())list.sort((a,b)=>a.price-b.price||a.id.localeCompare(b.id));
  return {buckets,size:products.length};
}
function upperBound(items,max){let lo=0,hi=items.length;while(lo<hi){const mid=(lo+hi)>>1;if(items[mid].price<=max)lo=mid+1;else hi=mid;}return lo;}
function indexQuery(index,q){
  const categories=!q.category||q.category==='All'?[...index.buckets.keys()]:[q.category];
  const results=[];let examined=0;
  for(const cat of categories){const rows=index.buckets.get(cat)||[];const end=q.maxPrice==null?rows.length:upperBound(rows,q.maxPrice);for(let i=0;i<end;i++){const p=rows[i];examined++;if((!q.inStock||p.stock>0)&&(!q.text||`${p.title} ${p.description}`.toLowerCase().includes(q.text.toLowerCase())))results.push(p);}}
  return {matches:results,ids:results.map(p=>p.id),examined};
}
function timed(fn,trials=5){
  // Calibrate short tasks so each observed wall-time covers many repetitions.
  // Report time PER invocation, never the whole calibration batch.
  let repetitions=1,result,elapsed=0;
  fn();
  while(true){const start=now();for(let j=0;j<repetitions;j++)result=fn();elapsed=now()-start;if(elapsed>=2.5||repetitions>=4096)break;repetitions*=2;}
  const values=[];
  for(let i=0;i<trials;i++){const start=now();for(let j=0;j<repetitions;j++)result=fn();values.push((now()-start)/repetitions);}
  return {medianMs:med(values),samplesMs:values,result,batchRepetitions:repetitions};
}
function layoutExperiment(size=12000,repeats=14){
  const count=Math.max(100,Math.floor(size)),rnd=seedRandom(1402);
  const prices=new Float64Array(count),stocks=new Uint8Array(count),cats=new Uint8Array(count),indices=new Uint32Array(count);
  for(let i=0;i<count;i++){prices[i]=Math.floor(rnd()*100000);stocks[i]=rnd()>.2?1:0;cats[i]=rnd()>.5?1:0;indices[i]=i;}
  for(let i=count-1;i>0;i--){const j=Math.floor(rnd()*(i+1));const t=indices[i];indices[i]=indices[j];indices[j]=t;}
  function seq(){let countHit=0;for(let r=0;r<repeats;r++)for(let i=0;i<count;i++)if(cats[i]&&stocks[i]&&prices[i]<60000)countHit++;return countHit;}
  function indirect(){let countHit=0;for(let r=0;r<repeats;r++)for(let i=0;i<count;i++){const j=indices[i];if(cats[j]&&stocks[j]&&prices[j]<60000)countHit++;}return countHit;}
  function branchLight(){let hits=0;for(let r=0;r<repeats;r++)for(let i=0;i<count;i++)hits+=Number(cats[i]!==0)*Number(stocks[i]!==0)*Number(prices[i]<60000);return hits;}
  seq();indirect();branchLight();
  const sequential=timed(seq,7),scattered=timed(indirect,7),lighter=timed(branchLight,7);
  return {count,repeats,visits:count*repeats,sequentialMs:sequential.medianMs,scatteredMs:scattered.medianMs,branchLightMs:lighter.medianMs,hits:sequential.result,consistent:sequential.result===scattered.result&&sequential.result===lighter.result,rawSamples:{sequential:sequential.samplesMs,scattered:scattered.samplesMs,branchLight:lighter.samplesMs},note:'Browser timings are observations, not CPU cache-miss, branch-mispredict or SIMD hardware counters.'};
}
function seedRandom(seed){let s=seed>>>0;return function(){s=(1664525*s+1013904223)>>>0;return s/4294967296;};}
function gpuNumaTrace(records=100000,recordBytes=64,bandwidthGBps=12,localNs=90,remoteNs=180,kernelMs=0.12){const bytes=records*recordBytes;return {bytes,transferMs:bytes/(bandwidthGBps*1e9)*1000,kernelMs,totalGpuMs:bytes/(bandwidthGBps*1e9)*1000+kernelMs,localMs:records*localNs/1e6,remoteMs:records*remoteNs/1e6,mode:'illustrative assumptions; not hardware measurements'};}
function growBuffer(count=18,source=[]){let size=0,capacity=1,copies=0;let previousPotential=0;const rows=[];const events=[];
  for(let i=0;i<count;i++){let copied=0,oldCap=capacity;if(size===capacity){copied=size;copies+=size;capacity*=2;}events[size]=source[i]||{id:`E${i+1}`,timestamp:new Date(Date.UTC(2026,10,20,6,0,i)).toISOString(),type:"view",user_id:`U${i+1}`,product_id:`P${String(i+1).padStart(5,"0")}`,query:""};size++;const actual=1+copied;const phi=2*size-capacity;rows.push({append:i+1,before:oldCap,capacity,size,copied,actual,cumulativeCopies:copies,amortized:actual+phi-previousPotential,potential:phi,accountBalance:3*size-(size+copies)});previousPotential=phi;}
  return {rows,totalCopies:copies,totalWork:count+copies,totalAppends:count,amortizedUpper:Math.max(0,...rows.map(r=>r.amortized)),copyBound:Math.max(0,2*count-1),creditsNonnegative:rows.every(r=>r.accountBalance>=0),actualArray:events};
}
function fingerprint(text,bits=8,seed=5206){let h=(2166136261^(seed>>>0))>>>0;for(let i=0;i<text.length;i++){h=Math.imul(h^text.charCodeAt(i),16777619)>>>0;}const mask=bits===32?0xFFFFFFFF:(2**bits-1);return (h&mask)>>>0;}
function duplicateAnalysis(products,bits=8,seed=5206){const buckets=new Map();let compared=0,candidates=0,collisions=0;const duplicates=[],falseCandidates=[];
  for(const p of products){const hash=fingerprint(p.description,bits,seed),prior=buckets.get(hash)||[];for(const older of prior){candidates++;compared++;if(p.description===older.description){if(duplicates.length<25)duplicates.push({left:older.id,right:p.id,hash});}else{collisions++;if(falseCandidates.length<8)falseCandidates.push({left:older.id,right:p.id,hash});}}prior.push(p);buckets.set(hash,prior);}
  return {bits,seed,rows:products.length,hashBuckets:buckets.size,naiveComparisons:products.length*(products.length-1)/2,candidateChecks:compared,collisionChecks:collisions,duplicates,falseCandidates,expectedPairCollisionProbability:1/(2**bits),note:'Expected collision probability assumes approximately uniform independent hash outputs; exact text comparison remains authoritative.'};
}
function forcedCollision(bits=3,seed=5206){const seen=new Map();for(let i=0;i<10000;i++){const text=`demo listing number ${i}`;const fp=fingerprint(text,bits,seed);if(seen.has(fp)&&seen.get(fp)!==text)return {a:seen.get(fp),b:text,hash:fp,notEqual:seen.get(fp)!==text};seen.set(fp,text);}return null;}
function importProduct(catalogue,raw,bits=8){
  const product={id:String(raw.id||'').trim(),title:String(raw.title||'').trim(),description:String(raw.description||'').trim(),category:String(raw.category||'').trim(),price:Number(raw.price),stock:Number(raw.stock),version:Number(raw.version||1)};
  const errs=[];
  if(!/^P\d{5,}$/.test(product.id))errs.push('Product ID must be P followed by at least five digits.');
  if(catalogue.some(p=>p.id===product.id))errs.push('Product ID already exists.');
  if(!product.title||!product.description)errs.push('Title and description are required.');
  if(!product.category)errs.push('Category is required.');
  if(!Number.isFinite(product.price)||product.price<0)errs.push('Price must be non-negative.');
  if(!Number.isSafeInteger(product.stock)||product.stock<0)errs.push('Stock must be a non-negative integer.');
  if(errs.length)return {ok:false,errors:errs};
  const hash=fingerprint(product.description,bits);const candidates=catalogue.filter(p=>fingerprint(p.description,bits)===hash);const confirmed=candidates.filter(p=>p.description===product.description);
  return {ok:true,product,candidates:candidates.map(p=>p.id),confirmed:confirmed.map(p=>p.id),hash};
}
function makeTextCache(products){return products.map(p=>({...p,textCache:`${p.title} ${p.description}`.toLowerCase()}));}
function textSearchSlow(products,query){const needle=query.toLowerCase();let found=0;for(const p of products)if((p.title+' '+p.description).toLowerCase().includes(needle))found++;return found;}
function textSearchFast(cached,query){const needle=query.toLowerCase();let found=0;for(const p of cached)if(p.textCache.includes(needle))found++;return found;}
function benchmarkProfile(products,queries=64,trials=7){const words=['laptop','wireless','usb','with','ssd','display','camera','battery'];const set=Array.from({length:queries},(_,i)=>words[i%words.length]);
  const validate=timed(()=>products.reduce((sum,p)=>sum+(p.id&&p.title&&p.price>=0?1:0),0),trials);
  const lower=timed(()=>products.reduce((sum,p)=>sum+p.description.toLowerCase().length,0),trials);
  const cachedBuild=timed(()=>makeTextCache(products),trials);const cache=cachedBuild.result;
  const slow=timed(()=>set.reduce((sum,q)=>sum+textSearchSlow(products,q),0),trials);
  const fast=timed(()=>set.reduce((sum,q)=>sum+textSearchFast(cache,q),0),trials);
  const denominator=validate.medianMs+lower.medianMs+slow.medianMs;
  return {size:products.length,queries,trials,baselineStages:[{name:'Record validation',ms:validate.medianMs,share:denominator?validate.medianMs/denominator:0},{name:'Description normalization',ms:lower.medianMs,share:denominator?lower.medianMs/denominator:0},{name:'Repeated query scan',ms:slow.medianMs,share:denominator?slow.medianMs/denominator:0}],beforeMs:slow.medianMs,afterMs:fast.medianMs,preprocessMs:cachedBuild.medianMs,expectedCount:slow.result,observedCount:fast.result,correct:slow.result===fast.result,improvementRatio:fast.medianMs?slow.medianMs/fast.medianMs:null,rawSamples:{before:slow.samplesMs,after:fast.samplesMs},change:'Precompute normalized description text once; keep exact substring semantics unchanged.'};
}
function milestone(sizes=[20,250,1000,5000,20000],batches=[1,32,256],generator){
  const rows=[];const params={category:'Laptops',maxPrice:60000,inStock:true};
  for(const n of sizes){const data=generator(n);const build=timed(()=>createPriceIndex(data),3);const idx=build.result;
    for(const batch of batches){const qset=Array.from({length:batch},(_,i)=>({...params,maxPrice:48000+(i%12)*1500}));
      const scanRun=()=>{let checks=0,checksum=0;for(const q of qset){const v=scan(data,q);checks+=v.visited;checksum+=v.ids.length;}return {checks,checksum};};
      const indexRun=()=>{let checks=0,checksum=0;for(const q of qset){const v=indexQuery(idx,q);checks+=v.examined;checksum+=v.ids.length;}return {checks,checksum};};
      scanRun();indexRun();const s=timed(scanRun,5),ix=timed(indexRun,5);
      const exact=qset.every(q=>{const a=sortedIds(scan(data,q).ids),b=sortedIds(indexQuery(idx,q).ids);return a.length===b.length&&a.every((v,i)=>v===b[i]);});
      rows.push({size:n,batch,scanMs:s.medianMs,indexQueryMs:ix.medianMs,indexBuildMs:build.medianMs,indexTotalMs:build.medianMs+ix.medianMs,scanChecks:s.result.checks,indexChecks:ix.result.checks,matched:s.result.checksum,correct:exact,estIndexBytes:n*16,scanSamples:s.samplesMs,indexSamples:ix.samplesMs});
    }
  }
  const crossover=rows.filter(x=>x.batch===256&&x.correct&&x.indexTotalMs<x.scanMs).map(x=>x.size);
  return {rows,crossoverAtBatch256:crossover.length?Math.min(...crossover):null,allCorrect:rows.every(r=>r.correct),note:'All timings are measured in the current JS runtime. Index memory is a simple 16-byte/entry model, not heap telemetry. Index build time is included in total.'};
}

/* Module 2: exact range, persistence, text and tree/query structures (M2). */
function fenwickBuild(values){const n=values.length,bit=Array(n+1).fill(0);for(let i=0;i<n;i++)for(let j=i+1;j<=n;j+=j&-j)bit[j]+=values[i];return {n,bit,values:values.slice()};}
function fenwickAdd(t,index,delta){if(!Number.isInteger(index)||index<0||index>=t.n)throw Error('Fenwick index out of range');t.values[index]+=delta;for(let i=index+1;i<=t.n;i+=i&-i)t.bit[i]+=delta;return t;}
function fenwickPrefix(t,end){if(!Number.isInteger(end)||end<0||end>t.n)throw Error('Prefix endpoint out of range');let sum=0;for(let i=end;i>0;i-=i&-i)sum+=t.bit[i];return sum;}
function fenwickRange(t,left,right){if(left<0||right<left||right>t.n)throw Error('Invalid half-open range');return fenwickPrefix(t,right)-fenwickPrefix(t,left);}
function lazyTreeBuild(values){const n=values.length,size=Math.max(1,4*n),sum=Array(size).fill(0),lazy=Array(size).fill(0);function build(v,l,r){if(l>=r)return;if(r-l===1){sum[v]=values[l];return;}const m=(l+r)>>1;build(v*2,l,m);build(v*2+1,m,r);sum[v]=sum[v*2]+sum[v*2+1];}build(1,0,n);return {n,sum,lazy};}
function lazyApply(t,v,l,r,d){t.sum[v]+=d*(r-l);t.lazy[v]+=d;}
function lazyPush(t,v,l,r){if(t.lazy[v]&&r-l>1){const m=(l+r)>>1;lazyApply(t,v*2,l,m,t.lazy[v]);lazyApply(t,v*2+1,m,r,t.lazy[v]);t.lazy[v]=0;}}
function lazyAdd(t,ql,qr,d){if(ql<0||qr<ql||qr>t.n)throw Error('Invalid half-open range');function go(v,l,r){if(ql>=r||qr<=l||l>=r)return;if(ql<=l&&r<=qr){lazyApply(t,v,l,r,d);return;}lazyPush(t,v,l,r);const m=(l+r)>>1;go(v*2,l,m);go(v*2+1,m,r);t.sum[v]=t.sum[v*2]+t.sum[v*2+1];}go(1,0,t.n);return t;}
function lazySum(t,ql,qr){if(ql<0||qr<ql||qr>t.n)throw Error('Invalid half-open range');function go(v,l,r){if(ql>=r||qr<=l||l>=r)return 0;if(ql<=l&&r<=qr)return t.sum[v];lazyPush(t,v,l,r);const m=(l+r)>>1;return go(v*2,l,m)+go(v*2+1,m,r);}return go(1,0,t.n);}
function persistentBuild(a,l=0,r=a.length){if(r-l<=0)return null;if(r-l===1)return {sum:a[l],left:null,right:null};const m=(l+r)>>1,L=persistentBuild(a,l,m),R=persistentBuild(a,m,r);return {sum:(L?.sum||0)+(R?.sum||0),left:L,right:R};}
function persistentUpdate(node,l,r,index,value){if(index<l||index>=r)throw Error('Persistent index out of range');if(r-l===1)return {sum:value,left:null,right:null};const m=(l+r)>>1;let L=node.left,R=node.right;if(index<m)L=persistentUpdate(L,l,m,index,value);else R=persistentUpdate(R,m,r,index,value);return {sum:L.sum+R.sum,left:L,right:R};}
function persistentQuery(node,l,r,ql,qr){if(!node||qr<=l||r<=ql)return 0;if(ql<=l&&r<=qr)return node.sum;const m=(l+r)>>1;return persistentQuery(node.left,l,m,ql,qr)+persistentQuery(node.right,m,r,ql,qr);}
function suffixArray(text){const n=text.length,sa=Array.from({length:n},(_,i)=>i);sa.sort((a,b)=>{const x=text.slice(a),y=text.slice(b);return x<y?-1:x>y?1:0;});return sa;}
function lcpArray(text,sa){const n=text.length,rank=Array(n);sa.forEach((v,i)=>rank[v]=i);const lcp=Array(n).fill(0);let h=0;for(let i=0;i<n;i++){const r=rank[i];if(r===0)continue;const j=sa[r-1];while(i+h<n&&j+h<n&&text[i+h]===text[j+h])h++;lcp[r]=h;if(h)h--;}return lcp;}
function suffixSearch(text,sa,pattern){let lo=0,hi=sa.length;while(lo<hi){const m=(lo+hi)>>1;if(text.slice(sa[m],sa[m]+pattern.length)<pattern)lo=m+1;else hi=m;}const out=[];for(let i=lo;i<sa.length&&text.slice(sa[i],sa[i]+pattern.length)===pattern;i++)out.push(sa[i]);return out.sort((a,b)=>a-b);}
function suffixAutomaton(text){const st=[{next:{},link:-1,len:0,firstPos:-1}];let last=0;for(let i=0;i<text.length;i++){const c=text[i],cur=st.length;st.push({next:{},link:0,len:st[last].len+1,firstPos:i});let p=last;while(p!==-1&&!st[p].next[c]){st[p].next[c]=cur;p=st[p].link;}if(p===-1)st[cur].link=0;else{const q=st[p].next[c];if(st[p].len+1===st[q].len)st[cur].link=q;else{const clone=st.length;st.push({...st[q],next:{...st[q].next},len:st[p].len+1});while(p!==-1&&st[p].next[c]===q){st[p].next[c]=clone;p=st[p].link;}st[q].link=st[cur].link=clone;}}last=cur;}return {states:st,textLength:text.length};}
function automatonContains(a,pattern){let v=0;for(const c of pattern){if(!a.states[v].next[c])return false;v=a.states[v].next[c];}return true;}
function hldBuild(n,edges,values=Array(n).fill(1),root=0){const adj=Array.from({length:n},()=>[]);for(const [u,v] of edges){adj[u].push(v);adj[v].push(u);}const parent=Array(n).fill(-1),depth=Array(n).fill(0),size=Array(n).fill(1),heavy=Array(n).fill(-1),order=[];function dfs(u,p){parent[u]=p;order.push(u);for(const v of adj[u])if(v!==p){depth[v]=depth[u]+1;dfs(v,u);size[u]+=size[v];if(heavy[u]===-1||size[v]>size[heavy[u]])heavy[u]=v;}}dfs(root,-1);const head=Array(n),pos=Array(n);let cur=0;function decomp(u,h){head[u]=h;pos[u]=cur++;if(heavy[u]!==-1)decomp(heavy[u],h);for(const v of adj[u])if(v!==parent[u]&&v!==heavy[u])decomp(v,v);}decomp(root,root);const base=Array(n);for(let i=0;i<n;i++)base[pos[i]]=values[i];return {n,adj,parent,depth,size,heavy,head,pos,base};}
function hldPathSum(t,u,v){let total=0;while(t.head[u]!==t.head[v]){if(t.depth[t.head[u]]<t.depth[t.head[v]])[u,v]=[v,u];const h=t.head[u];for(let i=t.pos[h];i<=t.pos[u];i++)total+=t.base[i];u=t.parent[h];}if(t.depth[u]>t.depth[v])[u,v]=[v,u];for(let i=t.pos[u];i<=t.pos[v];i++)total+=t.base[i];return total;}
function forestMove(parent,child,newParent){if(child===newParent)return {ok:false,reason:'A node cannot be its own parent'};let x=newParent;while(x!==-1){if(x===child)return {ok:false,reason:'Move rejected: it would create a cycle'};x=parent[x];}const next=parent.slice();next[child]=newParent;return {ok:true,parent:next};}
function moDistinct(values,queries){const n=values.length,block=Math.max(1,Math.floor(Math.sqrt(n))),ordered=queries.map((q,i)=>({...q,id:i})).sort((a,b)=>Math.floor(a.l/block)-Math.floor(b.l/block)||(Math.floor(a.l/block)%2?a.r-b.r:b.r-a.r));const freq=new Map(),ans=Array(queries.length);let L=0,R=0,distinct=0,moves=0;const add=i=>{const x=values[i],c=freq.get(x)||0;if(!c)distinct++;freq.set(x,c+1);},remove=i=>{const x=values[i],c=freq.get(x)||0;if(c===1){freq.delete(x);distinct--;}else if(c>1)freq.set(x,c-1);};for(const q of ordered){if(q.l<0||q.r<q.l||q.r>n)throw Error('Invalid inclusive Mo range');while(L>q.l){add(--L);moves++;}while(R<q.r){add(R++);moves++;}while(L<q.l){remove(L++);moves++;}while(R>q.r){remove(--R);moves++;}ans[q.id]=distinct;}return {answers:ans,moves,blockSize:block,order:ordered.map(q=>q.id)};}

function sqrtSortedBuild(values){const n=values.length,b=Math.max(1,Math.floor(Math.sqrt(n))),blocks=[];for(let i=0;i<n;i+=b)blocks.push({start:i,end:Math.min(n,i+b),sorted:values.slice(i,i+b).sort((a,c)=>a-c)});return {n,b,values:values.slice(),blocks};}
function sqrtSortedCountLE(t,l,r,x){if(l<0||r<l||r>t.n)throw Error('Invalid half-open range');let count=0,i=l;while(i<r&&i%t.b!==0){if(t.values[i++]<=x)count++;}while(i+t.b<=r){const a=t.blocks[Math.floor(i/t.b)].sorted;let lo=0,hi=a.length;while(lo<hi){const m=(lo+hi)>>1;if(a[m]<=x)lo=m+1;else hi=m;}count+=lo;i+=t.b;}while(i<r){if(t.values[i++]<=x)count++;}return count;}

function sqrtRange(values,queries){const n=values.length,b=Math.max(1,Math.floor(Math.sqrt(n))),blocks=Array(Math.ceil(n/b)).fill(0);values.forEach((v,i)=>blocks[Math.floor(i/b)]+=v);const answers=queries.map(({l,r})=>{if(l<0||r<l||r>n)throw Error('Invalid half-open range');let s=0,i=l;while(i<r&&i%b)s+=values[i++];while(i+b<=r){s+=blocks[Math.floor(i/b)];i+=b;}while(i<r)s+=values[i++];return s;});return {answers,blockSize:b,blocks};}

const api={fenwickBuild,fenwickAdd,fenwickPrefix,fenwickRange,lazyTreeBuild,lazyAdd,lazySum,persistentBuild,persistentUpdate,persistentQuery,suffixArray,lcpArray,suffixSearch,suffixAutomaton,automatonContains,hldBuild,hldPathSum,forestMove,moDistinct,sqrtRange,sqrtSortedBuild,sqrtSortedCountLE,queryMatches,scan,oracle,costModels,createPriceIndex,indexQuery,timed,layoutExperiment,gpuNumaTrace,growBuffer,fingerprint,duplicateAnalysis,forcedCollision,importProduct,makeTextCache,textSearchSlow,textSearchFast,benchmarkProfile,milestone};
root.MarketEngine=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
