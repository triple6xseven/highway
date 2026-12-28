# Scoped ZXC Sport development lab gate (not global qualification)

The full nine-scenario `verify-ride.sh` gate is **unchanged** and is not
qualified because of the recorded Kaido Pro cumulative failure. Actual Mac
precision diagnostic run `52205552211`, job `161437105413`, shows the first
native scalar difference at command133: pre-rail heading 1 ULP lower than
V8 `atan2` at identical road-frame velocity. The exact source-seeded inner
and final passes have zero strict numeric/discrete breaches in all 960
steps of that diagnostic trace (max field absolute delta 4.661e-12 N),
but the cumulative trace has 11,907 strict numeric breaches, zero discrete
mismatches and a max engine torque difference 393.89 N·m. Source-vs-source
ULP perturbations also expose a genuine opposite stationary recovery spin.
No global parity waiver follows from those results.

## Run the full diagnostic panel

```sh
sh native/ios/core/physics/ride/tests/diagnose-ride-precision.sh --all
```

This invokes **all nine** original practice traces; numeric/discrete
comparison mismatches are logged without terminating the diagnostic, and
if an actual native stop prevents further cumulative stepping, that result
is recorded and source-seeded independent steps continue from the original
prior states. It compares all state/receipt leaves with the existing
strict tolerance and exact discrete decisions, reports all native rail/hit
timelines and actual terminal outcomes, world position, 2D world velocity
and circular yaw differences (using the same pinned analytical route
projection for both snapshots). The source-seeded mode also verifies both
actual unsupported reverse/takeoff branch witnesses. A diagnostic job's exit
success means measurements were completed, **not** that failed traces pass.

## Independent restricted strict gate

```sh
sh native/ios/core/physics/ride/tests/verify-zxc-sport-lab.sh
```

This is a candidate qualification for **vehicle 31 (`ZXC mobile`), Sport,
clear offline grounded Canyon practice only**. `GroundedZxcSportLab` has no
vehicle, handling, route, weather, event, online or checkpoint selectors.
It constructs exactly that stock mode with the existing explicit resolved
rail history transaction. It is not linked into the app. It has no score,
records/online, airborne, reverse, Pro, Noobies or alternate-vehicle path.
Unsupported operations still latch a stop before committing a tick.

The independent gate consumes the **same complete original nine-scenario
oracle** and requires all three original traces for the restricted identity;
none may be omitted or truncated. No tolerance changes, fitted fixtures,
post-hoc selection of only successful ticks or bypass of the original
runtime's fail-closed boundaries. The same recursive comparator compares all
state/receipt leaves (1e-7 absolute or 2e-10 relative, exact discrete and
optional presence). It requires:

- 960 actual grounded rail practice ticks, 123 contacts (3 hits, 120 cooldown
  contacts), with continued real ride after impact;
- 507 actual grounded ticks before the original reverse branch stops it;
- 320 actual grounded ticks before the original takeoff branch stops it;
- 9 actual starting-grid no-ops, 2 latched unsupported branches, all **1,798
  commands** and **1,787 grounded commits** with complete expected state;
- exact blocked receipts and atomic state preservation, refusal of invalid
  pedals and non-fixed tick.

No local Swift compiler is available on Linux. A successful ARM macOS
strict run is required before claiming even this narrow lab gate passes.
Passing it is **not** proof for Kaido, Pro, Noobies, whole-game physics,
collision/flight, device performance, leaderboard or multiplayer, nor
permission to activate the app. The existing all-mode strict gate remains
red until independently repaired and requalified.
