# Build51 direction refusal reproduction

Build: **0cf6f29c446c856a0b75148b2f061ee8c3f0d409**, actual unsigned IPA 0.1.20 build51. Extracted physical resources were sealed against the original archive's SHA-256 by actual Swift constructors. Physics uses the exact shipped stock Sport clear owner, at 1/120 s, with the same admission-before-step sequence as Stage and the same contact/traffic/checkpoint/recovery policies. Only genuine command inputs are written; each run starts from actual Orbital (0,127), with no injected pose, reset or teleport. The host-only projection excludes renderer functions from CityFacadeDynamic and retains its exact shelter constants/error after SHA authentication. No user route is inferred from tick count alone.

| Input heading | Baseline distance | Committed tick | Actual refusal |
|--|--:|--:|--|
| N | 118.139 m | 510 | admission.unsupportedFootprint: 152/153 missing |
| E | 114.541 m | 641 | admission.unsupportedFootprint: 172 missing |
| S | 123.031 m | 804 | admission.unsupportedFootprint: 207 missing |
| W | 474.765 m | 1882 | admission.unsupportedFootprint: 166/184 missing |
| NW | 62.599 m | 410 | step.inconsistentGround despite resident tile 170 |
| NE | 59.083 m | 403 | step.inconsistentGround despite resident tile 171 |
| SW | 198.184 m | 1490 | admission.unsupportedFootprint: 205 missing |
| SE | 60.888 m | 623 | step.unsupportedCollider(1335) despite resident tile 189 |

Every failed tick preserved the old committed snapshot exactly. Thus the user report of failure within tens of metres in multiple directions is reproducible and is **not** an FPS issue. No route limit was removed by ignoring an unsupported shape.

## Bounded candidate (not a complete full-city fix)

The original source calls walls() on floorAt's actual next floor regardless of terrain/HeliosPool classification. The native wall kernel refused any non-terrain floor before even entering its contact loop. The original source portal 1335 is an ordinary non-rotated rectangular collider, not a directional rail. The native contact query already computes its authentic SAT geometry, but the wall response whitelist omitted it.

The candidate admits only original Helios Pool 0/1 within the sealed 38-tile archive and only that exact physically qualified rectangular portal pier 1335. All existing shape/flight/atomic checks remain. No tyre or steering numbers changed. Against the actual pinned JS source (9c9b6057e748332cb172de3b7a96a4158debb9c6) with exact same raw command tape, after patch:
- NE: 430 committed ticks, 27 real pool ticks and max pose error 1.59e-12 m. Next refusal: unqualified mast 1247 (actual source shape needs contact/roll qualification).
- NW: 482 committed ticks, 72 real pool ticks and max pose error 5.55e-14 m. Next refusal: source airborne drop from rim (needs actual flight solver, not a snap).
- SE: 12,000 committed ticks, original portal hit 1335 and contact impulses; exact source match of retained pose, velocity, ground, distance and counted hits. This long fixture did not drive away from the pier; an additional reverse/back-away check is being exercised.
- All five missing-owner directions retain the identical previous boundary and atomic failure.

These are CPU and physical-source receipts. No iPhone, Apple GPU, renderer or FPS claim. The integrated controller/Stage report should retain typed failure cause and phase, failing lane and committed location/window.

## Why the 324-height store is insufficient

The attached full height.bin is a backend transport only; the live archive still authenticates exactly 38 owners, and its decoder rejects ramp tiles and unsupported shapes. In the actual missing owners: 152/153/172 include additional Helios Pools, 153 a floor ramp; 207/184 have rotated portal rails; 205/207 have house shapes; 166 has additional marble/column/sceneProp records. Thus simply widening the allowlist would expose invalid floors and contacts. Advance by exact source floor/shape qualification and seam continuity, not by accepting unverified geometry. A separate complete arc across all these affected sectors (not just one westward drive) must precede any claim of an unrestricted city.

## Additional controlled reverse and negative controls

With the original counted portal hit at tick 624, a real service-brake-and-steering input (-1 steering) backs the car 9.001509 m away; 1,145 total committed ticks, 436 ticks of original Reverse, 3 counted hits total. Pose, velocity, height, yaw, mileage, selected ground, hit count and reverse state compare exactly to pinned source. A different reverse steering input (-0.8) is intentionally still refused at tick 840 due to an actual unqualified rounded tower contact (479); the prior snapshot is unchanged. The slow northeast drive reaches 1,134 ticks, 285 real pool ticks and 80.183 m, then correctly refuses the unimplemented airborne rim departure. One extra NW world tick on the actual original source enters flight with vertical velocity -0.08175; do not remove that limit by snapping to the lower floor.

An exploratory extra whitelist for 10 Helios poles did not qualify the next high-speed collision (1247): the existing tip guard refuses it, so **that exploratory patch is discarded**, with no change to the checked narrow wall/pool/portal patch. It is not a sufficient reason to fake a collision or skip tip handling. The checked patch preserves those guards and allows only the already qualified pool geometry and exact rectangular portal face.

Reproduction: `run-qualification.sh BUILD51_GRAPH BUILD51_IPA PINNED_OWNER_REPO` compiles the baseline and narrow patched physics from isolated scratch, verifies the same IPA hashes, asserts retained boundary/flight/corner refusals, and checks all newly admitted ticks against actual original JavaScript input replay. The `REVERSE_STEER=-0.8` fixture is a deliberate negative at a different genuine corner; no generated source state is fed back to native physics.
