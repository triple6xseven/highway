# Stock ZXC City controls and drivetrain (isolated host lab)

**Not an activated City driving mode.** The isolated four-tile City motion
bridge already owns the exact signed body/map transformation and cached
floor/support input. This adds the genuine stock City steering rack,
filtered inputs and engine/transmission, without a substitute Canyon solver.
It returns force-input candidates; tyres, axle loads, air/body contact,
collision response, City events, scoring, rendering and app ownership are
not added. Neither this lab nor the previous motion seam can yet commit an
independent City physics tick.

## Source and supported identity

Original bundled City v4 commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.
The original `src/physics/assists.js::controls`, `driftCaster`,
`src/physics/drivetrain.js::drivetrain`, `src/physics/damping.js::response`,
`src/physics/burnout.js::lineLock`, and original City `drive.motion` specify
this boundary. The actual bundled City constructor witnesses the exact
stock ZXC31 setup and ruleset. We reuse the existing generated
`PassAssistData`/`StockPassData` stock rows, `PassAssistState`,
`PassDrivetrainState`, `PassAssistCommand`, `PassMotionState`, and
`PassDrivetrain.torqueFraction` pure curve interpolation. The source oracle
verifies every relevant stock rack/engine field, gears and torque curve
against that current bundled constructor.

This is the clear, local, no-tune, default-analog-assist **Sport** ZXC31 lane,
with the actual `free` and `citySport` flags, no practice, no arena overdrive,
no extra solo nitro. Standard nitro remains real. The other handling presets,
vehicles, prototypes, loose trails, ridge, network, body recovery/flight and
line-lock force branches are not qualified. The passed input is a pure
candidate derived from the motion preparation and actual *previous* tyre
loads/lateral acceleration. It is not a new resident-set or player owner;
only the outer bridge may accept a live completion after verifying its
lease. Future integration must preserve the same prior gear/state that
produced the reverse-pedal gate and previous loads; these values are not
an authority to hydrate a player from arbitrary serialized data.

## Exact City-specific work

- The stock ZXC has `splitDrift=true`, so original Sport takes **driftCaster**,
  not ordinary City `cityCaster`. Preserve the source City 0.83 steering
  speed coefficient (reverse switches to 0.91), signed body slip,
  opposite lock, rescue, actual street-clutch correction, split-drift caster
  and modern driver Sport 0.14 authority. The City rack step multiplier
  remains 1.46, even in reverse; forward rack filtering uses 36/s, reverse
  29/s. A real pool disables street clutch, not City Sport itself. No new
  steering/pose target, no reset of tyre history or physical force changes.
- Standard City throttle response is the original 36/s, brake 32/s,
  handbrake 26/s, nitro 18/s. Keep exact tank depletion, empty-held behavior,
  brake/release rearm and the original source reverse-nitro-to-brake command
  from x10. Source overlap without loaded contact is admissible; a positive
  original line-lock burn requires held-axle response and brake moment and
  is refused **before** the rack or engine candidate changes.
- Automatic gearbox observes genuine signed previous equivalent wheel
  speeds, road longitudinal speed, original 0.954 upshift/0.77 downshift
  gates, 0.086 s shift hold and tachometer response. Drive on City Sport uses
  `1.72 + 0.21*clamp((abs(u)-18)/27,0,1)` sprint and the original 0.93
  standard nitro term, rather than Canyon 1 and 0.52. Preserve the source
  0.70 traction assist, torque limiter, shift cut, clutch and overrun;
  reverse overrides engine torque with the exact source negative force
  request and updates rpm using actual signed backing velocity. It is still
  not motion: tyre circles, axle forces and wheel dynamics must consume
  these channels in source order later.
- State is passed by value, validated and returned only on success. No
  mutable global settings, wheel writes, clocks, network or rendered-state
  dependence. Wrong body-frame reset/velocity, malformed input/dt, unsupported
  asset/profile/mode authority, reverse nitro that bypasses the x10 remapper,
  and actual nonzero burn fail closed. No auto-mode fallback.

The named `.node24LinuxX64` profile reuses the bounded licensed reference
trigonometry and exact five original fixed 120 Hz response words from Node
24.24/V8 `damping.response(rate)`. The default `.platform` continues to use
platform trig and `1-exp(-rate*dt)`. Same finite two-argument V8 norm as the
prior City support/motion labs (Copyright 2019 V8 project authors,
`core/physics/math/V8-LICENSE.txt`). No new dependencies or automatic
Darwin/ARM math selection. Apple's runtime remains separately unqualified.

