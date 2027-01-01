# Original City pool-rim flight qualification (bounded candidate)

Build51 sealed physical scope 38, post-qualified pool and portal patch. The old owner,
even after allowing real pools, rejected leaving either 36 cm pool rim with
`CityMotionError.unsupportedFlight`. This independent candidate preserves the existing
`CityVehicleSession`, original Orbital start, admission-before-step sequence, physical
lease and wheel/contact/traffic/checkpoint/street histories. There is no pose injection,
teleport, fake floor snap, fabricated scene or progress receipt.

The opt-in `poolFlightEnabled` is default false and only available for the sealed 38-owner
stock Sport Orbital fixture. The new path uses the prior and next actual ground from
the same physical support/cache, source-projected Tidal AirControls / FlightTyres /
SignedMotion and existing PassSuspension. Explicit low pool drop only: pool IDs 0/1,
owners 170/171, 0.36 m departure, <=0.4 m vertical gap, <=0.5 s flight, tiny roll
only. A second query occurs solely on the actual previously unsupported launch;
ordinary grounded pool driving retains its prior single source path.

Airborne wall clearance is independently proved at actual height. New traffic/street
impacts while airborne, unsupported mast/body/crest/endwise/other-owner geometry
are refused before any history commit. The returned guard remains active on the
actual post-street body. No flight/roll collision or air recovery has been generalized.

## Exact recorded inputs replayed in the original JavaScript

| Route | Feature off | Feature on | Takeoff / land ticks | Actual airborne ticks | Grounded ticks after landing |
|---|---:|---:|---|---:|---:|
| NW | stops 482 | 620 | 483 / 515 | 32 | 105 |
| NE slow | stops 1134 | 1250 | 1135 / 1165 | 30 | 85 |
| NE mast impact | stops 430 | stops 430 | none | 0 | n/a |
| N missing terrain | stops 510 | stops 510 | none | 0 | n/a |

Real pool departure altitude NW gap 0.359659375 m and most negative vertical
velocity -2.616 m/s; slow NE gap 0.3455750469547433 m / -2.4525 m/s.
Actual native stock ZXC31 drives both approaches, exits the rim, carries the
original air kinematics and angular state, lands with axle loads returning,
and resumes the normal on-wheel source owner without a new lease.
Native command tape is replayed through actual pinned `City.step` from source
9c9b6057e748332cb172de3b7a96a4158debb9c6, not an analytic model or altered JS.

50 per-tick state fields include XYZ, signed velocity, yaw, bank, pitch, tumble,
vertical speed, spring deflection, heave, axle loads, landing flags, wheel speeds,
four exact Float32 curb-patch words, street/traffic clocks/counts and reverse.
All compared within 1e-7 absolute units (exact for booleans, words and counts).
NW maximum position component error 1.49e-13 m and axle load error 2.23e-9 N;
slow NE position/velocity and wheel frame exact, maximum axle load error
1.82e-12 N. The NE mast control's small prior float difference (2.19e-8 N)
is observed even on the disabled-feature baseline, not introduced by the flight.

Two real in-flight runs each rejected NaN steer and paused-step commands with
identical prior committed snapshot, and returned no unqualified air-Recovery
receipt. They then continued at the same tick/time with no missed physics tick.
Feature-off runs reproduce exact historic refusal, and the actual mast 1247
and missing owner 152/153 remain blocked. No unsupported collision is skipped.

## Reproduction and integration boundary

`SWIFTC=/path/to/swiftc bash check.sh BUILD51_GRAPH BUILD51_IPA PINNED_OWNER_REPO TIDAL_AIR_GRAPH`
creates isolated temp files, authenticates the donor IPA payloads and base/source
projection hashes, applies the previous checked pool/portal patch, builds the
candidate once, runs enabled/disabled fixtures, checks all negative outcomes and
replays both command tapes through the original JS. The source-only independent
projection and its tests are not a production overlay.

This is verified CPU/source physics in a limited legacy world, not a fully enabled
City, new IPA, Apple Metal rendering, phone FPS or complete original game/event
parity. Stage/product frame authorization, presentation of airborne pose/roll
and source launch/landing game-event telemetry still require separate qualification.
High-speed mast impact, broad roll/endwise collisions, unsupported curb/crest/ridge
and remaining 286 physical owners are intentionally not treated as solved.
