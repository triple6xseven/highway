# City native same-owner local Recover — X24

Restricted developer-only native game simulation, **not an app/UI
activation** or an arbitrary travel/warp API. Pinned original source
9c9b6057e748332cb172de3b7a96a4158debb9c6,
src tree b6ee798ba74c022ec92094864d083bbe56fb7cd1.
Specifically the original local City.recoveryPoint, City.travel in
city/drive.js, the local explicit destination branch of goSpot and the
game-state grant player.invulnerable=2 in main.js recoverCity.
The test exercises the actual original City methods and this exact
source UI game-state line; it does not simulate a browser click or
claim to port the surrounding UI.

## Existing authority, no fresh simulation replacement

X23's read-only checkpoint/safe-point selection is still read-only by
default. A new, separate CitySessionRecoverPolicy.qualifiedLocalStock
requires the existing qualified checkpoint, GreenStart, traffic,
tower-wall and local street owners, exact sealed six-tile archive,
stock ZXC31/Sport/clear, and named canonical reference profile. This
does not authorize new tiles, ramps, ridge, unsupported contact
shapes, prototype, online/peer travel, active events/daily/arena,
arbitrary restored history or app activation.

Only session.recover(receipt,lease:) on the **same current** session
can perform the transition, with its actual authenticated current
source-safe selection. That receipt retains lease/tick/clock/current
window revision/pause epoch identity. Foreign, paused, disabled,
previous-tick, replaced/re-entered-window and previously consumed
receipts cannot apply. Missing competitive source target/sample
remains a refusal, never substitute another spawn. The source travel
target is wrapped as the original; signed zero remains intact.

The existing motion/support/contact/cache owner stages an opaque
wheel/floor recovery transaction. It rechecks the exact actual
floorAt(x,z,elevation(x,z)), selected terrain and original
insideSolid margin2.5/road safety of the authenticated target. X23
already proves all five expanded source ground-ramp stop bounds are
outside this six-tile physical domain. No approximation, skip of
unknown terrain or new contact owner. The preparation retains old
wheel patch words and current time and calculates source
WheelContact.clear() (ready=false, quiet=0). At a running clock,
the target's actual selected floor is rebound at that same time and
center; at constructor time no preceding patch tick is invented.

All reset values and the actual target/floor/history/GreenStart-warp
successor are prepared before the one wheel-owner commit. Commit
requires the same live lease, window and wheel patch revision.
It advances the wheel patch revision, so any old proposal expires.
Only then publish one session snapshot and a new receipt epoch; no
potentially throwing operation after the write. No replacement
session, new physics step, catch-up, clock/odometer rewind or
additional residency. An explicit fresh current receipt can select
another original Recover even at the same clock, while reusing the
old consumed receipt fails. The application scheduler, camera, input
UI and save state are not changed here.

## Exact source reset versus retained state

In the existing qualified local simulation state contract:

* **Preserve** fixed-step time/tick, cumulative p.s, tank and empty
  independently, cumulative game wall hits, stale hitArm/hitSide,
  original traffic clock/serial/reward/destroyed/hide/last/parked/FIFO/
  analytic window cache, full street ledger/active/queue/audio/clock,
  and complete original GreenStart history (including old warp,
  stop, arm, timestamp and cooldown). Do not reconstruct these from a
  fresh game.
* The original travel resets actual physical target pose, velocity,
  slip/yaw-rate, filtered inputs/rack/nitro, reverse/backTimer,
  transmission (gear1/rpm900, shift/torque/turbo etc zero), tyre and
  spring/dynamic channels, local road pulse/kerb lift, force readouts
  and impact/scrape/bump. Source unbanked ground grade/bank/airPitch
  are zero on this admitted terrain. If no tick has occurred the
  pre-existing absent force witness remains absent; at a running clock
  source dynamics/forces are explicitly zero. No new wall/street
  contact effect is emitted by the travel itself.
* Source City.travel clears **only traffic combo and until**, leaving
  the serial and reward etc. Source player closePasses separately
  resets to 0; therefore the prior no-warp equality
  closePasses==traffic.serial is NOT true after travel. The old gate
  still checks that original equality; the new gate checks actual
  source player and traffic counters independently on every row.
* Source increments the live warp identity exactly once. The existing
  GreenStart kernel is an immutable value; its live identity advances,
  without resetting the retained original GreenStart history. The
  next original tryAt sees that changed warp. Actual checkpoint is
  reseeded at the target with **current** cumulative odometer, not the
  older saved point's s. Source receipts bound to the old state expire.
