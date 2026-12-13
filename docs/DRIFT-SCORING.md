# Drift scoring 2.0

New solo Sport and Pro sessions use a read-only judge after each 120 Hz physics and collision tick. A slide is earned through tyre, drivetrain and steering forces. The judge never changes grip or yaw.

![Sport slide at 25 degrees on Switchback](scoring.webp)

## What counts

- Carry more than 36 km/h forward. Hold over 8.3° of body slip for 125 ms with the rear axle sliding and carrying weight. A stopped car or a pose change alone earns nothing.
- The base rate is 3 + 15 times the absolute slip angle in radians per metre of actual forward motion. Angle credit peaks near 39°. Excess slip reduces control credit. Spins, impacts and leaving the road break the chain.
- Settle the slip angle for up to 20% more. Match the turn for 14%, drive the inside for 16% and hold low lateral speed within 20–84 cm of a rail for 20%. The car's rotated footprint counts.
- Pass within 28–160 cm of the inside rail on a tight bend for a 75 point clip, once per arc. A clean sector takes 36 judged metres and at least a second of valid sliding for 110 points.
- Cross neutral after 160 ms and 2.4 m of judged sliding. Commit to the opposite slide before the last 150 ms of the 1.6 second window to earn a transition and up to 90 extra points. Each link and every 2.5 seconds of accumulated slide add one multiplier step, up to 5×.
- A jump in position ends the chain. Point collection resumes after at least 0.8 seconds and a return to neutral. No skipped metres count. Local evidence remains editable by a device owner.

## Compatibility and reproduction

Classic, LAN duels and pre-update checkpoints keep the original scoring algorithm. Free Roam uses its original board. New Sport and Pro Drift scores use scoring version 2 and distinct personal records. Checkpoints include the complete judge state and validate against the current pose before resume.

Run `node --test tests/drift-score.test.js tests/handling.test.js`. With the stock Sport cars at 22 m/s the two-entry test makes one clean transition in each car. Test coordinates and timing are in the test file. The isolated line tests feed synthetic telemetry to the judge to compare equal arcs. The two-entry test runs real tyre and drivetrain simulation. Browser tests cannot measure phone thermals or touch latency.
