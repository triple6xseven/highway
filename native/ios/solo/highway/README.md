# Solo Highway route, traffic and scenery

Authentic existing Highway source, not a second app or a placeholder road.
Isolated owner inputs/outputs for the common native runtime. No City/Downhill,
player physics or common renderer changes.

- Rolling 241×14 road ribbon, exact 18,720 original UInt16 index corners.
  The original Rust/WebAssembly seeded spline and eight-lane Free Ride height
  profile are independently ported, including reverse direction, roadside
  offset, meters/UVs, sample/extrapolation, and rail cross-section. Same pose
  avoids rewriting the one reusable CPU allocation.
- Original Sunset Isles, Neon Deep and Moonfall transitions with continuous
  weights; real prism lanes, station and collectible bonuses.
- 40 original Free Ride NPC slots, per-lane deterministic generation,
  moving-window recycling, courtesy and braking, fixed ramp schedule,
  original archived and modern gravity/ramp poses. Supply the actual already
  integrated player observation at 120 Hz; this is not player physics.
- Source-score clock/events and prism tank/score transitions. Physical pass,
  rail/contact and jump verdicts must come from the owning simulation.
- 31 original scenic mesh/point pools (30 distinct geometry packets) from
  actual original Three.js and `public/islands.glb`, including coastline,
  gates, lamps, bridges, palm/manta, waterfalls, cliffs, district towers,
  billboards, bubbles, overhead viaduct deck/car/lights/signs, abbey,
  whales/shoals, Wraiths, original ramps/trucks and prisms. Bounded Swift
  admission checks all attributes, indexed/non-indexed layout, raw normalized
  color storage, descriptors, digest and actual pool caps.
- Native source-driven scenery/life instance placement, original matrix
  ordering, fades, visual sign data, rear view, quality, menu and point draw
  counts. Static geometry is reused rather than made per frame.

## Verification

    bash native/ios/solo/highway/verify.sh /tmp/solo-highway-scenery-fresh

Install the repository's locked Node dependencies first. The generated
scenery artifact contains only `scenery.json` and content-addressed mesh data.
Source/Swift tests use fresh disposable files. The script builds all six
production modules against the genuine iPhoneOS SDK on macOS, and runs the
compiled portable Swift checks. Optional `--metal` uses real Apple Metal
for every unique scenery buffer's private blit/readback, not visual frame
parity or physical iPhone performance. Linux refuses that flag.

Local source + Swift 6.1.2 tests: 56 ribbons × 16,870 Float32 components
= **944,720 bit-identical words**, 18,720 index corners, 72,000 independently
executed original Arcade NPC ticks, 772,790 numeric checks (maximum 2.274e-13),
540 score/collect/clock events, 37,350 scoring-clock ticks, 5,120 source prism
locations. 31 source geometry rows, 30 deduplicated binary resources,
1,032,964 logical packed bytes; 267,390 component and 65,112 index comparisons.
54 original scene configurations, 31,024 matching native instances, 496,384
matrix components (maximum absolute error 3.82e-17), identical opacity;
27 active pools (the unused Circuit chevrons and Race carrier are not
activated by the Free Ride witness). Combined 22 negative refusals.
Scenery manifest SHA256
`1e9fe178597a72dc82d046f57a721522a4a5f2aaf443b12127ec4561ca954d39`.

## Owner integration

- Update `SoloHighwayRibbon` on actual pose/route changes and borrow its
  current static index + vertex data synchronously during an owned upload.
  Do not retain its mutable CPU memory across updates.
- `SoloHighwayTraffic` accepts a validated player observation after contact
  integration; only the outer owner can decide physical rail/collision/pass
  and replay/rewind, pause or checkpoint ownership.
- `SoloHighwaySceneryPlanner.plan` and the stateful
  `SoloHighwayLifePlanner.update` supply original transforms/coverage and
  board values to the existing renderer's bounded instanced pools. The
  manifest preserves material identity/flags and exact static source
  streams. Source GLSL translation, sea/sky, effects, textures, depth,
  lighting and actual GPU rendering remain to be integrated; no shader
  substitution or visual parity claim. Existing stage owns buffer lifetime.
- `SoloHighwayAwards` owns only its score/collection state; actual physical
  event validation and persistent boards are outside this module.
- Four-lane Endurance uses the exact supported narrow road visual geometry;
  its separate moving-wave scheduler and competitive race/player state are
  **not** installed by this patch. Online, rewind, full all-mode playable
  parity and physical iPhone remain outstanding.
