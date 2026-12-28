# Inactive City grounded-practice stage contract

This is an isolated **developer lab**, not a shipping mode. The production
Canyon Practice and web/WKWebView targets, Xcode project definitions, actions,
Pages and IPA downloads are unchanged. Only the exact four scoped Helios
Orbital City tiles `170,171,188,189` (City v4, original source
`9c9b6057e748332cb172de3b7a96a4158debb9c6`) are currently supported.

## Source and ownership

The source composition starts from the reviewed stage
`c94a2cb67cb54f9b38466fac56eca0e5f9c08927`, itself qualified on the original
x13 world tree `8d275fff936bf04c5b5a9af24267c6edd83d18d6` and authored
visual composite `a911b504afdf0429231dfba1cc58f4c2cea4d549`. The current
local composition replaces only the exact separately reviewed owner
subtrees, not any shared application or world logic:

* x15 native same-owner tower wall session from remote
  `12b3e1cf9b3b1c668ecad4d4f75c4ec5a4f54a11` (entire tree identical to
  local `fa61de1d5c097b06690bda09ed12a6b150b18768`), world subtree
  `a1b1a2ff70e21743ebb649d39f88ba7f17e40f3b`;
* sealed authenticated texture receipt from remote
  `34de48bcce832a4fda3cd0c34dcb4953813c5bc3` (stock terrain Metal subtree
  `479339f7fc5a4c419a615ab7c3063e7adf3d013c`).

The next stage-only composition starts at reviewed remote wall/seal stage
`6167c3adc5a2587ce3f793d1a168568dc61cc7b2`, restores only the five new
separately reviewed vehicle-pose owner paths from
`b7427c556d0ce703f26f96a9a24209382e096d2b` (vehicle-pose subtree
`d07ea56967a475ca1c22a654fc904ae8389c7340`). The native source at remote
`0e528bfd6d65342f36ddedb84172b92fd0092a71` (tree
`661c6c1794ba8c4e57552836449893f2606e1d98`) is identical to that reviewed
pose stage. This draw-stage composition restores only the seven new
vehicle-draw owner paths from remote
`18ce5033216a6fd09890d58b4c6ebb2307061b5f` (subtree
`a43e84e5ba9ddff6e54670993e81f72eaf601d90`). No changes to existing
`NativeRendererMath.swift`, physical or other visual owner code are copied.

The stage owns **only** files in this directory. The native session,
controls, tyres, suspension, motion, contact, original assets, visual replay,
and composite Metal owners are reused, not copied. The normal stage
remains the original `.platform/.refuseBroadPhase` no-wall lane; the
positive tower-face response is explicitly host-only, gated by the named
`.qualifiedTowerFaces` policy plus canonical Node24/Linux x86_64 reference
trig. It is not enabled on a physical iPhone, the Apple SDK or by ordinary
stage initialization.

Before opening a stage, exact SHA-256 pins check the previously reviewed
world archive, placement witness, Palm catalog, and terrain manifest bytes.
The existing authenticated Palm payload loader and terrain decoder
check the actual original geometry/shader bytes. No external data source,
JS, recorded source state, source pose injection, or browser is involved in
runtime. The explicit test-only compile gate permits independent source
travel starts and the named JS/V8 Linux-x64 trig profile; the normal
CryptoKit initializer starts only at the registered orbital spawn and
uses `.platform` with the original no-wall policy.

The x13 session privately owns its qualified height-window/cache; the
existing frame binder accepts only its own world lease. To avoid a shared
file rewrite or opening an unqualified seam, this inactive stage admits the
same exact four tiles from the **same authenticated immutable archive** to
a separate read-only presentation cache. There is one physics owner, no
second contact/hit state or visual mutation of the physics window. The actual host-only
qualified tower contact belongs to that same native feedback owner,
not to the presentation cache. There is no dynamic admission/replacement, and a disclosed duplicate 26,896-byte
resident decoded height payload (53,792 bytes combined). The stage retires
both windows. Archive storage, retained caller frames, source textures,
GPU memory and total process RAM are not included in this number.

