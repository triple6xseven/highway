# Vehicle dynamics · Physics 2.0

### City launch and loose surfaces

Sport feathers clutch torque against the instantaneous driven axle grip budget. This fades between 13 and 21 m/s and releases on handbrake. Countersteering lets the rear tread reattach progressively under power. Pro, Adrenaline, the tuned rooftop approaches and the mountain roads keep their own calibration. From rest on the dry x=0, z=200 street heading north with full throttle, no nitro and stock tuning, the original tune of Bingo (then called Skyfin) reached 60 km/h in 2.57 s (previously 2.84 s) and Emberjack in 2.44 s (previously 2.74 s). These 120 Hz city samples differ from the garage straight.

Both Sport and Noobies use the City rack's oversteer estimate. A rear contact slip estimate and 120 ms of predicted sideslip growth (yaw rate minus lateral acceleration divided by forward speed) ease excess steering toward the front contact's flow. This never trims steering already opposing the spin. The Countersteer slider scales the correction down to zero. A held handbrake, a wet road or excessive speed can still overwhelm it. This assist is inactive in Pro, Adrenaline, reverse, flight, roof approaches, on ramps and mountain roads. Noobies retains the previous Sport response. Fresh Sport gives the driver more of the loaded rack once the grounded chassis actually slides: release the handbrake and countersteer to set the exit, rather than holding full turn and waiting for the car to straighten. The change acts on the front steering request, not the rear tyre coefficient, yaw, throttle or launch torque. It is inactive on a straight, in reverse, in flight and on an unloaded rear axle.

Three gravel and sand lines use the same height mesh for light, tyre grade and crest takeoff. Up to 27 mm of local corrugation at each contact patch feeds the suspension. The city flight model applies reaction torque from changing wheel angular momentum, with a damped yaw rate and small sideslip moment. Brake can arrest wheel spin in flight even at zero normal load. The airborne body cannot steer the centre of mass.

### Flight attitude

Sport, Pro and Adrenaline carry pitch velocity and suspension rebound off a ramp. Pitch evolves under a damped aerodynamic moment proportional to the difference between flight path and body angle, plus a small wheel torque reaction. The camera and body use the road-relative angle. World velocity still comes from gravity, drag and the launch tangent. Natural highway crests use the initial wing load through flight. Multi-roof stunt ramps retain their tuned downforce. The landing impulse is relative to the arriving surface and longitudinal loss increases with slip.

**Sport**, **Noobies** and **Pro** share one nonlinear bicycle model for Race, Free Roam, Drift and Midnight Touge. Sport adds throttle reduction during wheelspin, stronger speed-sensitive steering and steering help on release. Pro allows more lock and wheelspin. In both, countersteering acts through the front tyres. You can still spin. Classic remains available. The host chooses room physics. Ghost sprints keep the original fixed rules. A mid-run change excludes the drive from personal records.

## Driver practice

Start on a straight in Sport. Use part throttle, steer gently and release. A short countersteer brings the car parallel to the road sooner. In Drift, turn in at 70–85 km/h and apply the handbrake briefly. Release it as the rear starts sliding. Steer against the rotation and ease back onto the throttle. Holding opposite lock can start a slide in the other direction.

Compare Riot and Orbit with similar steering and throttle. The rear-driven Riot tends to spend its rear grip on acceleration and rotate. Orbit shares drive torque with the front wheels and can push wide instead. Moving to Pro makes abrupt throttle changes and late countersteering harder to recover from.

## Integration contract

[Session setup](../src/physics/session.js) selects a [vehicle profile and validated tune](../src/physics/profiles.js) once. Initialise the existing player with `initVehicle(p)`. Each fixed tick calls `stepVehicle(p, dt, command, setup, road)`. The functions update and return the player. A flat numeric `p.dynamics` object holds wheel speeds, axle forces, load, transmission and yaw state. Reinitialising a restored player preserves it.

| Input | Meaning |
| --- | --- |
| `dt` | 1/120 second. Consume a long frame as multiple fixed steps. |
| `command` | Signed steering in [−1, 1], throttle, brake and handbrake in [0, 1], plus a nitro flag. |
| `road` | Curvature in 1/m, slope as rise/run, vertical second derivative in 1/m, grip multiplier, preset and normalised speed, lock and countersteering assistance. |
| `setup` | A trusted registry profile. SI units with RPM for the engine and unitless transmission ratios. |

