# Actual Build57 source/guard baseline attribution; new street glow target

No source edit, Apple or CI run, new Swift build, product patch or FPS claim in this baseline lane. The two exact previously executed optimized Linux Stage binaries were reused and their actual source replay repeated solely to get profiler attribution (new purpose). Both real 2,321-tick witnesses, zero residual and exact source checks passed under independent instrumentation. No fake view/presentation/physical ticks. Earlier uninstrumented timing remains the only comparable CPU timing; profiling intentionally perturbs execution. Parent owns independent source optimization candidate.

## Genuine user CPU sampling

The host supports `perf_event_open` software CPU clock for an own child with user-only samples (tested `perf-check.c`). `sample-stage.c` launches an authorized existing private witness child, takes kernel-defined IP/time/callchain/user-stack samples every 50µs CPU period, drains actual perf ring; no binary modification, OS/core/other process access. `analyze.py` uses exact ELF segment maps, NM-defined function intervals and actual callchain; a separate heuristic stack inference only accepts exact objdump return PCs (still can include stale locals; not proof of unwind). Actual executable depth often omits frame pointers under WMO; neither raw sampling nor inferred stack hit counts are precise function entry/exit timings. Sampled source timings increased ~2x, so do not project per-frame phone performance from them.

Actual unchanged street benchmark executable SHA `d5269d99dc6c30d8aec7cb76da7b4fc1726e36ea438bd0ddf17602ae4423fa3f` (both old/reference and rejected lazy-row arms; 2,321 physical ticks, 17 actual selected Stage packets /2,305 observations). 75,743 samples, zero lost/throttle. Named direct-self samples facadeSelect24≈70.6µs/selected packet, terrainSelect15≈44.1µs/selected packet (under perturbed sampling, sparse count; NOT p95). Other direct one-shot source paths individually smaller in this sample. Actual observation path 2,305 calls. Several regions in runtime or source value copies are not directly attributable. Original selected source and no GPU/display claim.

Actual unchanged pose/current witness SHA `c27b6b2f968a55975a8813fd21fdbdbc5077d5078fa92e3d2a796eb44e36f2c5` (86,016 actual `current()` ABBA calls, two original/optimized pose arms, 2,321 physical ticks). 95,352 samples, 13 lost samples in one actual event, no throttle. Named snapshot equality/copy self 3,585; parkedLive448+trafficLive407 + parkedGuard92+trafficGuard104, approximately 0.61µs/check *direct self only* under profiler. Inferred population/traffic live stack hits incomplete, do not claim exact inclusive times. Whole snapshot equality/copy in Stage guard affects multiple owners (previous pose and tile-key lane separate). No isolated projection candidate justified solely by these sparse/perturbed counts; don't redesign authority without actual measured win.

Raw actual perf capture checksums (internal diagnostic only, not delivered product/file because user-stack data unnecessary to share): street `c7d0c055d135ca469be15e6bc8a19a0655b589e5873d32aa24362d111a0a794b`; pose `61370fc7988d0181f39f518b93600fb6df1b06fc1cf2644c3c8f404100aff409`. Aggregated symbol/count and actual kernel callchain vs heuristic stack attribution in attached JSON. Reproduction on exact owned host binary:

```
cc -O2 perf-check.c -o perf-check && ./perf-check
cc -O2 sample-stage.c -o sample-stage
LD_PRELOAD=BUILD/libstreet-count.so ./sample-stage FRESH_TRACE 50000 BUILD/stage ORIGINAL_RESOURCES_ROOT ORIGINAL_SOUTH206_TAPE FRESH_RESULT_JSON
python3 analyze.py FRESH_TRACE BUILD/stage FRESH_ANALYSIS_JSON
```

## Concrete large allocation target, independent from prior row decode

Direct `swift_allocObject` runtime wrapper `swift-alloc-sites.c`: delegates same runtime allocation, fixed bounded aggregate callsite table, no heap bytes captured, no source changes. Actual source host witness gate same exact selected source/ownership/tick. This supplemental attribution is not glibc total alloc counts, not measured per-device timings; no timing claims with hook active. Direct alloc sites observed (zero attribution drops) from main executable. `swift_allocObject` direct allocation sites of both original and rejected lazy-row selector specialization: **1,729,992 calls each / 110,719,488 requested bytes each / exactly 64 bytes per call** at original reference PC `0x2a42e6`, lazy selector PC `0x2a0cd8` in exact prior host executable. Actual disassembly shows allocation metadata `ContiguousArrayStorage<SIMD4<Float>>`, size 64B, count2, two Float4 stores and `append(contentsOf:)`. This is the original `glowWords += [position,g.tint]` temporary Array per emitted glow. Source selector actually emits 1,908 glows over 17 genuine selected scene packets (111–114/packet). The old uninstrumented full street selector measured 462,242 allocator calls/2,176 reads/arm (~212.4/read), with no difference from rejected lazy-row candidate. This direct allocation count strongly points to the separate exact **glow output emission** as a meaningful allocation target (up to 112 or more allocations per actual frame), while remaining original rows/filtering/geometry untouched. A priori no performance claim until actual uninstrumented paired exact Stage gate.

Other direct callsite source counts on same authentic witness were comparatively small (e.g. original source palette 2,325 ≈1 /callback; frame-source sample4,644≈2/callback; chase projection4,644≈2/callback; selected facade host plan119≈7/selected). Direct counts only; no total allocation assertion, and no new candidate on these source owners. Parent approved glow-only candidate, separate from prior rejected street row decode, no source/product activation until actual ABBA results.

```
cc -O2 -fPIC -shared swift-alloc-sites.c -ldl -o libswift-alloc-sites.so
HW_ALLOC_SITE_OUTPUT=FRESH_SITES_LOG LD_PRELOAD=./libswift-alloc-sites.so:BUILD/libstreet-count.so BUILD/stage ORIGINAL_RESOURCES_ROOT ORIGINAL_SOUTH206_TAPE FRESH_RESULT_JSON
```

The raw perf samples and direct attribution do not establish iOS GPU/actual screen presentation, stable 60 FPS or whole sourceEncode change. Real phone Build57 sourceEncode p95 10.4 ms continues to be separate.
