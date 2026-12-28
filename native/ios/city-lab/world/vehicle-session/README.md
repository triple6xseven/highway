# Independent native City ground feedback (isolated session lab)

**A genuine self-contained native driving kernel for the admitted grounded
City slice. Not a shipping City mode or a complete map.** Previous labs
qualified the actual topology/floor, curb patch support, signed body/world
motion, City controls/engine, and actual load/tyres/suspension boundaries
with source intermediate observations. This session now owns the whole
accepted 120 Hz feedback loop. In the closed-trajectory test, after a fresh
start **only the recorded raw input commands enter the native owner**.
The original JS state is used after a native tick for verification, never
supplied back to the native body, controls, forces, wheels or suspension.
No alternate Canyon simulation, JS bridge during native steps, invented
flat route, full City claim, or shipping application activation.

## Source and bounded lane

Actual bundled City v4 commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.
The original `City.#stepPhysics` in `src/city/drive.js`, real `floorAt`,
`motion`, grounded flight/readouts, `WheelContact.update` and
`StreetState.tick` establish the sequence. All force/controls/suspension
coefficient source gates from x9–x12 are retained. The source loader still
owns the four real Helios chunks 170/171/188/189 and their actual geometry;
start defaults to the real registry Orbital `(0,127)` heading 0. Additional
explicit developer fixture starts use source `City.travel` coordinates
for seam/curb/grade and unsupported-contact tests. They are not a generic
save/load input or warp authority. The isolated crest witness seeds the
same explicit initial source speed at the same actual terrain, not a
regular player launch.

Local bare original City, clear weather, stock ZXC31 Sport/default analog
assist, no tuning, traffic, event gates, arena/extra solo nitro, wet/loose
trails or network roles. Standard nitro, steering, braking, reverse and
real suspension/curb effects remain live in the accepted grounded lane.
The default `.refuseBroadPhase` lane refuses an original positive line-lock,
free flight/crest, body contact, ridge handoff, possible static wall,
actual street prop touch or absent required tile before committing any
part of the attempted tick. An explicit separate host-lab
`.qualifiedTowerFaces` policy is described in the [wall response
qualification](../vehicle-wall-response/README.md); it admits only the
authenticated single upright non-tipping tower-face cohort and preserves
original selected pre-wall ground across corrected wheel patch/next motion.
The independent `.qualifiedLocalProps` street policy is described in the
[street-response qualification](../vehicle-street-response/README.md).
It enables only the bounded local post-wheel source prop stage in this
host lab; tower-face response must still be explicitly authorized by its
separate policy. Both experimental policies require explicit named
`.node24LinuxX64` source math. No production activation or default policy
change. The
remaining actual City modes, collisions, traffic, street destruction,
recovery, events, scoring, rendering, app UI and Apple hardware are
explicitly outside this qualification.

## One native owner, one candidate, one commit

`CityVehicleSession` privately owns its active `CityVehicleMotionBridge`,
which in turn owns the same single `CityVehicleSupportOwner` and admitted
contact/tile cache. The immutable committed snapshot retains actual
previous physical support identity, cumulative source time, pose, filtered
pedals/gear/engine, force outputs, sprung attitude/heave, signed equivalent
wheel speeds/flex/scrub and exact four curb patch words/time. Its fixed
120 Hz `step` proceeds in the original order:

1. Prepare x10 input from the *previous committed native state*: strip
   previous curb lift, validated actual prior floor and velocity-direction
   `normalAccel`, original reverse gate and body frame reset/resync.
2. Advance x11 controls/drivetrain from previous native state; feed the
   exact filtered controls and signed body observation into x12 real City
   load/heave, both tyres, moment and upright suspension.
3. x10 signed world motion and actual next floor/grounded-readout candidate
   (no invented wall, terrain, ridge or flight response). Preserve the source
   **post-motion** wheel speeds/rates, including the stationary return's
   zeros, not the earlier tyre-only wheel outputs.
4. Calculate, but do **not** commit, x9 authentic wheel patch effect at the
   selected next support. The body carries real strut/heave/deflection and
   pitch/roll rates from the completed force stage. Reject if a second
   height-adjusted support query exposes a different floor than the
   original selected next floor. Apply real curb velocity/suspension/pulse
   effects to the candidate, no duplicate curb lift.