* Actual source recoverCity gives invulnerable=2, with source
  per-120Hz decay and original contact response. Only the new
  explicitly opted-in Recover wall kernel may accept up to 2; old
  wall-only scope still rejects anything above .42 and never
  fabricates extra protection. Source protection suppresses counted
  wall hit and close-pass reward, not wall geometry or all traffic
  impact response.

## Reproduce

From repository root, actual pinned original JS archive available,
Node 24.24/V8 on Linux x64 and optimized Swift:

```sh
bash native/ios/city-lab/world/vehicle-recover-transition/tests/verify-city-recover.sh
bash native/ios/city-lab/world/vehicle-recover-transition/tests/verify-city-recover-mutations.sh
```

The first selects the existing feedback gate's new --recover mode.
The second compiles an untouched copy plus intentionally faulty
optimized variants; every faulty source copy must compile and fail a
semantic assertion. Its same untouched executable also runs all seven
historical source gates. The three older mutation wrappers change only
an explicit compile-source include; all original mutation target
strings still match exactly with their previous edits unchanged.

## Actual source receipts

Only the original raw controls enter native feedback. The original JS
City receives those controls; actual source recoveryPoint() and
City.travel are executed at the marked unchanged source clocks,
then actual local recoverCity invulnerability grant. An observed
original twin checks source stage order, selection/target and every
reset/preserved state. Native uses **its own** current source-safe
receipt from its real closed-loop pose, not the JS selected coordinates
or intermediate state as inputs.

* Real Orbital default raw path to480: cached point at z101.668376...
  with saved s25.3316 while current s43.269689...; Recover resets
  actual center, retains time3.9999999999999885/current odometer,
  reseeds checkpoint with current s. Continued 300 actual raw ticks.
* At actual source clean pass198: tank .9419191919191935,
  serial1/player closePasses1/combo1/until8.149999999999997/reward14.
  Source Recover sets player closePasses0, combo/until0, keeps fuel,
  serial1, reward14, actual cooldowns/cache. Subsequent 300 genuine
  raw ticks compare counters independently.
* Actual moving truck209 at285: previously retained real wheel patch
  bits [0,0,1031621062,1039373085], kerb lift .04519271937353913,
  one local street knock and one NPC explosion. Source target
  (-120,104.93995305990659,0). Recovery retains **all four raw bits**
  and actual street/NPC state, clears ready/quiet/kerb, rebinds target
  source ground, then 300 subsequent raw ticks.
* Actual west reversing driver at1325, three prior moving NPC hits,
  target cached (-120.2420222983331,113.30300960352938), source
  Recover clears reverse but retains actual FIFO/hide/cache/history.
  Actual fourth NPC impact at1401 still occurs while invulnerable>0.
* Original pass-wall source at510: counted wall hit1, impact>0,
  hitArm2.25/side1, three street events and old pass serial1.
  Actual source travel preserves hit count/arm/side/street/traffic,
  resets impact and bump, grants invulnerable2; subsequent source
  300 ticks retain the stale hit readouts.
* Original X22 GreenStart reward950 and current cooldown11.416666...
  remain across actual source Recover and next 300 ticks. Separate
  genuine fresh source travel (96,120,-π/2) then 1,458 idle ticks
  and the original crossing launch recipe. At2380 armed source stop120,
  warp1, cached target (23.563325012298048,119.07159377603118).
  Source Recover leaves old arm/warp history unchanged but live
  warps2. Actual next 2381 resets arm, sets fresh at19.841666666666182
  and warp2; original green2408 now yields **no** reward. This
  discriminates not advancing the actual live kernel warp.
* Original default raw gas+nitro to396: tank0 and empty=true;
  Recover preserves both and the next actual raw inputs rearm only
  through normal source nitro recharge.
* Genuine safe original travel start (-7.5,156.3236531522125,-π/2),
  actual t0 Recover, raw gas. First source tower477 projection147
  with invulnerability .7750000000000044, hits0; 48 real protected
  projections. Same actual start/action but wait241 raw idle ticks
  then gas: source protection has expired (exact decay to0), first
  same tower collision388 counts hit1 and grants ordinary .42. These
  are source geometry/contact witnesses, not a fabricated wall.
* Two distinct actual t0 source recoveries at default Orbital:
  warp0→1→2 while ticks/time/s remain zero; only a newly acquired
  receipt can invoke the second source transition. Actual source
  mirrored tie recovery also applies the original negative-zero
  target and preserves its sign in reseeded checkpoint.

