# Full City frontier / physical-source architecture audit

Read-only current hardened Combined41 candidate, not installed or shipped
scope. No repository write, CI, activation or floor/wall permission.
Original source 9c9b6057e748332cb172de3b7a96a4158debb9c6,
tree b6ee798ba74c022ec92094864d083bbe56fb7cd1; full collision-source
SHA cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48;
combined41 SHA 3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69.

## Authentication and evidence

All 324 original collision payloads and 324 Float32 tile-height payloads
matched the sealed per-owner hashes and dimensions. All 648 true
east/south toroidal edges share 41 exact height words each: 26,568 word
comparisons, including 36 wrap edges (1,476 words). Storage identity only.

Original Node source sampled 3,888 lane proposals (six offsets near each
adjacent grid junction; -17...+17 m, one-metre sampling; 136,080 samples),
original atlas.street, elevation, floorAt and insideSolid(.7m body
height, 2.4m conservative margin). 3,810 proposals pass sampled street<=8,
terrain-only support, no sampled solid occupancy and no loose trail.
Selected lanes have no source stunt-tune sample and exact 9m required
halo entirely in proposed owner set; reject all wrapping seams/halo
footprints matching current topology. Every proposed reachable group is
rechecked after discarding unreachable owners; no hidden halo-only tile.
This is candidate route graph, not continuous trajectory/swept body SAT,
terrain launch, live NPC, Recover, GPU/visual/FPS or physical device proof.

## Frontier and recommended multi-owner waves

29 exact side-adjacent frontier IDs:
97,108–114,116–118,137,152,153,155,166,173,181,184,191,198,200,201,
203,204,206,207,208,223. Inventory includes exact staticNearby and
streetOwned+contact-bin union, shape flags, region, pool/ramp, source
families, data sizes and bounded/unsupported cohorts.

| Wave (from candidate41) | New owners | Total | New static / street IDs | New halo-closed sampled road seams | Added shared height words |
|---|---:|---:|---:|---:|---:|
| Same primitive | 5 | 46 | 17 / 217 | 9 | 369 |
| First multi-owner wave | 7 | 48 | 22 / 278 | 12 | 492 |
| North smaller rock-fallback wave | 36 | 77 | 100 / 1,061 | 62 | 2,542 |
| North full bounded rectangular wave | 77 | 118 | 267 / 2,639 | 130 | 5,330 |
| South landscape / Lyra rock wave | 57 | 98 | 125 / 1,791 | 91 | 3,731 |
| North+South union | 127 | 168 | 370 / 4,152 | 209 | 8,569 |

Alternative planning sets, not qualified; north/south overlap first wave.

**First wave48** exact IDs [137,155,173,191,206,208,209]. East four-owner
strip qualifies 15 ordinary towers (same source .21m trim, exact record
areas); 206/208 qualify three source houses with same rectangular
primitive but explicit IDs; 209 has three plain keep + one plain spire
(source ordinary box branch, verify new kind/receipts).
278 prop records, including 28 cone, 9 crates, 2 urn exact new IDs,
and new physical palms 6538–6542. Exact original sampled road boundary
lane examples (a→b: offset in source tile, required owner halo):
136→137:117.5,[136,137,154,155];
154→155:117.5,[154,155,172,173];
172→173:112.5,[172,173,190,191];
190→191:2.5,[172,173,190,191];
188→206:7.5,[187,188,205,206];
205→206:5,[187,188,205,206];
190→208:112.5,[190,191,208,209].
This is actionable seven-owner wave rather than repeatedly adding
one corner. Existing physical 41 remains byte-for-byte unchanged.

**North high leverage:** original rockProfile returns literal ordinary
rectangular fallback for **37 of 147 rocks**, 58 Orchid octagons,
17 Fen octagons, 35 Lyra taper+four spurs. Do NOT approximate profiled rocks
with boxes. Source null-profile cohort includes exactly 276/277 in owner118,
237/238 in 97, 273 in116, 274/275 in117. Actual original kind rock still
needs rock broadphase dimensions w*.66 / rockDepthBound even if narrow
fallback ordinary. With explicit null-profile witness and widened mask
arithmetic, same collision kernel can be tested once by a typed family.
This removes largest road bottleneck without requiring all profiled
rocks first. North77 uses 23 of the 37 null rocks, 16 columns, 50 towers,
2 houses, 1 dome, 1 pier, 7 sceneProps. Broader north118 adds bounded
fir/lodge/other exact ordinary rectangle IDs and flags, not actual shaped
contact types. The complete **77 new IDs**, **130 source clear/halo
closed lanes**, exact static/prop IDs, flags and pose-independent road
paths are in corridors.json. Example far path:
189→171→172→154→136→118→100→82→64→65→66→67→68→86→87→88→89→107→125→143.
Current reach then spans real labels Abyss Choir, Pearl Cathedral,
Signal East, Solstice Square, Glassline. 77 strongly prioritized.

**South98 / landscape:** actual side bottlenecks 204 (rock526), 222
(rocks545,546), 240 (rock572), 294 (rocks634,635), 312 (rock652) are
Lyra taper+spur profile, not ordinary box. Once that family is qualified,
57 new owners connect Tape Beach, Night Basilica, Orrery Court
and true original landscapes. Exact path:
189→188→187→205→223→241→259→277→278→279→280→281→299→300→301→302→284→266→248→249→250→251.
Proof needs source layered rock contact, floor top mask, camera and
negative/positive exact body response; new pine heavy impulse cohort
111 IDs, 78 crates/131 cones/144 urn/41 timber; flagged district fixtures
keep original stable source placement. 206→224 alternative runs into
Long Jump ramp + different shelter ledger, not first-wave fallback.

