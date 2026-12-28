# Grounded City tower-face response (authenticated host lab)

**Actual original wall response, not an activated City collision mode.**
x13 already runs independent source-matching grounded City driving and
refuses every static wall candidate before commit. This adds a qualified,
well-defined **single ordinary tower SAT-face, upright non-tipping** cohort
using authenticated real source geometry. It ports the complete original
projection/pressure-centre/normal and tangential impulse, velocity/yaw,
sprung angular rates and hit history for that cohort. Rounded edge pressure
arms, different solid types, subsequent wall contacts, rigid tipping,
flight, ridge and street collision responses are explicitly refused.

Original bundled City v4 commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.
Original `src/city/walls.js::walls/strike`, `src/physics/air-chassis.js::tripContact`,
`src/physics/endwise.js::endStrike` and original `src/city/drive.js::flight`
after-wall readouts and `#stepPhysics` cooldown operations define the seam.
Actual stock ZXC31 geometry and mass/inertia, no new physics coefficients.
Reuse exact pre-existing stock `PassSuspensionData` and `PassSessionData`,
the x8 actual `CityContactOwner.stockWallContact` narrow geometry, original
sealed static serials/initial candidate list from the four Helios tiles,
and the named `PassReferenceTrig` bounded trigonometry. No invented
collider or simplified axis-only recoil, no new dependencies.

## Qualified physical cohort

- One independent host-lab owner of the actual authenticated contact cache.
  All queries must use its current active lease and decoded tile window.
  The caller supplies complete grounded source body and collision-history
  values, not mutable player authority. Actual `floorAt` must agree with
  already settled terrain altitude. No airborne/underside motion, rigid
  roll/end momentum or body recovery. A corrected position may not leave its
  original owner tile in this restricted cohort.
- Original `walls` starts with its actual initial candidate list and tests
  subsequent solids against the corrected body position. Preserve source
  order, authentic initial IDs, and check remaining original candidates
  after the first projection: if two actual contacts would occur, the
  entire candidate refuses rather than silently handling only one.
  A broad-phase positive without a genuine narrow contact is clear. Any
  actual non-tower or rounded-corner contact refuses. Rounded-corner
  pressure levers require a separate source-qualified continuation.
- x8 authenticates actual narrow overlap, face normal/depth and vertical
  hull interval from physical tower trim. For the accepted face, compute
  the exact original four SAT depths in one named reference arithmetic,
  verify actual face/depth against the x8 geometry (roundoff only), and
  preserve source deterministic axis/tie order and pressure interval.
  Project the original normal and compute the real pressure arm, including
  actual corner-vs-face choice and bounded pressure centre. If the car is
  separating (`speed<=0`), perform projection only, no impulse/history
  changes. If arriving, preserve original bounce, off-centre rotational
  mass, normal push, tangential glide/drag and angular inertia/clamps.
- Compute the exact original grounded `endStrike` and `tripContact`
  energy tests on the candidate impulse. Even a small `rotMass` term is
  preserved **if** the original tipping thresholds are not exceeded. Any
  nonzero rigid end/roll momentum initiation would need full body/contact
  simulation and refuses the complete candidate. The original upright
  sprung roll/pitch rate kicks and limits remain as authored.
- The source impact history is explicit: invulnerability `.42`, impact
  and impactSpeed, scrape `.08`, actual hit arm/side, player/game hit
  counters and odometer bump. `speed>2.6` only counts when original
  invulnerability is expired; glancing scrape may update hit presentation
  independently of counted hits. `decayHistory` is the pure original
  pre-motion `.invulnerable`, `.impact`, `.scrape` clock operation; it does
  not alter stale `impactSpeed`, previous bump or hit arm/side. The separate
  post-wall readout is source speed/heading/azimuth/slip/vx, including
  reverse. Original wall response does not itself run WheelContact or
  advance authority/time. Returned values are atomic; same candidate
  after a refusal/re-entry is unchanged.

### Discovered real source numerical failure

Initial strict red on actual tower479, direct source row 5445: original
`dz==depth=4.217068540170201` means an ordinary SAT **face** whose pressure
arm is `-0.5193490003946074` and source impact speed `11.13204327079271`.
Mixing x8's platform-trig depth with newly derived named V8 `dx/dz` can
change their equal bit patterns by one last bit. Comparing these mixed
values made `depth<min(dx,dz)` accidentally treat the same actual wall as
a corner/pinned pressure centre, and the original source comparison failed
with a **1.78227 m/s** world velocity error. The fix is coherent source
axis/depth/pressure arithmetic, not changing the source collision threshold
or loosening the oracle. The native face witness remains authenticated by
x8; disagreements beyond existing tiny source comparison roundoff fail
closed. A compiled mixed-depth mutant reintroduces the actual source red.

Named `.node24LinuxX64` source math remains explicit, not selected by OS;
platform default remains unchanged. V8 scaled finite 2-argument norm uses
same previously qualified source operation (Copyright 2019 V8 project
authors, `core/physics/math/V8-LICENSE.txt`). Native Apple code and actual
Darwin Node may differ in their source evaluation; this gate is canonical
Linux x64 V8, not a Darwin-source or physical-device claim.

## Actual original source gate

