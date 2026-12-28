# City signed vehicle-motion bridge (isolated host lab)

**Not an activated City driving mode.** This is the next boundary after the
four Helios tile/cache, physical floor, and four curb-patch support labs. It
ports the original City input/departure context, body/map transformation,
signed free-motion and safe grounded readout candidates. It requires the
actual City force stages as input. The test oracle supplies those stages from
original JavaScript, not a second or approximate driving model. No force
coefficient, existing source file, app target, media or release is changed.

## Authority and source

Bundled City v4 source: commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.
The original `src/city/drive.js::pedals`, `motion`, grounded part of `flight`,
`#stepPhysics`, `src/physics/vehicle.js::stepVehicle` free branch,
`src/physics/burnout.js::twoPedals` and `src/city/atlas.js::angle` define the
seams. Stock ZXC31 `Sport`, default analog assist, clear weather, local
ordinary Orbital stop (not a climb). Four real tiles 170/171/188/189; the
original ground query remains owned by `CityVehicleSupportOwner` and the
single contact/cache behind it. No alternate terrain or render-derived floor.

The existing native `PassMotionState`, `PassMotionAfterForces`,
`PassAssistCommand`, exact stock mass/drag profile and named reference trig
are reused. The actual bundled City constructor witnesses mass 1345 kg,
drag 0.73, ZXC mobile ID 31 and the same exact ruleset as that stock profile.
The existing pass *solver* is deliberately **not** called in City: it refuses
`free` and `citySport`, and the JavaScript City rack/engine/contact map is
materially different from a zero-curvature Canyon. For example City Sport
uses the 0.83 steering-speed factor, 1.46 rack step and 36 Hz throttle/rack
path; the engine's City sprint starts at 1.72 and its standard nitro term is
0.93, and tyres use City stiffness/shape and `normalAccel` load. Merely
passing zero curvature to the pass integrator would counterfeit the car.

## Exact boundary, not a session owner

1. `CityVehicleMotionBridge.prepare`: the caller's prior physical support
   must equal a fresh query at the *uncorrected* prior world pose after
   stripping the prior curb lift. Fail closed if previous collision
   correction requires a different cached floor identity. The input state
   is immutable. Fixed 120 Hz, actual brake hold/reverse/overlap thresholds,
   including reverse nitro mapped to brake (no reverse nitro command).
   Produce the exact City context, including road `free`, `citySport`,
   `streetClutch` (off on the actual pool), grip, longitudinal and cross
   slope, normal acceleration and launch. The fixed ordinary stop has no
   climb approach clutch exception; other last stops, profiles, races,
   extra solo nitro, body/prototype/ridge/online paths are not qualified.
2. Rotate the original signed XZ velocity into the body's **departure**
   frame, zero transient local X/S/yaw/heading but preserve prior slip.
   Rebase both contact wheel speeds only on the source `abs(u-oldU)>3`
   discontinuity. Return the actual body-entry state for a future City
   control/drivetrain/axle/tyre/suspension force owner. The value carries a
   current tile lease/window revision, not authority to commit a player.
3. `finish`: use the actual supplied post-force values. The shared
   stock mass/drag, exact resistance and source stationary branch precede
   signed movement. Unlike Highway/Pass, the forward component and body
   displacement can be negative, and the world odometer still accumulates
   the positive length. Apply the trapezoidal yaw and displacement in the
   **old** axes, rotate back to map, and normalize azimuth with the source
   `atan2(sin(a),cos(a))`. Preserve original relative yaw/heading/slip and
   longitudinal/lateral/wheel history. Reject rigid body, free flight,
   nonzero burn, nonzero curvature, mismatched slope and malformed force
   results, and prove arrival tile residency. This is a candidate before
   integration with collisions/floor and wheel support, not a moved player.
4. `settleGrounded`: additionally query the same source floor at arrival,
   prove the support owner's bounded lookahead (a conservative stricter
   admission), apply the original prior/next edge and crest predicates.
   Reject actual ridge-mouth envelope, takeoff/edge transition and **any**
   original wall candidate rather than synthesize their response. An empty
   actual wall mask permits the ordinary grounded grade/bank/airPitch and
   speed/heading/slip readout branch. No source ramp deck exists in these
   four tiles. Readouts are before WheelContact, StreetState, traffic,
   events, recovery or any persisted state. This intentionally cannot
   apply street/solid collisions, update wheel patch history, integrate a
   flight, pass through a ridge mouth, or create a session or score.

