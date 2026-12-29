# X33 same-Stage advanced source and shared flight qualification

Scope: **inactive, deterministic same-file Stage overlay for review**. Exact
public base `fa816bd5069f6e05a76e22c346bb45e296877b43`; original Stage
SHA-256 `e8457637f26b709bed1fd589c0c7582abe7703557eb36a4e2a91b5f0174a8d88`.
The X31 overlay is verified (`0d74421c4e313a0d98408e349411a967241c6012f6db6146ed643d1c6edb8540`).
Original game, existing project/app, physics and tracked Stage are untouched.
The existing advanced visualAvailability refusal and X32 production gate stay
unchanged. This is not a new installed app, playable release, or completed
Metal/device qualification.

## Private resource, source and lifecycle join

* One `CityPracticeStage`, original private `CityVehicleSession` and native
  lease. Stage creates/owns exact advanced pose, Chase, material, composed
  source binding and one-shot admission. No caller pose, copied camera,
  controlled host receipt, second simulation or raw lease escapes. The
  genuine material read mints X31's private Stage receipt in the same file.
* Every Stage epoch change and same-clock view attempt immediately revokes
  prior authorization. Ordinary pause/resume preserves the existing source
  camera and material clock. Actual committed Recover forces pose/boom reset
  on the same tick/time without resetting source appearance or material clock.
  A broken camera/material continuity blocks this source until explicit
  Restart; no same-session visual-owner recreation to fabricate a fresh clock.
* A new Stage-local attempted receipt gate precedes any drawable acquisition.
  The X32 one-shot ticket is independently enforced across actual encoding;
  underlying material currentness alone does not permit a second target.
  Busy pending flight refuses before consuming a new current Stage receipt.
* Existing `VehicleMetalOwners` becomes a mutually exclusive legacy/advanced
  enum. Existing Stage `pendingMetal`, `commitMetal`, real driver latch,
  command identity, presented callback and asynchronous `beginRetire` remain
  the only runtime command/presentation/drain path. The exact immutable
  old source packet (including appearance snapshot), GPU resource owner,
  target textures and drawable are retained through matching driver terminal,
  including failure, old epoch, Restart and close. A real submission cannot
  be un-presented by logical invalidation; old completions keep old identities.
  Generic `CityStageFlightCustody` used by the actual private `MetalFlight`
  keeps this specific release action driven by the existing terminal latch.
* Advanced install starts with the actual same-session first material sample
  (dt=0), primes original transparent-sort history, then creates the real
  stock player, sky, and single world compositor. The binder uses the exact
  world renderer selection cache. Sky mip upload is encoded into a new
  command from the very same Stage queue, registered in the same pending
  slot and committed by the original Stage commit point. Ready requires its
  exact real matching terminal success and actual sky-upload readiness; no
  added synchronous GPU wait, fake terminal, second queue or second flight.
  The established underlying terrain resource initializer still has its own
  existing one-time initialization upload barrier; this overlay does not
  claim all cold resource initialization has become asynchronous.
* The selected advanced GPU owner and source frame are checked again after
  actual shared encoding. A nil/throw/failed check discards the whole private
  uncommitted command. Source or appearance changes revoke new submission
  authority, never release an old submitted resource early. Restart replaces
  the physical owner and clears the old installed slot only; pending flight
  survives until the actual matching driver event. The previous effective
  independent Ashley appearance is not retired or reset by Stage destruction.

## Integration surface (not active in current shipped target)

Generate only into a fresh output outside tracked Stage:

```sh
python3 native/ios/city-lab/app/advanced-stage-flight-x33/make-stage-overlay.py /tmp/X33Stage.swift --diff /tmp/X33Stage.diff
```

The source lane is behind `HIGHWAY_CITY_STAGE_ADVANCED_X33_CANDIDATE`,
`HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE`, `HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK`.
Metal additionally requires `HIGHWAY_CITY_STAGE_METAL` and actual Apple Metal.
Only `HIGHWAY_CITY_STAGE_METAL_TEST` exposes offscreen qualification, or an
explicit `HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW` non-Simulator preview mode
can acquire an actual drawable. Neither changes the production refusal.
For eventual phone preview, keep the existing native application/bundle ID;
never add another diagnostic installed app. No app or CI edit is here.