```
bash native/ios/city-lab/world/vehicle-wall-response/tests/verify-city-wall-response.sh
```

The oracle archives original pinned JS/JSON without changing source. Direct
probes use actual real `staticRecords`/source `blocks.obstacles`, actual
terrain support and source `bodyWallCandidates`. A source-default original
`walls` invocation is independently checked against sequential original
`walls` invocations on each **authentic original candidate** in order,
including correction of subsequent positions. Projection count is observed
at original source assignments; actual source output and hit history are
always from original functions, not a copied impulse solver. This proves
whether a genuine second contact occurs after correction. The actual
source projection classifies face-vs-rounded; source nonzero rigid rates
classify trip/end refusal. Direct probes supply explicit component body
observations at genuine tower faces, corners, multiple-wall corridor and
other scoped obstacles. They do not claim driving there in a native app.

Four additional real uninterrupted `City.step` traces (with independent
unobserved City twins) expose existing source before-wall and after-wall
writes and actual pre-WheelContact readouts. Real tower477 direction
approaches, holding the car against the wall, braking/reversing/backing up
and returning to the same tower are not synthetic impulses. East repeat
from (-12,156) hits on actual source ticks 123 and 661; north repeat from
(-32,138) hits on actual ticks 131 and 680. West and south actual contacts
provide remaining directions. Native wall histories are genuinely chained
through the source pre-motion cooldown on every accepted live seam. The
actual body inputs are still from original JS at the wall boundary; this
is not an independent native City session with collisions yet.

Actual optimized Swift 6.1.3 Linux x64 and Node 24.24/V8 source gate, without
widening the strict absolute `2e-12`, relative `2e-13` comparison thresholds:

| Genuine original source witnesses | Result |
| --- | ---: |
| Direct original real-wall component probes | 9,465 |
| Observed real City.step wall seams (+ untouched twins) | 2,500 |
| Chained live source impact-history clocks | 2,496 |
| Actual live contact projections / counted impacts | 723 / 6 |
| Clear / projection only / accepted impulse | 3,554 / 1,020 / 4,118 |
| Refused actual rigid tip / non-tower / multiple / rounded | 591 / 1,823 / 826 / 33 |
| Actual source towers / directions | 8 / 4 |
| Real rotational mass / scrape / counted-hit / cooldown-suppressed | 890 / 1,467 / 1,909 / 739 |
| Original source numerical comparisons / exact numeric equalities | **271,382 / 271,382** |

Max absolute body, impact history, geometry and post-wall readout difference
**0**. Discrete actual initial candidate membership/count, source face
identity, contact presence, true count/scrape behavior and exact unsupported
source case/ID are checked separately. Atomic value-only rejection and
same candidate replay, stale/retired lease, missing actual owner tile,
invalid input/clock, inconsistent support, unsupported airborne/rigid and
seven unsupported mode scopes pass. The actual decoded height payload is
26,896 bytes (four source tiles); retire drops its window. Host component
CPU p50 `.001532 ms`, p95 `.001782 ms` over 2,500 actual live source seam
queries; contacts-only p50 `.001713 ms`, p95 `.001833 ms` over 723 actual
source contact candidates. This measures wall response and authenticated
contact queries only, not the full game or Apple hardware frame rate.

## Why this is not yet attached to x13

Original City selects the **next floor before** wall correction, then uses
that selected floor after walls for the wheel update and the following
`groundLoad`, even when the corrected XZ pose would re-sample a different
floor. Current x10 explicitly refuses wall candidates and current x9 wheel
prepare verifies a direct re-sampled next floor; x10 prior input also
requires re-sampled prior floor equality. Blindly skipping these checks
would break actual original contact/slope and impulse order. Independent
wall activation needs one same-cache authenticated pre-wall selected-floor
witness kept through corrected pose, wheel preparation and following
native prior-floor input; session wall history must be committed with the
same single transaction. It must not instantiate this test owner as a
second runtime cache. No x9/x10/x13 existing file is changed by x14; x13's
existing fail-closed wall gate remains unchanged. The new response is only
the qualified component for that next separately reviewed integration.

Eight independently compiled optimized Swift mutants RED on the same
unchanged original-source gate:

- mixed platform/reference comparison of face depth: direct/5445,
  world velocity error `1.7822706662230807` m/s (the original red);
- remove original rotational mass: direct/12, world velocity error
  `1.205804079448198` m/s;
- remove tangential drag: direct/9, world velocity error
  `0.008806475155280324` m/s;
- bypass original tip refusal: direct/13 wrongly accepts actual end/roll
  momentum source case;
- ignore original hit cooldown: direct/11 changes actual hit history;
- skip the actual second-contact guard: direct/2836 loses original
  multiple-contact boundary and incorrectly proceeds to a later collider;
- zero pressure arm: direct/52 changes actual hit history;
- ignore separation return: direct/8 changes physical separating velocity
  by `2.7990000000000004` m/s.

The full unchanged x13 independent native no-wall gate was re-run GREEN:
2,437 actual command-only native feedback ticks, 235,031 original source
comparisons, all exact Float32 curb/clock witnesses, original five source
boundary refusals, 10,497 original street probes. All three existing
project generator checks remain unchanged. No native session activation,
app target, release, visual or shared physics change is made here.
