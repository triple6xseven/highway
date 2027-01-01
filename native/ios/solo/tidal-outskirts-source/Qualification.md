# Tidal Switchyard: finite authored outskirts, not unlimited ground

Private overlay for the existing Native Lab Swift/Metal Tidal route. No new app,
asset downloads at runtime, input assists, signing or automatic release.
Add 60 m on each side of the district using the existing road-aware height
function, mesh normals, biome tint and soil material. This is new designed
geometry, not a transfer of an original web district. At ±60 m beyond the
old limits the surface still ends. No support ever comes from a clamp, flat
plane or offscreen-only collider.

The 504 × 336 m terrain rectangle becomes 624 × 456 m (+115,200 m²).
Eight finite bands begin at the exact 3 m source spacing, then widen to at
most 12 m away from the original district. The entire old mesh is a prefix.
Existing triangles, roads, obstacles and object bounds are unchanged. The
new section reuses all 560 perimeter edges by index, with inverse winding.
The existing Tidal renderer uploads the resulting single static vertex/index
pair and draws the whole buffer. The extra 4,768 vertices and 28,416 indices
cost 342,528 static buffer bytes, not a claim about whole-app footprint, GPU
frame time, or phone thermals. Additional triangles are real GPU work.

Both physics and Metal consume those same triangles. At one shared edge two
barycentric evaluations of the same height can differ by one Double ULP,
selecting the exterior normal instead of the original normal. The candidate
explicitly retains an already accepted original surface over an appended one.
An unchanged-physics baseline and the matching candidate use the same actual
session, topology, half-open spatial grid, obstacles, ground solver, 120 Hz
clock step and original stock Sport forces. The diagnostic-only overlay labels
the actual ground lookup that failed (center/crestAhead/crestBehind/arrival/
afterObstacle or individual wheel) and its true queried coordinates; an absent
height is absent rather than encoded as zero. Recover preserves time, mileage
and remaining nitro. No extra collection, disk or network side effect.

A discarded alternative shortened the symmetric crest stencil on available
soil without adding real geometry. The ten actual drives showed one extra tick
on one route; the default and east-going routes still stopped. It is not in this
candidate. The selected candidate preserves the original exact-length stencil
and physics. The synthetic east control is only one possible heading; a speed
magnitude and chassis angle alone cannot reproduce a user drive.

**Host**: run `bash check.sh PATH_TO_BUILD51_GRAPH`, with `SWIFTC` optionally
set, against the independently pinned 316-file force input. The test rebuilds
the stock live graph. It restores the exact Build58/59 session from authenticated
literal prior telemetry edits; no other graph is accepted as that session.
It checks complete snapshot equality before the old boundary, actual
non-teleported full-throttle drives past the old boundary, retained unrelated
refusals, exact missing query locations, real Recover, old geometry/sections/
obstacles, shared edges, real grid heights and normal parity.

**Apple**: `check-apple.sh NEW_DIR` builds the actual district shader for iOS16,
typechecks the mesh for ARM64 iOS16, and renders 6 real macOS Metal offscreen
captures with independent BGRA/depth readback. Two views, prefix-only vs
full vs full repeat. Interior must stay byte-exact and already covered;
the outward view must gain actual occupied depth and color where the original
ground ended. All acceptance and negative tests fail closed. These targeted
captures are not a full app link, a displayed iPhone frame, or an FPS benchmark.

**Release boundary**: apply the two owners from `overlay.py MESH OUT_MESH SURFACE
OUT_SURFACE`, and the third from `diagnostics.py SESSION58 OUT_SESSION`, only
in a new selected graph after checking the base SHA. Product activation needs a
full iPhoneOS SDK link, artifact verification and on-device landscape test (look
across the new terrain, drive, recover, compare frame tails/heat). Rollback is
the original three owners; the shipping branch's historical source files,
release identity, and save data are not modified by the qualification.
