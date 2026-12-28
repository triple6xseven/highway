# City single-owner traffic session qualification (X21, host candidate)

**Actual original fictional game physics, developer-only stock local City
scope, not an activated app mode or worldwide City release.** The existing
native `CityVehicleSession` now has an explicit local traffic candidate
using X20's exact timetable/parked source registry. Existing default,
no-wall, tower, street and west archive behaviors remain as before. No
renderer, application lifecycle, real hardware, network, new physical
world regions, other vehicles/presets or route modes are authorized.

## Single actual transaction

The new policy `.qualifiedLocal(registry)` requires the exact source-locked
six-tile `.qualifiedWest` physical archive and named canonical Linux
Node24 reference. Native source starts used by the traffic test are
explicitly refused without the policy. Historical `.legacyOmitted` is the
unchanged default: traffic was historically omitted, not asserted to be
absent from the real source world. Its snapshot has no traffic ledger and
zero close-pass count, and it does not allocate the dense traffic history.
The X20 physical registry remains fixed 65,081 bytes, SHA-256
`913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5`,
original source bundle `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src`
tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.

One existing motion/support/cache lease, one actual `CityVehicleSession`,
one final wheel patch commit. No additional `CityTrafficQualificationOwner`
or second simulation is instantiated. The actual original source order is
fixed:

1. Existing original controls, tires, chassis, flight refusal, source
   selected pre-wall floor, wall response and actual wheel patch candidate.
2. X20 pure `TrafficPasses` candidate on that **same current admitted tile
   window**. Input is post-wheel body, prior committed player center,
   actual local fixed-step clock, post-wall invulnerability and pre-traffic
   filtered assists tank/empty. The original source candidate only changes
   traffic history/cache, jolt suspension/pulse, tank/empty and close-pass
   counter, not the already integrated motion/drivetrain/strutRate.
3. Original outer `City.step` clears only the earlier live pass combo
   when a counted wall hit changes from the preceding completed tick.
   Fresh first tick uses actual current count as priorHits. The additive
   value helper leaves reward/until/serial and all entity state intact;
   X20 standalone `TrafficPasses.update` semantics/equations are unchanged.
4. Original `StreetState` consumes the **post-traffic** body, not the
   preceding raw wheel receipt. Only the genuine source post-traffic
   tank/empty are persisted into the existing controls state; post-traffic
   and post-street rates feed the next source tick, retaining the already
   computed wheel strutRate and drivetrain frame.
5. All are values until the one existing wheel patch commit succeeds;
   then the complete pose/controls/tyres/traffic+street history is published.
   A missing NPC terrain tile has the distinct experimental session error
   `missingTrafficTerrain`; all previous source error behavior under the
   old policies is unchanged. Earlier traffic/patched-wheel candidates
   cannot survive a later traffic or street refusal.

Only genuine local source fixed-step trajectories are qualified. No source
state exchange feeds native runtime after construction. No fabricated
NPC pose, road pulse, tank credit, floor or intermediate state. No dynamic
traffic offset, GreenStart or other score/arena/challenge/hunt/network
semantics are introduced; the source observer explicitly rejects any
other fuel/reward stage changing the qualified result. The source
`game.traffic` array is obsolete for detecting these interactions and is
not used as evidence of absent source traffic.

## Reproduction and proof

```sh
bash native/ios/city-lab/world/vehicle-traffic-session/tests/verify-city-traffic-session.sh
bash native/ios/city-lab/world/vehicle-traffic-session/tests/verify-city-traffic-session-mutations.sh
```

The first command is the existing full grounded `verify-city-vehicle-session.sh
--traffic` gate. It regenerates original physical archive/timetable bytes,
actual untouched City.step tapes and a separate observed source twin.
Source state and observer must agree; the only per-tick native input is
the original recorded raw command. Window selection uses native committed
position and exact existing cap4. Tests also use a second independent
native test instance to prove actual missing-tile retry equality, never a
second owner within a runtime session. On Linux use an attached scratch
`TMPDIR` if the system temp filesystem is at capacity. No media or external
runtime dependency is fetched by the physics tests.

Original source cases, all uninterrupted at 120 Hz:

- `(-85,105,-pi/2)` raw gas .55 for 345 ticks, brake .85 after:
  the original X19 excluded moving **truck209 at 285**, actual curb lift
  and source roadPulse2/jolt. Continue reverse and re-enter across the
  authentic west boundary, including two genuine street contacts.
