# Authentic Kaido stock basis (inactive)

The second-car pilot no longer depends on estimating a body shape from the
accessory pack. Build this from the same original registry ID 1 and pinned
game source used by the existing immutable Kaido.json. No other vehicle,
shared renderer, physics, or Xcode/project/release file is changed.

    bash native/ios/appearance/pipeline/kaido-base/verify-kaido-base.sh --source /tmp/new-kaido-base
    # Copy the four generated files unchanged to the Apple runner.
    bash native/ios/appearance/pipeline/kaido-base/verify-kaido-base.sh --apple /tmp/new-kaido-base
    # Optional portable Swift 6.1+ host proof (not Apple SDK or Metal):
    SWIFTC=/path/to/swiftc bash native/ios/appearance/pipeline/kaido-base/verify-kaido-base.sh --host /tmp/new-kaido-base

The source lane requires Node 24 and the existing locked dependencies. It
compares every one of the original 13,734 native base vertices (positions
AND stock linear fallback color), all 34,428 original indices with winding
and part order, and all 97 source file digests. It recovers the authored
signed analytic finish and Int16 normal from the exact game geometry, not an
invented PBR texture. The body excludes the exact 16 shader-positioned plate
glyph triangles as the existing static base did. No original opaque body
triangles, brake lights, painted panels or wheels are replaced by placeholders.

## Distinct material profile

Kaido does **not** have ZXC's transparent window/headlight-cover mesh. Its
authored opaque geometry uses a tag-5 parallax cabin material, writes depth
and is double-sided. The source proof retains all 132 cabin triangles and
their raw shader finish and pins the original shader strings and flags.
There is no physical justification for adding or pretending to qualify a
transparent pass. Kaido also deliberately uses the non-PERIOD_COAT source
formula; its paint, trim and reflection semantics must not silently acquire
ZXC's E46-specific neutral studio tint. The integrator needs a qualified
`legacy.dry.opaque-cabin` pipeline with exact cabin parallax (and the correct
wheel instanced path) before rendering this resource in a game. No such
shader is implemented or qualified by this directory. The accessory packs
must also use the proper per-vehicle body material profile; never wire Kaido
under a ZXC visual identity.

| Material group | Authored triangles |
|---|---:|
| Body trim | 4,116 |
| Body paint | 2,824 |
| Opaque cabin | 132 |
| Brake circuit | 1,036 |
| Shared wheel trim | 616 |
| Shared wheel rim | 226 |

## Resources and wheel rig

One compact body with 9,510 vertices / 24,324 indices (429,176 B on disk) and
one canonical local source wheel with 1,056 vertices / 2,526 indices
(47,420 B). The existing HWNMESH1 v1 128-byte envelope carries a **new
provisional**, unregistered layout 0x4b414901 with 40-byte vertex, UInt16
triangles and original base asset SHA, not a GLB SHA. Existing accessory
layout 0x5a584301 remains unchanged and cannot decode this pack: it excludes
tag 5. On setup, the bounded Swift reader checks source, vehicle, material
identity, exact file lengths and all four pinned SHA-256 digests, expands
into three 16-byte SIMD lanes, validates bounds, original material
partition, winding/index domain and every used vertex. It caches the
wingless and common mirrored index arrays only once. The normal tolerance
[0.998,1.001] is based on the actual slightly non-unit source wheel normals,
not a new normal-generation algorithm.

The factory wing mask is [11916,12138), [23976,24198) in the exact opaque
body index space of the authenticated Kaido base. The oracle independently
obtains the original game's Wing None mesh and checks its kept source
indices. Swift verifies the resultant 23,880-index body digest. The stock
path keeps all 24,324 original body indices. This mapping may not be reused
with edited or stale Kaido base bytes or another registry ID.

The four wheel instances use exactly one local source geometry; stock
positions in the old four baked blocks match the transformed shared
geometry bit-for-bit. The original source normal is decoded to Float32
once instead of immediately transforming the pre-rounded original Int16
normalized value. Max world-normal difference after this conversion is
0.00000005960464477539063. The left mirrored index table can preserve the
outward static golden winding, whereas the source uses double-sided
instance rendering. A future real material/render test must check
cull/winding semantics before selecting the appropriate index table.
No physical wheel/rack/collision parameter changes.

Swift verifies 450 cases / 1,800 matrices from the actual original
`makeCar().userData.drive` source at all 5 stance choices, 15 rack angles
and 6 independent axle-phase pairs (max discrepancy 5.12e-17 in the
Linux test). Stable body part IDs and all 5,400 valid cosmetic code plans
match the same five original slots and 22 accessory identities. The plan is
immutable and can be created only by the authenticated owner. Wheel pose
returns four inline fixed-size matrices (not a per-frame heap array or plan
reconstruction). This is a
plan, not an automatic loader: all requested accessory LODs must still be
verified/admitted transactionally by the owning renderer. The tests refuse
14 stale/invalid base, pack, material, plan and wheel inputs.

### Logical payload comparison

48-byte expanded vertex ABI plus actual UInt16 indices, with both stock and
wingless body index caches and a left-wheel mirrored winding table:

* Four independent baked wheel copies: 775,848 B.
* One shared local wheel plus the mirrored index cache: 613,680 B.
* Difference: 162,168 B (20.9%), three redundant wheel vertex streams avoided.

This is a deterministic byte-count comparison, not observed process RSS,
frame time, allocator behavior, GPU driver allocation or physical phone
temperature. The source test performs no Apple GPU work. The separate
`--apple` mode typechecks the resource with iPhoneOS SDK, exercises actual
CryptoKit authority and tests the six authenticated streams with one real
submitted Metal blit through private GPU buffers and exact byte readback.
It does not draw the vehicle, compile the new cabin shader, measure FPS,
validate visible pixels, or prove iPhone playability. The common native
app and the existing Kaido static preview remain unchanged.

Pinned generated manifest SHA-256:
`8bec6591a8c105c8edce76abcba42e8088fce682bfc1e5a8ae2daad354416780`.
Original base:
`ca53b234a52c78634b066b80653694552f524f0f34f1300954436f298a01bff0`.
Body pack:
`f40f9a902725a34155cb9cf8aceb41aec9a5fd0faa2b0176eaa4e0369620aeb4`.
Wheel pack:
`62cca08b5ccc27cc1b5c8f71a817c07122b3e612683a87bd5c2093144bc5df10`.