The [tick clock](../src/physics/version.js) carries fractional ticks across render frames, including 90 Hz screens. The game samples input for the frame and uses it for the ticks due. A delay over half a second counts as an interruption. Solo play resumes with one fresh tick. A live match or ghost sprint pauses. A hidden document suspends rendering. Online Classic uses its own shared start time, guest clock correction and traffic synchronisation. Sport and Pro records are partitioned by handling preset and ruleset. A setup is part of the solo checkpoint.

The current input integrator ends in `-crest2-pivot2`. Archived drives retain their own integrator, including `-body2-crest2`.

In Highway Sport and Pro, steer into the turn while braking and pulling the handbrake. As the rear wheels lock, the steering assist yields to the held steering input. Release the brakes and countersteer to catch the slide. Speed, tyre grip and available space determine whether the car completes a turn; there is no scripted 360 or bonus. Catching the slide at speed clears the stalled-car recovery latch without a warp. Noobies, ZXC Raw, Classic, City and Pass retain their previous response.

A modern Highway car can lift off a convex crest when the supported normal force reaches zero, even before the former extra margin. This added range launches along the road tangent; the existing high-speed branch, authored ramps and low-speed contact are retained. Modern solo Highway traffic leaves a ramp on the lip tangent and uses world height for its flight; Classic and the shared seed/clock traffic keep their original trajectories. Ambient traffic presentation fits the ground independently of the lane schedule. New Highway ramps accept a descending contact only on the finite deck that the car actually crosses before leaving the lip. On a grounded side roll, the low body contact applies a dissipative skid impulse and support torque; it does not auto-flip a wreck or add energy. Local ascending display interpolation follows the verified past tick in the world frame; it does not alter a physics tick, collision, replay, or public score. The previous `-support2` Sport inputs retain their assisted rack; ZXC Raw also retains its period rack. A Drive3 checkpoint or input tape retains the original fleet, two-pedal tyre response, Raw setup and its roll-only chassis; it does not gain a longitudinal tumble axis. Replaying an older input tape or selecting **Continue** on a saved run keeps its original solver and fleet, including installed parts and advanced settings for `-tune2`. New personal presets are unavailable in archived runs. New and previous releases can display each other's positional HWG1 ghosts and use the same result boards; they must not simulate a shared modern race on different integrators. Verified mountain runs still use stock cars.

## Coordinates and units

- The road centreline has world tangent **T** and right vector **R**. Position is centreline(`s`) + `x R`, plus road elevation and jump clearance. Both `s` and `x` are metres. Positive curvature bends right.
- `v` and `vx` are velocity components along **T** and **R** in m/s. The vehicle frame rotates right by `yaw` radians. Its forward component is `u = v cos(yaw) + vx sin(yaw)`. Its lateral component is `w = vx cos(yaw) − v sin(yaw)`. The velocity direction is `heading = atan2(vx, v)`. Signed body slip is the wrapped difference `yaw − heading`.
- Centreline advance uses `ds/dt = v / (1 − curvature × x)` with a safety floor on the denominator. The solver integrates forces in the current road tangent, rotates the resulting velocity into the next tangent and subtracts the road turn from body yaw. Angular wrapping preserves spins. The highway allows forward station progress only.
- Rendering looks down the local negative Z axis. A positive offset is positive X, and positive driver yaw becomes a negative Three.js Y rotation. The road renderer supplies the local tangent and elevation. The tyre model never consumes a camera matrix.

## What happens on a tick