- `(-85,112,-pi/2)` same raw route: moving209/198/201 at 258/1213/1297.
  At actual tick1325 after three committed impacts a live NPC171 requires
  the western tile while the player/wheel samples are available. Evicting
  those tiles refuses the traffic stage twice without changing any actual
  patch/traffic/controls/pose/clock/props state. Re-admission and identical
  raw command exactly match the uninterrupted independent native instance.
- `(-110.5,100,pi)`, throttle1, nitro on first100 ticks then off: actual
  source clean pass at198, reward14, nonsaturated tank
  .8019191919191935 -> .9419191919191935; actual next tick has
  .942474747474749 through native committed reward/recharge feedback.
  Original same-direction source clean pass at282 is independently replayed.
- A second real trajectory with the exact same first198 ticks then
  throttle .25, steer -1 for zero-based ticks198..237, then zero.
  Real source counted single-face tower474 at509 while combo1 is live.
  `TrafficPasses.update` still reports combo1; actual outer stage clears
  combo0 while its stale until8.149999999999997/reward14/serial1 remain,
  without a new traffic destruction. Continue full source trajectory.
- Actual parked321 at136; actual source combined parked320 and street
  bollard11294 at203 from fresh `(-48.124472039297025,
  11.959459872832916,-3.0090679829596056)` raw throttle .9847524982411414.
  Prior parked destructions316 at44 and318 at143, no earlier street hit.
  At203 source traffic jolt uses pre-street velocity, then the ordinary
  prop attenuates the car; exact final pose/rates and independent ledgers
  prove source order. A **separate traffic-enabled / street-refusing**
  native owner matches 202 real raw ticks with two committed parked hits;
  its third destruction's candidate and all wheel/traffic/controls/clock
  state remain uncommitted at the actual bollard refusal twice.
- Actual original tower428 / selected-floor path is retained under the
  traffic policy. Original line-lock, rounded wall, ridge and flight
  boundaries refuse twice without advancing either ledger or the patch.

Actual optimized Swift6.1.3 Linux x64 and original Node24.24/V8 source:
**4,761** independent raw City feedback ticks. Eight NPC destructions,
three clean passes, six street knocks, one traffic/street same tick, two
traffic/curb same tick, 129 wall projections/two counted wall hits, 129
retained pre-wall floor discrepancies, 1,876 curb/1,674 reverse ticks,
seven physical seams and four live tile-window replacements.
510,580 physical comparisons, 494,854 exact; max pose1.11e-16, floor0,
controls1.39e-17, tyre/suspension9.09e-13, force1.82e-12, wall0, traffic0;
**14,352/14,352 traffic numeric comparisons exact**, 3,049,947 exact
per-entity cooldown/hide state words, 966 ordered burst entries, 338
signed-zero burst words and 6,358 ordered exact local street events. All
Float32 patch words, required cooldowns and clock exact; original full
physics thresholds unchanged. Another 22,093 original raw feedback
comparisons in the separate traffic-only pre-refusal run. No claim these
closed paths qualify all possible City drives.

Host CPU screening p50/p95 .005598/.009224ms per full native tick (n=4,761),
contact/reward tick .006360/.016335ms (n=11) and one capped 26,896-byte
resident height payload. No claim about total RAM, phone FPS, Apple SDK,
thermal performance or integrated app runtime. Historical default, tower,
street and west source generator outputs remain byte-identical to their
previous original source tapes, and their native regression gates pass;
X20 standalone registry/timetable/response gate also passes unchanged in
behavior. The independent physical response proofs and explicit source
activation boundaries remain authoritative.

Next step: combine through the designated stage/app integration owner,
not by switching the production app to this research branch. Actual
GreenStart, other route/area/flight/recovery/event roles, arbitrary
streaming scheduler, richer assets/appearance/Metal, live player controls
and physical hardware/Apple qualification remain separately required.

The amended mutation gate independently compiles the original and faulty
session source copies. It checks lost post-pass fuel, lost post-traffic
body feedback, use of current rather than prior center, missing counted
wall combo reset, lost traffic history, premature wheel commit, stale
traffic clock, ungated developer start, actual reversed traffic/street
order, and premature traffic publication before downstream refusal. A
source-level comparison alone or a compiler failure is not detection.

All ten independently compiled semantic mutants were rejected. In
particular dropping reward credit fails at real source tick198 (0.14 fuel),
missing the truck jolt fails at tick285, missing outer combo reset fails at
tick509, premature wheel commit fails the original NPC-terrain refusal at
1325, wrong stage ordering fails original simultaneous parked/prop tick203
(heave-rate error .004013518876046535), and premature traffic publication
fails the actual downstream refusal rollback after two committed impacts.