5. In the unchanged default policy, run the exact original *read-only* `StreetState` range,
   altitude, speed and footprint test on the **post-wheel candidate**.
   Use the authenticated actual source contact IDs and their sealed
   footprint geometry, including swept finite fence, table/stools,
   circles and ordinary rectangle. Source challenge posts are absent in the
   bare local source lane. Reject on the first actual possible contact,
   rather than invent a breakable response or ignore an obstacle. No
   mutable StreetState, knock log, traffic, score or cosmetic collision.
   The separately opted-in local street candidate instead runs the exact
   original pure street kernel on the same admitted window and genuine
   post-wheel body. Source velocity and yaw/pitch/roll/heave rates and
   local hit history are returned as values; pre-street wheel/drivetrain
   memory, ground selection, patch words and stale strutRate are retained.
   No secondary wall/street/cache owner and no renderer effect.
6. Build and validate the full next native value. Only now commit the
   proposed x9 wheel patch exactly once, then publish the full snapshot.
   No later operation that can fail or mutate an unrelated owner remains.
   Failed/missing/stale candidates retain previous pose, clock, force
   state, controls and patch memory. Missing tile admission can be retried
   from that same state (no reset or catch-up). Pause/resume merely gates
   stepping; retired leases cannot resume or admit. Retirement drops
   the session's immutable decoded window reference as well as cache ownership.

Two minimal existing seam changes are essential for this atomicity:

- `vehicle-support/CityVehicleSupport.swift`: original `wheelContact` still
  has the same direct API and performs the exact old numerical work. Split
  into pure `prepareWheelContact` plus one-time `commitWheelContact` bound
  to active lease, window revision, patch-history revision and source time.
  The existing direct call simply prepares then commits. Clear/reset or
  replaced owner/window invalidates even a previously calculated candidate;
  duplicate commit fails. Source expected-next-floor can be supplied and
  compared before any patch mutation.
- `vehicle-motion/CityVehicleMotion.swift`: add actual initial-floor query
  and staged grounded+wheel candidate/commit at the existing private support
  owner. No change to signed motion, source controls, floor calculation
  or existing prepare/finish/settle API. Neither an ad hoc second cache nor
  a mutable contact object is leaked to the session.

## Actual independent source gate

```
bash native/ios/city-lab/world/vehicle-session/tests/verify-city-vehicle-session.sh
```

The oracle archives original pinned JS/JSON only; **no source patch or
runtime observer**. A fresh actual original `City` runs uninterrupted fixed
raw-command tapes. Accepted source steps require zero wall/prop hits,
zero traffic, no actual ridge/flight and real admitted geometry. Native
fresh starts are created independently from the sealed source spawn /
explicit developer source-travel constants. The actual original expected
full body, floor, controls, suspension, tyre forces, clock and patch
snapshot are read solely by the test after each native step. Actual source
`StreetState` or source crest/ridge/wall/burn witness establishes each
negative boundary. None of these source observations feed native physics.

Positive genuine tapes: Orbital cross z=120 and park, standard nitro to real
upshifts (original gear2 at tick252, gear3 at tick373), empty/rearm, actual
turning/nitro, east tile seam, actual reverse and reverse nitro-to-brake,
real curb falling-edge and safe sloped curb. The two curb trajectories
return actual curb lift to exactly zero, with native history carried across
all steps. A source contact with **lamp ID 6033 on tick 24** is refused even
though previous ticks are independently reproduced. Actual original
conservative static wall candidate, ridge join, crest flight and positive
line-lock likewise refuse. Every refusal is retried and checked without
state/time/patch advance, also comparing the actual live support owner
(not just its copied committed snapshot). Actual missing-neighbor admission fails in a
moving route, readmission retries that exact input and matches a separate
continuously admitted native owner. Repeated pause/resume does not create
new time or fractional catch-up; foreign/retired leases and invalid inputs
cannot advance, and direct wrong-floor/stale/duplicate/reset patch
preparations cannot commit.

A separate 10,497-source-probe set compares the exact original
`contactsAt`/`streetTouches` first contact ID (or clear) over all sealed
real street records and their actual footprint rotations, speed/height
range edges and positions. It is not a street collision-response test.
This covers all 15 non-challenge first-contact kinds in these tiles,
including fountain, pot, table/stools, railing, lamp, palm, signal, and
ordinary rectangle shapes. Source query order and exact contact identity,
not just the count, must match. Challenge posts remain disabled as in
bare `City` with no events attached.

