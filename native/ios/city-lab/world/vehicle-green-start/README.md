# City native GreenStart — X22, restricted developer candidate

This extends the explicit native **local stock ZXC31 / Sport / clear**
session, not the current iPhone app. The original source is
`9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, especially
`city/signals.js` and the outer order in `city/drive.js`.
The original JavaScript is never rewritten or replaced in the test.

## Ownership and stage order

`CitySessionGreenStartPolicy.qualifiedLocalStock` is an additional
explicit developer opt-in. The legacy defaults, including the X21
qualified traffic lane by itself, still omit this stage and allocate no
GreenStart history. The new lane needs the source-locked six-tile west
archive, the named Node24 Linux x64 reference profile, the qualified
tower-wall policy, and X21's authenticated local traffic registry/clock.
The stage cannot grant tile admission. Street contacts remain either
explicitly qualified or the existing fail-closed street-contact guard.

There is one motion / tyre / floor / wheel / traffic / street owner. The
new pure step runs **after** actual StreetState, with the committed
candidate's post-street speed/center/azimuth, filtered pedals and reverse,
post-TrafficPasses tank/empty, and that same 120 Hz traffic clock. The
original outer wall-hit combo reset still runs before StreetState. The
new stage changes only the tank, empty flag and a value-type history
(count, stop identity, latched arm, warp, across, red-stop start,
cooldown, and last candidate clock). It does not re-run motion or
drivetrain. Pause, failed admission, failed input, foreign/retired
ownership and unsupported source contacts cannot partially publish this
history. The existing final wheel commit stays the only write boundary.

The 22 immutable real source junction records retain exact delays,
opposing heads and source key `x*4096+z`; the original signal period is
18.6 seconds. Source rounding, ahead/side, axis alignment, red acquire
(≤.48 m/s), >.34 s stop arm, red false start (> .81 m/s or > .35 boost),
first .77 s of green, strict filtered boost > .31 and brake < .28, tank
threshold > .996, +.16 capped fuel, empty rearm and 3.5 s cooldown follow
the original GreenStart method. Source stop clearing **does not reset**
the old arm, timestamp, direction or warp fields. Fresh explicit source
travel starts have immutable warp 1 (default constructor Orbital has
warp 0); there is no arbitrary warp/restore API. The component refuses
out-of-scope coordinates, source/math profiles, malformed inputs and
nonsequential clocks rather than inventing state.

The immutable signal table contains all source junctions; it grants no
world authority beyond the current four-active-tile cap and six physical
tiles. Only the actual (0,120) Helios junction is driven in the new
closed-loop launch tapes. The full source junction table / controlled
direct-method cases are **not** a qualification of other cities or
terrain. No prototype, slalom/score/daily/arena, online/split-screen, live
travel, ridge, unsupported wall shapes, flight, renderer or scoring
authority is added. No Apple, physical phone, FPS, heat or app activation
claim follows from the Linux host checks.

## Reproduce

From the repository root, with the existing source archive available,
Node 24.24/V8 on Linux x64 and optimized Swift:

```sh
bash native/ios/city-lab/world/vehicle-green-start/tests/verify-city-green-start.sh
bash native/ios/city-lab/world/vehicle-green-start/tests/verify-city-green-start-mutations.sh
```

The first runs the established full-session gate with `--green-start`.
The second compiles an untouched copy plus intentionally faulty copies
against the same original JS tapes and checks the five historical
default/tower/street/west/traffic modes with the exact same untouched
optimized executable. Every mutant must compile and fail a semantic
assertion; a compiler error is not detection.

## Actual source receipts

The uninterrupted source City receives **only raw inputs**, just like
native feedback from fresh starts. An independent observed JS twin
checks the actual source TrafficPasses, StreetState and GreenStart stage
seams without feeding either run. The two positive source tapes are:

* Approach northbound from south of (0,120), source-travel (0,210,0). Gas plus nitro for
  zero-based ticks 0–259, brake for 260–577, then coast, gas from948.
  Source red acquire at577, arm618, exact reward950:
  source clock `7.91666666666685`, tank
  `.7267676767676668 → .8867676767676669`, cooldown
  `11.416666666666849`; next recharge gives `.8873232323232224`.
  Uninterrupted native follows all 1,180 ticks including next-tick fuel.
* Source-travel (100,120,−π/2) and first 1,458 stationary ticks before the
  same raw launch sequence. This genuinely drives the crossing
  approach; across-direction reward at2408, clock
  `20.06666666666617`, same unsaturated +.16 fuel, cooldown
  `23.56666666666617`. All 2,578 raw ticks complete, no invented flat
  road or source state injection.

Two other genuine north trajectories start gas too early (943;
cancellation at945, unarmed by green) or too late (1045; expiry1042).
Both receive no reward. Independent original oncoming clean pass
tick198 and parked320/bollard11294 tick203 are included to retain the
actual post-traffic/street stage seams; no claim that a GreenStart and
traffic/street reward occur in the same tick.

The native twin duplicates only raw source commands. Immediately before
the actual north award, with the source arm latched, remove the
necessary physical tile, reject both attempted ticks, over-cap admission,
paused/foreign/invalid-dt and NaN command, re-admit, and verify exact
same immutable snapshot as uninterrupted native. A separate restricted
no-street owner retains two prior parked impacts, then rejects the
genuine third parked+first street contact tick203 twice without partial
fuel, patch, traffic, street, green ledger or clock changes.
Retired leases cannot advance or read live GreenStart authority.
Four original unrelated unsupported branches are refused twice.

The direct-method source generator additionally invokes the actual
original GreenStart with 8,255 **controlled input** rows, exact
sequential histories, four rewards, and specific threshold, cooldown,
false-start, saturation, strict-pedal and missed-window cases. These are
method-unit inputs, not invented driving trajectories. A valid other
source junction during cooldown proves that skipping the cooldown is
observable; after expiry the next red can be acquired. All 22 source
junctions and 2,376 original signal phase boundary samples
(including adjacent binary64 words) are also checked directly.

## Measured host evidence

Optimized Swift 6.1.3, `-O -swift-version 5`, Linux x64, canonical
pinned Node24/V8 source:

* 6,484 closed-loop actual raw ticks, two standing-launch rewards, three
  physical seam crossings, five stop acquires, four arm transitions,
  400 cooldown ticks; one original traffic reward, three NPC impacts,
  one local street knock.
* 676,591 physical comparisons, 664,572 exact. Existing tolerances
  unchanged. Maximum errors: pose 6.94e−18, floor 0, controls 5.42e−19,
  tyres 5.68e−14, forces 1.71e−13, wall 0, traffic 0. All 14,333
  traffic numeric checks, 4,149,666 per-entity cooldown/hide words and
  6,494 GreenStart history/fuel/clock comparisons exact.
* 22 exact source junction delays, 2,376 source phase samples,
  8,255 direct source method inputs/histories, four direct rewards.
* Full tick p50/p95 .005438/.010086 ms (n=6,484); pure stage
  .000120/.000290 ms (n=8,255). Timings are host samples only, not a
  mobile performance comparison. One 26,896-byte active decoded
  physical height payload; GreenStart history stride 72 B on this host,
  plus the shared immutable 22-junction table, not a whole-app RAM claim.
  Final fresh-constructor-hardened exact-source gate also passed all the
  same counts and maxima (full tick .005969/.012759 ms, pure stage
  .000110/.000270 ms under concurrent compilation; separate host sample).
* The historical X21 traffic source tape is byte-for-byte identical
  (SHA-256 `89a5a27000d55ed32570e2de880e89102016fcc0bee93dcafdc796aa472d81d0`).
  The same untouched optimized executable passes the historical
  default (2,437 ticks plus 10,497 footprint probes), tower (3,484),
  street (8,662), west (4,840 plus 6,091 floor/curb probes) and traffic
  (4,761, all 14,352 traffic numeric checks exact) gates. The earlier
  standalone X21 mutation wrapper changes only its explicit Swift
  compile-source list to include the new optional stage type.
* Separate actual Swift module typecheck: removing the explicit fresh
  initializer lets an internal caller synthesize an arbitrary
  memberwise history; the final source has only `init()` and rejects
  that forged constructor. This is a compile-time authority negative,
  not counted as a semantic mutant detection.
* Twelve independently optimized semantic mutants were compiled and
  detected in the source stage equations (before fresh-only constructor
  hardening, no equation or history behavior changed): early arm at114,
  original raw false-start945, late window1042, skipped cooldown951,
  full threshold950, strict pedal950, actual wrong across-phase2152,
  actual omitted fuel950 (.16 missing), lost history tick1, wrong clock
  tick1, ungated new travel start, and actual pre-traffic tank tick198
  (.14 clean-pass reward wrongly removed). The final exact-source host
  gate was rerun after constructor hardening. The mutation script uses
  the current exact source copies when rerun.

Apple qualification should compile the new `vehicle-green-start/
CityGreenStart.swift` together with the existing X21 session owner, using
the same **named canonical source tape**. Do not silently auto-select
Darwin JS as canonical or loosen any numerical gate. The source branch,
app install link, Xcode project and renderer are deliberately untouched.
