# X30 prospective City source-frame admission

The expensive but indispensable integration question is **one physical owner,
one camera, one clock, one accepted appearance**, not merely individually valid
resource files. This is a new isolated source-composition owner. It does not
install or modify CityPracticeStage, the X29 real developer Recover adapter,
its frame events, a shipping renderer, an app target, an IPA or Ashley's code.

The existing developer Recover adapter intentionally keeps its real
`CityVehicleSession` private and exposes no advanced drawable or traffic/street
binding capability. Opening an unrelated second session alongside it would
not prove a same-owner drawable. The tests here instead construct exactly one
independent real source-qualified native `CityVehicleSession` from the sealed
six-tile advanced physical archive and registry. Both traffic and street
bindings borrow that **same** private source owner. No source state, positions
or damage history are imported as native physics inputs. This is an isolated
development integration boundary; a future approved stage integration must
construct these bindings from its own actual session, not reuse this private
source session beside the installed stage.

## Ownership and packet API

`CityLogicalFrameAdmission<Look>` owns an explicit private source run,
selection epoch and one latest one-shot camera request; no timer, second
render loop or simulation policy is introduced. Its isolated methods
`resume/pause/step/admit/recoveryPoint/recover/retire` forward to the existing
actual native session. Only an accepted operation cuts the previous
capability. For example, a refused Recover leaves its current packet in
place, whereas a committed same-clock Recover always invalidates it. A
same-tick pause→resume, window A→B→A, camera A→B→A, or look A→B→A cannot be
mistaken for the previous authority. The physical clock, owner and existing
lease survive a real Recover.

- Constructor takes independently sealed `legacy`, `advanced`,
  `resource` and the **same** `CityTerrainVisualSelectionCache` used by the
  future terrain renderer. Actual look behaviour is provided by the
  authoritative `capture` and `accepts` callbacks.
- `camera(run:)` mints an owner/epoch/sequence-bound request.
- `resolve(_:input:eco:reduced:quiet:)` derives the terrain selector, moving
  traffic query and street eye/reach from one numeric view and one committed
  native snapshot. Wrong origin/time, malformed input, missing cache or
  source refusal issues **no** packet. Old camera responses are inert.
- Its `Frame` has the exact X28 terrain receipt, exact X30 full-context
  moving-traffic frame, actual X27 street binding receipt, one immutable
  snapshot, exact look snapshot and view options. `current(frame)` checks
  all the owners, plus source state and actual generation, not just
  frame number, pose, or matching bytes.
- `withAcceptedTraffic` and `withAcceptedStreet` are prepare-only scopes
  with pre/post checks. Tests prove that replacing the traffic frame at
  the same tick inside preparation rejects the **whole** packet, and
  attempting reentrant physics mutation is refused. No independently
  acquired old scene can be re-labelled or passed as this packet.

A packet is strictly **scoped source CPU candidate evidence**. X29's exact
original full periodic ground context and X30's complete source moving
traffic poses may cover the far field; the street receipt intentionally
covers only 140 authored props in the four verified visual tiles
(170/171/188/189). The original actual street draw also visits other
districts. The packet does not contain their art or claim it. If even the
current physical center is outside its qualified street scope, all
admission is refused; ground and traffic are not released as a substitute
for a whole packet. Street receipt candidates still need original traversal,
per-batch culling, authored mesh and shader checks. The moving traffic
receipt does not cover parked mesh, burst chips, or another vehicle owner.
All render layers still need actual draw/resource/material/encoder/target
validation. Check `current` before shared pass and before commit. No
individual logical receipt is permission to display a partial frame.

The old-flight methods exist **only** in the explicitly host-only compile.
They retain the previous immutable packet and its effective look until its
exact test ticket drains, even when the real source Recover retires the
camera and a prepared new appearance becomes effective. They do not model
a GPU command or supply a fake terminal or presented time. The existing
X29 `app/terrain-selection-cut/verify-cut.sh` separately proves the actual
developer stage Recover + event reducer's terminal bookkeeping equations.
Only actual Metal terminal events and their actual retained resources may
service a future installed renderer.

