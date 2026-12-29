# X36: original Helios floor and contact witnesses

Host-only. Compares the **seven new tiles** (133, 134, 135, 136, 151, 154, 190) of the opt-in 13-tile physical archive with actual City v4 JS at `9c9b6057e748332cb172de3b7a96a4158debb9c6` (src tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`). Original source objects must exist in the Git object store. The exporter stages only transitive original JS source; it does not read candidate archive data, synthesize contacts, or use Swift to calculate expectations.

## Run

From the repository root, with Node 24 and Swift on PATH:

```sh
world=native/ios/city-lab/world
node "$world/helios-contact-oracle-x36/export-oracle.mjs" /tmp/x36-original-contacts.json
bash "$world/helios-contact-oracle-x36/verify.sh" /path/to/generated/CityTileArchive.swift "$world/helios-expansion-data-x36/terrain-helios-13.json"
```

The generated Swift input is the integrator's X36 overlay containing the explicit archive scope `.qualifiedHeliosX36`, not the original six-tile loader. The verification script generates a fresh oracle; no 8.4 MB JSON or compiled binary is shipped. The locked oracle is 8,399,997 bytes, SHA-256 `67a2f84555a3fade0b661cae6075bfee686a0773c8237d6499452f1fb5bf7e79`. The tested candidate archive SHA-256 is `deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529`, generated Swift SHA-256 `cb0213a769d8c78d455dbb9665e0afd383aaf8b7e3f4ba26dd906f55b0a011e`.

## What is compared

* Both triangles in every 3 m terrain cell, plus grid/seam/periodic and tower threshold probes. 23,940 total positions. Original `atlas.elevation`, `elevationGradient`, `street`, and `drive.floorAt` height, gradient and discrete support identity. Ground altitude is varied across the original 0.27 m roof-admission boundary; 286 positive roof samples across 22 real towers. The fixture points include 19,721 nonzero terrain derivatives. Native resident windows are built from at most the actual tile plus its four axial derivative probes (at these positions no more than three unique owners); the cache's four-tile limit is unchanged.
* Original full nearby solid ID sequence and ordered wall/street broad-phase candidates at the centre of all 1,792 wall bins (16×16×7) and 252 street bins (6×6×7), including empty lists. These street candidates do **not** qualify impulses or behavior of every movable street type.
* 3,234 original `blocks.insideSolid` probes at strict altitude, margin, face and corner boundaries; 1,056 hits. 1,980 original `walls` calls with zero velocity and at most one stock collider at fixed pose; 594 hits. Moving the original player's position distinguishes projection from mere broad-phase eligibility. Rounded-corner hit and miss witnesses use displacements of 0.09 and 0.10 m on each axis beyond the rectangular cores.
* 695 terrain-derivative probes legitimately require a missing tile. Base height and street distance still match at the admitted point; the Swift derivative and original-terrain floor query must **refuse**, not silently extrapolate. The original source itself is not restricted in these positions.
* All seven new physical neighborhoods contain towers only: actual serials 326–338, 376–378, 381–383, 481–483. The unchanged old scope still includes four special mouth rails in 189 and pool IDs 0/1 in 170/171; the X36 expansion is not requalification of those old shapes. Non-regular source supports are explicit holes: original pools #3/#2/#4 at 152/153/172 and Sunrise ramp #4 in 153. For example, the actual ramp floor at (6, −74.5) is 1.6245000000000003 m. Native admission must reject all three omitted IDs without changing the last good window.
* A negative control changes one expected roof serial to terrain; the very same binary must reject it with a floor mismatch.

On the checked Swift 6.4.4 Linux host, maximum differences across the checked floor/derivative/projection values were 0.0. Thresholds for other hosts are 1e-12 m (floor, gradients and street) and 1e-10 m (wall projection). This is **not** an active app/runtime, sequential driving or iPhone Metal/FPS test. No gameplay, controls, visual mesh, web port, stable alias or IPA is changed.