## Lifecycle and clock

* Opening is genuinely paused at a fresh native session. An explicit Resume
  creates a new opaque process-local run token; controls start neutral. Raw
  normalized steering, throttle, brake, handbrake and nitro are delivered
  directly to the x13 session through its existing `PassAssistCommand`.
  No fake pedal/force filtering; simultaneous-pedal semantics remain in
  the native source owner. Malformed commands freeze/clear the run rather
  than leave a held accelerator active.
* App/timer caller supplies **elapsed seconds from its monotonic clock** under the current
  token. The existing `TickClock` uses exact 120 Hz remainder math, no
  variable-dt physics. At most eight 120 Hz steps (66.67 ms) are admitted
  per callback; a larger, negative or nonfinite gap pauses and discards all
  uncommitted time. There is no catch-up while backgrounded/paused.
* Each independently validated step commits in the original x13 owner;
  readout is its immutable entire snapshot, not the clock's speculative
  tick count. If a batch reaches an unsupported wall, street prop, ridge,
  flight, line lock or missing tile, report the actual last committed
  snapshot and exact count of committed/discarded due ticks. Stop with a
  structured refusal; no partial unsupported operation, invented response,
  fallback pose or timer-driven automatic resume. The explicit x15 host
  policy admits only the qualified single tower-face contacts and reports
  actual ordered serials for other wall collider/rounded/multiple/tip
  refusals. Ordinary no-wall scope still refuses the original broad phase.
* Pause, focus loss, refused state, invalid time/input, explicit restart
  and retirement invalidate prior run tokens and fractional remainder.
  Late old timer/input/stop callbacks cannot touch the new owner. Resume
  is only an explicit transition from paused. Recovery from real collision,
  flight or other unsupported state is **refused**; distinct explicit
  Restart from paused/refused creates a fresh real orbital native owner
  with the same explicit wall policy and reset hit/patch history.
  No arbitrary reset/checkpoint position, migration, online/guest handling,
  alternate car/preset, Adrenaline, ridge or loose terrain is implied.
* Retired stages refuse input, callbacks, frames and resume. The private
  fixed-sector offscreen draw adapter now separates command submission from
  actual completion and bounds in-flight work to one command. The future
  actual app still owns a timer per current run, ordered presentation,
  attachment lifetime, view lifecycle and drain across stage replacement;
  synchronous render admission is not a GPU fence.

## Visual handoff

The only frame input is the actual committed native snapshot: body x/z,
altitude and absolute yaw/azimuth for the pose, exact committed tick and
native accumulated time. Real street/Palm object hits remain unsupported
and refused, so the visual sample has an empty hit receipt. An explicitly
qualified host static tower-face hit is already represented by that same
committed snapshot's wall strike/history, corrected pose and selected
ground/wheel patch. It is not a Palm hit, does not resample the selected
floor and never invents a visual hit/respawn/fall. An immutable stage receipt is valid only for
its exact process-local frame epoch and complete readout. Pause/resume,
refusal, explicit restart, new committed ticks or retirement invalidate
old plans before material/view inspection. Caller cannot obtain the
underlying replay, change world authority or inject pose/time.

The existing verified replay and composite gate check actual Palm and
terrain resource identities again, same immutable world, same source
geometry, nearest original periodic placement and same depth-pass draw
plan. The stage uses the existing **fixed 240 m overhead reference
framing** with all 12 authored Palm rows (or explicit all-culled control).
This does not estimate projected size or implement an interactive City
camera. The material admission accepts the existing clear reference
uniform, rejects wet/storm input on the clear physics lane, and does not
claim a live atmosphere/time owner. No fake water, buildings, car proxy,
lighting or whole City quality claim. The conditional actual GPU adapter
now uses one private stock terrain/Palm pair and original ZXC car owner
through the new combined gate described below. It accepts a texture-folder
URL, not a memberwise texture struct; the actual pinned five source texture
byte buffers pass the existing SHA-256 loader inside stage admission before
allocating a Metal owner. The sealed texture owner additionally validates
complete ordered descriptors and actual byte lengths against the pinned
pack once, without per-frame hashing. No escapable replay/plan or renderer
owner. A synchronous consumer cannot reenter step, input, pause, restart or
retire. View/attachment lifecycle, scheduling, touch binding, rotation/focus
and drawable presentation remain the future app integrator's job.