1. Explicitly resume the existing qualified-local-recovery Stage. Call
   `installAdvancedQualificationMetal(run:resources:obstacles:appearance:queue:terrainLibrary:trafficLibrary:streetLibrary:playerLibrary:skyLibrary:skyGeometry:baseURL:sidecarURL:width:height:drawableLayer:completion:)`.
   Supply exact sealed inputs from their owners. Result contains owner ID,
   exact upload-command ID, and first real typed source frame. Upload status
   is **not** a drawn frame or presented drawable. Keep it separate from
   normal frame metrics/event reduction.
2. Reconcile actual upload completion with
   `advancedQualificationMetalReady(owner:)`; never spin or synchronously
   wait. If camera, Stage epoch or look changed during upload, obtain a
   new `advancedQualificationFrame(run:dt:width:height:)` after the cut,
   using actual elapsed qualified display interval. No manual passed flag.
3. Test-only `submitAdvancedQualificationMetal(_:color:depth:completion:)`
   accepts actual private offscreen resources; explicit device preview
   `submitAdvancedPreviewDrawable(_:layer:depth:completion:presented:)`
   acquires the exact CAMetalLayer drawable once with no fallback. Real
   device completion is separate from positive drawable presentedTime.
4. On close use existing `beginRetire(onDrained:)` before replacing a layer,
   subsequent resource allocation or claiming the old flight has drained.
   Existing pause/recover/restart controls remain the only physical actions.

## Reproduction

Canonical original X27 source witness `visual.json` SHA-256
`773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736`;
actual X32 checked obstacle bytes SHA-256
`ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182`.
The witness is `TrafficMaterialQualification/visual.json` from the exact
X29 sealed component fixture archive; obstacle bytes are generated by the
X32 `frame/advanced-chase-world-x32/generate-world-oracle.mjs` owner.
The host gate uses the 30 original *same-position-warp* raw source ticks,
real original tick-0 Recover, independent baseline Stage and source comparison.
The actual source/physics/pose/camera/material/binder owners are compiled
unchanged from this base. Exact Ashley selection owner is read from public
commit `fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f` (appearance tree
`6bd93c11701b2041c759f6105c1597246fc93d60`), using its own host-only prepared
store fixture. That fixture does not test archive/texture uploads, rendering,
or a GPU. The three existing asset-root verifiers must pass before compile.

```sh
python3 native/ios/city-lab/app/advanced-stage-flight-x33/verify-stage-source.py \
  visual.json CityPracticeAssets CityPracticeAdvancedAssetsV1 \
  CityComposedVisualAssetsV1 exact-X32-obstacles.json --negative-controls
```

Only actual Swift compiler/host execution counts. The capability/custody
unit exercises original portable `CityStageTerminalLatch` with deliberately
controlled host observations, not MetalFlight, simulated MTLCommandBuffer,
terminal driver evidence or presented time. The actual generated X33 Stage
Metal path still needs real combined Apple SDK compile and physical device
proof of single pass/readback/resize/Recover/background/restart/retire.

Reviewed run, actual Swift 6.4.4 Debian13/Linux x86_64: the **full** generated
Stage overlay SHA-256
`f92402a2c14da12c3389f0e3ad207336402ee061de4bf8231bbaed4e434d2ef0`
compiled and passed the host path (Metal excluded on Linux). Original 30 raw
ticks/one same-clock Recover/one ordinary same-clock pause; 38 actual typed
source samples, 70 stale/foreign/consumed refusals and 34 current CPU draw
plans. Real native feedback matches the independent baseline each tick.
All six actual source compiler/runtime negative controls failed as intended:
missing epoch pose-run hook, missing Restart unlock, reopening a broken
stream, bypassing foreign binder replacement guard, premature retained
resource release, and duplicate consumed receipt attempting another target.
The portable terminal-custody checks enforce exact old identity, failure
terminal cleanup and independent effective appearance continuity. The
separate source-only mutation builds use the same Stage source/custody text;
no Metal is emulated. Actual Apple SDK and GPU/device evidence are separate.

## Optional actual GPU command timing (incremental diagnostics)

