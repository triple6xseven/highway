# Source-qualified City floor ramp phase (not enabled)

This is the isolated numeric phase between the actual slab scan and the actual pool/Dawn/Parking finalizers in the pinned original floorAt. Runtime files: **CitySourceRampFloor.swift**, **CitySourceRampData.generated.swift**. No archive admission, flight, landing, collider, network or product activation.

## Source branch and why not a new exclusive floor kind

1. Original resets banked ridge/paved context, sets base elevation, structure=nil and ramp=nil; actual local ordered nearby slab scan includes exclusion rules, mouth rails, rock footprint check, height and altitude bound +0.27. The existing physical owner must still authenticate these facts.
2. Actual tile.floorRamps is a source-authored **ordered** list. For each member, station `l = dir * wrap(z - r.z)`, inclusive `0...length` and inclusive lateral half-width. Source remaining fraction `t = clamp(1-l/length,0,1)`; height `base+h*t*(.14+.86*t)`. Accept if new height >= current y-0.02 and <= altitude+0.68. It assigns y and ramp, **does not clear structure**. A slightly lower eligible ramp is legal; don't use max(old,new). Source order, not nearest ramp wins.
3. If ramp selected, gx=0, gz=-dir*h*(.14+1.72*t)/length; else if structure selected, both slopes zero; else exact terrain gradient. Caller may use select(...) before computing terrain gradient; apply(...) composes a precomputed authentic witness.
4. Actual poolFloor, dawnDialCourtFloor, parkingFloor run **after** this phase in that order. They may change y/gx/gz/structure and preserve an existing ramp field. Their qualified source implementations remain separate; this candidate does not include them. Parking's two linear sloped decks are **structure**, not these ordinary ramps. Their independent existing CitySpecialFloor candidate must stay distinct.

Concrete original source at (600,-28, altitude 20): roof serial 4 selected in slab scan (y=8), Lift #2 selected afterwards (y=10.26, gz=-0.24727058823529405), **both** structure and ramp remain non-null. Any single exclusive enum that discards either is wrong. Existing CityContact.kind by itself cannot represent this.

## Real test evidence

- Actual pinned atlas.ramps and blocks.chunks executed in Node v24.24.0, complete Git-authored JS graph verified per tracked Git blob. 7 ramps across 12 indexed source owners, none of the 41 selected product owners. Owner 175 has two ordered, spatially disjoint ramp definitions.
- 48,364 source binary fixtures: 19,258 actual original composed floorAt samples, 29,106 synthetic *source branch* probes with varied prior y/structure and altitude. Swift optimized Linux host compared exact binary y/gx/gz and both independent witnesses, plus all 48,364 lazy selection results. Real reference slices use exact original range of the ramp loop and suffix, and verify recomposed result against the unchanged floorAt. No guessed geometry/gradient or modified expected values.
- All seven definitions and all twelve indexed owner hits exercised; 843 actual source ramp+structure simultaneous, 129 actual source ramp selected slightly below prior y. With synthetic cases: 6,571 and 5,843 respectively.
- 5,542 real old41 prior phases stayed bit-for-bit unchanged, including 315 explicit old pool fixtures. Original source finalizers changed 114 old41 floor results (must NOT bypass them). 193 source composed post-ramp finalizer changes total including separate Dawn/Parking anchors; no simultaneous finalizer change on an actually selected ordinary ramp in this fixture set. That is a tested observation, not permission to discard ramp state in future finalizers.
- 37 invalid coordinate/altitude/geometry/structure/ordered-membership/owner requests rejected; signed zero kept. Tamper test checks a valid-looking one-centimetre change in source ramp height with original sealed digest.
- Existing curb oracle and all CityVehicleSupport logic untouched: this does not change curb records, fast paths, current old41 terrain/solid/pool results, or saved state. Do not equate oracle comparisons with gameplay performance/Apple device proof.

## Integration boundary and exact next steps

