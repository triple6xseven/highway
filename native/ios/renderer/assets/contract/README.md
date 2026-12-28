# Inactive native render-asset descriptor, v1

This is an asset boundary, not a City renderer. It does not activate a new
app target, alter the web game, change a road/collider, rewrite a model,
decimate meshes, add an importer/dependency or produce placeholder boxes.
The existing project generator intentionally excludes this assets directory.
The fixture describes **three real authored assets**, keeping the original
bytes in their original files:

| Stable logical ID | Actual geometry | Tight payload estimate |
| --- | --- | --- |
| `vehicle.zxc-mobile` | Native opaque (23,484 vertices, 56,796 indices), windows (567 / 2,736), clear covers (336 / 1,656) | 1,415,328 bytes, existing packed native layout |
| `city.foliage.palm` | Blender Palm (3,356 vertices, 5,034 indices) | 77,188 bytes, decoded source attribute/index layout |
| `city.fauna.manta` | Blender Manta (4,552 vertices, 6,828 indices) | 104,696 bytes, decoded source attribute/index layout |

Palm/Manta are the **existing** `public/islands.glb` (183,380 file bytes once),
authored by `scripts/islands.py` in Blender and shared by the actual City
`nightlife.js` and `tide.js` views. Import verification uses the already
installed pinned Three `GLTFLoader` and actual `islandGeometry`, not another
GLB parser, a replacement primitive or an external download. Their source
attributes are position Float32×3 and normalized color UInt16×4, with UInt16
triangle indices. Source scene nodes are identity transforms; the actual
City-specific shader/material and instance placement remain separate owners.
Manta has shader deformation; Palm is the original rigid curved/asymmetric
trunk and crown. Their rest geometry is not proof of a dynamic culling
envelope or collision. The actual original snapshots, source files and
asset digests are validated against the pinned source commit
`2bb35b1ea71b80acae63d5effbf8e616adc08274`. ZXC native base and sidecar hashes
are verified against their original generated provenance receipts.

## What v1 separates

- **Authoring/import → renderer-ready payload.** Source revision, origin file
  hashes/bytes and provenance are distinct from the versioned packaged
  artifact, SHA-256, canonical relative package path and decode contract.
  Blender/glTF/GLB are an authoring boundary. The runtime pack will be a
  reviewed native mesh format, not a hard-coded building-box constructor.
  The existing two GLB import descriptors remain import-only; native admission
  explicitly refuses them even with an erroneous imported-node capability.
  A decoder for future `native-mesh-v1` is not implemented here.
- **Logical ID and geometry.** An asset's class, stable namespaced ID, rest
  bounds and named pivots live outside any file path/LOD. Each authored LOD
  declares its own mesh selectors, artifact IDs, attributes, index/vertex
  counts, byte layout and material slot. Thresholds are explicit, descending,
  with a zero lower threshold. Counts do not dictate appearance: the schema
  neither requires low-poly geometry nor synthesizes a cheaper/missing LOD.
  A different detailed source mesh or explicit authored LOD can replace its
  render payload without changing a placement key or collision contract.
- **Materials and memory.** Existing vertex-color/analytic material contracts
  are named honestly; they are not assigned invented PBR factors or textures.
  Future metallic-roughness slots have explicit base color, roughness,
  metallic, alpha mode, semantic texture bindings and color spaces.
  Declared texture storage format and dimensions give tight per-mip payload
  bytes (including partial ASTC blocks); vertex/index payload bytes similarly
  follow declared layout. No estimate claims Metal alignment, heap usage,
  staging, transient render targets, GPU bandwidth, loaded instance count
  or real-device FPS. Caller-configurable admission limits are separate from
  art direction, not a formula for automatically simplifying a model.
- **Rendering vs world authority.** Bounds are explicitly rest visuals.
  Root/wheel/body pivots may be outside the visible envelope; there is no
  requirement to fit a car between walls or make a tree into a cube.
  Collision is either a named external physics/world contract (e.g.
  existing ZXC registry or City palm obstacles) or none. It is never inferred
  from visual bounds, vertex count, material, texture or LOD. Existing world
  placement, collision, car physics and motion remain untouched.

## Loader and verification boundary

`NativeAssetCatalog.decode` accepts bounded manifest data and rejects new
unknown schema/coordinate systems, duplicate or unsafe identity/path,
incomplete geometry/material/texture slots, invalid independent LOD
thresholds and bounds, arithmetic overflow or caller memory budget excess.
Current legacy ZXC decode contract requires all three authentic draw
ranges, preserving complete body/wheels and both optical groups. This
legacy contract does not constrain future packed native geometry.
`loadVerified` uses Apple CryptoKit, streams exactly each declared package
file in at most 64 KiB, and rejects missing, size/hash-different or symlinked
payloads in an immutable trusted staging/app directory. The host test uses
the real OS SHA-256 over those same chunks. An artifact hash verifies
integrity against the **trusted generated** manifest; it is not a signature
validating an untrusted author, mutable file system or network source.

Only a verified package can select a LOD. `nativeLOD` checks the exact
requested ID/LOD and caller-supplied actual decoder capabilities; it returns
verified descriptors/URLs only, never creates a mesh. Any missing geometry decoder, material shader, texture capability,
slot or artifact fails closed: no box, fabricated geometry, stale model,
silent alternate LOD or guessed material. The actual renderer decoder must
still validate its format, counts, layout and resource identity; there is no
new runtime importer. Future City streaming should use bounded sector/asset
packs and independent async resource ownership, not authenticate/decode an
entire world on the frame thread. Package integrity and geometry decoding
are setup/streaming work, never per draw.

## Verification

Run from the original source checkout with the pinned Three dependency
(Node 24, `npm ci`) and Swift 5-compatible compiler:

```sh
node native/ios/renderer/assets/contract/export-catalog.mjs --check
sh native/ios/renderer/assets/contract/tests/verify-asset-contract.sh
# On an Apple host, add --ios-sdk to typecheck the actual CryptoKit loader.
```

`--write` regenerates only the descriptor JSON, not any original mesh,
asset, source or material. Host tests establish real GLB/legacy metadata,
actual exact SHA-256 content admission, rejection of tampered payload,
missing or substituted symlinks, invalid bounds/units/IDs/material/LOD
slots/estimates/oversized resources, and a synthetic **metadata-only**
independent 1,000,000-vertex hero / 2,000-vertex far LOD example with
metallic-roughness and ASTC texture budget. The fictional example is not
loaded as a runtime mesh. Verify actual Apple SDK before linking; no
device, Metal rendering or frame-time claim follows from these host tests.

## Recommended next City vertical slice

1. World/streaming owner supplies the exact source City identities and
   placements (one bounded real district/tile, not a generic grid of cubes),
   explicit external collision and stable asset IDs. Keep this independent
   from the rendering pack.
2. Transfer the existing authored Blender Palm to a renderer-ready native
   pack with exact positions, normalized color, indices, root and original
   City placement. Do not decimate the hero geometry; author a separate
   optional distant LOD only after real quality/performance evidence.
   Qualify original triangle/attribute parity and actual Apple Metal
   material/instancing. Keep Manta deformation separate until its full
   animated envelope is proved.
3. Add a real authored architectural landmark (e.g. original Asterion
   portico's beveled faceted mast, faceted copper roof and braces) through
   the same asset ID / authoring / LOD / PBR slot boundary, not via a special
   hard-coded shape in the world core. Preserve its independently owned
   columns/solids. Measure actual chunk residency, allocations, GPU and
   frame-time distribution on the device before widening the district.
