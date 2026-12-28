# City TrafficPasses source qualification (X20, host candidate)

**Standalone native source stage, not an app mode or integrated City
session.** This port takes the genuine original post-wheel player body and
previous world center, exact local traffic clock and an authenticated
active physical tile window. It produces a value-only candidate for the
original fictional NPC traffic stage. It never advances the vehicle,
wheel, renderer, networking or app owner. The existing X19 six-tile
archive, X17 session, existing defaults and physics are untouched.

## Actual data and domain

Bundled City revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src`
tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, original
`city/signals.js`, `city/parked.js`, `city/traffic.js`. The source-only
Node24.24/V8 Linux x64 exporter regenerates a deterministic 65,081-byte
physical registry with SHA-256
`913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5`.
It contains the actual 288 scheduled cars/trucks in four roads and 16
ordered lanes, 63 parked cars in ten source-ordered groups (six in the
Helios/West archive), and every physical schedule, station, phase, speed,
size and angle field needed for this exact source response. Immutable
registry identity is checked before decoding and ordered ownership/shape
validation, sharing X19's source content digest, not a caller hash. No
asset bounds, invented vehicle records, hidden avatar or dynamic remote
records take the place of this source registry. Actual moving-car ground
is queried from the **same authenticated physical tile window**; the
original parked Y is the immutable source record. No extra terrain grid,
flat substitute or fallback to a visual mesh. A missing NPC terrain tile
refuses the whole candidate before commit, even if the player is still
in an available tile.

Source `TrafficWindow` retains only source IDs for its 12m/.4s conservative
sweep (`range=16m`, `sweep=12+.4*fastest+.001`), not old positions.
Current analytic position and velocity are recomputed in exact source
order at every query. The 2,000 source cache probes include seven actual
periodic nearest-image wraps, only as **spatial timetable** tests, not
physical-world expansion. The physical response remains stock local
ZXC31 Sport/clear grounded six-tile scope with exact named Linux Node24
reference and no trafficOffset changes. Direct component fixtures can
advance a strictly monotonic traffic clock to probe lifetime boundaries;
future real session calls must supply the actual committed 120Hz clock,
previous center and post-wheel body, not a catch-up or forged timestamp.
Airborne, loose/ridge/prototype/online scopes are outside qualification.
Original actual dynamic traffic state does not become a general world
activation or source of player scoring authority until integration.

## Exact source response

- Original four oriented parked SAT inequalities, same prior-overlap and
  moving test, seven-second hide, and repeated occupied-bay .25s extension.
- Original analytic queue/launch/cruise/brake vehicle timetable, current
  candidate and ground/vertical bounds, exact moving overlap and swept
  clean-pass clearance/direction threshold.
- Original moving seven-second hide, nine-second per-car pass cooldown,
  combo expiry6.5s, cap20 combo, cap26 reward, tank/empty and close-pass
  changes; six-burst FIFO with original 1.3s expiry (strict >).
- Original source jolt only: pitchRate, rollRate, heaveRate and road pulse.
  The actual source does not move the car, attenuate speed, change yaw,
  or rewrite the already computed strutRate when traffic is destroyed.
  Speed norm follows the same finite V8 reference used by City support;
  signed-zero and exact source arithmetic are independently checked.
- Pure candidate copies traffic history and cache. The test-only authority
  wrapper uses an existing `CityTileCache`, not a second vehicle owner;
  immutable receipt is bound to the exact current lease, window and state
  revision. Missing/foreign/stale/over-cap/invalid inputs, duplicate
  commits and retired owners cannot mutate history or admit new authority.
  Future `CityVehicleSession` must call the pure kernel under its own
  existing world lease, not instantiate this standalone host test owner.

## Real original failure fixed in the component

X19's excluded west trace from `(-85,105,-pi/2)` raw throttle .55 hits
**moving truck 209** on tick285, not a parked vehicle. Original source
burst is x=-113, y=.9302532517928237, z=110.64614555366455,
t=2.3749999999999942, speed=-12.903225806451612. Original player pulse2,
`roadSound=false`, `roadKick=-.9636961917112976`. The obsolete
`game.traffic.length` is zero throughout. The new response reproduces this
source stage exactly. X19's source counterexample remains documented and
X19's **session** remains unintegrated/unqualified for unrestricted traffic.

## Proof and measurements

Run in the existing Linux Swift/Node environment (large compiler temporary
files may require a scratch `TMPDIR` rather than a full tmpfs):

```sh
bash native/ios/city-lab/world/vehicle-traffic-qualification/tests/verify-city-traffic.sh
bash native/ios/city-lab/world/vehicle-traffic-qualification/tests/verify-city-traffic-mutations.sh
```

The generator independently observes the actual `TrafficPasses.update`
call on a source twin and proves equality with the untouched original
City.step instance after each tick. The native component receives that
source pre-traffic body/previous center and clock, not the result; native
traffic history feeds back independently from fresh state. This is a
**stage seam test**, not full native closed-loop City vehicle feedback.
Five actual source raw trajectories: truck209 at tick285, out/reverse
moving209/198/201, oncoming and same-direction clean passes, parked321.
Another direct source component corpus uses controlled physical samples
against genuine source positions/geometry (not uninterrupted vehicle
trajectories) to exercise actual parked entry/standing overlap, occupancy
extension, low relative-speed destruction without jolt, seven-second
moving expiry, altitude and speed cutoffs, invulnerability, nine-second
exact pass cooldown, cap20 combo/cap26 reward, six-burst FIFO. Source
inputs and readouts are regenerable from the pinned original JS.

Actual optimized Swift 6.1.3 Linux x64 canonical profile:

- 4,320 exact analytic position/speed probes (617 stopped including -0,
  855 truck); 2,000 exact original cached/direct queries, 1,408 ordered
  candidates, 136 refreshes, seven wraps, observed cache peak five IDs.
- 2,600 actual source City.step stage seams, five real NPC destructions
  (two trucks), two real meaningful traffic passes. 1,089 direct source
  component samples. Total nine parked/486 moving destructions,
  32 pass rewards, 494 jolts; 1,122 exact burst entries, 2,357,271 exact
  per-entity cooldown/hide state words. All **77,469/77,469 physical values
  exact**, max error 0, 5,766 signed-zero checks. Existing numerical
  comparison bounds are unchanged and exactness is required separately.
- The actual out-and-back source tick1325 already has three committed
  moving destructions when a current live NPC requires missing western
  terrain. Deliberately evicting those tiles refuses the proposal and
  rejects earlier prepared receipt; re-admission produces the identical
  candidate from the identical history/cache. Foreign/double receipt,
  duplicate clock, invalid dt/body, flight, over-cap and retirement refusals
  are checked on actual nonempty history.
- Same ordered-query host samples: cache p50/p95 .000080/.000861ms vs exact
  direct scan .000410/.000721ms (n=2,000). Cache helps median; refresh tail
  is not universally faster. Host stage prepare+commit p50/p95
  .000741/.000981ms over 2,600 actual source seam rows. Dense history
  logical data 639 doubles = 5,112 bytes, up to six 48-byte burst records,
  cache at most 288 IDs, observed five IDs in query corpus. The one test
  active height payload is 26,896 bytes. No whole-process RAM, physical
  iPhone FPS, heat, real app or Apple parity claim.

Next step: integrate the existing single `CityVehicleSession` outer
transaction with the new pure traffic kernel **after authentic wheels and
before StreetState**, preserving unchanged pre-traffic chassis/drivetrain
readouts, authentic local `clock`, previous pose and committed floor,
traffic history/closePasses, post-traffic heave/pitch/roll/road pulse and
post-pass tank/empty before street contact. Source also runs GreenStart and
other game-stage behaviors; those are not this TrafficPasses port. Require
actual uninterrupted native feedback (including the original truck209
boundary, pass and parked paths), atomic failure/retry, and separate Apple
qualification before any real mode activation.

A separate original-source probe for that next closed-loop gate starts
`(-110.5,100,pi)`, throttle1, nitro on for the first 100 ticks then off.
At tick198 source rewards a pass, tank .8019191919191935 ->
.9419191919191935 (reward14, no destruction). This specifically witnesses
non-saturated tank feedback; this source-only probe is not part of the
current native stage qualification counts.

Ten separately compiled optimized semantic mutants fail the gate: missing
source registry hash, stale .4s cache window, wrong truck jolt, hidden
expiry `<=` instead of `<`, missing parked occupancy extension, incorrect
pass cooldown, oversized burst FIFO, wrong same-direction pass clearance,
substituting player floor for actual moving NPC floor, and missing traffic
state revision on commit. Compiler errors cannot count as detections.