## Explicit reduced-motion vehicle sample (no app draw)

A private `CityVehiclePoseBinding` belongs to the stage's **actual same**
`CityVehicleSession` and physical patch lease, not an external snapshot
or another simulated player. It is installed only on the already
source-qualified original no-wall policy, regardless of whether a host
tower-mode sample would happen to be before a collision. The positive
x15 host tower session remains a scenery/readout qualification only;
no unqualified contacted car pose is rendered. The stock reduced-motion
source oracle does not qualify the original normal-motion mount,
camera eye/aim/boom/projection, cinematic, flight, or contacted-tower
presentation.

The caller first captures the immutable current scenery frame with
`frame(reducedMotion:true)`, then explicitly calls
`sampleVehiclePose(frame,displaySeconds:resetView:)`. The actual owner
samples current committed simulation time and axle/wheel/rack/spring
state; display time is the original source presentation delta (0...100ms,
exact zero while paused). The caller may deliberately reselect the
reduced stock Chase view with `resetView`; this resets only source visual
phase, never physics. Merely capturing scenery, reading a receipt,
re-encoding or attempting another draw does not sample the pose. A
new explicit source presentation sample on the same physics tick can
invalidate a prior pose generation even if the native frame epoch and
clock did not advance.

`CityStageVehicleFrame` couples that real binding sample to the exact
immutable stage epoch and readout. `withAcceptedVehicleComposite`
rechecks **both** the existing authenticated scenery/replay lease and
the real current vehicle-pose generation/physical owner; rejects old,
foreign, retired or refused samples before material or view inspection;
and supplies the real accepted scene and immutable pose values to a
single synchronous read-only consumer. No actor, binding, simulation
mutation or usable rendering command escapes. Nested sampling/physics,
pause/restart/retire are refused by the existing stage admission guard.

Every stage epoch change explicitly invalidates the vehicle binding's
frame (including pause/resume with no committed tick), preserving
the last actual visual axle and bearing phase. A fresh paused redraw
at zero display time is valid, never the old running receipt. Refusal
allows scenery evidence only. Explicit Restart retires the old pose
owner and constructs a fresh actual orbital owner/lease with no old
visual phase; retirement refuses all later visual admission. If the
visual generation becomes unavailable, fail closed for visualization
only, never step/pause or restore physics on its behalf.

The actual model receipt includes native body/optics spring transform,
the distinct four wheel shaft/rack/spin transforms and source reduced
Chase direction/bearing/vertical base. Neutral authored asset ranges
are those independently verified in the pose owner (body 0..<45,948,
front wheel ranges 45,948..<48,660..<51,372, distinct rear ranges
51,372..<54,084..<56,796, optics 0..<4,392). The existing renderer's
contiguous neutral rear path is **not** authorized to fake two moving
rear wheels. The separately authored native draw owner now supplies those
exact four ranges; the stage has a single fixed-sector command path below.
All interactive camera parameters and production activation remain pending.

## One stage-owned fixed-sector actual Metal pass (not shipping)

`withAcceptedVehicleDraw` is a synchronous immutable inspection gate: stage
epoch/replay first, exact **real current pose generation** second, then both
original owner plans. It admits only the fixed `sectorOverhead` view and
requires exact equality of the actual scene and car clip matrix, viewport,
terrain eye and Palm eye. The car's 5 opaque ranges and contiguous optical
range use its independently checked actual model matrices. The read-only
receipt grants no later command or owner authority. The outer stage guard
spans each sequential owner operation; the actual pose reader is closed
before another call into that owner, avoiding nested acquisition or a
synthetic parallel pose authority.

