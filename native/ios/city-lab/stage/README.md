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
* Retired stages refuse input, callbacks, frames and resume. Native
  renderer completion/drain still belongs to the future actual app, which owns one timer per current run;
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
claim a live atmosphere/time owner. No fake water, buildings, car rendering,
lighting or whole City quality claim. The conditional standalone Metal
adapter allocates/encodes only the exact current stage/replay plan through
the existing original Metal compositor. It accepts a texture-folder URL,
not a memberwise texture struct; the actual pinned five source texture
byte buffers must pass the existing SHA-256 loader inside stage admission
before allocating any Metal owner. The sealed texture owner additionally
validates complete ordered descriptors and actual byte lengths against
the pinned pack once, without per-frame hashing; callers cannot mint a
new certificate from arbitrary buffers. It never exposes an escapable
replay/plan owner. A synchronous consumer cannot reenter step, input,
pause, restart or retire. Actual command-buffer completion, attachment
lifetime, scheduling, touch binding, rotation/focus and drain remain the
app integrator's job.

## Test entrypoints

```sh
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --host
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --negative-controls
bash native/ios/city-lab/stage/tests/verify-city-stage.sh --ios-sdk
```

With the repository's existing Node 24.24/V8 source oracle dependencies
and Swift 5 language mode, the canonical Linux x86_64 host gate regenerates
the untouched original x13 and separate explicit x15 tower source tapes,
exact terrain/stock material and original Palm placement witness. It runs
the actual complete native session oracle in both default and tower modes
on this same composition before the stage acceptance test. The stage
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

The optional mutation gate also rejects silently dropping the explicit
tower policy and offsetting a real post-contact committed pose during
visual handoff, alongside the original stale-input/frame, source-pin,
long-gap and heading controls.

The optional Apple SDK mode compiles the actual stage plus its explicit
Metal adapter and all actual native source dependency files, including
the x15 wall kernel and sealed terrain owner. The ordinary Apple path
remains no-wall; this typecheck never qualifies tower response outside
its canonical Linux host cohort. It is not a simulator test or a real
device/graphics throughput measurement. It does not activate
an Xcode target, package a release, or infer device readiness. The next
integration must establish actual interactive touch→native tick→car
transform/camera→Metal submission/completion on iOS, app ownership/drain,
supported landmarks/art, correct HUD/readouts and actual phone pacing,
thermal/storage/device qualification, with unsupported branches explicitly
refused. Do not mark the current fixed-sector lab as a complete native City
or production IPA.
