# Build57 City: remove one duplicate lower pose validation per real guarded read

Private candidate only. Exact delivered selected48 graph `04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f` (344 Swift inputs) -> `4c01003a4a83381eec667a50087c5f9f90de12376dc3e83e4f4b65cf72644f9a` (344; two replacements). No Stage/decoration/preplan, Metal encoder, shader, draw order, geometry, material, physics, frame proof, GPU resource or flight changes. This is separate from pending one-flight overlap work.

## Exact reason and safety

In original `CityAdvancedVehiclePoseBinding.withAccepted`, `matches(frame,run)` validates advanced owner/run/current pose plus full actual `CityVehiclePoseBinding.withAccepted(frame.pose){_ in true}`. Immediately afterwards it calls the same lower `withAccepted` again with actual reader. Both lower validations repeat owner lease/fully committed snapshot/wheel history, current generation, physical tile and paused-phase checks. After actual synchronous reader the original repeats **all** checks again. The initial constant reader cannot change an owner or source: its body is literally `true`, no `await`, no caller closure, and owner live/snapshot/tile checks are synchronous pure reads on MainActor. `CityX34SharedPassTransaction.encode` alone calls `current()` at least 34 times for the full decorated original pass (11 opaque pairs, rail/relic, 3 transparent groups, 2 preflight checks; air plus additional layer/row guards increase this). `CityPracticeStage`/camera call advanced pose guard on each such check. Thus this duplicate appears often, not simply once/scene.

Redundant first lower validate removed, **not authority**. `matchesOwner` retains exact advanced owner/run/session, physical owner, snapshot checks. The actual lower guarded read immediately executes the original full lower lease/generation/phase/read validation once. Complete advanced+lower **post-read guard retained verbatim**, because the actual reader can cut physical/focus ownership. New tiny lower `withAcceptedIfIdle` forwards existing `withAccepted` reader unchanged only if idle: original constant pre-read converted lower busy error into nil via `try?`; helper retains that precise decision while propagating errors from actual reader. MainActor no interleaving between idle guard and original lower guard. The original public `withAccepted` remains unchanged, including nested errors and busy defer. Optional-valued reads keep `.some(nil)` distinct from refused `nil`. No new generation/clock, cache, mutable state, lease policy or frame authority; no per-frame heap storage or extra closure capture, original reader forwarded unchanged. Existing first display/presentation and retirement untouched.

Exactly two private candidate owners:

- `CityVehiclePose.swift` `c47278570938fe08aa0734198e437db75cf7f57617a5638b3b630cab6c59b076` (previous `6468683c4c0a90b5f9d2e491bdeeea8c5ce5f23f69e2a626aaef51dce807d355`).
- `CityAdvancedVehiclePoseBinding.swift` `c9358dc9dc343ebd4a0059833c279945d2ace7875ae43e29ed6d2ed1a4eb8779` (previous `847b15d544fe59cc94e8b7450037208159b6174400c60526218ef86d7e2c723c`).

Each ordinary valid advanced read structurally drops one of three full lower lease/snapshot checks, preserves both upper checks, exact actual callback and exact full post-check. No guard is simply skipped or cached across callbacks. A reader throw still propagates, no fallback frame, no fake display or extra flight. If a reader actually changes lifecycle or source, final guard still refuses result. If lower is already encoding when advanced wrapper starts, nil refusal (no reader) remains exactly as original.

## Actual host qualification

Single disposable selected48 193-source optimized `-O -whole-module-optimization -num-threads 1` Linux Swift build with previous actual source Stage constructor and exact new light/48 product prerequisite flags. Product two-file output remains separate; scratch adds **only** test-only source handle into exact accepted scene lease and an optional test switch to the exact original pre/post read implementation copied into same advanced binding. Each measurement exercises the real Stage `current()` closure from a real accepted source packet of actual native Stage, including camera/traffic/parked/appearance/physical-owner checks, toggling reference and candidate on the SAME owner, input and immutable frame. No manually constructed fake pose, GPU resource or display. Actual original South206 route 2321 ticks; 12 selected original scenes and all skipped original intervals, sealed 48 geography + actual seekable height, original original source pose/appearance logical owner and source/geometry/material words. Host existing logical appearance fixture, not actual GPU mesh or display.

- 7 alternating 512-read bundles per arm per selected scene, 84 paired samples, same full actual `current()` check. Separate 256-read glibc allocation counter windows per arm per source scene. Interposer linked/preloaded exactly as prior actual Skyline host test; separate C sanity run must report exactly 1 call,1024 bytes. Timer not instrumented with enabled counter. Actual allocator observations only current thread and these loops, not iOS or all OS allocations.
- Exact source packet before/after numeric fingerprint and actual source pose transforms bitwise, same physical snapshots; actual reader exactly once, same nested optional `.some(nil)`, real lower already-encoding nil (without reader), real advanced reentrant error, sentinel and exact nestedEncoding reader error propagation, live reader after error, actual same tick/new callback stale rejection, foreign old/reopened owner, duplicate source, actual original Recover and retire; real reader calls actual `setFocused(false)` in independently opened zero-tick stages for reference/candidate, full post-check must reject returned value. These tests are on real Stage and binding owners, not simulated terminal state. No new frame/physics, no GPU/display test; user performance still needs actual Apple/iPhone qualification.

## Reproduction