1. [Assists](../src/physics/assists.js) filter pedals, limit steering rack velocity and apply the selected steering help. Sport reduces steering at speed and gently unwinds the turn on release. An opposite steering input restores available lock as slip builds.
2. The [drivetrain](../src/physics/drivetrain.js) interpolates engine torque from the RPM table. The launch clutch, turbo response, limiter, gear ratios, final drive, efficiency, engine braking and shift interruption determine wheel torque. A separate input can hold the throttle. The engine has no target cruise speed. Nitro adds torque before the tyre calculation.
3. [Suspension](../src/physics/suspension.js) uses mass, static axle split, CG height, wheelbase, track, spring frequency and damping to estimate front, rear and side loads. Previous contact acceleration and spring reactions split immediate and delayed load transfer. Crests unload the tyres. Landing adds a decaying load impulse from the preceding vertical closing speed. The game mode owns jump height, flight and impact events.
4. [Tyres](../src/physics/tires.js) sample each axle’s contact velocity, including yaw rate. Front forces rotate with the steering rack. Lateral force follows a smooth sine/arctangent curve with a peak and sliding region. Longitudinal slip uses two equivalent wheel inertias and an implicit stiffness step. A finite reference speed regularises slip near rest. Surface grip, load, tyre balance and wheelspin set each friction circle. A simplified differential scales usable torque with lateral load imbalance. Service brakes reduce pressure near lock. The handbrake can lock the rear wheels.
5. The [vehicle](../src/physics/vehicle.js) integrates the moment `a × frontSideForce − b × rearSideForce` over yaw inertia. Here `a` and `b` are the CG distances to the front and rear axles. In flight, tyre forces vanish and yaw momentum remains. Drag, rolling resistance and grade act on translation. Static hold keeps a parked vehicle on a slope. After a spin, the stopped car rotates forward at up to 3 rad/s before driving away.

This is a two-axle approximation. It has no separate wheel-by-wheel differential, independent contact patches, tyre temperature model or a full reverse gearbox. City reverse is a short, torque-limited drive mode. The spring model handles body roll, pitch and heave. The road and mode logic still own vertical travel, guardrails and collision recovery.

## Verification

Run `node --test tests/physics.test.js` from the source checkout. The tests cover starts, stops, grip limits, transient transfer, airborne motion, torque split, countersteering, full spins, checkpoint continuity, frame schedules and named tuning presets. They compare repeated tick inputs on the same runtime. Use numerical tolerances for cross-device comparisons.

The [garage bench](../src/physics/bench.js) measures straight-line acceleration, peak speed and stopping distance on a flat dry surface. In a running session inspect `window.highwayReport().physics` for an on-demand [telemetry sample](../src/physics/telemetry.js). Classic returns `null`. Speeds are in m/s, including the equivalent tread speeds `frontWheel` and `rearWheel`. Angles are in radians, yaw rate in rad/s, loads and tyre forces in newtons, engine and axle torque in N·m. The browser’s diagnostic sample is a copy.

## Weather and road grip

Weather version 1 takes the seed and simulated seconds as input. A 152–224 s cycle eases through cloud, rain, a delayed wet road and mist. Grip is `1 − 0.205 × wetness`. Wetness rises behind the rain and persists after it stops. Sport and Pro apply it to the shared tyre limit. Classic Free Roam also scales the available drive, brake and lateral budget. There is no standing-water model.

The repeatable check in `tests/conditions.test.js` starts a Sport Veloce at 100 km/h on the Highway approach, seed 17. On this build the stopping distance was 36.12 m dry and 44.57 m in steady rain, measured until speed was at most 0.14 m/s. These are game measurements on this route. Race, challenges on the closed mountain course and verified input ghosts continue to use a fixed dry surface. Free ride personal records combine presets within their existing handling ruleset. Weather still affects grip and can differ between runs.

## Road contact and terrain flight

Dynamics revision 3 adds tyre relaxation. Front and rear lateral forces build with distance travelled. After the driver reverses lock the patch releases its old flex, and a sliding tyre regains full cornering grip over several ticks. The force vector still shares the axle's combined grip limit.

Body travel uses a damped spring with an angular frequency of 1.22 times the profile stiffness. Compression from terrain acceleration and touchdown changes axle support. A drooping suspension extends in flight. Terrain supplies no horizontal force to an airborne car. The closing speed against the arriving surface determines the landing load, lost speed, pitch, roll, chassis travel and effect volume. The wheel centres stay on the ground through suspension compression.

Chertogi Goroda samples curvature in the velocity direction over a 4.5–9 m span. A convex road can release a car when its vertical acceleration exceeds available support. A speed-dependent wing moderates flight on rolling streets. Skyglass, Lift and Roofline retain their own take-off geometry. On Highway the modern tyres release over softer crests than Classic. Midnight Touge revision 3 adds five smooth rises shared by collisions, graphics, multiplayer and verified runs.

Prior Sport and Pro checkpoints retain their original solver and score key. ID 31 keeps the exact ZXC generation of a saved checkpoint or Touge input ghost, including the original Air2 and later ZXC2 calibrations. V1 custom offsets remain valid; earlier simulations cannot load V2 performance parts. Fresh Sport and Pro respond separately with the selected setup. Time Attack, Drift Challenge and input-replicated mountain matches stay stock; the two peers must run matching input rules. Free-practice social boards keep their existing eligibility. Recorded HWG1 poses and their leaderboard keys are unchanged, so they do not depend on re-driving a new car along an old path. Classic uses its original handling. New records and verified Touge ghosts use the current revision. Old city board values stay in storage and discovered stops carry across.