**Do not turn this on by merely allowing nonempty floorRamps.** CityTileArchive currently rejects all nonempty floorRamps, and current selected archive has no ramp owners. Add new tile admissions only with independent sealed street/height/solid/mouth/rock/deck/ramp wall proofs. Retain all current lease/window validity rules. Verify each authenticated tile's exact ordered source list (no omission/addition/reordering/foreign tile), not a manually supplied global list.

Existing CityContactOwner floor scan should preserve independent structure identity and optional rampID (e.g. original kind for structure and a separate ramp value) instead of replacing existing kind with an exclusive .ramp. After authenticated slab scan, call `try CitySourceRampFloor.select(x:z:altitude:priorY:admittedOwnerID:floorRampIDs:)` with true admitted tile ID/list. If hit, use returned y/gz and gx=0 while retaining prior structure. If no hit, existing structure/terrain gradient branch remains identical. Then unchanged later finalizers. This call alone is **not** a capability: owner must use actual current window before querying. The pure apply variant is for host composition and differential qualification.

Next native integration must explicitly audit all consumers of CityFloorSupport.kind, particularly CityVehicleSupport load, wall and four-patch mechanics. Original `WheelContact.update` clears on structure **or** ramp; original groundLoad returns early for structure **without** ramp and uses the distinct ramp normal acceleration `h*1.72*(mz/length)**2` (no launch branch there). Source rampWalls, roof transitions, swept flight altitude, landing/recovery, takeoff/road cues, render consistency and qualified real route remain required. This numeric candidate grants none of those. Keep normal players on the previous tested owner domain until that proof. Rollback removes the two candidate sources without touching current scope/archives.

## Reproduction and identities

Run `check.sh HIGHWAY_CHECKOUT GRAPH_HARDENED OLD41_ARCHIVE_JSON` (set SWIFTC as needed). Node exports fresh pinned source from Git, validates all JS tree blobs and generates data/goldens. Swift compiles directly with actual CityTileArchive and CityFullHeightStore. `tamper-check.sh GRAPH_HARDENED` builds damaged data separately. Don't commit generated golden.bin, source extraction, executables or scratch work. Manifest captures actual source params and order, exact fixture digest, old archive SHA and source file digests. Source pin is repository src subtree rather than repo root.

- Revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`, src tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`
- All 511 authored JS graph SHA256: `6be504d380d73ec5c25950cf9c59c549f1749318a680477b922c6b363f38608e`
- Binary ramp data seal (729 bytes): `39dc0050b0a954e5bcc581ea483f8345ae8960d907da26a0b8af12669b48b5e3`
- Golden SHA256: `eefae2f644b623a876cae189e23f4e93168b25571c1355b56865d30f96516879`
- Old41 archive SHA256: `3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69`

| File | SHA-256 | Git blob |
|---|---|---|
| src/city/atlas.js | `8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2` | `1b0bb1011f8626b2b3f56802ab8363fbde595287` |
| src/city/blocks.js | `555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c` | `714ad55272185796b24d0927110e4add27afb232` |
| src/city/drive.js | `b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7` | `2a60b1ae349728cb92dff3a371fb189497637d8a` |
| src/city/grid.js | `7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576` | `5b03a66a8ce1e40811dfe663e45f214036076c4b` |
| src/city/helios-pools.js | `b0927817586e655326576d80b51a1e5a0d3c94c9c559a7f7f178814186869b15` | `e2544620328dd6db94a67fe2b7799643db7f4dd2` |
| src/city/site-solids.js | `ce61996949807e8a1a3f6dda73674f5a2afc3aeedb09184602e1867120fc40ac` | `6de045aef6c214188bcff18aad5cf161899c5428` |
| src/city/parking.js | `dee9dccb262b63a6cc21da11c7ef7a3de97ab1dc78c1401c8f82d13a51ba930f` | `315a589f0394638882cc10c1db29b970b95b87c6` |
| src/city/ridge-surface.js | `8a530a026d6d4edac3c8f734c006fe0a3381864306c675e95e9193c8d977b204` | `817161e49aa8f545182dc3e1b89ac7338e4036f1` |
