# Native current-pass simulation: integration boundary

This is the engineering contract for a future interactive slice, not an
activated physics solver. The authoritative reference is the existing
`src/physics/vehicle.js` and `src/touge-run.js` at
`2bb35b1ea71b80acae63d5effbf8e616adc08274`. See [web physics contract](../../../../docs/PHYSICS.md).
The recorded Metal slice stays separate until the full integration gate below.

## Component order (120 Hz)

1. Read the prior road-frame position/velocity (metres, m/s) and yaw (radians).
   Derive body longitudinal/lateral velocities; synchronize wheel speeds on
   the same discontinuity condition as `stepVehicle`. No visual or UI state
   participates in this state update.
2. Run current filtered controls / steering / nitro. Line-lock remains
   excluded from the combined native stock-pass slice until drivetrain,
   differential, and brake-moment handling agree. Reject unsupported modes
   **before** mutation. Do not silently downgrade an existing preset.
3. Run current automatic drivetrain with filtered boost/nitro, previous
   signed wheel/body speeds; gear, RPM, shift, turbo and torque are the
   actual component state. Initial qualification uses stock setups only.
4. Calculate axle load transfer and sprung-body suspension with the
   original acceleration/vertical-contact history. The caller must pass
   actual road curvature, grade, cross-slope and vertical profile from the
   selected source route. An approximation to surface contact is not physics
   parity.
5. Calculate front/rear tire forces and braking using the actual axle
   velocities, rack, loads and torque. Compute longitudinal/lateral body
   acceleration and yaw moment. The yaw integrator uses old and new yaw
   rates in its trapezoidal stage. Suspension and wheel angular impulse
   ordering must match the original.
6. Apply drag and rolling resistance, grade, exact rotation into the next
   road tangent, lateral displacement, station advance, heading and wrapped
   body slip. Preserve low-speed and recovery latch semantics when supported.
7. Apply the original pass-mode road/rail contact, vertical flight/landing,
   scoring and finish rules from the outer mode. Do not invent a proxy
   collision or submit a score from the component harness.

Each component has one owner. A shared type adapter may copy values but must
not introduce new physics, rounding, fallback, or reset histories. Runtime
integration consumes the intersection of explicitly supported modes.
The current separately validated drivetrain/tuning are not a blanket claim
that tuned physics works. Tuning selection can be qualified before the
drivetrain is qualified with tuned settings.

## Gate to an interactive native road session

- Freeze exact source revision and ruleset. Generate complete fixed-tick
  initial state, controls, road context, intermediate stage checkpoints and
  output state from genuine JS runs (no model-fitted data).
- Native component host checks must pass. Then compare a unified state
  integrator with source at every sampled tick, with exact discrete
  state and explicit numeric tolerance; preserve divergence receipts.
- Test launch/coast/braking, both steering directions, held gas after nitro
  depletion, cornering, drift/catch, low-speed reset, and unsupported
  contexts. Add rail/flight only after actual mode-specific contact parity.
- Keep the stock ZXC Mobile primary; compare Kaido control. Measure
  native frame cost separately from simulation correctness. A different
  rendering FPS must not affect fixed-step state or race authority.
- Only a fully validated, bounded native offline session receives touch
  control. Multiplayer/records require their own version+interoperability
  gates; do not activate them from a successful geometry or host test.

Component qualification must record the source and CI SHA, test counts and
limitations. See the [native roadmap](../../../../docs/ios/ROADMAP.md).