**Side adjacency trap:** with only same/bounded ordinary primitive tiles,
the road graph can reach just 7 new owners, though 121 such tiles exist.
137→119 needs either [118,119,136,137] or [119,120,137,138].
First choice is null-rock fallback proof of 118, not source stunt tune.
120/138 have plain tower/sceneProp records but source handling stunt
strip x=480/600±13, z=(-272,240) is a real citySport/street clutch/nitro
branch; current CityMotion hardcodes citySport=true and controls require
it. 121/122 also involve actual roof stage3 serial6. Preserve separate
verified capability, not a hidden speed/physics regression.

Other key blockers: 152 pool3 + Helios posts; 153 pool2 + Sunrise ramp4;
166 actual dawn octagon floor; 181/184/207 actual new mouth rails;
192 parking decks and linear floor; 108–114 orchid/stem/rock; 198/200/201
pine-heavy prop and unpaved/rock; 203 Moonshot ramp6; 224/225 Long jump
ramp5; 226/244/262 loose siren trail. Source full inventory is exhaustive
for each tile. Root's prior special-floor and post tests remain distinct
source-backed components; no shape is silently dropped.

## Architecture recommendation before 324

1. Keep one immutable source authority over pinned CityFullCollisionStore
   (1,775,144 B) and CityFullHeightStore (2,178,592 B). Replace large
   repeated JSON+embedded heights after equivalent measurements. Do not
   create a second active cache. Existing 4-snapshot lease authoritative.
   Height/shape **read** and center **drive** eligibility must be distinct:
   verified neighbor height/curb reads can serve 9m halo while unsupported
   center floor/wall/flight remains fail-closed. Prior/current/arrival
   actual support, immutable records and original candidate order checked
   before any commit; competitive Recover probes cannot ignore unsupported
   nearer floors. This resolves repeated one-owner/halo deadlock without
   fabricating gameplay permission.
2. Use generated source-pinned **typed shape/semantic capability families**
   plus immutable exact IDs, not arbitrary global string whitelist.
   Preserve original metadata for distinct rocks, stems, rails, group
   shelters, districtFixture,vistaSupport,glasslineCourt,stage,heliosPost.
   Source prop placement and render identity may differ even if narrow SAT
   same. Independent no-overlap lane may only refuse actual query hit.
3. Fix true toroidal topology as separate qualified kernel. Current
   CityHeliosAdmission rectangle rejects wrap. Current archive seam loop
   uses id+1 without same-row guard; adding col17 tile125 incorrectly
   compares right edge with next-row col0 tile126 rather than same-row
   wrap tile108. All 36 wrap edges exact source; use explicit modular
   neighbors, toroidal connected window identity, circular footprint
   checks and original source cache seams. Do not enable wrap before
   actual driving/camera/Recover/map tests.
4. Parameterize checkpoint x envelope (+240 hardcoded today) and z
   bounds from exact capability; source negative ramp proof must be
   replaced by actual rampBlocksStop and source hairpin recovery search
   where relevant. Source CityTileGrid.admittedStreetDistance hairpin
   formula present but hardcoded to old owner IDs; qualify source 324
   queries independently from authorization. Generalize paved/gate-curb/
   trail/ripple exact support selector. Existing CityAdvancedPalmCatalogue
   historical physical 21 IDs must be replaced by sealed exact per-domain
   set, not bypassed; first wave adds five original IDs. Generalize source
   palette selection by actual owner and independent visual receipt;
   preserve original full-resource render/camera/facade packs and test all
   new visual feature classes.
5. Budget: 4 × 6,724 B = 26,896 committed physical height payload; ≤53,792
   transient complete swap. Largest authenticated serialized collision
   tile 10,022 B; generic 4-tile bound 40,088 B, transient 80,176 B.
   Exact largest 2×2 encoded collision neighborhood among recommended
   waves is 29,354 B (171,172,189,190). Combined serialized conservative
   maximum 66,984 B committed/133,968 B transient payload, **not** decoded
   Swift RSS, GPU allocation or iPhone FPS. Profile actual allocation/p99/
   memory/heat with source visual unchanged; no global preload or per-frame
   file read. Cache all missing verified bytes/decoded candidates before
   publishing, reuse unchanged cache, reject stale completion, keep
   existing Stage/renderer owner sole. Full source payloads combined <4 MB
   on disk, never allocate all decoded records as active one-frame data.

## Reproduce / artifacts

audit.py: authenticates full source, Combined41, all tile hashes and
inventory, 648 shared edges.
seams.mjs: untouched pinned original source lane/feature queries.
rock-families.mjs: untouched original rockProfile classification.
corridors.py: current 9m halo/no-wrap graph, exact candidate groups.
- inventory.json SHA 1b1d0fd8186addc47b7536aae20dfbc378d2a38aaf156cd2cc96d5c96ed6b17c
- seam-source.json SHA 2cee71a6463fc05ddf78d8ee331a82d816805593f43f6a170136db13e9320855
- rock-families.json SHA 648acc1d783b5ea22f8061a96ab75c775ed7924d4ab32a1543f50512e217e932
- corridors.json SHA 1ee2a70bde738b42210f05ecdb74d70c758894415e69575f382f3de868ed349a

All scratch outputs, no product activation or Apple/physical performance
claim. Source-based null-profile rock cohort proof is next independent lane.
