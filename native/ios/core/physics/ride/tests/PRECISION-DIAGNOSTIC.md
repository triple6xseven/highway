# Original-source sensitivity investigation (diagnostic, not acceptance)

Strict outer ride qualification is **unchanged**. Actual ARM/macOS Actions
run `52204721534`, head `939312616afd33a69dd0841b0dc1e009ef88a5e2`, fails
Kaido Pro rail-scrapes command 359: native torque 288.49158654470904 N·m vs
JS 288.4915864216654 N·m (absolute delta 1.2304366237003705e-7, existing
limit 1e-7). The previous component, inner cumulative and route/rail gates
passed; the ARM runner's source-oracle hash differed from the Linux source
oracle at other numeric leaves despite the same source pin. This is not
proven native parity or permission to loosen the gate.

## Reproduce with the original source only

```sh
node native/ios/core/physics/ride/tests/generate-ride-oracle.mjs --check /tmp/ride-oracle.json
node native/ios/core/physics/ride/tests/probe-source-sensitivity.mjs /tmp/ride-oracle.json --sweep
node native/ios/core/physics/ride/tests/probe-source-sensitivity.mjs /tmp/ride-oracle.json --panel /tmp/source-panel.json
node native/ios/core/physics/ride/tests/probe-source-sensitivity.mjs /tmp/ride-oracle.json --outlier
```

This runs two copies of the original committed JS source, not a native
approximation. The full pinned `src` tree is archived for each invocation;
the baseline trace must reproduce identically on the same host. The
perturbed copy receives the identical commands and changes exactly one state
scalar by one adjacent IEEE754 double at one selected tick. Neither the
oracle nor the game code changes. Results below are measured on the Linux
host with original source SHA `2bb35b1ea71b80acae63d5effbf8e616adc08274`.
Raw panel data is generated separately, not committed.

### Targeted reproduction of the observed torque breach

Before command 250 of the original Kaido Pro trace, increasing `p.v` by one
ULP (`8.881784197001252e-16` m/s) causes its first strict torque error at
command 359: `+1.2264877113921102e-7` N·m, within 0.32% of the actual Mac
native breach. The same occurs for +1 ULP of yaw at command 250, or −1 ULP
of yawRate at commands 277 or 279. These same-source comparisons eventually
reach 297.510474 N·m max torque difference, while max station and lateral
errors are 4.27 µm and 0.124 mm, respectively, and max circular yaw error is
2.69e-5 rad with no discrete event change for these four perturbations.
This establishes conditioning, **not** the exact first native deviation.

Central finite differences of the actual original one-step map with
rear-wheel tread speed ±1e-6 m/s (same other state and raw command):

| command | dTorque/dWheel (N·m/(m/s)) | dNextWheel/dWheel |
| ---: | ---: | ---: |
| 350 | -557.36 | -4.86 |
| 357 | -562.98 | -2.23 |
| 358 | -558.11 | -5.00 |
| 359 | -558.79 | -2.07 |
| 363 | -556.60 | -4.99 |

The original Pro explicit wheel/rev-limiter loop has local expansion
`abs(gain)>1`, while local forward-body speed sensitivity to the wheel is
about 1e-5 and side speed sensitivity 1e-4. The independent 310-perturbation
sweep on the failed trace recorded 102 torque breaches and one discrete
contact-timing divergence. No altered force/limiter threshold was tested.

### Fixed panel covering all nine existing scenarios

Predeclared command slots `[16,64,128,192,256,320,384,512,768]`, same 12
state fields and both ±1 ULP in every scenario. Zero/unavailable or
post-terminal values are skipped rather than replaced. 1,320 admitted
perturbations: **32 raw torque breaches**, only Kaido Pro. Two contact
*timelines* differ by one command, no rail-contact *count* difference,
no hit count/timing difference, no terminal event kind/timing difference.
The script records every run's complete contact/hit command arrays and
terminal disposition in the generated panel JSON. Reported maxima are
actual observed limits, **not** acceptance thresholds.

