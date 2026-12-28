# Grounded Canyon native practice adapter (development only)

**Not wired to the app, renderer, touch input, online play or records.**
This is the next cumulative fixed-tick gate after the inner
`GroundedPassSession`, exact `CanyonPassRoute` and grounded
`CanyonRailContact` source-component gates. It is not a complete native
vehicle, game or release. The original source pin is
`2bb35b1ea71b80acae63d5effbf8e616adc08274`; only the current stock, clear,
standalone Canyon / Midnight Touge downhill practice scope is accepted
(current supported Sport/Pro/Noobies, route index 0 / layout 1 / version 4).
No tuned/legacy/City, special nitro, burnout, reverse mode, prototype,
flight/tumble, body collisions, challenge/attack/slide, online or scoring.
The already-existing recorded renderer remains separate.

## Ownership and exact stage order

`GroundedCanyonRide(vehicleID:configuration:event:forecast:online:)` creates
a **fresh** original starting-grid state. The configuration must explicitly
opt in to `resolvedRailHistory: true` and be `practice: true` (the default
inner-session gate remains stricter). The outer ride does not recreate
component owners every tick, accept arbitrary checkpoints or duplicate
motion/steering/tyres/suspension state. It holds a value-copy transaction of
`GroundedPassSession`, plus the original practice activation, time/tick,
reverse hold/speed and rail hit/cooldown/impact/gap fields. Its read-only
snapshot exposes that exact development state, not scoring authority.

The `step` order follows pinned `touge-run.js`, `Drift.step` and
`driveCourse`. It accepts a normalized `PassAssistCommand` and the exact
fixed step 1/120 s; other steps/invalid commands are refused.

1. `activatePass`: the car stays at rest and does not advance physics/timer
   until throttle exceeds `.01` or nitro is pressed. Other start commands
   remain genuine no-ops. In an activated tick, increment time and decay
   hit cooldown/visual impact using the original `CanyonRailContact`
   pre-motion helper. Clear weather has grip 1.
2. Sample **departure** station's analytical route context (curvature,
   grade and vertical derivative), and evaluate original `driveCourse`
   low-speed reverse hold/speed gate before `stepVehicle`. At positive
   station, if the original would take its separate reverse bicycle branch,
   stop with the candidate hold/speed witness instead of inventing or
   clamping the motion. At station zero preserve the original reset.
3. Run the existing inner `GroundedPassSession.step` with actual previous
   resolved `railGap`, decayed impact and departure context. Do not clear
   rail history to bypass the controlled-recovery gate. The inner session
   rejects unsupported line-lock/body/air/other contexts; a failure stops
   the whole outer transaction as well.
4. Evaluate the original **post-motion** grounded `passCrest` condition:
   `v > 19 && departureVertical * v * v < -1.08*gravity && support < .3`.
   If it would lift off, stop and retain the complete previous grounded
   state, with candidate speed/vertical/support in the receipt. This covers
   even a hypothetical same-tick touchdown: no silent flight clipping or
   zeroing. The admitted branch preserves the zero airPitch and no flight
   history required by the inner session.
5. Recompute arrival curvature at the new station, then project the exact
   post-motion body, rates, flex and retained hit/impact state into the
   existing rail input. The integrated session's validated
   `resolveGroundedRail` seam invokes the actual `CanyonRailContact` **once**,
   adopts only its permitted motion/rate changes and returns updated outer
   rail history. Never use `settleImpact` implicitly, or reset wheels,
   filtered pedals, force history, yaw or scrub after contact. The receipt
   exposes the actual pre-rail motion and input so final rail projection
   cannot hide a prior path error. The original old lateral position is
   forwarded even on this non-divided track.
6. `stepPass` increments the current **practice** tick, which has no target,
   ranked finish or submission. Commit both session and outer history
   atomically only on success. No renderer update or network call is involved.

Original `scoreDrift` / `Drift.award` are **not implemented**. They only
observe the physical state in this pinned path; the JS witness verifies that
calling the actual original award leaves all physics-owned values untouched
(there is one original local-score change in the trace). The native stage
never emits a points, finish, leaderboard or online result: every receipt
sets `scoringAvailable: false`. The rail chain field is only an inert
mechanical projection, not a stored judge/chain or a score; `newHit` is the
source's contact/hit-count event. Any non-practice/scored/online mode is
explicitly refused at creation. Unported player/route modes must not be
substituted with this scope to appear playable.

For unsupported branch/input/component errors the original previous
snapshot remains unchanged, including tick/time/activation, hit count and
state history. `stopReceipt` latches the first failed attempt with exact
branch information available and refuses to skip it using a different
command. Starting a new dev ride is explicit. No arbitrary checkpoint
injection, silent recovery, teleport, flight, or partial commit.

## Original source oracle and native host gate

```sh
node native/ios/core/physics/ride/tests/generate-ride-oracle.mjs --check /tmp/ride-vectors.json
sh native/ios/core/physics/ride/tests/verify-ride.sh
```

The generator archives the exact committed `src` tree. It starts genuine
original `Drift` / `startPass` stock practice sessions from rest on the real
route (seed 668, clear), runs actual `activatePass`, `passCommand`,
`Drift.step`, and `stepPass`. An observation-only wrapper calls the original
`guardrail` and `award` methods, recording pre-rail source state and proving
no award writes to physical fields. A separate unmodified original game
consumes every identical command. Both source games' full physical state,
player object, judge and local score are compared after **6,978** steps;
no alternate simulator or hand-authored poses are used. The pinned source
blob/tree lock and command generation are reproducible without npm/network.
Fresh shallow checkouts may use HEAD only if the entire committed source
tree matches the pin. The generated ~20.3 MB test JSON is not committed,
bundled or a valid score/tape.

| Original trace | Grounded ticks | Counted rail hits | Last native-admitted station |
| --- | ---: | ---: | ---: |
| Kaido Sport | 960 | 2 | 45.128599 m |
| Kaido Pro | 960 | 2 | 22.906919 m |
| Kaido Noobies | 960 | 2 | 47.943924 m |
| ZXC mobile Sport | 960 | 3 | 71.925789 m |
| ZXC mobile Pro | 960 | 2 | 89.980407 m |
| ZXC mobile Noobies | 960 | 3 | 72.164872 m |

All six actual contact sequences remain grounded; they drive to both rails
and continue through post-hit cooldown, not just stop at the first event.
Two further real practice sequences reach the original reverse branch
(Kaido at attempted tick 389, ZXC at 508), and full gas + nitro on ZXC
reaches actual source lift-off at attempted tick 321 near station 49.994 m.
The native expected state in each unsupported case is the **prior** fully
admitted tick, not the source's unimplemented result. The host checks both
stop receipts and atomic/latching behavior.

Totals: **7,005 commands**, 27 grid waits, **6,975 expected grounded commits**,
992 rail contacts (479 left / 513 right), 14 counted hits, 978 cooldown
contacts, 4,205 ticks after an actual hit, 2 reverse and 1 takeoff stops.
Every native test compares all stored state leaves and pre-rail/route/gate
receipts to the actual original witness, with exact discrete/optional
presence decisions and cumulative numeric tolerance matching the existing
session gate (1e-7 absolute or 2e-10 relative). No post-stop replay, scoreboard
or external action. JS oracle generation on Linux was repeated
byte-identically (including fresh shallow checkout). Swift is not available
on this host; the macOS host gate must still pass before native parity is
claimed. No iPhone performance or playable native build is established by
this stage.