```
G=/workspace/scratch/54db85c7c904/wave48-capsule/selected48
P=/tmp/hwy-city-wave48-routes/resources
python3 overlay.py "$G" FRESH_OVERLAY
SWIFTC=/tmp/hwy-swift-bin/swiftc python3 -B compile.py /tmp/highway-ashley "$G" /tmp/hwy-swap/owner FRESH_BUILD
LD_PRELOAD=FRESH_BUILD/libpose-count.so FRESH_BUILD/stage "$P" /tmp/hwy-city-wave48-routes/tapes/south206.json FRESH_RESULT.json
```

Minimal source owner output: `candidate/CityVehiclePose.swift`, `candidate/CityAdvancedVehiclePoseBinding.swift`. Test files and generator: `overlay.py`, `compile.py`, `ProbeExtension.swift.txt`, `StageExtension.swift.txt`, `Checks.swift.txt`, `Fingerprint.swift.txt`, `alloc-count.c`, `counter-check.c`. No tracked source edits or CI launches.

## Next gate

Candidate should be integrated only if actual optimized host reduction and no added allocs + all real owner negatives pass. Even then this is isolated host Stage guard timing, not whole `sourceEncode`, GPU or device FPS. Actual Apple SDK exact private merged graph (2 source replacements; separate from Stage preplan), existing original 48 scene route Metal encode/readback (A/A, B/B exact original source, no arbitrary pixel tolerance), original pause/Recover/stale proofs; actual physical XS Max same-route sourceEncode and frame interval, no quality downgrade. User Build57 GPU p95 18.228ms remains above 60Hz interval, so this CPU guard cleanup cannot by itself deliver 60FPS, or establish GPU speedup. If host delta is noisy, preserve original rather than claiming faster.

## Completed local evidence and decision (Jan 1 03:02 UTC)

**PASS** actual optimized 193-source Linux Swift host compile, actual original South206 route execution, source geometry/visual/physical checks. 2321 original physical ticks; max original coordinate residual **0.0**; 12 actual accepted source packets, 2311 ordinary observations including real same-tick extra callback; 64,084 exact numeric source/pose words and 231 actual binding/negative checks. Actual selected48 344-input lexical parse with all 18 flags passed. No Apple SDK/Metal/drawable/device test.

| Actual full Stage `current()` microbench (host only) | Original | Candidate |
|---|---:|---:|
| Median per read (84 bundles each) | 13.8798 µs | 11.6155 µs |
| p95 of bundle-averaged per-read times | 26.4080 µs | 24.3293 µs |
| Observed malloc-family calls / actual read (all 12 windows) | 8 | 7 |
| Observed requested bytes / actual read (all 12 windows) | 512 B | 448 B |

43,008 accepted current reads per arm; median per-read timing 16.3% lower; paired median saving **1.81006µs/read** (67/84 paired bundles improved; all 12 scene median paired deltas positive, near-zero at one seam). Separate allocator windows 3072 reads/arm: 24,576→21,504 same-thread observed calls, 1,572,864→1,376,256 requested bytes, exactly −1 call and −64 bytes per read in all 12 pairs. Actual interposer sanity 1/1024, linked/preloaded real glibc. Lower guard currently calls `owner.tileIDs.contains` and `CityTileWindow.tileIDs` constructs `tiles.keys.sorted()`: the allocation reduction is consistent with avoiding a fresh sorted resident array on one duplicate read (not a sampled allocator backtrace). Direct membership or immutable precomputed sorted IDs at window creation is a separate possible future optimization, not in this candidate. This is measured original full Stage guard microbench; minimum34 transaction guards alone at paired host delta illustrate ~61.5µs host/frame, but actual guard census, CPU profile and iPhone performance differ. **No 16% overall CPU/FPS claim.** Recommend targeted Apple gate and later include only in an explicitly verified combined candidate.

Verified five-owner separate health graph `15cb9558c1f62531cc2492e03012250b7450bd8af8ee928c4a45082bfe28004e` (CanyonModeStageController, NativeRenderer, TidalLiveController, TidalLiveDiagnostics, TidalSportSession) leaves both original pose source hashes untouched. `compose-health.py` verifies exact five-owner graph, exact two original and candidate owner bytes, no overlapping patches, and produces only fresh combined scratch graph `8f7707f31b861dabbec95351a6421431d016039d8e9721cfc6aa5a9102385654` (344 files). Actual merged 344-source lexical parse, all 18 flags passed. No actual merged Apple SDK/link or activation here.

```
python3 compose-health.py --check-plan HEALTH_GRAPH POSE_OVERLAY
python3 compose-health.py HEALTH_GRAPH POSE_OVERLAY FRESH_OUTPUT
```

Frozen actual raw result `result.json` SHA `42430c77d9325ffb9133859d51078bb9d447449d4f77b1b56070707caf42bc33`; result log `de2289f78748b19f2ca21af0d929957eaf847f17ab3c2d737b2d416dbfd1209e`; optimized source-host executable `c27b6b2f968a55975a8813fd21fdbdbc5077d5078fa92e3d2a796eb44e36f2c5` (workspace executable only, not a deliverable IPA; not needed in reusable source bundle); compile log `a93c550adb606e06fc7f6e3c548e7f14ceebaa8cbef1d292364e7f411874ee4b`. Reproducible source checksums and manifest accompany this packet. No product/common repo edits or CI launches.
