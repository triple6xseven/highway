# Vehicle body-part asset pipeline

Offline authoring only. The game continues to use its single existing Metal
renderer; this directory does not create an app, install a loader, change a
shader or place a second car into City. ZXC is still the primary native car.
The Kaido bake is the first non-ZXC witness for the same candidate HWNMESH1
finish layout, **not** a qualified playable Kaido.

## Bake one authored asset set

With Node 24 and the repository's locked dependencies installed:

    node native/ios/appearance/pipeline/verify-kaido.mjs /tmp/new-kaido-oracle
    node native/ios/appearance/pipeline/bake-accessories.mjs \
      /tmp/new-kaido-oracle/authoring.json /tmp/new-kaido-oracle/glbs /tmp/new-kaido-build

The oracle output must be absent or empty; the CLI output must not exist.
The oracle builds original registry ID 1 via the actual game factory, verifies
97 historical inputs plus the stock Kaido native asset, isolates additions by
their original fitPart code, and checks every native vertex (including signed
zero), every decoded finish and every triangle index against that source.
Stock choices and Wing None have no additive mesh. The 41 mixed-kit probes
also check the actual factory-body prefix with/without its wing and the
multiset of the real triangles with winding. This **does not** install a
native replacement wing mask for Kaido; that needs a separately verified
mapping to its packed base index ranges, not ZXC's offsets.

`authoring.json` is a schema 1 asset array. Each row has an immutable ID such
as `vehicle.kaido.front.part-4`, `legacyVehicleID`, single-option
`originalKitCode` and 1–4 LODs. A LOD specifies its ID, selector (the named
baked node), lowercase SHA-256 of the entire GLB and minimum projected pixels.
Thresholds descend strictly; the last is zero. Only the original full-density
**authored** level is supplied. No invented reduction, impostor or alternative
silhouette. An artist can add a tested lower mesh without changing the saved
kit code or the collision/physics contract; the caller must explicitly add a
validated vehicle binding before new original registry IDs are accepted.
The directory of authoring GLBs uses `<sha256>.glb`; the build does not fetch
paths, textures or URLs from assets.

### Authoring profile for Blender or another DCC

Export one **baked, identity-transform** node named for the selector; one
indexed triangle primitive in vehicle-local metres, +X right, +Y up, −Z forward.
Use one self-contained glTF 2.0 binary, UInt16 indices and explicit Float32
POSITION, NORMAL, and custom **_FINISH** vec4 accessors. Group nodes, skinning,
transform animation, extra channels and unknown extensions are not silently
flattened. Bake transforms and deliberately adapt unsupported models before
admission. Preserve real authored linear finish RGB and signed analytic finish
tag; never reinterpret half words as float values or replace game finishes
with approximate PBR colours. The double-sided opaque neutral carrier
`legacy-finish-import` (metallic 0 / roughness 1) is for interchange only.
The current input is exact programmatic game geometry exported to GLB, not a
claim that a Blender process was run or any untested Blender file was accepted.
Glass, decals, emissive lighting and textures are **not** supported by this
opaque accessory contract. They need independently qualified material passes.

### Native output and evidence

The 128-byte HWNMESH1 v1 envelope stores a baked-GLB SHA, bounds, sizes and
candidate layout 0x5a584301; geometry is 40 bytes per vertex + UInt16 indices.
The existing opaque shader ABI expands to 48 bytes per vertex plus the same
indices on admission, not during draw. Build outputs are immutable,
content-addressed native packs, reused across LOD references to the same
source; a shared-Lod test counts one read and one output. The CLI writes
`manifest.json` last so incomplete packs are not admitted. Stable selector
and global asset ID are separate from content revisions.

Original Kaido: 22 meshes, 8,060 vertices, 16,470 indices (5,490 triangles).
The test computes sizes and compares all 5,400 valid **cost plans**, not 5,400
actual frames. At the pinned revision, 386,704 authoring GLB bytes bake to
358,156 native file bytes. All unique accessories would require 419,820
logical GPU vertex/index bytes; the largest one equipped set needs 173,880.
The deliberately naive comparison of independently resident accessory copies
for every kit totals 408,700,080 bytes. This is not a measured runtime
before/after, full-car budget, driver allocation, FPS or iPhone RAM reading.

To integrate another car, first qualify its exact renderer stock/material/
wheel rig, base pack hash and stock wing mapping, then have the common owner
bind that registry ID and content revision using the verified catalogue.
The current ZXC-only runtime gate intentionally still refuses Kaido. Do not
rename IDs to ZXC, reuse ZXC's base checksum for Kaido, edit shared collision
data or enable a generic unvalidated upload. Real Metal/iPhone pixel and
device performance checks for Kaido remain outstanding.

To check the common baker against **already generated** ZXC authoring and
qualified native A/B trees without repeating the source or GPU suite:

    node native/ios/appearance/pipeline/verify-zxc-layout.mjs <authoring-dir> <native-dir>

All 44 resulting packs (737,480 total bytes) must match the existing pack
bytes and their original catalogue digests, including header/winding/index
data. This is format parity, not a new Apple GPU run.
