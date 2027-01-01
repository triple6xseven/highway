# Actual City Expanded contact receiver · paired scene qualification

This is a test of the existing native City scene and candidate local car
ground contact, **not** replacement shading, another game, display permit,
or proof of iPhone FPS. It makes no edits to an input graph or the original
source repository. The candidate remains disabled until qualified.

## Run on Apple

Use the exact original Build51 316-Swift graph and pinned Agent X assets.
The preparation code checks the full graph SHA, immutable resource and
shader inventories, original source route/damage and height archive bytes.
It reuses the established city-stage-latency/apple-profile.py route and
resource builder (pinned SHA) and exact AppleProductSmoke/copy/route
fragments; no fabricated scene or motion data.

```sh
python3 native/ios/solo/city-contact-scene/run.py \
  /path/to/ashley /path/to/owner /path/to/build51-graph \
  /path/to/registry.json /path/to/asterion-facades \
  /path/to/damage38.json /path/to/apple-route.json \
  /path/to/full-height-store /new/contact-full-scene-results
```

Linux pass `--check-plan` immediately after run.py to qualify only
preparation (requires host Swift and Node already used in original graph
builder). This locally passed on exact Build51 graph
`379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408`:
213 selected Mac Swift sources including both CityFullHeightStore and
CityFullGroundSampler plus the contact helper, 95 original resources and
verified adjacent height files, 13 unchanged original shader libraries.
Generated Swift syntax parses on Linux Swift 6.2.3; no Apple typecheck or
execution is implied. Comparator synthetic self-tests (11) also pass:
`python3 compare.py --self-test`.

The isolated runner adds a 14th *test-only* library for exact emitted
candidate Terrain and preserves other 13 libraries, compiles Mac Metal
and iPhoneOS16 candidate library with actual SDK and checks AIR targets.
It modifies only an emitted copy of the contact owner, with a test-only
@MainActor switch. A old library uses original binding behavior (no new
fragment uniform); O candidate library binds precisely .disabled; E same
candidate library binds actual pose/current terrain contact. The test
switch/old-owner conditional adds tiny host harness overhead to all
lanes; measured CPU is not a production-on-device claim.

## Same-process repeatability, no reused source ticket

A1 O1 E1 O2 E2 A2 E3 A3 O3, nine full independent same-process 11,262-tick
original touch replays (three interleaved repetitions each). Each lane has
a fresh actual physical Stage/current run and GPU scene owner. Release it
before the next lane. All lanes use the same verified source data, same
queue, 986×455 landscape resolution, selected 38-owner height-seek mode,
stock ZXC, identical simulation commands/timestamps and original renderer
layers/textures/mesh/geometry/materials. No parallel scene-owner memory
stack or repeated use of a one-shot frame receipt. Require every source
tick physically matches original reference; exact per-lane committed
kinematic body/pose/floor/event/window trajectory hash. Original native
host transport separately checks full snapshots including wheel state.
Draw every 90th tick plus same owner crossings and selected image capture
ticks. At least 130 matched rendered frames per lane, all eight visited
owners actually drawn. CPU encode + source prepare timing starts before
real Stage source frame; GPU timings are the completed real shared scene
command. Separate copy/readback, hashing and disk I/O excluded from both.
Only timestamps from completed commands used; this samples offscreen
render cost, **not actual display pacing**.

Raw BGRA every sampled frame for nine lanes and depth32Float every frame
in A1; other eight depths must match exact completed GPU SHA. PNG file
at fourteen fixed original route ticks in every lane, including seam
before/after. Output may occupy ~3 GB locally, no reason to upload the
entire raw set as a Git commit or release. Keep comparison.json,
identities.json, each lane receipt.json and selected paired PNGs as CI
artifacts; retain raw files only for investigation. The comparator
validates hashes of all raw captures and exact alpha independently.

## Qualification, not tolerance

- Require exact source/material/camera/terrain origins, traffic/parked
  matrices, facade runs, skyline, atmosphere, dynamic and draw-order
  witnesses; exact selected motion/ground and equal geometry/draw counts.
  Depth and alpha must match exactly for every lane and sample.
- Baseline A1/A2/A3 whole-image BGRA byte identity is a real condition.
  Candidate-off O1/O2/O3 must also be exact. Old far-column 1–4 RGB LSB
  variation observed in previous runs is not assumed to be harmless,
  not blanket-tolerated, and not erased. If it recurs, report actual
  locations, values, maximum LSB delta and mask counts; strict whole-image
  qualification remains blocked. Only values exactly observed in the old
  A/A repeats can be distinguished as observed baseline variability.
  A novel off pixel is a failure, even a one-LSB difference.
