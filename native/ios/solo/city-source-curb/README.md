# Numerical curb/near-tyre rule qualification (NOT activated)

Pinned original source: `9c9b6057e748332cb172de3b7a96a4158debb9c6` src tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Observe that this is the **src subtree**, not the repository-root tree. The actual Node source imports are extracted from that Git object and executed unchanged; no JS approximation or manually authored list. The runtime 324-byte source flag table has an embedded SHA-256 and checks both pins against CityTileGrid. Checked coordinate domain matches current CityTileGrid ±10,000,000m. Forged owner IDs and invalid/non-finite wheel geometry are refused.

## Result
- 324/324 tile centres; 282 paved, 42 unpaved. 15 actual trail tiles, 17 gate mouths (8 positive, 9 negative). Some gates/trails share unpaved centres; paving wins before mouth logic in the original.
- 545,636 independent source curb values **bit-for-bit**, max absolute deviation 0.0; 545,636 exact conservative near-curb booleans. 307,810 nonzero heights, 461,304 true near results. Included 31,752 strip-seam probes, 2,916 seam intersections and 11,684 wrapped-world/coordinate-limit probes, plus threshold values around ring, curb end, gate/trail width and near-curb reach.
- Old41: every selected source owner is paved, with no trail and exactly one negative gate (#189, Orbital ridge14). Actual graph-hardened old implementation extracted with only window proof replaced by old41 membership; 69,046 additional exact curb comparisons and 69,046 exact near comparisons. No changed old41 numerical result.
- 34 invalid ID/coordinate/owner/physical wheel dimensions rejected. Separate corrupt flag byte build refused both cold qualify and actual numeric query. Uses actual graph-hardened CityTileArchive and CityFullHeightStore source, Linux Swift 6.2.3 optimized host, actual Node v24.24.0. No Apple SDK, physical phone, gameplay or performance claim.

`CitySourceCurb.swift` is value-only, no scheduling, disk I/O, physics mutation, source activation or traffic/visual owner. Flag SHA is checked once at first access. `CitySourceCurbData.generated.swift` is regenerated from exact pinned JS. `manifest.json` records complete centre classifications and input source SHA/Git objects. Keep generated test fixtures out of the product target; `check.sh HIGHWAY GRAPH OLD41_JSON` reproduces them and tests against the actual selected source (not stubs). It expects original tracked checkout access and Node/Swift. `SWIFTC` may point to a local compiler.

## Minimal integration proposal, **not an activation**
1. Add only the two runtime Swift files to the existing native City support target (or candidate file graph); validate on Apple SDK first. Optional cold qualification `try CitySourceCurb.qualify()` before constructing the existing owner. The catalogue itself is not a physical archive.
2. In `CityVehicleSupport.curbHeight(x:z:window:)` keep `let id=try CityTileGrid.owner(x,z)` and **keep** `_=try window.tile(id)`. Replace only arithmetic following that proof by `return try CitySourceCurb.curbHeight(x:x,z:z,admittedOwnerID:id)`. Do not expose an independent public caller-derived window or accept supplied owner ID as a physical authorization.
3. Keep the existing private `tyresNearCurb` unchanged in first integration (it already implements source grid-band conservative early-out). The numerically equivalent candidate is provided for future consolidation under a verified window. Do **not** substitute hairpin street metrics, use an unpaved/trail early exit, discard Float32 falling-edge words, clamp a missing wheel into its center tile, or change source strip/ramp support. The band is *not* based on actual drivable road proximity. It is an upper bound on the wheel's reach into a geometric curb ring.
4. The existing `CityVehicleSupportScope.stockZxcSportClear`, prior kerb-lift strip, floor/shelter check, loose==0 guard, four independent wheel probes, current lease/window membership and prepare→commit transaction remain mandatory. No source rule here removes a guard or qualifies loose trail/road, new tile collision, new owner, ridge floor or physics. This candidate provides the curb oracle only. Curbs visual mesh, ripple for loose suspension, actual new contact trajectories/negative missing-window tests and Apple target still need integration-lane evidence.
5. Rollback: revert the one arithmetic delegation; original 41 sealed source remains authoritative. Never claim product stage coverage directly from this oracle.

## Source and generated fingerprints

| File | SHA-256 | Git blob |
|---|---|---|
| src/city/curbs.js | `f88f6cbca2503b801e5ddc90216a540f4c25c082a6c4da1dd49b7ec8a9f01774` | `2c83cbaf96a14db16eccef272d2ca4e890c1fd6f` |
| src/city/trails.js | `68fb828b6e6655cbea5f53c9da01e42dfba55f88100d72ca3208b0572843a1ff` | `703c256661387a307f5610a57e2091048c87a5ab` |
| src/city/climbs.js | `f188c2f442b4cb2312a0d19f63aa8b1ba0bbd3e8408c063ac148749a896c8473` | `f0411f74a2efe1e3fc8a980afef57c066e4549b9` |
| src/city/grid.js | `7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576` | `5b03a66a8ce1e40811dfe663e45f214036076c4b` |
| src/city/atlas.js | `8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2` | `1b0bb1011f8626b2b3f56802ab8363fbde595287` |
| src/mountain-contract.js | `89b918d7f8f83ef115c4cadb4c2afd834131c0d1082f6a1e1f461e2a3e50ff03` | `c85f303c44529a60277d17418237cd1180427281` |
| src/touge-track.js | `de6083a803182a693719b45f44ed00bdfacd60d8bddbf3a55ced079922f0d98c` | `1a37ce59b3c54b9f6e6c82b61ccd259f65ff8ab1` |

- Flag bytes SHA-256: `2eda7762f4eeff8a7b93b56174284ec8e08c2203852c5081c618f054d09fba57`.
- Golden fixture SHA-256: `bcd91c7f29c77f16f5f8b2b4fde606d237e4ca187bd08e3e51b98cd6a1a0a9cd`.
- Old41 archive SHA-256: `3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69`.
