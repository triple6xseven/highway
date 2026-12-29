# X36 candidate: authenticated two-lane façade loader + host plan

This folder is **not part of the application** and does not change X34's
original source archive, authentication, material, camera, Metal, view
lease, release packaging, or static four-tile runtime gate.

## Two immutable geometry lanes, one existing material owner

`CityHeliosFacadeSupplement.load(base:supplementRoot:)` accepts the existing
authenticated `CityBuildingsVisualPack` value, whose private initializer
still requires its own strict X34 loader. It checks a **separate** 4,761-byte
receipt before parsing and the 401,080-byte original supplement before
reading any geometry. Both receipts remain pinned to original revision
`9c9b6057e748332cb172de3b7a96a4158debb9c6` and the original source tree and
manifest. `prepare.py` reproduces the receipt from exact earlier data; it
does not alter old files. Its optional proof staging directory contains
the original archive bytes and the supplement, never a texture copy in the
supplement itself.

The immutable old geometry lane is 4,063,636 bytes and remains byte-identical.
The new lane is the eight original façade meshes 77–84 (401,080 bytes).
In total the two geometry buffers cover **108 tiles, 210,500 vertices,
548,358 indices, 4,464,716 bytes**, with **zero new texture payloads**.
The candidate stores the existing base pack and original material
descriptors/shader bytes; a future Metal integration should reuse the one
existing shared material texture owner rather than instantiate textures
again. No GPU objects are created here.

The candidate verifies both lanes' stream layout, original interleaved
vertex/index SHA-256, independently recovered original positions/tints,
finite vertex coordinates, local index bounds, uniform triangle kinds,
exact material-kind counts, supported/static versus known dynamic
families, four-byte alignment and zero padding. Old metadata remains
authoritative for all 324 original tile bounds/spheres/windows. It does
not infer geometry from a collision box. The supplement cannot overwrite
a base tile. Missing selected IDs throw, rather than silently substitute
a skyline mesh or return an empty draw. All draw ranges retain source
mesh-local index offsets and explicitly omit the same unqualified dynamic
material families as X34.

## Structural proof, not live material authority

`CityHeliosFacadeHostPlan` only represents structural source ranges for the
13 exact ordinary Helios player tiles. It rejects the intervening pool/ramp
IDs 152/153/172, other tiles, invalid planes/clip combinations, non-stock
reach, different viewport and eye offsets greater than the bounded stock
Chase 6.14m. It does not claim that arbitrary raw camera inputs are current
or genuine; it is not an authoritative camera or gameplay receipt. Eyes and
frusta in the proof derive from the pinned original source witness, not a
fabricated material. The existing `CityStockTerrainUniforms.clearHeliosFourTileChase`
still rejects an expanded position; the existing `CityBuildingsDrawPlan`
also still rejects it. A future live call must establish the actual expanded
current-camera/terrain/material/lease contract, not simply replace these
gates with the host planner. Source window parity is not Metal frame/pixel
parity.

## Verification

Run from the root with Swift 6.4.4 (also works with the existing script's
Swift 5 language mode) and Python 3; no npm, GPU, Mac SDK or iPhone required:
```sh
D=native/ios/city-lab/frame/helios-facade-loader-x36
SWIFTC=/path/to/swiftc bash "$D/verify-host.sh"
```
The actual Swift loader authenticates 100+8 tile streams and checks the
same source ordered selection for all **832** views (**9,350** complete
range records: ID, range start/count, dynamic-index omissions, inner choice,
periodic offsets). **117** supplemental ranges in **45** views would not
have existed in X34. It explicitly counts **120,024** omitted dynamic
indices across those views. The host proof rejects 20 cases including
missing tile/range, foreign/pool/ramp scopes, wrong format/reach/eye/frustum,
legacy material/draw widening, missing payload, truncation, bit flips and
symlink intake; compares the original geometry after execution. A
separately compiled full-tile mutant fails on the very first source view:
tile 77 must start at source index 192, not zero.

Seals:
- Receipt SHA-256 `9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226`
- Raw supplement SHA-256 `7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7`
- Raw existing base SHA-256 `57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585`

Next: integrate the two immutable buffer lanes with the existing shared
texture and shader owner, only after authentic expanded material/camera
qualification. Repeat real Apple SDK/Metal source frame checks; retain
stage lifecycle admission. Remaining dynamic detail/skyrail/glow/street
authority gaps are not erased by this supplement. Do not update the IPA
or stable alias from this host proof.
