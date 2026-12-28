# Standalone stock tyre / axle forces (pre-integration)

This component translates the current branch of `src/physics/tires.js` at
`2bb35b1ea71b80acae63d5effbf8e616adc08274`, plus the exact two axle-frame
velocity transforms and force aggregation from `src/physics/vehicle.js`.
It is not a full vehicle or suspension solver and is not activated in the
native demo. Do not rank, score or send this component's outputs online.

## Supported boundary

- Exact current ruleset and stock registry only (33 IDs including 31, ZXC
  mobile). `StockPassMode` must already have validated standalone pass,
  forward race mode, Sport/Pro/Noobies, no garage tune, no reverse mode,
  no burnout, no extra solo nitro or overdrive. Signed body-forward speed
  remains legal during a spin (it is not reverse route travel).
- Noobies maps to Sport's actual tyre family, as the original `setPreset`
  does. Pro retains its own launch clutch and ZXC split-drift response.
- Modern contact memory/flex, scrub attack/release, load-dependent grip,
  friction ellipse, AWD/RWD distribution, stock Bingo drift package, ZXC
  rear slick clutch, service braking/handbrake and zero-load/airborne wheel
  rotation are preserved. In current flight the loads/transfer are zero,
  tyre forces vanish, but wheel inertia and braking continue; this module
  does **not** apply the downstream body pitch impulse.
- Excluded: Classic/historical checkpoint shapes, Adrenaline, City/street
  clutch/free-flight flags, burnout hold, local special boost drive-share,
  tuned compound/tyre-rate/brake/falloff modifiers, garage presets, network,
  collision response and any complete drift-scoring/physics claim. The
  generator asserts all unsupported tuning fields are absent from this
  pinned stock registry. No fallback to a different handling family.

## Integration contract

`PassTires.step(state:input:dt:)` operates at the exact 120 Hz `TickClock`
step. Supply filtered pedals `boost/brake/handbrake`, normalized filtered
rack `p.steer`, actual front rack angle and body longitudinal/lateral
velocity, prior yaw rate, axle torque and overrun from the drivetrain, road
grip, then loads and transfer **after** the original load/suspension stage.
The units are N, N·m, kg, m/s, rad, rad/s. Wheel speed is tread speed in m/s,
not angular speed. `PassAxleMemory` carries wheel speed, flex and scrub
through both axles and across ticks; a new standstill pass starts with zero
memory. If creating/restoring a moving vehicle, the outer solver must
provide its exact original tyre state. The original collision/catch-up
wheel resynchronization precedes this component and is not implemented here.

The step returns each axle's own longitudinal/lateral force, force limit,
slip angles and longitudinal slip ratio, combined body-frame `ax`/`ay`, and
yaw moment before integration. It does not update yaw, body pose, speed,
station, suspension, collisions, contact out of flight or rewards. The next
stage consumes these forces and updates the actual body; never treat them as
location history. The caller must enforce the supported-mode boundary, not
infer a session from a UI label.

Validation rejects nonfinite inputs, pedals outside their unit ranges,
unsupported grip/load ranges, overload (>3g), transfer above 0.48 of normal
load, positive load in flight, time steps other than 1/120 s, invalid wheel
memory and outputs beyond the admitted state envelope. The deliberately
conservative typed envelope is wheel/body speeds ±500 m/s, wheel angle ±π,
yaw rate ±100 rad/s, flex ±π/2, scrub 0…1 and torque/overrun ≤1e8. These are
component input limits, not new authored vehicle limits. A rejected step
leaves **both** axle memories bit-identical; it never clips an invalid
physics result or partially commits one axle.

## Host evidence

```sh
node native/ios/core/physics/tires/tests/generate-tire-oracle.mjs --check /tmp/tire-vectors.json
sh native/ios/core/physics/tires/tests/verify-tires.sh
```

The source generator archives the immutable exact `src` tree. A shallow
checkout lacking the revision can use its own HEAD only when the entire
committed `src` tree matches the pin. The lock records source blobs, hash of
the actual original force-combination span, and generated stock table hash.
It imports the actual JS `tire()` and executes the original `vehicle.js`
force span from the archive, not a second hand-written tyre formula. No
network, external packages, logged user data or gameplay edits are involved.
The 9.18 MB oracle JSON is generated locally, not committed or bundled.

The deterministic component sequences carry real tyre memory through each
input, not a fabricated car replay. 99 sequences (33 stock vehicles × three
handling modes), 117 ticks each, test 11,583 ticks / 23,166 axle evaluations:
AWD/RWD, steering, load transfer, traction, wet/zero/2× grip, lateral slip
reversal, exact-zero vs tiny nonzero slip, scrub attack/release, 393 original
wheel-lock events, 3,960 airborne axle cases, zero-load crest and one-axle
unloaded states. Sport and Noobies vectors are exactly equal; 542 Pro output
rows differ from Sport. Each independent native check compares the incoming
state sequence's actual outputs with the original JS (1e-8 absolute or
2e-12 relative tolerance for libm roundoff); zero-force, exact-zero-slip,
tiny-slip sign and invalid-state atomicity are also checked separately.

JS generation was run twice byte-identically on the Linux development host;
the Swift compiler is not available on that host. `verify-tires.sh` is a
new macOS Swift parity gate for the integrator, not a passing native result
yet. Neither JS component vectors nor future native host parity establish
whole-car behaviour, real device FPS, temperature, or steering feel.
