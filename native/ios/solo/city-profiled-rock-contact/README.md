# Original non-null rock profile qualification (host, not activation)

Pins: reference source `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`; full original collision SHA `cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48`; existing hardened Combined41 archive SHA `3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69`. This is a new independent physical source component, no changing a production owner, scope, lease, Stage, renderer, release, IPA or source tree. No Apple/device claim.

## Exact source semantics and component ownership

- Original `rockProfile()` has 110 non-null shapes (58 Orchid/default octagons, 17 Fen octagons, 35 Lyra octagons with four pentagonal tapered spurs). Names denote source profile cohort, not a new neighborhood admission. All 110 original colliders are owner-local in the original nearby table. The other 37 original rocks are the separately qualified literal-null cohort; neither type admits the other. The source-generated 7 geometry IEEE words and 13 profile IEEE words, original pentagon normals/points/apothem plus 4 x/z/r/h spurs for Lyra are sealed exactly per original serial and owner. No dynamic runtime trigonometry rebuild of shape geometry and no generic box fallback for non-null profiles. Runtime shape objects can be prepared once on an authenticated resident tile; don't decode/create them per frame. The arrays are small bounded per rock (4 axes + 0/4 spurs) and no frame-level mesh/GPU changes. No iPhone performance or memory number is implied.
- `CityProfiledRockContact.sourceOccupancy` is deliberately the actual original **blocks.insideSolid** strict rectangle at the original altitude bounds, including the original prop placement behavior. This is conservative point occupancy, not the shape used for wall collision or roof support. No change to source prop IDs or their occupancy semantics.
- `crownContains` and `floor` reproduce original `rockTopContains` and `floorAt` selection: strict prior, inclusive altitude+.27, original nominal horizontal rectangle followed by actual smaller octagonal load-bearing end crown. Spurs do not add roof support. No floor material/terrain/wheel/landing qualification is conferred by this selector.
- `query` uses exact original `walls` broadphase, stock ZXC hull, height predicates, octagonal support at the lowest overlapping tapered core slice, then only if no core hit tests all original spur pentagons in source order. The exact source odd-polygon face/vertex support is preserved, including `opposite=-1`, strict SAT overlap, original tie and direction ordering, tapered spur altitude, and the original Lyra exception through `top+.07*h` (actual 12 hits near/above nominal top). No fake rounded-corner improvement or minimum depth chosen across the union. Returns typed `Pressure` (`.core` or `.spur(index)`), not `CityStockWallContact.faceSAT` or `.roundedCorner`; no fabricated source `solid`, bottom, or top.
- Crucial: original shaped branch invokes `strike` **without solid,bottom,top**. JS `Number.isFinite(undefined)` is false, so it is non-rollable and has zero vertical torque mass/height arm. Actual old grounded response is reused in the test-only adapter, changing only pressure source and omitted vertical trip section. Integrating a finite rock bounding top/bottom into the old rect impulse would incorrectly add an unobserved roll/tipping branch. Airborne and existing rigid tumble remain unqualified by actual grounded validation (110 each rejected). No use for another vehicle/hull until separately qualified.
- The existing full `CitySourceWallBroadphase` from the null cohort is reused without modification, including `w*.66` and area6 `max(d*.66,.37*d+.275*w)`, exact negative candidate masks and source list ordering. It does NOT narrowphase or authorize storage/drive. The existing actual `CityAdvancedChaseWorld` already contains exact octagon/frustum + spur ray clipping; no duplicated camera code or new camera authority is required.

## Linux host evidence (Swift 6.2.3 / Node 24.24.0)

The original direct one-record source `walls` execution is compared independently to the source observer which only records actual strike arguments; the source `rockContact` component branch observer is also compared to the unmodified original call. All corresponding Swift numeric checks use original JS values; maximum observed error was exactly **0**.

| Evidence | Actual output |
|---|---:|
| Profile seals | 110 (58/17/35), 37 null rejected, 1-ULP geometry tamper and wrong owner rejected |
| Original negative broadphase | 82,944 subcells across all 324 source owners (17,193 positive), 10,496 old Combined41 real active subcells unchanged |
| Isolated wall outcomes | 77,430: 37,634 core, 367 spurs, 39,429 clear |
| Spur witnesses | all 35 Lyra serials, indices 0–3 counts 81/52/133/101; 12 >= nominal top-.035 |
| Actual source projection only | 13,889; tip outcomes 0 (source shaped call has no vertical parameters) |
| Why a rectangle is incorrect | 26,001 naive rectangle SAT candidates where actual tapered shape clears, 6,854 actual shaped hits outside nominal rectangle logic |
| Original occupancy | 133,650, both actual live and prop placement tested |
| Original floor | 44,550 actual source `floorAt` queries; 3,141 crown supports and 17,500 sampled rectangle-inside/crown-outside cases (repeated altitude probes) |
| Original strict prior | 26,730 instrumented source slab selection with controlled prior; 1,050 selected |
| Isolated response/geometry numeric words | 1,968,039 comparisons, geometry and response max error 0 |
| Actual immutable current camera | 29,700 full-world rays, 19,446 limited and 10,254 clear; 36 cases limited differently by another original object than isolated rock; camera max 0 |
| Actual authenticated full height | all 44,550 original full floor results; same original ground, selected crown, gx/gz; peak height owners 1 on this sample, then retired |
| Camera + floor numeric words | 207,900 comparisons, max 0; total 2,175,939 response/geometry/camera/floor comparisons |

