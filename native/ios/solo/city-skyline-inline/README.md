# Lossless native City Skyline CPU submission, isolated Build56 lane

No active renderer/repo/CI/IPA edits, no shader/lighting, collision, cache or admission changes. Exact Build56 product41 graph `cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22`. The real Skyline source resource contains 713 authenticated original rows, with exact source box position/normal/index bytes. `CitySkylineSelector` currently validates six nested Double planes and runs the same scalar AABB support tests for each crowded candidate; `CitySkylineMetal.draw` materializes `rows.flatMap { [$0.scale,$0.center] }` every batch every displayed command. The source stream is already exact; improve CPU handling without touching the actual visible set, masks, order, texture, material, object sorting or draw calls.

## Candidate A: six fixed plane values — measured, **not recommended**

`CitySkylineFixedPlanes` packs six already-validated Double planes as six `SIMD4<Double>` values once, then performs **identical scalar Double comparisons and component selection, multiplication/addition order and six early-out order**. No SIMD dot, FMA, reordered near/far predicates, change in clip plane or broadphase; queue center and rebuild behavior, torus wrap arithmetic, query validation, radii, material, result order and source rows bit-for-bit unchanged. Standalone `CitySkylineFixedSelector` contains exact original source algorithm with only these two hook changes. `overlay.py` generates proposed replacement file separately; actual source Stage still original in proof.

## Candidate B: bounded inline skyline submission scratch — **recommended only candidate**

`CitySkylineInlineWords` stores a 256×Float4, 4KiB CPU array once per renderer. For each original [start,end) batch of up to128 rows: write scale and center in exact original order (all **8 Float32 words**, including w), emit exactly `32*count` bytes to existing synchronous `setVertexBytes` bind index3, then original indexed draw with same instance count/index geometry/order. No per-frame packing array allocation, no copy of static GPU geometry, no additional Metal buffer, no persistent command-visible mutable resource: `setVertexBytes` copies inline, so an earlier in-flight command does not observe reused CPU scratch. A shorter next batch cannot leak prior tail (only exact prefix emitted). Original current checks before each batch and after draw unchanged; helper cannot mint authority; old Stage rejects stale source/camera/look and duplicate callback before helper runs. One allocation on renderer creation, no object cache changes. `overlay.py` emits both isolated experimental owner source files + helper; only the 2 files in `approved-inline-only/` are recommended, leave original `CitySkylineSelection.swift` unchanged. The actual current repo/graph remains unchanged.

## Actual host qualification — PASS

Actual unchanged Build56 Stage: 11,262 original physical ticks; 201 accepted same-current packets across all eight original route owners; 11,632 exact skyline instances / **93,056 exact Float32 words**; 201 unchanged inline draw batches; 13 exact same source queue rebuilds; peak physical owners ≤4; original source pose residual 2.6489e−11. 405 stale/duplicate/invalid-source checks, actual logical appearance A→B→A generation 3 checks, independent reopen 2 checks. Source witness SHA `b8c03828dd4e7a878517bca7e8755ab816e70eb70b5748eb786414d684edff28`. No Metal or actual device. All measured source outputs include bitwise signed zeros and exact original order.


Original 11,262-tick source tape SHA `1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293`, exact product41 physical archive/assets and actual source Stage. Same actual packet within real `withAsterionScene` scope: original source-visible rows; original selector; fixed candidate selector; full ordered serials/all eight instance words; original `flatMap` inline bytes and scratch bytes equal. Source geometry/material/camera/palms/traffic/parked/terrain/facade/decor/air and original draw order fingerprint before/after. One original callback replay with ordinary source observe on skipped callbacks. Existing actual Stage host constructor, no fake drawable/input/display. Actual logical appearance generation test uses the repository's existing deterministic host-only kit-store fixture with genuine `ZxcAppearanceSelectionOwner` and the real source stock descriptor/catalog digest: stale changed look and A→B→A rejected; no GPU appearance/pixel claim. Paused/retired, foreign reopened source, changed extent/camera, duplicate and invalid range checks. Exact signed zeros/bitwise source rows and queue rebuilds, not approximate comparisons.

