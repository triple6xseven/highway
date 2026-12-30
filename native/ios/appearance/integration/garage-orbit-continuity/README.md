# Real City garage acceptance and continuity (post-39 candidate)

Build 39 (Ashley `0e95bb8`, exact 285-source graph `c31941ef…`) already
passed the independent kit, finish and orbit offscreen Metal witness. This
stage does not replace that receipt or the engineering IPA. It corrects the
three old XCUITests to use the **actual** existing menu, City launch, matching
first displayed frame, user Pause, drained Garage, UIMenu Body/Finish, and
actual preview acknowledgement before Apply. Reopening/relaunching must again
wait for the real owner. The tests deliberately require fresh disposable saves
and a supported presentation observer; never run them on the player's saves.

The original qualified controller resets garage yaw to zero on every editor
mount, and the original Body controller creates a fresh last-category history
for each open. This causes a new snap when returning to the same part row after
Finish. The exact four-owner candidate below retains yaw and the original
inspection memory for the current City controller only (not app relaunch,
other City sessions, or durable vehicle records). It seeds the existing paused
adapter before restoring the saved appearance; the first dirty command already
has the chosen yaw. No additional frame, mesh, timer or queue; no changes to
physics, Stage, Metal, input, save schema, original part IDs or release/version.
Actual first changed part from another category still focuses once; no-op,
whole-kit, repeated edits, Finish and Cancel do not rearm the same row.

Generate the exact Build 39 graph from `product-package` preparation without
linking, then:

```
python3 -B native/ios/appearance/integration/garage-orbit-continuity/verify.py /path/to/285-source-graph
python3 -B native/ios/appearance/integration/garage-orbit-continuity/overlay.py /path/to/285-source-graph /fresh/286-source-candidate
```

Verification: 2,500 executable checks on the actual original Swift inspection
model across all 25 category pairs, three stale/partial/already-overlaid graph
refusals, exact real menu and paused acceptance source checks, Swift lexical
parse of the complete 286-source candidate and the four UI test source files.
This is not a UIKit run, Apple SDK compile, physical iPhone or new IPA. The
full Apple source typecheck and actual on-device route remain mandatory before
integrating this candidate into a new engineering build. The published 38,
engineering 39 and direct port are unchanged.

Device test: separately run each of Body, Saved looks and Finish scenarios on
an independently fresh disposable native garage, both landscape orientations.
Manual orbit acceptance: change Front once → pan manually → two actual Front
swaps (no snap) → cancel/drain → Finish (same yaw) → close/drain → Body → same
Front row (no snap) → Rear change (one intentional original yaw) → manual pan →
another Rear change (no snap). The UI tests cover real navigation/persistence;
the manual device witness covers actual visual camera behavior. No synthetic
accessibility value or offscreen receipt substitutes for that witness.