## Actual full-world overlaps, not just isolated geometry

`full-order-witness.mjs` independently executed all 77,430 sampled states through actual full original `bodyWallCandidates`/`walls`. Every observer outcome matched unmodified source; original fixed candidate order was retained. 77,360 full-world outcomes equal isolated result, **70 differ**, with full original 39,381 clear, 38,027 single hit and **22 true multi-contact** cases involving selected profiled rock + another original solid. This is why the candidate cannot be activated as a one-object replacement for full world. No foreign initial-owner cases or tip in these particular probes, not a general proof. Source witness hash `30ce55a8f60d713ec086474f801daa3604487ca0122858c14ecb81d5abdeb456`; retains first 12 examples per changed/multi category in generated scratch output; regenerate rather than committing 120 MiB oracle or witness exports. All actual multi/cross-owner/airborne/landing authority remains outside this component. Existing current multi-hit guard must remain atomic; no silent ignoring of additional original contacts.

## Integration seam (future, deliberately not applied)

1. Authenticate `CityFullCollisionStore` identical raw owned/nearby record. `CityProfiledRockContact(source:serial:)` must be on the one real owner graph; no new live map scope and no duplicate owner. Current source catalogue profile geometry is immutable. A runtime typed shape capability on the qualified archive can use the generated arrays and exact owner/serial seal. Prepare once with resident resource; do not make a new global mutable geometry cache.
2. `CityContactOwner` exact source `floorAt` loop can call typed profile crown check only for sealed `.rock` profile, maintain original preceding and following slabs/ramps/pools and terrain gradients. The 37 null-profile type is a separate branch. Preserve original point occupancy semantics; don't use prop-placement rectangle as wall geometry.
3. Wall candidate query must carry a distinct typed profile pressure, exact original source negative mask, initial source candidate order, re-evaluate later candidates after projection. `CityGroundedWallResponse` can share its existing pressure/strike numeric tail, with non-rollable typed case and no synthetic bottom/top/vertical torque. Verify one actual selected seam and refuse real unsupported multi-hit/airborne/cross-owner atomically. `prepare-probe.py` generates a private test-only entry into the pinned selected kernel; it is **not** an integration patch or product source. No progression, topology, or source-archive broadening is provided here.
4. Actual source current full immutable camera is already qualified for these sampled profile points; retain it and its separate shelter gates, not a second implementation. Full native Session/Stage actual road route drive, Recover, street/props and physics support landing, source parity, Apple SDK/Metal/physical XS Max performance are unqualified by this lane. Multiple-wall proof and unsupported flight need independent owners; no activation based only on sample count. South corridor's original Lyra shapes now have typed pure geometry, but this is not 98-owner product qualification.

## Reproduction

`verify-host.sh` accepts eight arguments: selected hardened Combined41 flattened Swift graph, Git source checkout owning pinned original `src`, cooked full collision directory, authenticated full height directory, exact Combined41 archive, existing `CityFullCollisionStore.swift`, existing actual camera resource root, and the previously qualified `CitySourceWallBroadphase.swift`. Uses Linux Swift and Node, verifies original source tree and files, regenerated seals, every oracle chunk, original full order witness and selected native source hashes; actual source-derived JSON chunk files generated only in temporary directory (120 MiB total). Both compile and binary lanes were run locally against exact same sources; script syntax was validated. No repeated costly qualification just for handoff. Example current scratch inputs:

```sh
SWIFTC=/tmp/swift-toolchain/extract/swift-6.2.3-RELEASE-ubuntu24.04/usr/bin/swiftc \
  ./verify-host.sh /tmp/hwy-city-product56/graph-hardened /tmp/hwy-next/owner \
  /tmp/hwy-city-full-collision/cooked /tmp/hwy-next/full-source-v3 \
  /tmp/hwy-city-product56/combined41.json /tmp/hwy-city-full-collision/CityFullCollisionStore.swift \
  /tmp/hwy-city-product56/resources \
  /tmp/hwy-city-null-rock-frozen/native/ios/solo/city-null-profile-rock/CitySourceWallBroadphase.swift
```

Exact current output and file SHA pins: source split manifest `1bae22dbc2579554a03e31f2644831f7ff4f8ac37d1b8dc43ee60821a5ff454a`; generated Swift proof `1e6997ee529c27597420c4937d4ee984213b751a05c98070295ff743d1662b20`; pure source contact `cc36b5240a9cac040f57a7683cdb9f07d602d9b2645c6723abfa67da320c0e6e`; reused broadphase `ec5a1ebddc3fec7326d6ac782b7b6f8697f492a14be0582ed0398d8e0543e53f`. Logs in scratch `result.log`, `camera-result.log`, `source-result-split.log`, `order-result.log`. Zero implementation files, graph files or Git refs elsewhere modified.
