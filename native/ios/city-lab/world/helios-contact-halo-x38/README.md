# X38 / read-only contact halo, not more drivable tiles

Source pin **9c9b6057e748332cb172de3b7a96a4158debb9c6**, tree **b6ee798ba74c022ec92094864d083bbe56fb7cd1**. Parent physical archive remains the original X36 schema3 fixture. The existing CityHeliosAdmission checks the current center's conservative ±9 m square (actual maximum base-terrain load span), before a physical tick; the initial seven source routes expose these holes:

| Original center | Current ±9 m owners | Foreign contact-only owner |
|---|---|---|
| 133 (-236,-180) | 132,133 | 132 (region3, marble) |
| 134 (-116,-180) | 133,134 | none |
| 135 (4,-180) | 134,135 | none |
| 136 (236,-180) | 136,137 | 137 (region5, tower) |
| 151 (-236,-60) | 150,151 | 150 (region3, marble) |
| 154 (236,-60) | 154,155 | 155 (region5, tower) |
| 190 (236,180) | 190,191 | 191 (region5, tower) |

A stationary car does not actually call the source forward/back 9 m load samples; the planner is deliberately conservative, not a witness of a failed JS physics tick. The full X36 13-center domain has 23 possible foreign halo owners. The included census preserves all those source identities, including the pools 152/172, pool plus ramp 153, and outside region4 rock/house/ridge11/etc. Those additional owners and diagonals remain unavailable.

## Narrow supported data

The actual ordinary groundLoad's forward/back probes use only atlas base elevation, never floorAt. Four wheel curbs depend on original paved/trail/gate semantics. Five lateral edge strips need 5×41 lattice words each (9 m query limit plus the extra height word required for exact interpolation at its endpoint). Original regions3 and5 here have no trail/gate/pool/ramp and are paved; the foreign-edge max penetration of 9 m is less than the source curb distance 10.43 m. The data proves exact base + zero curb here only. It does NOT prove that area 3 marble or area 5 towers are interchangeable with Helios colliders.

- `halo.bin`: 4,252 bytes, SHA-256 `b60206104bce55c67a2ea99afd12fedcf8cea622d243465e432be545a9847a03`. Header: 8-byte magic HWHALO1+NUL, six UInt32LE (schema1, City4, strip count5, rows41, cols5, reach9), 40-byte ASCII source pin and tree. Each strip: two UInt16LE (qualified center and foreign tile IDs), two Int16LE (origin X/Z), 205 Float32LE words. All 205 interface words match parent schema3 bit-for-bit.
- `census.json`: 32,834 bytes, SHA-256 `fcf2467a59081ba0ae368b93f390cd47e58b016efddc77fcb50d825a74ef02d2`. Exact original record IDs and fields, 160 wall bins and 30 street bins covering the five strips, 56 distinct street candidates and six nonempty wall bins (all in tile191). Actual source slab bounds including the existing 5 m insideSolid margin are disjoint from these strips. Source checks observed no actual elevated floor, blocking ramp or solid volume on the probe points. This is diagnostic only: a body in a foreign owner needs independent floor, collision, traffic and street parity, which this pack cannot authorize.

`CityHeliosContactHalo` uses owned immutable data and fixed SHA. It only answers base/curb from a separately authenticated eligible player's current center to a paired foreign coordinate within that center's ±9 m square. It rejects self-tile queries, foreign player centers, unsupported foreign pairs, pool/ramp owners, out-of-range points, and corrupt data. It does not expose a floor or wall query, create a lease, modify archive scope, stream the foreign tile as a player owner, or change the current planner. An integrator must bind the numerical queries to the existing current lease/owner and prove independently that every required source query is covered before modifying any admission guard. Unsupported moved-center/membership still fail closed.

## Verification

Run from this directory. The optional sibling X36 oracle augments the source boundary corpus with 2,410 actual route-pose planner corners:

```sh
node export.mjs --check /tmp/x38-halo-probes.bin
# Optional original X36 traffic oracle JSON as an extra argument.
swiftc -O ../CityTileArchive.swift CityHeliosContactHalo.swift tests/Test.swift -o /tmp/x38-halo-swift
/tmp/x38-halo-swift halo.bin /tmp/x38-halo-probes.bin
```

Source readback regenerates the exact pack/census; verifies 1,025 lattice words, 205 exact schema3 seam words, both interpolation triangles, exact slab/curb bounds, every covered cell's authentic ordered wall and street candidates, and periodic-image probes. The combined run checked 32,410 source base-elevation and curb pairs in optimized Linux Swift, all bit-identical; 33 negative cases rejected foreign centers, unsupported pairs/diagonal escapes, distance/invalid coordinates, and corrupt/wrong-length data. This is a source/CPU contact-data qualification, not a total stage replay, Apple SDK/Metal run, real iPhone test, or a new build.
