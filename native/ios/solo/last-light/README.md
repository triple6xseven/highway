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