## Actual source and native host gate

```
bash native/ios/city-lab/world/vehicle-controls/tests/verify-city-vehicle-controls.sh
```

The oracle archives only original pinned JS/JSON source, with no text patch.
It records actual writes from the original uninterrupted `City.step` at
body-entry, after controls, and after drivetrain. For every observed source
step, a second unobserved, deterministic original City has identical
player, floor and time after the actual source tick. Includes genuine
Orbital spawn, seam/turn, throttle, brakes, nitro, reversing, prior curb
history and actual pool clutch. The native test submits each actual source
prior/world/raw input to the existing native x10 bridge and proves its
control observation/command/road input exactly equals the original JS seam.

Additional direct calls to the original `controls` and `drivetrain`
functions supply explicit signed prior observations, load levels, sideways
slip, City clutch on/off, reverse, nitro depletion/rearm, shift thresholds and
line-lock boundaries. These are differentiated component inputs, not
claimed live game trajectories. Both live-source and direct cohorts chain
the native filtered control and engine state across accepted candidates,
against the original source state each tick. The test deliberately resets
the chain after an actual refused line-lock, never pretending its force
branch was implemented. The original source prior body/tyre observations
continue to come from JavaScript; this is not closed-loop native City
physics, complete City route or Apple hardware performance.

Actual optimized Swift 6.1.3 Linux x64 and Node 24.24/V8 gate:

| Genuine source witnesses | Result |
| --- | ---: |
| Observed actual City steps (+ independent unobserved twins) | 1,656 |
| Accepted actual City control/drivetrain candidates from x10 | 1,655 |
| Direct original source function calls / accepted | 1,596 / 1,594 |
| Successfully chained control/engine candidates | 3,235 |
| Positive original line-lock refusals | 3 |
| Reverse / negative torque / no street clutch | 450 / 428 / 232 |
| Gear changes / nitro / empty / empty held / rearm | 14 / 653 / 75 / 72 / 2 |
| Significant slip / actual tile seams | 321 / 6 |
| Reference numeric comparisons (exact equality) | 84,513 / 84,513 |
| Linux default platform unchained numeric comparisons (exact equality) | 42,237 / 42,237 |

Max absolute rack/pedal and engine difference **0** for both host profiles.
The gate's comparison tolerance is absolute `2e-12`, relative `2e-13`, not
relaxed for a platform or a mutant. Exact discrete gear and bottle-empty
states, authentic x10 input identity and every significant source branch
witness are required independently of numeric tolerance. Refused/paused
candidates cannot alter the prior player or wheel support owner. Positive
results on this Linux toolchain do not qualify iPhone/Apple physics.

Eight independently compiled optimized Swift mutants each produced actual
RED on the same source gate:

- Canyon speed coefficient 0.91: orbital-turn-nitro/36 rack error
  `0.00013000723713147908` rad;
- Canyon 22/s throttle: orbital-cross-park/1 boost `0.16750938738839727`
  instead of `0.2591817793182821`;
- ignoring the source street clutch: source-rack-matrix/603 rack error
  `0.0007832297005714584` rad;
- Canyon sprint 1: orbital-cross-park/1 torque `151.38727855875038`
  instead of `260.3861191210506`;
- Canyon nitro 0.52: orbital-turn-nitro/101 torque `1132.5517808828395`
  instead of `1192.8630499881112`;
- forward rack filter in reverse: actual-reverse/71 rack error
  `0.005562193485598024` rad;
- skipped line-lock refusal: actual-line-lock/2 accepted unsupported
  held-axle response;
- late upshift threshold: source-gear-thresholds/14 gear 1 instead of 2.

All three original project-generation checks remain unchanged; these files
are excluded from the shipping targets. Next essential step is exact City
`normalAccel` axle-load/heave and City tyre stiffness/scrub/shape plus the
signed equivalent-wheel dynamics. Do not invent a vertical route radius or
fake banked deck to reuse Pass load APIs. Then join x10, x11, the actual
loads and tyres through the authentic force moment/suspension order and
prove real uninterrupted native feedback. Actual wall/flight/curb lifecycle,
renderer and Apple/physical-device qualification remain distinct gates.
