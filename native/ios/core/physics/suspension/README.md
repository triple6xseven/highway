# Current stock standalone-pass suspension

**Isolated component, not a playable native solver.** Current game reference
`2bb35b1ea71b80acae63d5effbf8e616adc08274`, exact ruleset
`3.1.1.1.2.1.2-air2-zxc2-tune2-drive3-end2-support2-sport2-contact2-body2-crest2-pivot2-taxi2-rejoin2-catch3`.

`PassSuspension` ports the current modern `loadAxles`, `suspend`,
`liftOff`, `airborneRotation`, and `touchdown` paths from
[the original suspension](../../../../../src/physics/suspension.js).
Its private helpers reproduce the currently used roll/endwise support,
combined normal impulse, free roll, load transfer, sprung pitch/roll,
heave and landing decay branches from `air-chassis.js` and `endwise.js`.
Only those helpers called by these operations are included. No model or
geometry approximation is added.

## Ownership and scope

- Construct through the existing validated `StockPassMode` and an exact
  stock vehicle ID, including ZXC mobile ID 31. Generated mass, wheelbase,
  track, centre-of-gravity height, front weight, stiffness and damping
  come from pinned `getSetup(id, null)`; no user-supplied profile.
- Sport / Pro / Noobies share the same suspension formula. For this
  component only, their transfer lever is 1. This says nothing about
  differences in steering/tyre/drivetrain behavior.
- Current modern free-body rotation has both `tumbleRoll` and
  `tumblePitch` fields, wheel impulse and continuous support. Archived
  Classic/Drive3 checkpoints, old support branches, tuned/Race-engine
  swaps, Adrenaline anti-squat, prototypes, City/Highway/reverse or
  other outer solver modes are outside this contract.
- Grounded empty/ordinary deck uses grade and vertical curvature; a
  banked deck may supply the source-derived `deckGrade`, `deckGravity`,
  `deckAttraction`, `normalAccel` scalars as one typed payload. This
  does not implement `orbitalContact`, cross-slope steering, or magnetic
  attraction generation; the authoritative outer route supplies them.
- Use the exact 120 Hz tick. Inputs and state have generous finite/range
  guards, not new force clamps (original clamps are preserved); invalid
  calls leave input state unchanged.
- The model owns the 23 listed suspension scalars only. All other
  quantities and decisions belong to their existing layers.

## Integration ordering (future, not active)

1. Prior tick contact `ax` / `ay`, speed, airV, airborne flag and real
   road grade/vertical (or complete banked-deck force sample) enter
   `loadAxles`. It returns state containing front/rear load, transfer,
   gradeForce, support and heave. No tire force or new position is computed.
2. Run the existing-equivalent tire/vehicle force calculation. If grounded,
   call `suspend` with that tick's newly calculated ax/ay and actual
   body-contact gate. In current free flight, the outer vehicle solver
   owns wheel impulse exchange; it must not also run suspended body rates.
3. Caller alone detects crest lift-off, applies gravity to linear motion,
   resolves terrain contact with actual height/relative closing and
   decides landing. At those events invoke `liftOff`, `airborneRotation`
   or `touchdown` in original order. Return the original landing loss
   fraction for the caller to apply once to v/vx; do not generate or
   infer a landing, score, position, or additional contact impulse here.
4. Collision ramps, `tripContact`/`endStrike`, roof contact detection
   `endTouches`, terrain integration, wheel torque, tires and full chassis
   translation are separate future components.

## Verification

The source oracle imports the **actual** pinned JS functions, including
current helper calls and the actual authored Canyon/Orbital course sampler.
`tests/oracle-lock.json` pins source dependency hashes and generated
profile data. The oracle JSON is generated locally/in CI, not committed.
Regenerate the data only against the pinned source with:

```sh
node native/ios/core/physics/suspension/tests/generate-oracle.mjs --write /tmp/suspension-oracle.json
```

The reproducible source check and Swift parity executable run together
on macOS:

```sh
sh native/ios/core/physics/suspension/tests/verify-suspension.sh
```

270 scenarios, 7,203 original-oracle operations: all 33 stock cars by
three current presets, 144 actual ZXC route sample witnesses (72 Orbital)
across both directions and presets. The remainder is scripted component
input, deliberately not a gameplay trajectory. Coverage includes
acceleration/braking and both lateral transfer signs, zero and saturated
normal support, magnetic/deck input path, unloaded flight, both heave
stops, landing decay, roof support removal, roll-only/end-only/combined
and flat landing, clipping, near-face settle and body-contact bypass.
The host fixture compares 23 state channels and the touchdown loss at
every step with absolute tolerance 1e-8 and relative tolerance 2e-12
to account for native libm/V8 roundoff. Unsupported mode, invalid ID,
bad time-step, bad state, non-finite input and rejected-call state
immutability are tested separately.

The repeated Node oracle is byte-identical:
SHA-256 `b07d520fb00287afbc1abfd6f54d70767f0f95c78b6a44bde7aad4b002704dcd`.
Swift/Xcode is not installed on the Linux development computer; the host
native parity test and iOS build remain to be executed in macOS CI.
No solver, rendering, vehicle selection, saves, online, or IPA activation
has changed.
