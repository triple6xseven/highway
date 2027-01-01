# City special floor: Dawn Dial court and two parking climbs

## Actual source, not a bypass of Route limited

Source files src/city/site-solids.js and src/city/parking.js are byte-equal
in the checked Agent X checkout (`c2400efa5cdf94075fe21b2c36635b503bda8bf2`)
and current Ashley tree. `tests/capture.mjs` pins both, atlas.js, drive.js,
blocks.js and grid.js, and all 509 original src/*.js descendants
(path-sorted relative UTF-8 name/sha256 graph digest
`adb814dae3af82c73f80482bc7d20df00d3038e4f89b4ee889b8ae8508da2795`).
Changing the source blocks capture rather than silently updating the oracle.

The current native CityContactOwner.floor decides terrain, nearby slabs,
gradient and pool floor, then returns. Original JS floorAt additionally
applies dawnDialCourtFloor followed by parkingFloor. This missing finalizer
would lose the octagonal raised paving and both sloped parking climbs.
The pure Swift candidate adds only those floor decisions.

- Dawn Dial courtyard, tile **166**, center (-513,76), base source
  elevation exactly +0.0 (Float64 bits 0000000000000000). Outer eight-sided
  footprint u≤8, v≤7, u+v≤12; identical inner scaled .84 footprint;
  paving height .23 outside inner and .43 inside. Source rejects
  y<=prior or y>altitude+.44. Not a wall or enclosing box.
- Parking, tile **192**, x378…462/z140…220. First switchback x386±8,
  z220→164, height 0→7, gradient gz=-.125; second x454±8,
  z162→198, height 7→14, gradient gz=7/36. Source grants only t∈[0,1],
  y>=prior and y<=altitude+.65. At equal prior height **must** replace
  structure and slope, unlike Dawn's tie refusal.
- Both source functions use literal coordinates; no torus image is invented.
  The original player owner already canonicalizes its position. Both functions
  only update y/gx/gz/structure, they never reset the earlier out.ramp field.
  Parking climbs count as structure, despite their incline; not a rampGrade,
  rampLevel, launch or curvature feature.

## Ownership / remaining blockers

Both features are independently authored globals, absent from slab and
ordinary floor-ramp arrays; no new file/cache/shape IDs per frame.
At the original positions, their single canonical owner IDs are 166/192.
Source confirms both owner arrays have zero localRamps and no heliosPool.
This is **not** permission to admit either owner.

- 166 has six nearby/owned static records 417/418 marble, 677/679/681
  columns, 967 sceneProp (original dawn footing 2.77×2.6m, y=-.02,
  top=1). Footing remains a separate static collider; do not make all of
  court into the footing or flatten its original clipped paving. Other
  route/street/wall, renderer, spawn/traffic/checkpoint and tile-window
  gates still need evidence. The current native serial allow-list explicitly
  limits accepted ordinary Asterion shapes.
- 192 has 14 nearby/owned statics: decks 488–491, rails 492–493,
  supports 494–499, keep 742, parking fascia 1019. The original deck
  wall skip in walls.js uses **top-.55** instead of native generic
  bodyOverlap's top-.035; both deck crossings and under-deck/underside
  collision cases must qualify before any parking live route. Do not box
  across the ramps, substitute level paving, or simply widen accepted
  collider kinds/disable collision. The visual parking slabs/ramp quads,
  fixture identities and source wall behavior remain independent obligations.

## Exact integration seam (not applied)

After the existing source-static/ramp/gradient/pool decision in
CityContactOwner.floor, while the actual tile lease/current snapshot still
holds, use optional selection:

```swift
// Candidate only; extend CitySupportKind with the value identity first:
// case specialFloor(CitySpecialFloor.Structure)
if let selection = try CitySpecialFloor.select(x:x,z:z,altitude:altitude,priorY:support.y) {
    support = .init(y:selection.y,gx:selection.gx,gz:selection.gz,
                    kind:.specialFloor(selection.structure))
}
return support
```

For these owners the existing guard tile.floorRamps.isEmpty remains valid;
preserve it in the current candidate. A future general floor owner must
retain prior ramp identity independently of structure (these special
functions never clear ramp), rather than project both onto a single union.
The existing non-terrain groundLoad branch consumes gx/gz and suppresses
terrain curvature/launch, and non-terrain wheel-contact branch clears curb
memory, agreeing with original JS structure&&!ramp in these no-ramp owners.
A source pre-wall selected floor may be intentionally retained across later
wall XZ projection. Preserve that existing lease/time/history equality,
do not perform extra finalizer calls on corrected positions. Recovery
and checkpoint gates that require terrain must treat these as structures.
No new physics state, selected-ground ownership or motion reset.

## Reproduce isolated qualification

Use Node 24.24.0 and Swift 6.2.3:

```sh
node tests/capture.mjs /path/to/exact/repository /tmp/special-floor-oracle.json
swiftc -O CitySpecialFloor.swift tests/main.swift -o /tmp/city-special-floor-check
/tmp/city-special-floor-check /tmp/special-floor-oracle.json
```

Only fixture output is ~28 MB; regenerate, do not commit it. The fixture
generator invokes untouched original exported dawn and parking functions
on synthetic prior y/gradient/structure/ramp contexts. It also compares
unchanged original floorAt (actual authored terrain/slabs/ramp/pool/gradient
and structure result) with an isolated data-URL copy of that same function
which omits exactly the last two special-floor calls. The source copy resolves
all imports to the same pinned modules. This observes the original actual
prior floor; no Swift ground approximation is used as the prior oracle.

Receipt: **404,752 exact checks**, 83,328 synthetic rows incl. both sides
of inclusive outer/inner corners and parking edges, exact prior-height
ties and one-Double-ULP around altitude cutoffs, noncanonical world images,
and 17,856 complete actual composed floorAt rows. All selected structure
IDs and 303,552 Float64 y/gx/gz words match bit-for-bit. Original selected
Dawn 15,158, lower parking 7,205, upper parking 6,161, unchanged 72,660.
Independent source ramp context unchanged in 11,160 selected synthetic
rows. All live game mutation is still blocked; no iOS SDK / Apple GPU /
physical phone claim. No source/renderer/Stage admission or release changes.
