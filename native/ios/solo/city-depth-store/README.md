# Expanded City depth writeback candidate (not activated)

Build51 (316-input graph `379efd33…`) and staged Build53 (341 inputs
`864ecd2c…`) share the same Expanded City encoder/controller source.
`depth-overlay.py` authenticates the complete known graph and both file
SHAs, creates a disposable output directory, and changes exactly two files:

* `CityAsterionSceneMetal.swift`: add an opt-in `discardDepthAfterPass`
  argument in the one composed pass; leave the existing default `.store`
  for depth-reading qualification. The new path uses `.dontCare`.
* `CityAsterionProductController.swift`: the actual CAMetalLayer drawable
  call opts in. Every draw layer, color attachment, format, dimensions and
  depth test remain identical. Every frame still starts with depth clear 1.
  The subsequent operation is drawable presentation; no depth samples or
  later encoder exist in the shipping expanded path.

At 986×455 depth32Float the full uncompressed depth plane is 1,794,520 bytes.
That is an upper-level attachment footprint, not measured bandwidth reduction.
Compression and tile-store implementation differ across GPU families.

Example isolated qualification (inputs from existing stage assembly):

```sh
python3 -B verify-depth.py --check-plan REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE
python3 -B verify-depth.py REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE
```

The first command validates source and exact original 95-resource/13-shader
plan and generates the test; no actual Metal. The second requires Mac Apple
SDK/GPU. It typechecks the full candidate on iPhoneOS16, compiles existing
Metal shader assets for Apple Mac, then replays 11,262 original ticks with
actual eight district owners and actual stage source authority. It uses
every owner/window transition plus each 960th tick and the route endpoint.
Inside one test-only source lease the four sequential real commands render
the **same** packet in alternating ABBA/BAAB order. Only A stores and reads
depth; A/A must reproduce all depth and color pixels. A/B and B/B must
reproduce every color pixel, with exact draw counts across all layers.
Blit readbacks use separate commands, excluded from measured render GPU
intervals. GPU timing is paired across poses and reported alongside raw
medians/p95; no speedup is asserted from parity alone. Deliberate A/A
nondeterminism fails qualification, never silently excluded.

The existing Mac stage qualification extension does not fabricate a
CAMetalDrawable, presentation or real control grant. Actual offscreen
Metal qualification is not an iPhone frame-rate/thermal or lifetime test.
Do not activate the product overlay until Apple qualification succeeds.
The eventual iPhone acceptance additionally needs the real visible first
frame, unchanged image and same-device long-drive performance evidence.
Memoryless depth is a separate candidate, requiring changes to existing
private-depth assertions (scene, sky, skyline, palms); it is deliberately not
included in this minimal store experiment.

Host evidence in this worktree: candidate
`074ee4e6b63fc6d1c4440abe06cf1ddd8bd90b9a58ef993054660eb110caee04`,
95 resources, 13 shaders, 210 Mac source inputs in selected test; Swift
lexical parse successful. Apple SDK/Metal run pending.

## Scheduling audit and future two-flight seam

`CityAsterionProductController.tick` advances the stage before deciding if
draw admission is blocked. `CityPracticeFrameEvents.complete` clears
`proof.pending` on exact GPU terminal consumption, independently of
`CityPracticeFrameEvents.presented` / drawable presentation. The
`.presentation`/ `.gpuBusy` diagnostic labels therefore mean "one command
not yet terminal-consumed", including scheduling latency between command
completion and the MainActor callback. They are **not** evidence the GPU
was executing or the frame waiting for display.

Normal retained command buffers freeze the copied inline uniform bytes and
retain static mesh/texture references. Active encoder-local state and
mutation facts:
* Terrain, static/damaged facade, street, traffic, skyline, hero, sky,
  palms, parked, rail/relic, biome air: existing MTLBuffers immutable;
  material textures and mip chains prepared once and uploaded before first
  frame. Per-frame data passed via `setVertexBytes`/`setFragmentBytes`.
* Building glow: immutable newly allocated index buffer when selected IDs
  change. Replacing cached reference never rewrites an in-flight buffer;
  retained command buffers preserve old references. No unretained-command
  buffer substitution.
* Parked/rail sort and hero opaque/optics ticket phases are host-only state
  inside one synchronous source/encoder call. Do not let a source packet
  escape its lease for another command draw on the product path.
* Same queue, tracked depth and distinct per-drawable color are the only
  GPU-writable attachment concern on this shipping path. For a first
  bounded two-flight contract, dedicate two depth slots with exact pending
  identity ownership; never reuse until terminal. Reserve capacity before
  encoding, maintain pre-drive capacity 1, then steady capacity 2.
* Changing only `proof.pending` is insufficient: both scalar `pending`
  fields in `CityX33PreviewMetrics` and `CityX33PreviewDiagnostics` reject
  second submission. Introduce Asterion-specific identity slots/metrics
  with old City/garage path unchanged; no third command. A run stop revokes
  presentation/input grants immediately but retains both terminal slots
  until completed even on failure. Start/recover/reconfigure/map/retire
  remain guarded on zero pending. Preserve first receipt's two-event
  command+drawable gate, exact stage/run/owner/epoch/view/tick/material.
  Independent presentation-observation capacity must not evict pending
  records, and out-of-order/duplicate callbacks must not advance display
  or free another texture.
* Add separate callback/terminal receipt delivery timing, actual pending
  depth, capacity skip counts, and presented time. Do not claim CPU/GPU
  bottleneck solely from pending bit. No single-frame-only counters left
  behind once new queue admitted.

Prior A/A and A/B mismatches in `solo/city-expanded-frame-overlap/README.md`
mean overlapping product submission is not already losslessly qualified.
This depth candidate intentionally remains single-flight. A future paired
experiment should use the existing 52-adjacent-pair protocol with independent
per-flight color/depth captures, compare all render-source fingerprints and
test both completion order permutations, focus/resize/retire while two
commands are pending, duplicate/foreign terminal IDs and no first-display
receipt from terminal-only completion.

Retry evidence: job 164303161682, run 53060226076, passed the unchanged
actual iOS16 SDK typecheck, but the Mac harness's nested render function
was not MainActor isolated. Correct only the harness annotation and supply
the two exact Build51 height-store files (actual product seek mode), which
the old probe did not explicitly supply. Local generated Swift parse and
exact 212-source Mac plan passed. Skip another identical iOS SDK compile:
this run now tests the previously unqualified real Mac comparison. Retain
the strict exact output gate; any A/A mismatch remains a refusal.