The original unsafe stored checkpoint selection and original missing
center/gradient cases remain fail-closed. Actual recoveryPoint
samples (from X23) are checked after real native ticks; no unknown
candidate is skipped. Duplicate/foreign/stale/paused/retired and
read-only owner actions do not mutate physics/history. Before actual
Orbital recovery, deliberately evict target/current terrain, reject
old receipt, restore physical window, reject old revision again,
obtain a current native receipt and complete the original source
recovery. An independent direct physical owner test rejects duplicate
recovery preparation and previous wheel preparation after revision
advance, unsafe source target and missing target geometry. It does
not drive the live session or add a runtime owner.

The original traffic/protection/GreenStart/StreetState/contact
unsupported branches retain explicit refusals. No actual source
general-purpose teleport, persistence import, network/peer clearance,
active event/daily/arena, ridge, flight or production app interaction
is asserted.

## Measured host evidence

First optimized Swift 6.1.3, -O -swift-version 5, Linux x64 canonical
Node24/V8 gate (before adding the already-qualified mirrored source
point actual application check):

* 9,626 independent actual raw ticks and 12 real source Recover
  transitions; 12 duplicate, 2 foreign, 4 stale and 1 paused receipt
  refusals; 16 actual missing selections refused twice, four unrelated
  original unsupported branches twice.
* 1,008,948 physical comparisons, 986,904 exact. Maximum pose
  3.55e−15, floor 0, controls 2.18e−11, tyres 9.09e−13, force
  1.82e−12, wall 0, traffic 0. No existing tolerance changes.
  23,239/23,239 traffic numeric checks and 6,177,213 per-entity
  cooldown/hide words exact; actual patch/clock/history/warp including
  transitions source-exact.
* Host step p50/p95 .005909/.012439 ms (n=9,626), same-owner Recover
  commit .031938/.069094 ms (n=12). Host sample only, not mobile
  frame timing or thermal data.

Final exact-source untouched optimized mutation-gate executable (with
the real mirror application) also passed:

* 9,686 raw native/source ticks, 13 actual Recover transitions,
  13 duplicate refusals, 2 foreign/4 stale/1 paused, 16 unavailable
  original selection refusals twice, four unrelated source boundaries
  twice. Actual signed-negative-zero target survives both pose and
  reseeded checkpoint. All 48 real protected tower projections and
  actual hit after source expiry, nonzero raw patch reset, empty fuel,
  NPC contact during protection and armed GreenStart warp revalidation
  retained.
* 1,015,455 source physical comparisons, 993,411 exact; same maxima
  as above, all 23,359 traffic numeric comparisons and 6,217,470
  per-entity ledger words exact. Host p50/p95 step .005699/.009855 ms
  (n=9,686), same-owner Recover commit .016405/.032419 ms (n=13);
  separate host sample, not mobile performance.
* Same exact untouched executable passes all seven earlier modes:
  default (2,437 ticks plus 10,497 footprint probes), tower (3,484),
  street (8,662), west (4,840 plus 6,091 floor/curb probes), traffic
  (4,761, all 14,352 traffic numeric comparisons exact), GreenStart
  (6,484 plus direct witnesses) and checkpoint (6,979 plus 145
  original recoveryPoint witness selections/16 safe refusals).
  X23 read-only Recover policy remains read-only. The older semantic
  mutation edits are preserved; their prior separate suites are not
  counted as new X24 mutation results.
* Separate actual whole Swift module typecheck rejects forging a
  current CityRecoveryReceipt and CityWheelRecoveryPreparation due
  fileprivate initializers. The internal arbitrary-warp constructor
  is not callable from another file (the existing initial warp
  profile gate remains 0/1). These are compile-time authority checks,
  not counted as semantic mutant detection.

The source X23/X22/X21 tapes remain byte-for-byte identical:
0ac0717f424436df45a665bc222abc344006f06dce5adf670cb6a95273911fae,
2f5508920ee9e3e1a3a7c97731d33b2c0a264b03579e361eac7bb97ae1d0d5c0,
89a5a27000d55ed32570e2de880e89102016fcc0bee93dcafdc796aa472d81d0.
Apple qualification requires the new
vehicle-recover-transition/CityRecoverTransition.swift plus exact
current existing owners and the named canonical source tape. No
physical iPhone or Apple gate is claimed here.

All 18 independently compiled optimized semantic mutants fail on this
exact source (not compiler failures). They cover fuel refill/empty rearm,
odometer rewind, clock reset, retained Float32 patch words, target floor
binding, traffic ledger/combo expiry/player readout, street and GreenStart
history, stale GreenStart warp, protection grant and legacy protection
bound, stale hit-arm history, consuming a receipt twice, stale authority,
and normalizing the actual applied negative-zero source target. The last
two fail on the original old-tick receipt and mirrored source recovery
respectively. The full reproduction is the mutation wrapper in this
folder; all eight uninterrupted baseline modes are checked first.
