# X30 · composable native terrain

This is an isolated source port from X29 public
`53ede9d1ff2c5b68dea03ac3bb2bceeda78fd3a7`, tree
`aa7996aa1ee80776486861e9cb6b4551a6a0cdfb`. The two owned X29 terrain
Swift files now share exactly the same draw path between the old offscreen
entry point and the new composition entry point; all new tests live here.
No Stage, app, CI, existing source GLSL/MSL, or other layer is changed.

X29's standalone renderer opens its own pass, clears both targets, stores
color and discards depth. That remains appropriate for the old disposable
standalone test but is **not** appropriate for several layers sharing one
real encoder. Calling that method between layers discards existing color
and/or occlusion. X30 prepares a terrain layer without touching a command
buffer, then encodes into the compositor's already-open encoder. It does
not allocate another target, clear, open/close a pass, submit or present.

## API and ownership

```swift
let packet = try terrain.prepareComposed(
    color: color, depth: depth, receipt: currentTerrainReceipt,
    glClipColumns: actualSourceClipColumns, material: currentMaterial)
try terrain.validateComposed(packet, color: color, depth: depth)
// Coordinator checks all other layers and the whole current frame lease,
// then opens its single matching full-viewport encoder.
let draws = try terrain.encodeComposed(
    packet, encoder: sceneEncoder, color: color, depth: depth)
```

Preparation uses the renderer's actual private selection-cache instance
and admitted immutable X29 pack. Foreign/stale receipts, wrong source
matrix/frustum, camera position/reach, nonfinite material, attachment
format/target/sample-count, or extent mismatches fail before any encoder.
Prepared values own the specific color/depth attachment references and
retain the exact validated source numeric packet. Same-size substitutes
and a later invalidated selection are rejected before issuing draw state.
No per-frame texture/resource hashing or regenerated geometry is added.
Original Float32 origins, template-local UInt16 offsets, shared height
field, texture inputs, sRGB pipeline and inner/outer source bins remain.

Metal doesn't expose the actual attachment descriptor of an already-open
encoder. The caller must pass its genuine matching attachments, select
full-viewport BGRA8Unorm_srgb/depth32Float single-sample rendering, and
ensure any earlier/later passes have appropriate load/store, not clear.
The caller also owns the **whole frame lease**; cache selection currentness
alone is not render/presentation authority. On any failure the caller must
discard the command buffer rather than submit a partially composed frame.
The terrain sets its full viewport/scissor/depth comparison and write,
zero depth bias, filled triangles and facing/cull state deliberately;
previous-layer dynamic scissor/wireframe/bias state must not leak into it.

## Gates

Original Three r187 source generator is pinned by SHA and records its
actual camera matrices alongside original rows. Removing the extra camera
record must reproduce exact X29 witness SHA
`48706aad2dc5173322eb88cd4b081704e75027a0f9abf53820671a1435ee2f14`.
The actual extended original witness SHA is
`d9a47cc8fe5ca00a1f236ecf8ad9a9bf9fed1028de023f5de9d8a4f53c2e7358`.
No generated data are committed. Swift/Linux CPU checks use the same
verified X29 resource package: **151** genuine source camera matrices,
**779** bins, **5,765** exact instance origins; **605** stale/foreign
receipt refusals and **755** invalid camera/material refusals, including
an exact same-camera selection after an explicit cut. Five compiled
negative controls exercise the actual shared numeric code.

```sh
d=native/ios/city-lab/frame/terrain/visual-context-composition
HIGHWAY_NODE_MODULES=/path/to/original/node_modules bash "$d/verify-composition.sh" --cpu "$pack" "$cityAssets"
# Actual installed Apple SDK only:
bash "$d/verify-composition.sh" --iphoneos UNUSED UNUSED
# Actual Mac Metal device + canonical resources:
bash "$d/verify-composition.sh" --macos-metal "$pack" "$cityAssets"
```

The original, unchanged X29 `verify-draw.sh --webgl` remains a separate
native staging + real original WebGL2 regression. On a genuine Mac the
new gate first runs the original standalone readback, followed by a
384×384 source terrain pass with diagnostic depth/color markers. Terrain
then marker, marker then terrain (poisoned dynamic states), and explicit
separate load/store passes must produce exactly the same readback.
Clearing depth in the latter pass must overwrite a front marker; clearing
color must erase a marker beyond terrain reach. It also checks a rear
marker occlusion, wrong attachment format/size, exact target identity,
and same-camera stale preparation after a cut. The diagnostic markers
are **not** a substitute for authored traffic or scenery.

Linux results are not Apple SDK compilation, GPU readback, actual full
City frame, device performance, a physical iPhone test or activation.
The standalone and composition Apple GPU gates have **not** been run
in this Linux workspace. The explicit iPhoneOS SDK gate checks both the
composed Swift source/test and the original real terrain MSL/metallib;
it is itself not a GPU execution receipt.