`installVehicleMetal` creates one private `NativeCityCompositeMetal` and
one actual `NativeCityVehicleDraw` only after a currently admitted combined
frame. It requires the caller's trusted existing shader libraries on the
same device and the actual sealed terrain textures plus original ZXC
base/sidecar. The old unused stage scene-only GPU factory/encode API is
removed, so callers cannot independently construct another GPU owner from
this stage. A second install while this pose owner is alive is refused.
The retained actual stock resources contain 145,696 bytes of terrain/Palm
geometry plus 1,415,328 bytes of ZXC geometry (four real car buffers, no
second car), **1,561,024 bytes logical geometry total** and 5,430,080 bytes
base terrain textures. These are resource payload counts, not full GPU
allocation residency or process RAM; mipmaps, pipelines, attachment and
command overhead are separate. No per-frame geometry/texture allocation,
resource load/hash or upload occurs; the existing owner API still assembles
small immutable CPU plans/uniforms per admission and each accepted frame
requires a command buffer/encoder. No claim of allocation-free Swift or
measured device FPS.

`submitVehicleMetal` accepts only the caller's actual attachment descriptor,
not an encoder, mutable renderer, raw command or scene callback. The stage
owns its uncommitted command. The existing actual vehicle draw owner
validates single-sample sRGB/depth32 attachments, opens **one** encoder and
runs only the stage's private approved terrain/Palm callback in that exact
encoder, fixed view and depth attachment; all opaque scene draws precede
the original car opaque and original premultiplied optical draw. No extra
clear, second pass or independent physics. The view and exact source scene/
car receipts are validated, then the real current pose and stage epoch are
rechecked before the stage commits synchronously. A throw or stale
invalidation discards the private uncommitted command, even if it already
contains scenery; the caller can never commit that partial work. Completion
reports only immutable submission UUID, tick and actual Metal completed
status, with no simulation or pose feedback. The stage never presents a
drawable. A new accepted frame while one command is in flight is refused
as `gpuBusy`, rather than building up hidden GPU backlog.

Pause, same-tick redraw and resume reuse the installed pair without changing
geometry. Explicit Restart releases its old pose-owned pair; an old
in-flight command may finish on the actual original timeline, but a fresh
pair cannot allocate until that command drains. Retirement refuses all
new work. Old/foreign/stale/tower/refused/normal-motion scopes cannot draw
or allocate. Actual accepted paused draws have zero presentation dt.
No Apple GPU, full City camera, live landmark rendering, physical phone,
app activation or release result is inferred from host proof.

## Test entrypoints

```sh
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --host
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --negative-controls
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --pose-negative-controls
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --draw-negative-controls
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --ios-sdk
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --metal
```

With the repository's existing Node 24.24/V8 source oracle dependencies
and Swift 5 language mode, the canonical Linux x86_64 host gate regenerates
the untouched original x13 and separate explicit x15 tower source tapes,
exact terrain/stock material, original Palm placement witness and
original reduced-motion vehicle pose/neutral asset oracle. It runs
the actual complete native session oracle in both default and tower
modes and the separate actual pose owner gate on this same composition
before the stage acceptance test. The stage
feeds **only actual raw commands** from these trajectories and independently
checks full snapshots against a separately stepped x13 native owner plus
original source pose and clock. Real composite plans are consumed through
stage epoch/resource checks at chosen committed frames. It also checks
partial batch refusal at the genuine lamp contact, fractional interruption,
batch time, stale lease and input, neutral resume, legitimate new orbital
start, cross-owner stale visual admission, culling without physical changes,
explicit unsupported modes and authentic source byte rejection, including
a real same-length changed texture and shortened source buffer from an isolated
temporary copy. The independent stock material owner gate additionally
rejects arbitrary constructor/forged/reordered certificates.

