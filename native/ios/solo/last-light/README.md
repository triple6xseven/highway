# Last Light native street route + echo AI

Original City Last Light graph as emitted by actual JS terrain/road/
collision-aware lightStreets(): 285 reachable vertices in original
BFS order, 1,042 directed edges in original adjacency order. IDs
are stable and append-only for this source version; corrupted graph is
refused. Fast direct-cell nearest query with exact BFS-order tie fallback.
Sixteen reused incremental BFS fields, fixed 285-slot queues; no
pathfinding on every render frame. Native movement preserves the
original stable per-driver/per-junction tie rule, two-block roaming
detour without immediately returning through the same junction,
required-route shortest exits, corner brake speed, U-turn low speed
and 1.35 rad/s rate, acceleration and continuous corner arc. Does
not give a bot a teleport or a second local physics owner.

The original 33-point corner query is implemented with typed read-only
geometry results. The actual native City owner must supply original
street distance / solid / prop / ramp evidence at each sampled position;
unknown queries refuse arc short-cuts, not fabricate permission. The
test-only original-source capture supplies these real JS query values
for qualification, NOT an installed geometry provider. For the live
full Last Light event, the renderer and world physics must first admit
the complete 285-node scope; current bounded City preview does not.

Tests use exact source lightStreets, nearest and echoDrive, plus a
test-only export of original private nextHop. All 162,450 directed
route choices (285x285x2), 500 near/grid tie samples, 24,000 original
bot movement ticks, 141,916 numeric comparisons and 658 real arc
query points across 21 attempts match (19 accepted cuts, 34 junction
transitions; maximum absolute residual 1.1368683772161603e-13 on local
Swift/Linux). No simplified guessed turns. Invalid graph/state rejected.
The accompanying `NativeLightHeat` restores the original offline single
captain event rules: deterministic seeded start/drop positions, nine
echo rivals, timed challenge and finish, rank/charge/cell pickups,
shrinking storm, continuous crossings, elimination, dash and solo
timeout. One 1/30 s update supplied by the existing City owner; no
new frame clock or mutation of the actual driver physics. The owner
provides observation and real geometry queries. The seed is explicit;
there is no unbounded/random callback into the reducer.

Five seeded runs execute actual original LightHeat/observeDriver and
echoDrive (only a test-only geometry reporting hook). 12,868 ticks,
925 full snapshots, 2,085 real corner queries and 42,690 numeric
comparisons match, max residual 1.1368683772161603e-13 on local
Swift/Linux. Includes run/dash/done, duel, finish, storm elimination,
warp/left, timeout, and three-cell solo objective; invalid/missing
pose and completed challenge refused. This is the one-captain event
rules/motion candidate, not online room authority. The outer mode
entry, actual full-world geometry owner, event presentation, rewards
and save wiring remain uninstalled; do not unlock the mode early.
No live City, no score or online changes, no fourth app.

## Local event lifecycle and native HUD seam

`NativeLightRound` ports the outer original offline `LastLight` entry,
honk, progress, result, release and navigation behavior. It has no
ability to travel independently: the owner gives the explicit ticket,
executes original grid travel/reset, supplies the observed newer warp,
exact spawn and all 285 qualified graph IDs, then admits the receipt
once. A bounded City preview, stale ticket, wrong stage lease, missing
or replayed authoritative 120 Hz tick, prototype/ridge, practice or
street-duel session cannot activate it. Every fourth accepted physical
tick advances the exact original 30 Hz heat; no display callback debt,
catch-up, second clock or player physics changes. Nitro refill is a
one-shot +0.55 intent, result/release are stage-owned, not saved or
submitted. If the event step throws the owner must discard the entry
and release the existing stage effects, never retry uncertain state.

`NativeLightCue` is the original local cue projection and
`NativeLightHUD` is passive UIKit content, host-placed in the safe area,
with no timer or input capture. Cue text removes the emoji-capable flag
glyph; vector icon may be authored separately. No HUD placement, world
coverage, renderer or actual travel owner is fabricated here.

Six original outer LastLight scenarios execute actual source enter,
update, honk, navigation and lightCue with controlled committed poses:
37,228 120 Hz ticks; 1,608 cue samples; 1,024 original geometry queries;
3 refill intents, 6 release and 6 retirement events match. Includes
challenge, charge, danger, edge, final, out, sprint and victory; negative
partial-world, stale/replayed travel, wrong owner, missing tick,
practice/duel, cancelled/re-entered and duplicate release. Source fixture
uses scripted pose observations, not live physical or GPU integration.
Apple UIKit/SDK qualification is separate. Do not expose Last Light
until the real complete City owner supplies travel + coverage + geometry
and the existing HUD/scene integrator binds this seam.
