# Grounded stock native fixed-tick session candidate

**Development-only assembly gate. Not linked to the Metal renderer or a
playable game.** Exact source pin
`2bb35b1ea71b80acae63d5effbf8e616adc08274`, current stock standalone-pass
Sport/Pro/Noobies, dry, unbanked, grounded, no outer collisions/flight.

This adapter calls the existing native components in the original
`stepVehicle` order; it does not duplicate their tire, steering, torque,
suspension or motion calculations:

1. Derive initial body longitudinal/lateral velocity; original
   discontinuity condition synchronizes wheel speeds if the remembered
   longitudinal velocity differs by more than 3 m/s.
2. Reject a **positive** current original line-lock from the actual
   pre-load conditions. Zero-overlap simultaneous-pedal neighbors remain
   valid; no silent approximation of the burn path.
3. Filter steering/pedals/nitro with prior axle load and prior acceleration.
4. Calculate automatic transmission, with synchronized wheel speeds and
   the newly filtered pedals.
5. Update axle loads from the prior acceleration/suspension history and
   actual route derivative values. Compute both tire forces and scrub
   memory using that new load and the original prior yaw-rate.
6. Apply the remaining original seam, `newYawRate = oldYawRate +
   yawMoment / inertia * dt`, using exact generated stock inertia.
   Update grounded sprung attitude, then call the original trailing
   `PassMotion` with old/new yaw rate, actual forces, filtered pedals and
   rail-gap context.
7. Atomically commit the candidate. Motion owns persistent tyre speeds,
   including the original static-hold wheel reset. Tire flex/sliding
   state, output forces/slips, suspension and filtered controls are retained
   independent scalars; no state reset between ticks.

External scope: caller supplies actual dry course curvature, grade and
vertical profile; no banking, historical/tuned setup, City/free, reverse
mode, body/tumble, prototype, special solo nitro, overdrive, or line-lock
physics. A declared rail/air/body/prototype/reverse event, a zero rail gap
or collision impact is rejected. This is not a rail or takeoff detector:
those original outer mode components must be implemented, independently
qualified and consulted before interactive driving. A successful inner
step alone gives no authority for scoring, leaderboard or multiplayer.

## Native host gate

```sh
sh native/ios/core/physics/session/tests/verify-session.sh
```

The exact original JS `stepVehicle()` generates 9,580 cumulative fixed
ticks in 43 actual deterministic scenarios on the original Canyon
derivatives, with actual stock Kaido, ZXC, Veloce, Orbit, Bingo, RAMANCHIK.
The oracle compares original source with an in-memory instrumented original
at every tick and records all actual boundary values, not a fitted model.
Actual source `railContact` must return false without movement changes
and the original takeoff predicate must stay false. Inputs include partial
bottle and complete Kaido bottle depletion, holding gas while empty,
rearming, coast/stop, corner catch, initially stale wheel history, and
static spin recovery. Ten explicit original `lineLock` cases separate the
two unsupported positive overlaps from their eight valid zero neighbors.
The original modules and generated inertia are hash-pinned; the ~36.7 MB
oracle is regenerated ephemerally, never bundled.

The Swift suite consumes cumulative state without restoring any subsequent
source checkpoint, checks each typed state/seam scalar, exact discrete
gear/latches/identity and full-step numeric tolerance of absolute 1e-7 /
relative 2e-10. It then separately reruns 4,060 primary-car ticks using
the already ported native Canyon analytical route context from the
native car's own station; the original external rail-gap receipt remains
supplied. Reject unsupported modes/events and prove a late tyre-state
rejection cannot partially commit a candidate.

Source oracle equality and covered input/state bounds were verified on
Linux. Swift host compilation/parity still require macOS CI; no native
compiler is available on this worker. Do not equate this preparation with
actual cumulative native parity, a physical-device run, full vehicle
simulation or release readiness.