Canonical host evidence from this composition:
- Original default stage: 2,437 actual source ticks, 88,236 strict pose
  comparisons, five genuine refusals, 55 real authenticated composite
  frames. All original lifecycle and partial lamp refusal controls remain.
- Explicit tower stage: 3,484 actual source ticks, 125,964 strict pose
  comparisons, full independent committed snapshot equality; 848 source
  wall projections, seven counted hits, 233 decay ticks, 125 same-tick
  wall+curb **accepted composite frames** with original selected floor
  retained (125 genuine selected/corrected floor differences). 149
  accepted composite frames, eight source refusal boundaries. No new
  visual physics feedback, motion or scene owner.
- Full independent native session owner: x13 235,031 source comparisons
  and 10,497 contact probes; x15 367,155 comparisons, same exact 3,484
  source ticks. Texture owner: 69 source probes, 13 refusal controls,
  private constructor compile-time negative and 1,000 reuse admissions
  with no extra hash. This is host-only, not production GPU or iPhone proof.

The vehicle stage compares all 902 actual original no-wall pose
samples across 2,437 raw native ticks, including 145 same-tick redraws,
5,412 original model matrices, 6,314 scalar values and all 2,376 actual
source indexed wheel corners, against the independently generated
Three/source oracle. The neutral geometry oracle separately compares
61,188 existing original indexed corner positions. Combined stage
scenery/vehicle readbacks do not change the actual native snapshot.
In-app lifecycle is not yet a physical-device test.

The optional mutation gate also rejects silently dropping the explicit
tower policy and offsetting a real post-contact committed pose during
visual handoff, alongside the original stale-input/frame, source-pin,
long-gap and heading controls. The new targeted pose mutation mode also
compiles independent dropped display-time, lost visual-history, stale
same-tick pose-generation, unsupported normal-motion and tower vehicle
admission mutations; none can be counted as a valid source sample.

The new actual draw host test independently runs the existing untouched
source draw oracle against this composition, then verifies each 902 exact
stage source draw plans (5,412 original part matrices, original exact
index ranges and independent fixed-sector view), including same-tick
invalidations and no nested lifecycle or source-material admission. Its
new compiled negative controls route the vehicle to the wrong real
reference view and bypass pre-material pose-generation admission; both
must fail their corresponding stage assertions.

The optional Apple SDK mode compiles the actual stage plus its explicit
Metal adapter and all actual native source dependency files, including
the x15 wall kernel, sealed terrain owner, actual vehicle pose/draw owners,
existing `NativeRendererMath.swift` rack dependency and original material
resource/Metal ABI. It separately compiles the three existing actual
terrain, Palm and car shader sources for iPhoneOS. The distinct `--metal`
mode requires a real Apple Metal device and runs the normal `.platform`
no-wall stage, actual GPU color/depth readback, repeat same-owner draw,
scene-only negative control against the exact same installed owners,
forced real pose invalidation after actual scenery encoding (unchanged
both old target bytes, no completion), bad attachment, 90 actual native
steps, deterministic one-in-flight queue block and fresh explicit restart.
These controls compile only in the special test build. There is no CPU GPU
substitute. The real `--ios-sdk` and `--metal` gates cannot be executed
on Linux; actual Apple qualification is separately required. The ordinary Apple path
remains no-wall; these tests never qualify tower response outside
its canonical Linux host cohort. It is not a simulator test or a real
device/graphics throughput measurement. It does not activate
an Xcode target, package a release, or infer device readiness. The next
integration must establish actual interactive touch→native tick→car
transform/camera→Metal submission/completion on iOS, app ownership/drain,
supported landmarks/art, correct HUD/readouts and actual phone pacing,
thermal/storage/device qualification, with unsupported branches explicitly
refused. Do not mark the current fixed-sector lab as a complete native City
or production IPA.
