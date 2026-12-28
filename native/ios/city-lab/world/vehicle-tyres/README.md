# City load/heave, equivalent tyres and post-force motion (isolated lab)

**Not an activated City driving mode.** The previous candidates own real
City topology/floor, curb support, the signed body/map motion seam, and
stock City filtered controls/transmission. This candidate transfers the
actual grounded load/heave, paired equivalent-wheel force and upright
suspension sequence between x11 and x10. It returns a `PassMotionAfterForces`
value, not a moved player. No standalone Canyon simulator or fake zero
curvature route is invoked. No existing physics, source, visual, app or
release file changes.

## Source authority and scope

Actual bundled City v4 commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.
Original `src/city/drive.js::groundLoad/motion`,
`src/physics/suspension.js::loadAxles/heave/suspend`,
`src/physics/tires.js::tire`, and
`src/physics/vehicle.js::stepVehicle` define the order and forces. Exact
stock setup from the bundled real City constructor, ZXC31 Sport: reuse
existing immutable `StockPassTireData`, `PassSuspensionData`,
`PassSessionData` and `PassAssistData`, `PassTireState`,
`PassSuspensionState`, `PassMotionState`, `PassTireForces` and named reference
trig. The source gate validates stock mass, wheelbase, track, CG, axle
weights, inertia, damping/stiffness, actual tyre coefficients and that
optional named workshop/launch/prototype multipliers are absent. It does
not evaluate the existing pass-only load or tyre solver with a false mode.

The supported lane is **clear**, default-analog-assist, stock ZXC31 Sport,
ordinary local City `free/citySport`, upright grounded body, with actual dry
grip 1 (street) or 0.86 (dry verge). `streetClutch` comes from the actual
source ground context; reverse is explicit from x10/x11. Wet forecasts,
loose trails, other vehicles/presets, tuning, arena/extra nitro, prototype,
rigid body, flight, active line-lock, ridge and online remain out of scope.
A positive line-lock is first refused by x11; x12 also rejects a positive
supplied burn witness. Inputs are pure force candidates, not lease or
checkpoint authority; the outer owner must still prove live ownership.

## Exact force sequence

1. `CityTyreInput(prepared:controls:...)` uses the authentic x10 signed body
   velocities and current floor's real `normalAccel`, x11 filtered rack,
   pedals, signed torque and overrun, and previous contact acceleration.
   No deriving load from a guessed Canyon vertical derivative or pretending
   normal acceleration is a banked deck. Source slope grade force uses
   `-mass*g*slope*(1/sqrt(1+slope²))`. Source heave reacts to `normalAccel`
   with the real spring/damper, immediate sensed load blend, 0…3g support,
   transfer limits, both travel stops and preLanding/landing tails.
   The original previous `ax/ay` and sprung attitude drive the load split,
   not a recomputed current force. The supported grounded branch preserves
   unused flight history; it does not produce a lift or land a vehicle.
2. The actual prepared equivalent wheel speeds replace only temporary
   front/rear speed inputs (including the original >3 m/s discontinuity
   rebase). Existing flex/slide history survives; no invented wheel spin or
   reset on a seam. Resolve both wheel-axis velocities from previous yaw
   rate and real front rack. Integrate tread flex across actual source
   distance, attack/release scrub with the original 12/4.7 rate, real zero
   vs nonzero lateral work, loaded/unloaded memory, friction ellipse,
   signed tread speed, torque and regulated hydraulic service brake plus
   handbrake. City forward changes scrub loss to **0.048/0.105**, lateral
   stiffness to **10.3/10.15**, shape to **1.35**. Reverse uses the original
   nonstreet **0.063/0.086**, **9.5/10.4**, shape **1.43**, and disables rear
   slick bite and positive rear-drive clutch. The Sport split-drift lateral
   balance still applies in reverse as in the actual source.
3. For this stock splitDrift/rearDriveGrip setup the rear-specific clutch
   has source precedence over the generic City `streetClutch` tyre branch;
   both true/false yield the same tyre force with identical input controls.
   x11's City rack correction still genuinely depends on that flag. Do not
   mistakenly turn the rear-specific clutch off on a pool or invent extra
   grip from the visual curb. No launchBite or workshop coefficient exists
   on this stock setup.
4. Combine actual front/rear tyre forces using the actual rack and stock
   axle distances, force moment and stock inertia; advance yaw velocity
   using original trapezoid input, then the upright sprung roll/pitch
   equations. This is the actual force-before-motion order of the source.
   Emit `PassMotionAfterForces` (new yawRate, wheel speeds, load, grade
   force, accelerations and filtered pedals) for x10's *signed* free-motion
   integrator. Return an immutable candidate; invalid input, unsupported
   scope/contact or malformed result commits none of it. The caller must
   separately complete the authentic flight/contact, wheel support and
   subsequent City stages before any player/state change.

The explicit `.node24LinuxX64` profile reuses the already licensed bounded
V8 trigonometry and exact original 120 Hz fixed scrub/landing response words
(`response(12)`, `response(4.7)`, `Math.exp(-dt*stiffness)`). The variable
flex gain retains original `1-exp(-dt*max(11,abs(u))/length)` on the host;
observed tiny differences from the Node implementation are measured below,
not removed by a deadband or tolerance relaxation. Default `.platform`
uses native trig/response calculations. No Apple/ARM automatic profile or
pretended device qualification.

## Original source and actual native test