| Scenario | Runs | Max world pos. m | Max 2D world velocity m/s | Max circular world yaw rad |
| --- | ---: | ---: | ---: | ---: |
| Kaido Sport rails | 172 | 5.57e-13 | 4.69e-13 | 2.00e-13 |
| Kaido Pro rails | 172 | 0.00225114 | 0.174092 | 3.13281318 |
| Kaido Noobies rails | 172 | 1.58e-13 | 5.72e-14 | 1.87e-14 |
| ZXC Sport rails | 172 | 8.59e-14 | 5.28e-14 | 7.55e-15 |
| ZXC Pro rails | 186 | 4.56e-14 | 5.08e-14 | 2.23e-15 |
| ZXC Noobies rails | 172 | 1.59e-13 | 1.33e-13 | 7.64e-14 |
| Kaido reverse-stop | 92 | 7.12e-15 | 4.22e-15 | 0 |
| ZXC reverse-stop | 98 | 7.15e-15 | 1.43e-14 | 0 |
| ZXC takeoff-stop | 84 | 1.43e-14 | 1.07e-14 | 0 |

Max internal deviations over the panel: rear-wheel tread speed 2.38537 m/s,
axle torque 4873.59493 N·m, engine torque 396.89540 N·m, RPM 189.8662. All
maxima above the tiny numerically stable traces belong to Kaido Pro rails.
All geometry orientation errors use `abs(atan2(sin(delta),cos(delta)))`,
not raw unwrapped ±2π subtraction. World velocity uses road heading and
both original forward and lateral velocity components.

### Exact worst-yaw outlier: real opposite unwind, not a raw angle wrap

Fixed panel perturbation: command 64, one adjacent lower `p.v`, delta
−4.440892098500626e-16 m/s. At cmd346 base rail depth +0.00112746 m touched,
perturbed depth −0.00029505 m clear; at cmd347 the contact order reverses.
Neither is a new hit. At cmd391 both source cars begin the tick recovering
with speed below the original `.28 m/s` static recovery threshold:
0.243053 vs 0.250204 m/s, yaw +3.141291 vs −3.141522 rad. Original
`stepVehicle` intentionally zeroes wheel velocities/body speed/heading/
yaw rate and executes `p.yaw -= clamp(p.yaw,-3*dt,3*dt)`. Opposite signed
wrapped headings near ±π therefore choose opposite unwinds. Both finish
cmd391 stationary, yaw +3.116291 vs −3.116522, touched rail, no new hit.

At cmd453, the maximum **circular** absolute world yaw divergence is
3.132813183576896 rad: base absolute orientation +1.5662911238319568,
variant −1.5665220597449392 (route heading at that station is zero). Both
have `v=vx=0`, actual 2D world velocity `[0,0]`, yawRate 0 and recovering
true. Both rail receipts clear, gaps .175194834/.175399142 m, hit count 1.
The max velocity difference 0.174092 m/s occurred earlier at cmd346's
branch-timing difference, not at the yaw maximum. This is a genuine
physically divergent opposite rotation after a timing perturbation, not
a tolerance artifact or a harmless wrap. No cumulative waiver.

## Native diagnostic

```sh
sh native/ios/core/physics/ride/tests/diagnose-ride-precision.sh
```

Separate Mac host diagnostic: same failed Kaido Pro trace in cumulative
mode plus source-seeded individual native tick comparisons with exact
original and native route inputs. The first nonzero leaf, ULP deltas,
threshold crossings, exact discrete decisions and max errors are emitted.
The true `verify-ride.sh` gate is unchanged and remains the only cumulative
acceptance result. The diagnostic script must **not** replace it. Engine
fidelity investigation should enforce step-local force/torque parity from
identical state and exact event/unsupported branch decisions, while also
tracking cumulative pose, circular orientation, full 2D velocity, contact
and hit timing. The source panel shows why physically divergent stationary
recovery must stay visible; it does not prescribe a new threshold or permit
any score, live runtime or renderer integration.
