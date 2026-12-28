# City native checkpoint acquisition and recovery-point selection — X23

Restricted developer candidate, **not an actual Recover teleport or
native app activation**. The unchanged original source is
`9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, especially
`city/drive.js` (`travel`, `recoveryPoint`, and the checkpoint branch
after WheelContact), `city/blocks.js` (`insideSolid`),
`city/atlas.js` and `city/ramp-walls.js`.

## One owner, original order, independent opt-in

`CitySessionCheckpointPolicy.qualifiedLocalStock` is separate from all
previous policies. It requires the already qualified local stock
ZXC31/Sport/clear, canonical Node24 Linux x64 reference, X19 six-tile
archive and X22 local GreenStart chain. The previous default and all old
qualified policies still have **nil checkpoint history**. No second
terrain, checkpoint cache, physics or renderer owner is created.

Original constructor Orbital has no destination/checkpoint. Explicit
source travel seeds a point only when selected ground is terrain and
actual source street distance <8. Like actual `City.travel`, this does
**not** trust or prevalidate the seeded point against static occupancy.
Selection must revalidate it; an unsafe existing checkpoint is not a
license to restore.

Each real tick acquires a candidate only after actual WheelContact and
before TrafficPasses, outer wall combo reset, StreetState and GreenStart.
It reads the original source-selected **pre-wall** next floor (not
floor resampled at corrected center), actual post-wheel center, altitude,
speed, azimuth and odometer, post-wall impact, and the same live terrain
revision. Source guards: grounded, terrain/no ramp, v>6, impact zero,
no preceding point or >24m travelled, street<8, exact
`insideSolid(x,altitude+.7,z,2.5,false,shelters)` negative and no ramp
stop block. The acquisition owns a pure history receipt until the
existing single final wheel commit and immutable session publication.
An unsupported later traffic/street step cannot advance the checkpoint
clock or point. No history restore initializer or decoding API is added.

### Read-only original recoveryPoint

The selection uses the same authenticated existing contact/cache owner
through two read-only forwarding functions. The source query is
`floorAt(x,z,elevation(x,z))`, **not** base elevation as a substitute
for the real selected physical floor. Source computes the real ±1m
terrain gradient even though recovery reads only selected floor kind
and height. These reads therefore require actual residency too.
No reimplementation or approximation of existing pool/mouth/static
contact geometry or insideSolid.

The original cached point is eligible only inside strict 88m wrapped
distance and after a fresh safety check. Fallback follows actual
`[0,-9,9,-21,21,-36,36,-55,55]` order, vertical then horizontal,
source rounded grid (JS tie direction and signed zero), exact
two-argument V8 norm, original orientation cost
`distance + 3*(1-cos(azimuth-dir))`, strict `d<cost`, and lazy safety
evaluation. Source safety uses selected terrain, street≤8,
**original** strict solid margin2.5, then ramp stop exclusion. The
canonical trig/norm contract follows the existing City motion solver
and V8 license. No arbitrary pose input from a caller, no write or
scoring authority.

The exact qualified physical rectangle is x∈[-240,120), z∈[0,240).
Rounded vertical grid is [-240,120], so the original vertical ≠−480
path is always true, and |vertical+480|≤120 (Lyra hairpin) is false.
For the five **actual** original ground ramps (Skyglass, Roofline,
Sunrise, Long jump, Moonshot), source generator reads original
`atlas.ramps` excluding Lift and asserts the exact rampBlocksStop
prefilter rectangles are disjoint from the entire certified domain,
even with ±2.7m and .07m lip. The Swift constructor repeats this
conservative closed-extent proof on all six exact physical tile IDs.
Ramp taper/flight/rail/portal recovery is NOT thereby supported.

The source search may need terrain beyond the resident four (or even
certified six). Every competitive unknown sample refuses selection;
it is not skipped to choose a different, potentially wrong candidate.
No automatic admission or invented flat terrain. A receipt is only a
read-only suggestion bound to actual owner lease, current tick/clock,
window revision and pause epoch. Same canonical resident IDs preserve
revision; replacement and re-entry do not resurrect old suggestions.
Pause revokes previous suggestions even after resume; tick/foreign
lease/retirement invalidates them too. There is deliberately **no**
receipt-consuming warp/reset function.

## Reproduce

From repository root, actual pinned original JS archive available,
Node 24.24/V8 on Linux x64, optimized Swift (no Xcode required):

```sh
bash native/ios/city-lab/world/vehicle-checkpoint/tests/verify-city-checkpoint.sh
bash native/ios/city-lab/world/vehicle-checkpoint/tests/verify-city-checkpoint-mutations.sh
```

The first selects the existing full feedback gate's new
`--checkpoint` mode. The second compiles an untouched copy and
deliberately faulty source copies, requiring each faulty build to
compile and fail a semantic assertion. The same untouched executable
runs all six previous native session modes. Neither source JS nor
previous gate tolerances are changed. Old mutation scripts only gain
one explicit compile source; every original mutation target still
matches exactly and its edits remain unchanged. The six old full
feedback gates are rerun; old mutation suites are not counted as new
X23 semantic negatives.

## Actual source receipts

Only actual raw source commands enter native feedback. An independent
observed original JS twin checks checkpoint history at the entrance
to TrafficPasses, with post-wheel body, original ground, station and
impact. The observed tape never feeds an intermediate native state.

* Real constructor Orbital (0,127) has **no checkpoint**.
  Original `recoveryPoint` finds (0,127,0) without cached odometer.
  Real gas190/brake.95 through450 raw480 yields original checkpoint
  acquisitions at52 and231 (last point z101.66837627112447,
  s25.331623728875588).
* X22 north start (0,210,0) seeds source point s0 and acquires at
  220/327/1000/1174, final z111.63952698254991 and
  s98.36047301745032. GreenStart actual reward950, source +.16 tank
  and next tick remain unchanged. Actual across source reward2408
  and its checkpoint updates1675/1778/1949 are also retained.
* Source west reversing trajectory acquires269/966/1211/1453 with
  the original three NPC impacts. Actual clean pass trace and
  pass-then-wall-reset trace both acquire154.
* Actual fresh source travel (30,150,π/4) has no checkpoint and an
  exact equal-cost horizontal candidate; original strict comparison
  keeps first vertical (0,150,0). Source mirror (−30,150,−π/4)
  chooses signed **−0** x; no loss of source IEEE sign. At source
  travel (8,138,0), exact street distance8 is not a checkpoint seed.
* Actual source travel (−52,7,0) has terrain and source-seeded
  checkpoint s0. Source insideSolid at margin0 is false, margin2.5
  true; original recovery rejects stored point and selects (−52,0,
  +π/2). The true source floorAt gradient requires z−1, tile152
  (outside the certified six), so the native selection must fail
  rather than return that invalid stored checkpoint or fake edge.
  Actual existing trafficCombined initial query also selects z0,
  with the same missing source gradient. This is a real missing
  **gradient sample**, not a claim that center z0 is outside the domain.
* Actual source travel (108,30,0) lacks checkpoint and first
  competitive candidate (120,30,0), tile172, is outside the sealed
  six. Native refuses this missing **center** sample. No choice from
  smaller available candidates instead.

Selection witness generation calls original `g.recoveryPoint()`
independently and traces the actual source safe predicates/ordered
cost search using original `floorAt`, `insideSolid`, street and
rampBlocksStop. It verifies the returned point exactly, including signed
zero and cached odometer presence, and proves the precise samples that
are missing for a native query. No actual source position/physics state
is injected into the native feedback run.

Before any motion, test exact initial receipt revocation by pause,
foreign lease, over-cap admission, true replacement and re-entry.
Immediately before actual acquisition52, evict required source tile,
twice reject motion, reject invalid clock/raw command, re-admit and
verify the independent uninterrupted native owner at every tick. The actual original downstream NPC terrain refusal
at1325 and the real two-parked-hits then parked320+bollard11294 at203
refuse without partial checkpoint, patch, pose, controls, traffic,
green or street changes. Retired and stale immutable selections
cannot acquire authority. Actual gameplay score/spawn/warp state is
never modified by selecting a point.

## Actual host qualification

Optimized Swift 6.1.3, `-O -swift-version 5`, Linux x64, canonical
pinned Node24/V8:

* 6,979 actual raw feedback ticks, all 15 original checkpoint
  acquisitions and three travel seeds exact. Two GreenStart rewards,
  two actual close passes, six NPC impacts, four street knocks.
* 731,049 original physical comparisons, 710,556 exact; max pose
  1.11e−16, floor 0, controls 1.39e−17, tyre 9.09e−13, force
  1.82e−12, wall 0, traffic 0. Existing tolerances unchanged. All
  17,678 traffic values exact, 4,470,444 per-entity ledger words and
  6,996 source checkpoint/green clocks/histories exact.
* 145 actual recoveryPoint observations, 129 matched points
  (108 retained cached, 21 fallback), 130 exact lazy safety-query
  counts, two strict equal-cost tie omissions, one signed-zero point.
  All 16 unavailable queries refuse twice (two center, 14 gradient),
  including original unsafe stored checkpoint and missing fallback.
  132 stale receipt rejections, actual acquisition52 rollback,
  downstream NPC1325 and street203 refusal, four other source
  branches refused twice.
* Host tick p50/p95 .007982/.014622 ms (n=6,979); successful
  read-only search .003965/.006500 ms (n=129). One 26,896-byte
  active physical height payload and checkpoint history stride
  48 B on this host. The final tightened-count untouched mutation-gate
  executable independently passed the same exact counts and maxima
  (step .009154/.017537 ms, selection .004186/.006720 ms, another
  host sample). These are host observations, no whole-app RAM,
  phone FPS, heat, Apple or renderer claim.
* The same exact untouched optimized executable passes earlier default
  (2,437 ticks plus 10,497 footprint probes), tower (3,484), street
  (8,662), west (4,840 plus 6,091 floor/curb probes), traffic (4,761,
  all 14,352 traffic numeric comparisons exact) and GreenStart
  (6,484 closed-loop ticks plus 8,255 direct source histories and 2,376
  phase samples) gates, with all earlier defaults still nil for
  checkpoint.
* Separate actual whole Swift module typecheck rejects both a forged
  arbitrary checkpoint history memberwise constructor and a forged
  recovery receipt constructor in another file (fresh-only history
  initializer, fileprivate receipt authority). These are compile-time
  authority negatives, NOT counted as semantic mutant detection.
* All 14 independently compiled optimized semantic mutants detected
  on the final source and unchanged actual source tape: incorrect default
  seed; early speed acquisition tick43; early distance update tick208;
  incorrect inclusive street seed at actual west start; trusting stored
  point skips actual safety query52; replacing equal-cost candidate
  changes real tie to (30,120,+π/2); dropping signed zero changes real
  mirrored selection; incorrect solid margin bypasses missing gradient
  tile152; fake flat floor and skipping unknown competitive sample
  both wrongly accept actual west fallback requiring gradient tile169;
  early checkpoint publication changes the frozen native owner at
  original missing-NPC tick1325; stale residency receipt, stale next-tick
  receipt and resurrecting a paused receipt each fail. The runner exits
  successfully only after every faulty source compiles and fails its
  semantic assertion.
* The original X22 and X21 source tapes remain byte-for-byte identical:
  SHA-256 `2f5508920ee9e3e1a3a7c97731d33b2c0a264b03579e361eac7bb97ae1d0d5c0`
  and `89a5a27000d55ed32570e2de880e89102016fcc0bee93dcafdc796aa472d81d0`.

Apple qualification needs the new `vehicle-checkpoint/CityCheckpoint.swift`
and current same-owner session/support/motion sources with the same
named canonical source tape. No Apple/physical phone test here.
No actual Recover travel, network/peer clearance, active events,
prototype, climb/ridge, arbitrary restored history or app activation.