### City masonry

The city tests two street axes and two car axes against nearby building slabs. The shared body has a 2.38 m half-length, 1.14 m half-width and a rounded bumper allowance. It covers the mirror tips and splitters measured on the exterior models. Narrow supports limit the pressure centre. The normal impulse uses the velocity at contact and the mass and yaw inertia of the selected car. Tangential work is limited to 17 percent of the normal impulse. A light scrape can spark and buzz without repeatedly firing the crash event. A clipped chase camera retracts along the line of sight and returns on a damped spring.

Connected pass rails retain their previous response. Standalone Downhill uses its existing road-coordinate rail and vehicle solver. All 16 Cycle reference times and their drift scores reproduced exactly after the city contact change.

### Deliberate free-drive donut gesture

Hold gas, handbrake and near-full steering from a crawl for 280 ms (or
the dedicated burnout control and steering). The input layer first
allows a short controlled roll into the turn, then uses the existing
ordinary throttle/brake commands. Release any part of the chord to
release assistance immediately. An emergency high-speed slide cannot
arm the gesture as it slows. Reversing, flight, tumbling, service
braking, nitro, Gas Lock alone and ineligible ranked/lockstep modes do
not arm it. The simulation, collision response, scoring and physics
revision are unchanged; recorded delivered pedal commands reproduce
the drive without a new replay/physics field.

On the same owned City Sport fixture the previous gas/handbrake/turn
gesture produced under 1° of rotation; the new gesture gave 826° in
12 seconds. In 528 staged drives across 33 cars, eight City/Highway and
handling combinations and both directions, each completed at least
one rotation; three Highway drives contacted a real obstacle, without
bypassing collision. Keyboard and standard virtual Gamepad API browser
tests rotated about 776° in ten seconds and released the synthetic
brake on the next tick. See `tests/donut-gesture.test.js` and
`tests/burnout-input-live.mjs`.

### TAXI RAMANCHIK Race powertrain swap

The factory taxi and ECU/Sport stages stay unchanged, with the original
1640 kg body, naturally aspirated 244 hp and existing fleet identity.
Equipping the already saved Race engine (stage 3) now fits the high-rev
turbo powertrain, close gearing, rear-biased contact balance, 49° rack in
Drift and wider rear drift tyres. The full Race/Drift parts combination
keeps the previous 1459.6 kg reduced mass, 2349.6 kg·m² yaw inertia and
2.82 m wheelbase. Actual tyre contact, spring response, slip-dependent
clutch and rack generate yaw; no rotation target or pose correction was
added. The ordinary pre-existing workshop options, eligibility rules,
other cars and competitive stock setups are unchanged.

Same locked 120 Hz straight-line bench used by the garage:

| Six upgrades, Drift preset | Before | Race swap |
|---|---:|---:|
| Power | 288 hp | 901 hp |
| Torque | 386 Nm | 979 Nm |
| 0–100 km/h | 6.19 s | 2.49 s |
| Peak bench speed | 224 km/h | 303 km/h |
| 100–0 km/h | 40.5 m | 37.8 m |

The same equipment in Highway reaches 358 km/h in the bench, 0–100 in
2.14 s; not a claimed road speed on every actual route. At 19 m/s entry,
the former max Drift tune spun with the matched turn/flick input;
the swap peaks at 31.6° Sport / 56.0° Pro, then exits at 108/76.8 km/h
with near-zero slip and no contact. A separately varied mirrored
15/19/23/24 m/s City panel catches all 16 slides. The harder 26 m/s
left Sport entry on this field still physically hits an obstacle; no
collision avoidance or hidden yaw assistance bypass was added.
`tests/ramanchik-race-swap.test.js` covers the bench, stock/fleet invariance,
new and archival saves, mirrored drift and real-contact control.

The new input-ruleset suffix preserves `pivot2` and earlier archived
checkpoints' original 18% engine upgrade exactly through replay.
Public positional ghosts, board/garage IDs and the garage tune wire
format are unchanged. The tuned car is available under existing
solo/practice tuning eligibility, not by unlocking competitive tuning.