- For enabled effect, unproject exact stored native depth sample with
  the actual Float32 terrain GL clip matrix and pixel center. A bounded
  conservative reconstruction envelope (3.55m horizontal, .50m signed
  plane height, actual shader 3.5m max / .45m height mismatch) tests
  physical receiver locality, independent of screen-space columns.
  Color channels themselves have **zero** tolerance. Failure to
  reconstruct a receiver is not ignored. If a changed fragment belongs
  to a distant/foreground separate surface, reject and inspect.
- Require baseline repeatability in the affected region; enabled repeats
  must agree, only darken actual visible receivers, and affect at least
  10 sampled frames over 3 original owners. No novel differences outside
  patch, no off novel pixels, no alpha/depth/geometry changes. Previous
  observed A/A variability outside does not create a broad allowance,
  and cannot turn local evidence into a strict-pass receipt.
- Timing excludes first 8 samples for each lane. Report per-lane p50/95/99,
  median matched per-frame deltas, old spread, paired median-run p95/99
  changes; both CPU and GPU p95 deltas ≤0.10ms / p99 ≤0.20ms, with old-run
  spread no greater than those limits. If noise wider, mark inconclusive
  instead of increasing the budget. Require candidate peak allocation
  increments no larger than old measured peak allocation increments;
  driver allocation variation may block a strict memory claim.
- `comparison.json` distinguishes strict image parity, bounded local
  evidence, timing/memory and final qualified status. Exit status 2 is
  intentionally a failed or incomplete qualification. Save diagnostic
  PNGs/receipt even in that case. No clean result may be inferred from
  synthetic comparator tests or successful shader compilation.

After a strict Apple result, the actual iPhone XS Max still needs a
same-device landscape test (first visible frame, stable presented times,
memory pressure and long thermal session). This script cannot publish,
merge, install, or qualify a playable IPA by itself.

## CI staging (one independent workflow)

Store this test lane under native/ios/solo/city-contact-scene; nothing
inside nextgen/city-contact/** or nextgen/** needs to change. This avoids
retriggering already-green contact helper or Tidal foundation workflows.
Use separate workflow paths only for this lane and its workflow file.
Do not rerun tests/check-apple.sh in this workflow.

- Mac runner macos-26-intel, Node 24.24.0, allow 105 minutes as in the
  previous pinned stage/overlap profiles. The exact source command tape
  predicts 144 matched frame captures per lane, 1,296 actual scene draws,
  101,367 Stage callbacks, 2,584,108,800 raw color+depth bytes (~2.41 GiB)
  plus images and receipts; use runner temp and avoid uploading the raw
  .bgra/.depth set. Prior Mac offscreen p95 CPU/GPU timings suggest
  around 1–2 minutes of pure render work, not total CI elapsed; graph
  construction, -O Swift compilation, route physics, readbacks and
  comparison add real cost. No measured elapsed time for this new run.
  Use the established 105-minute budget, not the 30-minute unit helper
  timeout.
- permissions contents:read/actions:read. Download authenticated
  city-expanded-admission-source-assets from run 52888624109 to
  $RUNNER_TEMP/scene-assets; city-full-source-input from run 53016917648
  to $RUNNER_TEMP/height-source (files height.bin and height.json at
  the artifact root). Their exact digests are validated in run.py.
- Run the same product-garage-entry/prepare.sh and map/damage/playability/
  expanded-admission/city-budget-product overlays as Build51, graph SHA
  379efd…; pass its directory as build51Graph. Do not select Build54
  Tidal or substitute old-array/no-height source. Example final command:

```sh
python3 -B native/ios/solo/city-contact-scene/run.py \
  "$PWD" "$RUNNER_TEMP/owner" "$RUNNER_TEMP/build51" \
  "$RUNNER_TEMP/scene-assets/registry.json" \
  "$RUNNER_TEMP/scene-assets/asterion-facades" \
  "$RUNNER_TEMP/scene-assets/damage38.json" \
  "$RUNNER_TEMP/scene-assets/apple-route.json" \
  "$RUNNER_TEMP/height-source" "$RUNNER_TEMP/contact-result" \
  | tee "$RUNNER_TEMP/contact-scene.log"
```

With pipefail the comparator's exit 2 preserves a failed/inconclusive
qualification. Upload `contact-result/identities.json`,
`contact-result/comparison.json`, `contact-result/*/receipt.json`,
`contact-result/{A1,O1,E1}/*.png` (representative original/disabled/enabled
lane; separate globs in Actions YAML), and log with if:always().
Additional repeated PNGs or raw diagnostics only if needed.
