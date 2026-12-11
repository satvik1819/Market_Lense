/* Shared, deterministic fixture and catalogue generator. */
(function (root) {
  'use strict';
  const raw = [
    ['P00001','AeroBook 14','Laptops',54990,12,'Lightweight 14-inch laptop with 16GB RAM and all-day battery for programming.'],
    ['P00002','CodePro 15','Laptops',64990,7,'15-inch developer laptop with 32GB memory, SSD storage and a fast processor.'],
    ['P00003','NovaLite 13','Laptops',48990,18,'Portable 13-inch laptop with 8GB memory, USB-C charging and a bright display.'],
    ['P00004','TitanBook 16','Laptops',72900,0,'16-inch workstation laptop with a dedicated GPU and 1TB SSD.'],
    ['P00005','ZenCore 14','Laptops',59990,0,'Slim 14-inch laptop with a fingerprint reader and 16GB RAM.'],
    ['P00006','CloudPad 14','Laptops',42490,22,'Entry-level 14-inch laptop with SSD storage for students and online classes.'],
    ['P00007','WorkMate 15','Laptops',57990,4,'15-inch business laptop with a backlit keyboard and long battery life.'],
    ['P00008','DevStation 16','Laptops',59500,2,'16-inch programming laptop with 16GB memory and dual cooling fans.'],
    ['P00009','NoteAir 13','Laptops',39990,0,'Compact 13-inch laptop with a light aluminium chassis.'],
    ['P00010','PixelBook 14','Laptops',67000,11,'Premium 14-inch touchscreen laptop with a high resolution panel.'],
    ['P00011','PulseFit Band','Wearables',2999,50,'Activity tracker with heart-rate monitoring and seven-day battery life.'],
    ['P00012','WaveSound ANC','Audio',7499,13,'Wireless over-ear headphones with active noise cancellation.'],
    ['P00013','VoltCharge 65','Accessories',2499,45,'Compact GaN 65W multi-port USB-C wall charger.'],
    ['P00014','UltraView 27','Monitors',18999,9,'27-inch IPS monitor with 1440p resolution and adjustable stand.'],
    ['P00015','TypeFlow TKL','Accessories',4999,17,'Tenkeyless mechanical keyboard with tactile switches.'],
    ['P00016','FocusCam 4K','Cameras',28999,5,'Compact mirrorless camera with 4K recording and face autofocus.'],
    ['P00017','BoomBox Mini','Audio',3499,24,'Compact wireless speaker with Bluetooth 5.3 and 10-hour battery.'],
    ['P00018','BoomBox Mini Plus','Audio',3799,6,'Compact wireless speaker with Bluetooth 5.3 and 10-hour battery.'],
    ['P00019','DeskHub Pro','Accessories',5799,0,'Eight-port USB-C desk hub with Ethernet and HDMI output.'],
    ['P00020','TrailCam 2','Cameras',11999,8,'Weather-resistant action camera with electronic stabilization.']
  ];
  const FIXTURE = raw.map(([id,title,category,price,stock,description]) => ({id,title,description,category,price,stock,version:1}));
  const EXPECTED_LAPTOP_IDS = Object.freeze(['P00001','P00003','P00006','P00007','P00008']);
  const CATEGORIES = ['Laptops','Audio','Accessories','Monitors','Wearables','Cameras'];
  const ranges = {Laptops:[31000,110000],Audio:[1400,18000],Accessories:[599,12000],Monitors:[8500,49000],Wearables:[1499,22000],Cameras:[9500,90000]};
  const brands = ['Aster','Nova','Zenith','Volt','Nimbus','Orbit','Axiom','Echo','Vector','Luma','Pixel','Flux'];
  const nouns = {Laptops:['Book','Pro','Air','Studio'],Audio:['Buds','Sound','Wave','Beat'],Accessories:['Dock','Hub','Keys','Charge'],Monitors:['View','Panel','Screen','Vision'],Wearables:['Fit','Band','Watch','Pulse'],Cameras:['Cam','Shot','Focus','Snap']};
  const features = {Laptops:'SSD storage and efficient cooling for everyday productivity',Audio:'balanced audio and reliable wireless connectivity',Accessories:'durable materials and compact desk-friendly design',Monitors:'sharp colors and low-glare viewing for work',Wearables:'activity tracking and comfortable all-day wear',Cameras:'clear imaging and responsive controls for creators'};
  function rng(seed) {let a=seed>>>0; return function(){a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296;};}
  function generateProducts(total=1000,seed=5206){
    const out=FIXTURE.slice(0,Math.min(total,FIXTURE.length)).map(p=>({...p}));
    const random=rng(seed);
    for(let i=20;i<total;i++){
      const category=CATEGORIES[Math.floor(random()*CATEGORIES.length)];
      const brand=brands[Math.floor(random()*brands.length)];
      const noun=nouns[category][Math.floor(random()*nouns[category].length)];
      const series=String(10+Math.floor(random()*90));
      const [low,high]=ranges[category];
      const price=Math.round((low+random()*(high-low))/10)*10;
      const stock=random()<0.15?0:1+Math.floor(random()*65);
      const id=`P${String(i+1).padStart(5,'0')}`;
      const title=`${brand} ${noun} ${series}`;
      const description=`${title} — ${features[category]}. Model ${id}, ${Math.floor(random()*4)+1}-year warranty option.`;
      out.push({id,title,description,category,price,stock,version:1});
    }
    return out;
  }
  function makeEvents(count=360, products=generateProducts(), seed=811){
    const random=rng(seed);
    const actions=['search','view','view','view','purchase'];
    const queries=['lightweight laptop','wireless audio','student laptop','USB-C hub','4K camera','fitness band','gaming monitor','programming laptop'];
    const start=Date.UTC(2026,10,20,6,0,0);
    const out=[];
    for(let i=0;i<count;i++){
      const action=actions[Math.floor(random()*actions.length)];
      out.push({id:`E${String(i+1).padStart(5,'0')}`,timestamp:new Date(start+i*600000).toISOString(),type:action,user_id:`U${String(1+Math.floor(random()*85)).padStart(3,'0')}`,product_id:products[Math.floor(random()*Math.min(200,products.length))].id,query:action==='search'?queries[Math.floor(random()*queries.length)]:''});
    }
    return out;
  }
  const api={FIXTURE,EXPECTED_LAPTOP_IDS,CATEGORIES,generateProducts,makeEvents,rng};
  root.MarketData=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
