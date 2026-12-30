# Actual Asterion damage drives (qualification-only)

This overlay begins at the exact 305-input damage graph, not the four-tile
shipping app. Original source travel and `City.step` at 120 Hz produce three
deterministic real input runs. Native uses the existing bound Stage, ordinary
touch gestures and a single authenticated physical session; no replay pose
feeds the simulation. The 38-owner archive remains qualification-only.

| Source route | Committed ticks | Owners | Actual result |
|---|---:|---|---|
| Marble Arcade centerline | 600 | 167, 149 | No damage or wall collision |
| Marble Arcade left foot | 443 | 167 | Original prop 11308 at tick 413 |
| Asterion shelter west approach | 366 | 148 | Original shelter 3 at tick 336 |

The native source feedback, including tyres, wheel patches, clock, wall
histories, traffic, checkpoint, GreenStart and street/audio ledgers, is
148,634/148,634 exactly equal to the original trace. 1,412 actual source packets
(including the three initial states) are consumed once; every duplicate is
refused. Arch and shelter matrices are altered only after the actual source
collision: 31 committed frames each. There is one unchanged physical owner per
route, a maximum four resident owners, and explicit pause/retirement.

Initial real Stage test found `unavailableShelterState` (the advanced camera
refused proximity to a dynamic shelter). The new camera projects the current
accepted pose's authenticated shelter ledger, not the guessed visual state:
only the exact nine members 1172–1180 are known, all other nearby unqualified
dynamic obstacles still refuse. The ledger does not remove any intact member;
it skips the original broken structure. Original `walls.boomLength` is executed
on all 1,412 actual camera rays with the independent original route's
shelter state: all exact (1,381 intact, 31 broken). These particular rays were
not shortened, so this is not proof of a forced camera-intersection scenario.
The old raw camera callers retain nil dynamic authority; the product
constructor still refuses new archive and start combinations without test
flags. Old 36-owner route, Orbital and damage-component host gates rerun.

The new GPU check submits actual shared Metal commands on the independent
same two collision trajectories (5 selected ticks each, animated vs intact
matrices, 20 total frames). Only the vertex matrix selection changes under a
test-only flag. It logs real color/depth differences at the same camera and
physical state, requires exact pre-contact A/A control, residency and no lost
dynamic indices. No GPU proof until Apple CI returns. Previous SDK graph and
Metal test were green at ef2d253, not a proof of this new graph.

No production activation, no player teleport, no new app, IPA, Bundle ID or
direct port changes. Wet raster equivalence, unqualified contact shapes, long
continuous routes and physical iPhone acceptance remain separate blockers.

Apple run 52822883194 compiled all 305 iPhoneOS inputs and 13 Metal
libraries (47 AIR triples), then rendered five actual damageFoot frames.
The independent intact run correctly rejected reuse of the previous
retired Stage's parked GPU owner (CityParkedTrafficError.stale). The test
now constructs one fresh GPU owner per independent Stage, identical source
assets/settings, and retains the stale guard, exact A/A baseline and all
A/B criteria. This is a fixture resource-lifetime correction, not a
claim that the source raster comparison has passed.
