# MarketLens

**Smart Marketplace Search and Real-Time Analytics System**  
*Algorithm Engineering for Data Systems · Modules 1–2 · Milestones M1 + M2 (Sessions 1–12)*

MarketLens is a browser-based marketplace catalogue and algorithm workbench. It combines catalogue management, exact product filtering, reproducible algorithm experiments and performance evaluation in one dashboard. This release preserves the original M1 implementation (Sessions 1–6) and adds the exact-query and history services from M2 (Sessions 7–12).

## Run locally

Open `index.html` in a modern browser. On Windows, use `OPEN_DASHBOARD.bat`. There are no external API calls, hosted services, JavaScript libraries or package installations. The interface works as a local static application.

Run the algorithm test suite with Node.js:

```bash
npm test
```

## Interface and preservation

The original masthead, Overview / Catalogue / Evidence tabs, lab-notebook layout, panel styles, responsive behaviour, catalogue manager, data fixtures and light/dark themes are retained. The session rail and previous/next navigation now cover 12 sessions. The existing catalogue/product/event contracts remain unchanged. Sessions 1–6 retain their original implementations and tests.

## Implemented sessions

| Session | Algorithm / capability | Observable result |
|---|---|---|
| 01 | Linear scan, correctness oracle, RAM/I/O/parallel models | Matching IDs, hand trace, block transfers and scaling experiment |
| 02 | Contiguous/scattered access and hardware reasoning | Repeated timing medians, equal-result checks and illustrative NUMA/GPU trace |
| 03 | Doubling event buffer and amortised analysis | Capacity/copy timeline, accounting credits and potential bound |
| 04 | Seeded fingerprints and exact duplicate verification | Forced collisions, duplicate candidates and exact confirmation |
| 05 | Profiling-driven text normalization | Baseline stage profile and before/after repeated timings |
| 06 | Scan vs sorted category/price index | Multi-size/batch correctness, build/query costs and crossover analysis |
| 07 | Fenwick tree and lazy segment tree | Point updates, range sums, range additions and naive-array oracle checks |
| 08 | Persistent segment tree with path copying | Immutable V0/V1/V2 roots, historical queries and full-copy comparison |
| 09 | Suffix array and LCP | Exact substring lookup, LCP sample, document separators and guided DC3 construction trace |
| 10 | Suffix automaton | State/transition/suffix-link/clone representation and exact substring membership |
| 11 | Heavy-light decomposition and dynamic forests | HLD path aggregate vs naive traversal, cycle-safe parent moves and guided link-cut operations trace |
| 12 | Mo's algorithm and square-root decomposition | Offline distinct queries, pointer-movement count, range sums and sorted-block count queries |

## M2 implementation notes and scope

- Range intervals in the new APIs use **zero-based half-open** `[left, right)` semantics.
- Fenwick and lazy segment-tree operations are implemented and checked against naive arrays, including empty and boundary ranges.
- Persistence uses path copying; fat-node and copy-on-write alternatives are described in the session output and artifact.
- The suffix-array browser implementation is a transparent suffix-sort reference with an LCP pass. The handout's DC3 construction is included as a guided algorithm trace, not misrepresented as the code path used for the local suffix sort.
- The suffix automaton is implemented with clone creation and suffix links and is checked against direct substring membership.
- HLD path aggregation is implemented. Dynamic forest parent moves include cycle validation; link-cut tree `access`, `makeRoot`, `link`, and `cut` are included as a guided trace rather than claimed as a full link-cut-tree implementation.
- Mo's algorithm is implemented for offline range-distinct queries. Square-root range-sum and sorted-block count-≤x operations are implemented separately.
- Timings are local browser observations only. Guided traces and complexity statements are not presented as hardware measurements.

## Data and evaluation contracts

Products retain `id`, `title`, `description`, `category`, `price`, `stock` and `version`. Events retain `id`, ISO timestamp, activity type, anonymous user ID, product ID and optional query text. The 20-record fixture remains manually traceable; the seeded generator supplies the 1,000-product catalogue and larger experiment sets.

The reference query remains **in-stock laptops costing at most ₹60,000**. On the 20-product fixture its manually verified IDs are:

`P00001`, `P00003`, `P00006`, `P00007`, `P00008`

Catalogue changes and stock edits remain browser-session local until exported. The existing CSV import/export and duplicate-review flow are retained.

## Evidence and artifacts

`artifacts/` contains L01_T01 through L12_T12. Each new M2 artifact records the fixture, algorithm activity, acceptance condition, expected/observed comparison, complexity and viva explanation prompt. `tests/engine.test.js` includes the original M1 checks and M2 oracle tests. The Evidence & Exports page records session explanations and exports a structured JSON report covering sessions 1–12.

## Repository map

```text
MarketLens_M1/
├── index.html                 # Original masthead + 12-session rail
├── OPEN_DASHBOARD.bat         # Windows launcher
├── assets/styles.css          # Preserved theme and responsive styles
├── src/data.js                # Shared reference fixture and seeded data
├── src/engine.js              # M1 + M2 algorithm implementations
├── src/app.js                 # Catalogue, dashboard and 12 session views
├── data/                      # Original CSV fixtures and schema
├── artifacts/                 # L01_T01 through L12_T12 records
├── examples/layout_profile.cpp
└── tests/engine.test.js       # M1 + M2 deterministic tests
```

**Release scope:** This archive contains Sessions 1–12. Sessions 13–36 remain outside this release.
