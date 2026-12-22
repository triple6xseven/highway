# Drive3 · driver feel, stunts and chase presentation

This input-integrator generation is independent of the positional HWG1 format. Tune2 and earlier runs still select their own archived mechanics. Modern Sport/Pro defaults and the stock competitive setup contract remain separate from per-car workshop configurations; a personal setup is not a new ranked physics class.

## Driver controls

- **Garage → ZXC mobile → Tuning → Quick setup → ZXC Raw** selects the previous aggressive stock rack, differential and clutch calibration. The fitted parts and custom adjustments are parked, not destroyed. Choose Street/Drift/Grip/Highway/Custom to use those parts again. Raw is a personal setup, not an online lobby ruleset. Intentional new stunt controls still work in Raw.
- **Low-speed gas + brake** requests line-lock: first gear, strongly held service brake and throttle, no nitro or handbrake. The loaded holding axle reacts to longitudinal force; the driving axle is permitted to slip. Adding steering progressively bleeds hold pressure and uses the existing tyre forces and an inside-wheel brake moment. Releasing either pedal returns to the ordinary solver. There is no prescribed speed, yaw, throttle automation or scored slip. Brake has priority outside the deliberate low-speed window.
- The road simulation remains 120 Hz. The camera never enters the physics or saved input tape. Camera inertia responds to actual speed and acceleration; exterior Chase is separate from the driver/cockpit, other protected views, split-screen and reduced motion. The existing city wall/boom constraint still applies.

## Chassis flight and impact

At an off-centre ramp lip the left and right supported tyre patches determine a contact lever. The impulse is divided between vertical velocity and roll inertia, with suspension loss; the test explicitly bounds the kinetic energy. A centered launch, including a paired multiplayer deck, does not acquire a forced stunt. A low side impact may trip the car only if the resulting rotational energy can pass the contact corner. Free flight retains angular momentum with damping. Body and wheels rotate together; gravity settles a landed car onto its tyres, sill or roof. A resting roof has no tyre drive and scrubs to a stop instead of recovering by itself. Use Recover to get back up. The display checks support against the equipped shell rather than moving its meshes through the road.

This remains a lightweight two-axle model: it adds a full rigid roll degree of freedom, with pitch, yaw, gravity, suspension and tyre forces, not a fully deformable six-degree-of-freedom crash simulator. It does not manufacture nose-over-end tricks on a normal jump. The City takeoff no longer snaps the physical pitch to the ramp tangent. Solo exterior fractional presentation predicts only the remainder of an already verified 120 Hz tick: in the actual City roof route, 90 Hz displayed altitude error on the measured flight intervals is 5.72 cm → 0.05 cm against the next-tick reference. No physics state is modified. Near landing, impact, warp or view/session handoff the interpolation tapers or retires.

## Verification

- `node --test tests/fleet-response.test.js tests/zxc-raw.test.js tests/tune2-drive-migration.test.js` checks the fleet response, immutable Raw behavior outside deliberate stunt input, and prior Tune2 checkpoints/inputs.
- `node --test tests/standing-burnout.test.js tests/rigid-air-tumble.test.js tests/city-flight-cadence.test.js tests/tumble-pose-contract.test.js tests/chase-mount.test.js` checks the stunt forces, optional pose contract and analytic chase mount.
- `npm run build && node tests/stunt-controls-live.mjs` enters actual packaged City through the touchscreen menu and holds independent gas, brake and steering contacts on an iPhone-size landscape viewport. It uses the real render loop and fixed-tick clock, not a mock vehicle. `node tests/burnout-input-live.mjs` checks the keyboard and controller adapters.
- `node tests/bench-fleet-launch.mjs /path/to/previous-checkout` measures response using the actual game entry points. `node tests/bench-drive3-work.mjs /path/to/previous-checkout` measures CPU use of the fixed-step simulation. Neither timing is a real-phone FPS measurement.

The publicly shared positional ghost codec keeps its existing bounded roll field for backwards compatibility. Local film/rewind, input-driven ghosts and current room snapshots support full-body roll; published older HWG1 playback is not re-simulated by Drive3.