```
bash native/ios/city-lab/world/vehicle-tyres/tests/verify-city-vehicle-tyres.sh
```

Original JS/JSON archive only, unchanged source. Runtime property-set
observers capture actual `City.step` prior pose/controls and body-entry,
control/engine writes, actual `loadAxles`, actual two tyres and moment
writes, post-suspend state and real map projection. A second unobserved
original City for every source trace proves identical player, ground and
time after every actual source tick. Each accepted live fixture calls x10
prepare on that actual prior physical pose, x11 actual native candidate,
x12 actual native force candidate, then x10 finish with the *native force
receipt* (not the JS force output). Actual Orbital spawn/turn/nitro contains
upshifts at source ticks **252/373**; actual seam crossings, reverse,
curb/graded terrain, pool, actual burn and a distinct explicit >3 m/s
source wheel-rebase component probe are included.

Additional direct, original `loadAxles/tire/suspend` function traces use
explicit scripted signed motion/force observations, including nonzero
normal acceleration with real slope, tiny lateral slip and reversals,
dry verge, both travel stops, zero support and a seeded genuine source
preLanding tail. These are isolated component inputs, not invented live
city routes. Between their accepted ticks the complete native suspension
and flex/slide states are chained; on live-source traces native scrub
history and x11 controls are chained while actual JS prior motion, prior
suspension (including curb effects) and wheel-speed source witnesses enter
each tick. The wheel-rebase case preserves source **old** front/rear 0 m/s
before x10 produces actual **3.1 m/s** temporary inputs; incorrect reuse of
old wheels fails the gate. The source and native controls and actual dry
road inputs at x10/x11/x12 are checked directly. No claim independent
closed native City feedback, body collision response or device FPS follows
from these tests.

Actual optimized Swift 6.1.3 Linux x64 and Node 24.24/V8 source gate:

| Genuine source witnesses | Result |
| --- | ---: |
| Observed actual City steps (+ independent unobserved twins) | 2,077 |
| Accepted composed x10→x11→x12→x10 motion candidates | 2,076 |
| Direct original load/paired tyres/suspend component steps | 708 |
| Full chained component steps / chained live scrub histories | 703 / 2,066 |
| Actual line-lock refused | 1 |
| Reverse / signed backwards body displacement | 350 / 219 |
| Positive / negative rear longitudinal force | 1,703 / 852 |
| Nonzero lateral force / actual dry verge | 1,313 / 376 |
| Prior actual curb lift / nonzero normalAccel | 99 / 599 |
| Zero load / bump stop / droop stop / seeded landing tail | 81 / 1 / 1 / 190 |
| Actual upshifts / filtered nitro / seams / real rebase | 2 / 580 / 7 / 1 |
| Numerical comparisons / exact numeric equalities | 299,845 / 298,259 |

Max absolute errors: load **5.68434e-14**, force **3.63798e-12 N**,
wheel/flex/slide **3.55271e-15**, upright suspension **5.68434e-14**,
post-force motion **3.55271e-15**, map/world **3.55271e-15 m**. The unchanged
source strict gate compares absolute `2e-12`, relative `2e-13`, including
signed real velocities, forces, history and world coordinates. Discrete
scope/identity and exact source actual branch witnesses are also checked.
Linux default platform unchained: 180,960 numerical comparisons,
179,466 exact, max load 0, force `3.63798e-12`, memory `3.55271e-15`,
suspend `5.55112e-17`. No tolerance widened to hide variable-exp differences.

Negative cases: authentic positive burn, unsupported rigid/flight/wet or
fake road mode, variable timestep, NaN tyre memory, unprepared body frame,
seven unsupported source scopes and real missing prior tile. A refused
candidate keeps its previous value and the single actual wheel-patch
support owner/time untouched. All source rear clutch priority witnesses
agree. These new paths remain excluded from existing app targets.

Seven independently compiled optimized Swift mutants RED on the same
unchanged actual source comparison gate:

- omit actual City normal acceleration: curb-and-slope/55, deflection
  error `7.47016155928698e-6` m;
- use Pass lateral stiffness/shape: orbital-turn-nitro/36, front lateral
  force error `3.5983298979403173` N;
- use Pass scrub loss: source-signed-tyre-matrix/1, front lateral force
  error `7.85272457296287` N;
- enable rear slick bite in reverse: actual-reverse/46, rear limit error
  `1013.0565117401202` N;
- incorrectly require generic street clutch for stock rear-specific clutch:
  source-signed-tyre-matrix/5, rear force error `3.2776064834683893` N;
- skip temporary source wheel rebase: actual-wheel-resync/1, front force
  `-6334.574958855` N instead of `0`;
- use attack gain instead of scrub release: source-signed-tyre-matrix/4,
  front lateral force error `0.5835338935441996` N.

All three original project-generation checks remain unchanged. The next
milestone is an independent closed native City feedback owner that retains
authentic prior body/control/force/tyre/suspension state and uses the x10
finish/settle candidate followed by exactly one x9 curb/wheel owner commit
on success. It must preserve the original next floor selected before wall
corrections, use x10's *post-motion* wheel speeds (including stationary
zero), and refuse unsupported traffic/street/wall/flight/ridge contact
before any partial commit. Verify real native trajectories across a seam,
park/reverse and curb against the untouched JS, not per-tick JS state.
After that, integration can qualify a separate native test app/runtime.
No Apple Metal or device gate is claimed here.