`Bench.swift` consumes only the retained authentic current source query/visible rows (`source-witness.json` with Double bit patterns) and original authenticated skyline resource, verifies every row/word against witness in optimized Swift. Separate reproducible benchmark alternates actual baseline/candidate order on the exact same query sequence and queue history. Inline benchmark consumes all emitted bytes via same external C sink (prevents compiler dropping packing work). Linux malloc/calloc/realloc instrumentation runs separately from uninstrumented timing; counter is specifically observed host calls on one thread, not all platform allocations or iOS performance. Synthetic strict support zero/tie and invalid batch tests supplement, never replace real packet witness.

### Optimized host benchmark decision

Exact source-witness replays in optimized Swift, 9 alternating paired rounds, 15 source-route repetitions per selector sample and 60 packet-list repetitions per pack sample. Same C sink reads every inline payload byte, output checksums exact, uninstrumented timing:

| CPU-only stage | Baseline median µs/frame | Candidate median µs/frame | Result |
|---|---:|---:|---|
| Skyline source selector | 8.67239 | 8.91041 | No reliable gain, noisy (paired median −0.605µs); **discard fixed-plane experiment**. |
| Skyline inline packing | 4.29685 | 0.42811 | **10.04×** for this isolated work; all 9 paired rounds improved, paired median −3.65480µs. |

Absolute gain only ~3.9µs/frame for this one CPU stage; not a whole-frame CPU, GPU or FPS result. Actual separate Linux/glibc observed allocator pass uses a linked and preloaded C interposer (explicit `malloc(1024)` sanity verified 1 call, 1024 bytes), measures malloc/calloc/realloc/memalign/posix_memalign/aligned_alloc on same thread with all constructors outside sample. Over 402 source frame packs (2×201) baseline **26,144 observed calls (65.03/frame), candidate 0 calls**, identical on both count rounds. Source selector both201 calls/201 selected frames. The first executable-only counter reported false zero both and was rejected; only engaged shared counter is evidence. Instrumented timing is explicitly discarded. Actual platform allocator/Metal internal allocation on iPhone not measured, and persistent CPU array nominal 4KiB plus header is a tradeoff. Raw `time.json`, `count-shared.json`, `source-witness.json` and source route log are kept as evidence.

Previous actual linear contact run remains an independent **negative**: 16 exact outside pixel changes, actual stock A/A variability, all facade-marker attributed; 53,891 local darken pixels, selected emitter terms exact. This Skyline lane preserves original row and bind order, does not change facade rough derivative/source shader, and does not waive those pixels or infer root cause of them.

## Reproduction

```
REPO=/tmp/highway-ashley
GRAPH=/tmp/hwy-city-product56/graph-hardened
OWNER=/tmp/hwy-swap/owner
RES=/tmp/hwy-city-product56/resources
ROUTE=/tmp/hwy-swap/scene-assets/apple-route.json
# Workspace-backed directory (large Swift module cache) if /tmp pressure:
BUILD=/workspace/scratch/54db85c7c904/skyline-inline-stage/build
BENCH=/workspace/scratch/54db85c7c904/skyline-inline-stage/benchmark
SWIFTC=/tmp/hwy-swift-bin/swiftc python3 -B compile-stage.py "$REPO" "$GRAPH" "$OWNER" "$BUILD"
"$BUILD/stage" "$RES" "$ROUTE" source-witness.json
SWIFTC=/tmp/hwy-swift-bin/swiftc python3 -B bench.py "$GRAPH" source-witness.json "$RES/CityPopulationAssetsV1/Skyline" "$BENCH"
python3 -B overlay.py "$GRAPH" /tmp/hwy-skyline-candidate
```

Source packet proof does not acquire any Metal display, render a pixel or claim frame time/faster iPhone. Product integration, real Apple SDK/Metal exact A/A and B/B readback, same-route measured phone performance/thermal/load required separately. User's no-graphics-loss requirement is addressed by unchanged actual submitted source geometry/material/rows and exact byte streams; actual framebuffer equality remains untested. No broad activation or quality reduction.

**Minimal recommended source output:** `approved-inline-only/CitySkylineMetal.swift` SHA `ac49bdf93778d21833b829541e6315c61c247af333e1cd92f43ca72b1cd4c7e3`; `approved-inline-only/CitySkylineInlineWords.swift` SHA `29ab3dcf83b31b0cf29861ee145e3f1ec0d53947340f894d1d49ff9c753a4201`. Inverse exact original encoder reconstruction and Swift frontend parse passed. Proposed `CitySkylineSelection.swift` SHA `5f410ffa...` is explicitly **not** to be applied. Root must add helper to actual graph inventory if future selected integration; no activation in this lane.
