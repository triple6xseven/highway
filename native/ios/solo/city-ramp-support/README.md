# Ramp support source oracle — numerical qualification only

Depends on the preceding pure CitySourceRampFloor + generated source ramp data. Runtime addition **CityRampSupportPreparation.swift**. Diagnostic candidate code; no physical mode activation, archive expansion, commit, flight or landing authority.

## Source branch and exact handoff

The actual pinned drive.js groundLoad computes bounded source Math.hypot(mx,mz) before branch selection. Source early clear: airborne OR v<4 OR (structure AND NOT ramp). On a selected ramp—even if the earlier roof/structure survives—normalAccel = h*1.72*(mz/d)^2; launch is 0. mz is signed world Z velocity, not magnitude, gear, forward velocity, ramp slope or vehicle heading. Source motion uses verges=0 (pre-weather terrain grip base 1) if either structure or ramp selected. No-ramp terrain queries/source launch gates stay on the original path.

Original WheelContact.update immediately clears if airborne OR structure OR ramp. Its clear() sets ready=false and quiet=0 while retaining **all four Float32 words**, including negative zero. It does not evaluate curb patches, consume setup dimensions, change body channels, or create an impulse. The next actual terrain wheel sample uses the retained history with ready=false, not a fictional fall off the curb. Terrain preparation—including falling-edge words, independent real tile queries, suspension, pulse and loss—remains original.

Candidate verifyPhase compares complete authentic earlier selected y/gx/gz, structure and ramp identity against previous actual slab+ordered-ramp phase. A current immutable CityTileWindow adapter proves tile availability from real window.tile(id). It still requires caller's existing live lease/revision proof; stale immutable window data is not authority. groundLoad / wheelPreparation consume that immutable witness, checked current owner and ordered membership, real finalized floor and body. For same-owner wall projection retain actual earlier source witness; do not reselect at corrected pose. Pool/Dawn/Parking finalizers may replace structure and numeric floor but don't clear existing ramp identity. Candidate can't independently prove finalizer; existing owner must. Unfinalized no-structure numeric floors must match witness exactly. The stage must not fabricate a prior slab/snapshot/final floor.

Candidate load cases .clear, .ramp(normalAccel:), .existingTerrain, with separate surface constructed vs existingStreetTerrain. For clear/ramp omit all forward/back queries and use launch=0. Existing terrain receives the old scalar math and authentic independent source height samples unchanged. travelSpeed is existing CityVehicleSupportReference.travelSpeed result; candidate independently checks same bounded source norm (retain existing BSD V8 attribution if moving it to shared helper). Wheel case .clearKeepingWords is a pure proposed memory value; existing owner should keep its old .clear() and original prepare/commit, no new mutable owner, sample list or permission. .existingTerrain must delegate unchanged; no duplicated solver.

Validation rejects unsupported ridge/adrenaline/loose, nonzero prior kerbLift, invalid body, non-finite/out-of-domain data, inconsistent speed, owner/list, structure and ramp mismatch, settled mismatch and invalid memory. Existing stock vehicle, preset, scope, physical owner, recovery/selection, lease and patch-revision gates remain mandatory.

## Test evidence

- Actual pinned source floorAt, groundLoad (only private function export made visible) and WheelContact.update executed under Node v24.24.0, complete 511 authored JS files pinned by Git blob and graph digest. Swift host optimized 6.2.3.
- 4,313 authentic original selected source floor poses (1,600 selected ramps; none invented), 19 motion/airborne cases each, **81,947** verified source selected phase, exact original bounded hypot and surface/load/wheel plans. 19,200 actual ramp normalAccel values bitwise; 11,200 ramp early clear; 35,279 total load clear. 16,017 simultaneous structure+ramp fixtures preserve distinct flags. 20,178 old-owner fixtures including 2,166 actual finalized pool samples.
- 27,468 existing terrain delegates; independent test extracted actual current old CityVehicleSupport scalar math with the real two source elevation numbers, compared original JS normalAccel/launch: all 27,468 each bit-for-bit, max difference 0.0. Includes 386 existing nonzero **legacy terrain** launch values; not permission for new flight. Wheel terrain path untouched (not claiming a new wheel solver implementation).
- 47,612 actual source wheel clear operations (proved zero setup reads, body unchanged, ready=false, quiet=0). 190,448 Float32 words exactly retained including 71,375 negative zero. 34,335 actual old wheel terrain branches delegated. The Node source also executed 1,528 subsequent independent terrain wheel updates from cleared history without false pulse/suspension impulse. This is not a landing simulation or requalified Swift full terrain-wheel solver.
- 38 invalid/mismatched requests refused and same-owner source history retained in numeric projection test. Actual sealed old41 window adapter separately verified available old owner and refused 3 absent ramp tile queries; no cache admission or owner retirement behavior changed.
- No Apple SDK, GPU performance, actual world motion/flight, new owner, collision/landing, stage or release claim.

