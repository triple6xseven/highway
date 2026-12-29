# X36 / original traffic-only terrain

In the pinned City v4 source, moving contacts read `atlas.elevation(car.x,at)` (traffic.js); parked contacts use the authored `car.y`. The collision kernel's previous reliance on the player's restricted tile window can fail for a moving candidate across a tile boundary even though the player stays in scope. This separate, immutable global **base** height atlas is for moving NPC contacts only. It does not expose drivable tiles, contact sets, street distance, floorAt, collision assets, ramps or pool surfaces; it cannot grant a player tile lease. The caller must retain all original player window/floor checks independently.

Source commit `9c9b6057e748332cb172de3b7a96a4158debb9c6`, source tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`. Original 720×720 periodic lattice (3 m spacing, 2160 m torus, 324 tile coverage) is preserved word-for-word. Its 720 columns comprise 364 distinct complete columns. Deduplicate only bit-identical columns, retaining the first-occurrence ID order. No quantization or approximated terrain. The pack has 1,049,904 bytes (49.4% less than 2,073,600 raw), and gzip -n measured 444,201 bytes. The immutable loader retains the compact pack, so playback does not allocate the original expanded array.

## Wire

- 144-byte header: magic HWNTEL1 followed by NUL, then six UInt32LE values (schema 1, City version 4, side 720, world 2160, cell 3, unique columns 364), 40 ASCII bytes each for exact revision and tree, and 32 original raw SHA-256 bytes.
- 1,440 bytes: 720 UInt16LE original-to-unique column IDs.
- 1,048,320 bytes: each of the 720 original rows, 364 unique-column Float32LE words in dictionary order.
- Original row-major Float32LE SHA-256: `d64ddaa4a0bb1c2834066d14fb2199ba98ba154caf54f30e521394f1a144b090`.
- Complete pack SHA-256: `b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9`.

`CityTrafficOnlyTerrain.load(from:)` uses bounded file reading, exact fixed size/hash, canonical metadata and dictionary validation. `baseElevation(x:z:)` preserves source torus wrapping, triangle and arithmetic expression order, and existing coordinate bound. The retained memory is owned and immutable even if a caller supplied externally aliased bytes. No new runtime dependency: Foundation and the existing archive digest/grid/error.

## Verification

Run from this directory (Node, Git tar, the exact source pin and Swift with the existing CityTileArchive are needed). Optional final two exporter arguments accept the sibling X36 traffic oracle and registry to test all those real candidate coordinates in addition.

```sh
node export.mjs --check /tmp/x36-traffic-terrain-probes.bin
swiftc -O ../CityTileArchive.swift CityTrafficOnlyTerrain.swift tests/Test.swift -o /tmp/x36-traffic-terrain-test
/tmp/x36-traffic-terrain-test traffic-only-elevation.bin /tmp/x36-traffic-terrain-probes.bin
```

Source qualification exhaustively compares all 518,400 packed words to the actual atlas; direct interpolation parity uses original timetable/traffic visitor positions, both source triangles throughout all 324 tiles and torus seam coordinates. The combined run with the sibling traffic corpus checked 40,813 Float64 results in actual optimized Swift Linux, all bit-identical: 18,432 original timetable/visitor positions, 2,597 X36 actual candidate coordinates (including any hidden candidates as a conservative superset), and remaining geometric/seam probes. Fifteen negative controls rejected size, header/source/dictionary/height corruption, invalid coordinates, and oversized file input; additional mutated external-memory test retained an immutable nonzero source value.

Three optimized Swift Linux runs: one-time admission 20.63–24.89 ms; batch of 40,813 queries 0.985–1.038 ms; process peak RSS 24,724–24,884 KiB (whole test runner including multiple temporary archives/probes, not app RAM). The fixed retained payload is 1,049,904 bytes. These are Linux source/CPU checks, not Apple or iPhone performance measurements, not collision qualification for the entire City, and not a change to any app or stage.