## Host evidence

Actual optimized Swift 6.1.3 Linux x64 and Node 24.24/V8 source gate using
the explicitly named `.node24LinuxX64` profile (the production default
remains `.platform`; there is no Darwin/ARM auto-selection). Strict per-field
comparison limit is unchanged from previous stages: absolute `2e-12`,
relative `2e-13`, with exact discrete predicates, source patch words, clock,
cooldown, floor identities and first prop contact IDs. No threshold or
force coefficients widened to produce this result.

| Genuine independent witnesses | Result |
| --- | ---: |
| Fully committed native 120 Hz feedback ticks | 2,437 |
| Source boundaries refused twice without any partial commit | 5 |
| Numerical source comparisons / exact numeric equalities | 235,031 / 229,200 |
| Tile seam crossings / reverse-held / actual upshifts | 7 / 218 / 2 |
| Real curb-lift / road pulses / graded ground / stationary | 291 / 4 / 243 / 141 |
| Actual nitro empty rearm / missing tile retry | 1 / 1 |
| Original source footprint probes | 10,497 |
| Exact first-contact IDs / clear / non-challenge kinds | 3,850 / 6,647 / 15 |

Max absolute error across the **independent feedback trajectories**: pose
`7.105427357601002e-15` (movement/pose values), floor **0**, controls and
engine `2.546585164964199e-11` (rpm/torque-scale values under relative gate),
tyre/suspension `1.8189894035458565e-12`, force `3.637978807091713e-12 N`.
Exact four Float32 curb patch words, ready/cooldown and source accumulated
time at every accepted step. No source previous-state injection.

Host-only steady full native tick CPU time (five 420-tick trials after a
warm-up, each with a fresh native owner, 2,100 samples): median **0.004527–0.007472
ms**, p95 **0.006149–0.010135 ms** over two clean host runs with 2,100
samples each (the slower one ran alongside other compiler work). Includes the native force loop, actual tile
support and negative contact/admission checks. The four resident decoded
terrain heights use **26,896 bytes** of actual Float32 payload (not total
process RAM, compressed archive or other metadata). Retirement releases
resident window references. These measured CPU costs exclude rendering,
Apple Metal, UI, network, streaming uploads and mobile thermals; no iPhone
FPS claim or Mac qualification follows. All existing app targets remain
unmodified and these City labs are excluded from shipping targets.

Eight independently compiled optimized Swift mutants each produced actual
RED, without changing source tolerance or real fixture:

- skip street refusal: actual-street-contact/24 advanced into lamp 6033;
- commit patch before validating street: the actual hidden wheel owner
  changed on refusal (and previously a repeat failed `invalidTime`);
- skip single patch commit: orbital-cross-park/1, actual wheel owner differs
  from the published snapshot (earlier original body-only comparison failed
  on curb-falling-edge/60 with velocity error `0.0015312214632485777` m/s);
- retain pre-stationary wheel force outputs: actual-reverse/290 wheel speed
  `0.049394751335076696` m/s instead of zero;
- drop real curb angular-rate feedback: curb-falling-edge/60 pitch-rate
  error `0.006765723036076973` rad/s;
- ignore patch-history revision: invalidated plan succeeded after reset;
- omit expected next-floor identity: wrong physical floor admitted;
- approximate source swept rail with generic box: actual street footprint
  probe 2466 lost original contact ID 9986.

The independent original x9 support gate (2,391 actual load, 1,792 curb,
132 wheel-step traces, all original negative controls) and x10 motion gate
(107,447 original source numeric comparisons, all original refusals and
whole-owner tests) were both rerun GREEN against the staged seam changes.
All three Xcode project generator checks (baseline, restricted practice,
practice UI tests) remain unchanged. Actual device/Apple qualification is
separate. Next: an explicitly isolated native City practice app that binds
this one committed session to already qualified terrain/vehicle/render
owners and actual touch input, maintaining the conservative boundaries and
performing the independent Apple build/UI/frame/geometry/device gates.
Full City with wall, street impact, flight, traffic and online semantics
remains a separate expansion, not implied by this grounded slice.