## Safe integration sequence

1. Keep current CityTileArchive nonempty floorRamps refusal until verified separate physical archive and new source tile/roof/mouth/deck/wall support is available; no flag enabling ramp lanes here. Existing source floor selected structure and optional rampID must be separately recorded in CityFloorSupport and CitySelectedFloor; no exclusive-kind overwrite. Use prior real authenticated slab witness and ordered source ramp list, run source phase then actual existing later finalizers.
2. In existing CityVehicleSupport.load, validate real current selected floor and window before this candidate branch. Constructed surface has verges=0; original airborne/low-v/structure-without-ramp early return. Selected ramp curvature yields no launch and no terrain-span sampling. Keep original numerical old terrain formula and actual owner queries. Existing ready constraints and body/collision/flight gates still govern. Integrator may share already-qualified norm helper rather than duplicate verification in active hot path.
3. In prepareWheelContact let the existing current selected-floor witness, settled-altitude checks and transactional ownership win. p.airborne || structureExists || rampID != nil clears existing memory through its original clear method. Keep four Float32 words, empty samples and original body. Other branch unchanged. Existing commit validates lease/window/patch revision/time and should be the only state mutation. Recovery, wall resolution, street clutch/nitro, real rampWalls and swept flight/landing route remain separately unqualified.
4. Integration cannot declare a complete or playable ramp route from these numeric tests. Require real qualified archive+wall+flight/landing history+frame evidence and Apple target. Rollback remove pure oracle from source graph; old active source and physical gates are unchanged.

## Reproduction and identities

Run check.sh HIGHWAY_CHECKOUT GRAPH_HARDENED RAMP_COMPONENT_DIR OLD41_JSON HEIGHT_ROOT with SWIFTC as needed. It copies pinned Git source into a temporary directory, regenerates preceding floor fixture from actual source and compares generated ramp file, generates original groundLoad/WheelContact fixtures, extracts actual old host scalar math and runs both numerical and actual sealed-window checks. Do not copy fixture blobs, source clone or binaries into product target.

- Revision 9c9b6057e748332cb172de3b7a96a4158debb9c6; src tree b6ee798ba74c022ec92094864d083bbe56fb7cd1
- Complete JS graph SHA256: 6be504d380d73ec5c25950cf9c59c549f1749318a680477b922c6b363f38608e
- Preceding exact source phase fixture SHA256: eefae2f644b623a876cae189e23f4e93168b25571c1355b56865d30f96516879
- This binary fixture SHA256: 179491a13875b5a83e7e0c3ef5b0d70b24891b192cc5b51c0f13becf67cc3c45

| File | SHA-256 | Git blob |
|---|---|---|
| src/city/drive.js | b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7 | 2a60b1ae349728cb92dff3a371fb189497637d8a |
| src/city/curbs.js | f88f6cbca2503b801e5ddc90216a540f4c25c082a6c4da1dd49b7ec8a9f01774 | 2c83cbaf96a14db16eccef272d2ca4e890c1fd6f |
| src/city/atlas.js | 8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2 | 1b0bb1011f8626b2b3f56802ab8363fbde595287 |
| src/city/blocks.js | 555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c | 714ad55272185796b24d0927110e4add27afb232 |
| src/city/grid.js | 7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576 | 5b03a66a8ce1e40811dfe663e45f214036076c4b |
| src/city/helios-pools.js | b0927817586e655326576d80b51a1e5a0d3c94c9c559a7f7f178814186869b15 | e2544620328dd6db94a67fe2b7799643db7f4dd2 |