## Original source proof and replay

Exact X29 base `53ede9d1ff2c5b68dea03ac3bb2bceeda78fd3a7`. Original JS
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Reuse the unchanged X27 traffic
visual source oracle (2,309,799 bytes SHA-256
`773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736`).
Its **wide** view uses actual Three r187 overhead camera with 400 m reach.
Unlike trying to compose the earlier only-complete-nonempty 85 m traffic
views with the terrain selector's 292…464 m contract, this is a genuine
same-query observation. The source replays all 2,315 original raw inputs and
three actual original Recover actions, verifies the source state from the
independent traffic oracle, and executes the original terrain and street
draw functions under the exact same camera frustum/eye. For the source-wide
views it uses a controlled 852×393 terrain selection resolution and reduced
street motion; this is not the installed Chase or phone camera.

The 59 source samples contain 8,439 terrain rows, 2,559 moving traffic
transforms, 6,791 drawn rows of verified scoped street IDs. Exactly one
source view center lies outside the four-tile street scope and is refused.
Two fresh source regenerations produce exactly 2,948,821 bytes, SHA-256
`6e003d43ce970f87fef0b0a42cef0b5c6d0131a0b18298bfbed2d6a4ee9dec33`.
For each admitted wide view, compare every terrain bin/patch/owner/origin
word, every actual moving traffic ID/matrix, every scoped original drawn
street matrix/palette/event word, and the unchanged committed source
state. Additional repeated views specifically test stale ownership and
look/window changes; these repetitions aren't new distinct source frames.

The host gate uses the existing actual Ashley selection owner at immutable
`fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f`, appearance subtree
`6bd93c11701b2041c759f6105c1597246fc93d60`, and its own deterministic
test-only resource-store fixture. It never writes Ashley's branch or
requires Ashley code in the production module. Use a one-time read-only
fetch of the two historical objects if the shallow checkout lacks them,
then run the checks offline. No new dependencies are introduced.

```sh
git fetch --depth=1 origin 9c9b6057e748332cb172de3b7a96a4158debb9c6 fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f
c=native/ios/city-lab
q="$c/app/logical-frame-admission"
# Original Node 24.24/V8/Three r187 is required. Existing package only.
# Reuse original X27 source generator; the output path must not exist.
node "$c/world/vehicle-traffic-visual-qualification/generate-visual-oracle.mjs" /tmp/x27-visual.json /exact/node_modules/three
HIGHWAY_NODE_MODULES=/exact/node_modules node "$q/generate-composed-source.mjs" /tmp/x27-visual.json /tmp/x30-source.json
# Existing source-locked asset producers prepare both packages and context.
bash "$q/verify-logical-frame.sh" /tmp/x30-source.json \
  /path/to/CityPracticeAssets /path/to/CityPracticeAdvancedAssetsV1 \
  /path/to/CityTerrainVisualContextV1 --negative-controls
```

The host gate expects the actual X30 full-context traffic authority at
`world/vehicle-traffic-composed-metal/CityTrafficFullContextAuthority.swift`.
For the isolated pre-composition checkout, `FULL_TRAFFIC_SOURCE` may point
to that exact independently owned file in another local worktree, without
copying or editing it. The actual verified source file SHA-256 was
`66176fa2af9eee923a58e9f9facd819dc3b301ac7aab1a2cad5cb5f2cf58a051`.
The actual qualification also checked the pinned 33-file canonical Swift
source manifest byte for byte. `SWIFTC` may select the verified Swift
6.4.4 compiler.

The actual Linux result: 2,315 raw ticks; three source Recover actions;
78 admitted source comparisons including deliberate repeats; 11,199
ordered terrain rows; 3,287 exact moving matrices; 9,103 exact actual
scoped drawn street rows; single west scope refusal; two explicitly
host-only previous-packet retention cases. Further tests compile altered
temporary source variants; compilation failure is not counted as a
negative test. No Apple SDK, real GPU, pixel presentation, release,
phone, FPS or thermal result is inferred from this source gate.