The disposable X33 completion now also exposes read-only
`gpuMilliseconds: Double?`. Existing `CityStageCommandCompletion(identity:status:)`
construction remains source-compatible with nil timing. Only the matching
actual `.completed` driver callback supplies `gpuStartTime` and `gpuEndTime`,
converts their positive finite increasing seconds to finite positive
milliseconds, then records and forwards the **same immutable terminal
receipt** through the existing latch/drain path. Absent, zero, equal,
reversed, negative, nonfinite or overflowed endpoints, failed commands and
Simulator timings produce nil, not zero or CPU-wall substitutes.

This is the actual full submitted GPU command duration. It is not an FPS
measurement, CPU encode cost, presented callback time or isolated terrain/
world-layer timing. Initialization/upload command identity still has no
view/drawable and must not enter gameplay-frame statistics. A timed old
command is only evidence about that old command; the existing reducer's
`currentRun` flag, actual presentation receipt and exact terminal identity
remain authoritative.

```sh
python3 native/ios/city-lab/app/advanced-stage-flight-x33/verify-stage-gpu-timing.py --negative-controls
```

This compiles the **exact** generated portable completion/latch declaration
slice and original unchanged `CityPracticeFrameEvents.swift`, not an MTL
shim; the same-file host fixtures exercise controlled endpoint and terminal
values only. Actual Swift 6.4.4/Linux gate passed 17 invalid cases, 2.5 ms
conversion, same-tick old/foreign/duplicate identity refusal, current-vs-old
run, not-a-frame initialization upload, and altered-timing drain refusal.
All three compiled negative controls rejected failed-command timing,
zero-start admission and overflow admission. Actual Metal callback attachment
is structurally checked in the generated source; actual Apple SDK/device GPU
timing remains a separate qualification. New full overlay SHA-256
`1f462d31adfa3ac88d50c417d809f91431a0830dd8b215340333799837d5c838`.
The tracked Stage and legacy app source remain unchanged.

## Skip composed assembly for a known no-submit display interval

`observeAdvancedInterval(run:dt:width:height:) throws -> Bool` is an
alternative to `advancedQualificationFrame(...)` for a **known** pending GPU
flight/no target. The caller chooses exactly one method for each actual
source display interval. It uses the same private `x33SampleMaterial`,
including the real pose, Chase, material/appearance and continuous source
clock; that sampler immediately invalidates old binder/source-admission
receipts. The observe method never mints a Stage camera stamp or performs
composed binder terrain selection, moving traffic or street assembly. It
returns only whether the actual source material was accepted (an unsupported
look/material may return false while consuming the real source interval).
No alternate simulation, new clock, target, drawable, completion or GPU
activity is inferred. When ready, take a **new actual** source sample with
`advancedQualificationFrame`; do not re-use the dropped interval. Existing
owner corruption/source-blocking, pause, Recover, Restart and old submitted
flight custody behavior is unchanged.

Actual host differential using the original 30 raw ticks, two real
independent reference Stage instances, exact source and resource owners,
same elapsed intervals/aspects and real same-clock Recover: an always-joined
reference performed 37 terrain selections versus 15 in the known-busy
schedule (22 skipped eligible joins, **59.5% fewer** terrain projections in
this controlled schedule). All 14 rejoined outputs have exact equal actual
pose transforms, GL camera, terrain bins, moving traffic rows/matrices,
street states and material vectors. Same-clock old candidate is revoked;
foreign/retired run cannot observe; unsupported-look interval advances the
actual source clock on both owners without either join; first post-Recover
pose reset is consumed even when dropped, with identical later view.
Original physical feedback, owner/lease and material clock remain equal.
This is a count of avoided actual CPU selections and composed joins, **not**
an iPhone FPS, GPU time or millisecond speedup claim.

Use the existing host source fixture command above with
`--observe-negative-controls` (optionally `--jobs 2`). The two focused
compiled negative controls deliberately perform the expensive join on busy
intervals and skip the genuine source clock; both must fail. Full generated
Stage SHA-256
`eaa040b83a096595ab5278eb92504371cf828f4e0a926cf36e2f246b7d6d8d60`.
The prior full Stage lifecycle and portable GPU timing regressions pass on
this exact disposable overlay; tracked Stage, app and production gate are
unchanged. Actual phone/Apple SDK qualification remains separate.