The owner has no mutable player or simulation clock and does not commit the
supplied `after` forces. All outputs are immutable values; `prepare` and both
completion boundaries keep the same resident-set owner and fail on stale
leases/revisions before returning a candidate. Failed admissions preserve
previous authority; no implicit allocation/reload, fabricated tiles or
catch-up. The same candidate can be read repeatedly while paused without
changing the actual wheel patch owner. Actual `WheelContact` is **not**
called here; subsequent integration must use the exact source next floor
selected before walls, not a resampled corrected pose. No proof of complete
native City temporal dynamics is implied by testing each seam against the
real previous JS state and actual forces.

The explicit `.node24LinuxX64` profile reuses the already licensed bounded
V8 trigonometry, and the finite two-argument V8 norm uses the identical
scaled evaluation as the preceding City support lab (Copyright 2019 V8
project authors, `core/physics/math/V8-LICENSE.txt`). The default remains
`.platform`; no automatic Darwin/ARM choice or Apple device qualification.

## Direct source gate

```
bash native/ios/city-lab/world/vehicle-motion/tests/verify-city-vehicle-motion.sh
```

The oracle archives **only** original pinned JS/JSON source. Read-only
property-set observers record the actual original body reset, force writes,
signed local result, map projection and pre-WheelContact readouts during
real `City.step(1/120, command)`. No source code patch even in the temporary
archive. Every trace runs a second unobserved, deterministic original City
and verifies identical player, ground and time after **each** source step.
This includes the actual Orbital start `(0,127)` crossing the z=120 tile
seam and parking at z=83.73031096266023, real steering, eastward seam,
reverse and reverse-nitro, real curb/graded terrain, and actual pool clutch
and wall/line-lock/crested flight/ridge-mouth boundaries. Only three named
one-tick discontinuity/crest/ridge probes explicitly seed source velocity;
these are component boundary probes, not normal driving progress. The test
feeds actual force witnesses and each actual prior body state into native
boundaries. It is not a closed native trajectory or an iPhone frame test.

Actual host gate: Swift 6.1.3 optimized Linux x64 and Node 24.24.0 / V8. The
same strict test comparison tolerance (absolute `2e-12`, relative `2e-13`)
is used across the observed source values; no force or threshold changed.

| Actual pinned-source witnesses | Result |
| --- | ---: |
| Preparation (observed + independently unobserved City.step) | 2,240 |
| Signed free motion | 2,239 |
| Safe grounded pre-wheel projection | 2,235 |
| Reverse-held / negative local forward displacement / stationary | 218 / 219 / 297 |
| Prior curb lift / curved heading / graded + cross-sloped | 199 / 496 / 101 |
| Tile seam crossings / discontinuous wheel rebase | 6 / 1 |
| Real pool clutch off / reverse nitro-to-brake | 1 / 1 |
| Actual line-lock / flight / ridge / conservative wall refusals | 1 / 1 / 1 / 2 |
| Numerical comparisons | 107,447 |

Max absolute error: body frame **0**, world pose **0**, City context **0**;
grounded readouts `1.3877787807814457e-17`. All source floor IDs, discrete
predicates, stationary/reverse holds and wheel-resync witnesses exact.
Direct negative checks preserve the previous wheel memory/time on wrong
prior, missing departure and arrival-lookahead tiles, failed admissions,
stale/retired lease, invalid command/dt, unsupported rigid body, and all
seven unsupported scopes. Re-entering a fresh window yields the original
same value; no wall response or force history is privately invented.

Five independently compiled optimized Swift mutants produced actual RED
on the unchanged comparison thresholds before the final clean gate:

- clamping forward/station like Pass: actual-reverse/48, `v=0` instead of
  `-0.0029510635847644824` m/s;
- translating in arrival rather than departure axes: orbital-turn/36,
  world-X error `1.0451786099377082e-7` m;
- forcing City street clutch on: actual-pool-clutch/1 discrete source
  context mismatch;
- skipping unsupported crest/edge rejection: crest-boundary/1 wrongly
  accepted actual source flight;
- allowing a preparation from a replaced tile revision: stale window
  wrongly advanced.

The three existing Xcode project generator checks are unchanged (baseline,
restricted practice, restricted practice UI). These new files remain
outside the app targets. Next essential step: independently port genuine
City-specific filtered controls/engine, then the City tyre and signed load
context, and integrate with this same native boundary. Only then can actual
native feedback through a full City step be qualified against uninterrupted
JS trajectories; flight, collisions, rendering and device gates remain
separate.
