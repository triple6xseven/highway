# Rounded contact support (support2)

The published end2 integrator chose a shorter bumper-to-CG distance when the roof crossed the horizon, even with the bumper still directly below the CG. Nightclaw's cutoff could move by **30.282 cm** between two pitches just 0.000002 radians apart. A controlled descent through the real Arcade loop produced first contact on tick 1 on one side versus tick 6 on the other (42 ms at 120 Hz).

The successor retains the lightweight ellipsoid rather than introducing a per-frame mesh solver. Front/rear extents depend on the sign of the longitudinal component of the plane normal; roof/tyre height depends on the vertical component. Each extent can therefore change only when its coefficient is zero. The same signed dimensions drive touch detection, normal impulse and the gravity moment, without a new mutable state field. The controlled descent now lands on tick 1 in both runs. This remains an approximation: the chassis isn't a per-panel 6-DoF rigid body, and resting both axes upside down does not re-enable drive against mismatched planar yaw.

## Compatibility

- Exact physics IDs are independent of positional ghost format and scoring identity. The old `...-drive3-end2` integrator remains available for its recorded input and checkpoints. Current `...-support2` is advertised separately; incompatible lockstep room inputs are refused.
- `tests/fixtures/end2-nightclaw-two-axis.json.gz` was produced with the published commit `7565fd6` and the real oblique first Arcade jump (seed 321, Nightclaw). `tests/endwise-support-migration.test.js` advances that archived midair save with the same held throttle/nitro for 360 steps, hashes every full serialized checkpoint, checks its terminal values against the old build, and exercises the mixed-room rejection.
- The same tests probe both axes and every car around the support seams. `tests/endwise-checkpoint.test.js` separately suspends an actual *new-version* jump and compares its continuation exactly. No old save or public score is rewritten.
