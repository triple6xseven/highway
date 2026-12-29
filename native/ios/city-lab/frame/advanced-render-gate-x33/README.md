# X33 independent advanced-render gate (not activation)

This directory qualifies a narrow **source-derived** single-encoder lane. It
does not edit Stage, legacy rendering, app targets, physics, the stable IPA,
or production publication gates. A test return, an SDK build, an encoded
command buffer, an offscreen completed command and an actual presented
iPhone frame are different milestones. Only genuine device evidence may
advance the latter milestones.

## Original render contract

The source pin is `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, with exactly
Three r187 from the pinned lockfile. The independent JS gate verifies the
source declarations, locks the imported Three code by SHA-256, constructs its
material defaults, and executes its actual WebGL render-list sorting.

For this **scoped** stock lane the original opaque order is:

1. Player body (-2), then player wheels (-1), both DoubleSide; the native
   layer returns exactly five draws, not two source objects.
2. Street opaque then moving traffic (both 0; material creation IDs).
3. Terrain inner 0–3 (renderOrder 1) then outer 4–7 (renderOrder 2).
4. Sky (90), BackSide, *no depth write*, `gl_Position.z=gl_Position.w`.

Source raster depth test is LEQUAL. Opaque terrain is FrontSide; player,
street and moving traffic are DoubleSide. After all opaque draws, the
two original transparent objects share group/renderOrder 0, compare full
geometry bounding-sphere center **homogeneous clip z** (not z/w,
distance, newly selected glow points or shortened optic sidecar), descending.
An unresolved tie would need original object IDs; the native sorter
refuses that source uncertainty. Street glow has non-premultiplied additive
blend (RGB SRC_ALPHA/ONE, alpha ONE/ONE). The single combined player optic
object is FrontSide, custom blend ONE/ONE_MINUS_SRC_ALPHA for RGB and alpha.
Both test depth with no write. Extra transparent families (e.g. original
contact shadow if enabled), damage/appearance variants and unrepresented
materials are not silently admitted.

Source order fixture `order.json` SHA-256
`0b4873512a5bc9baea2b4ad70a3ee2b1d391c89b4ff122e352b511d566baacc1`
and original pose/camera `advanced-source.json` SHA-256
`af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`
come from the independent pinned original executable-source corpus.
They are **not** bundled with this gate. The fixture-admission script
authenticates their bytes before joining 3,080 exact rows by
trace/tick/warp/phase/actionIndex. It checks every scoped opaque list,
both alpha orders, the full original bounding spheres (2,497 glow and 919
optical vertices), and source materials. The Swift harness compiles the
actual owner sorter against the authenticated transforms, and verifies all
source clip Z values, branch choices, malformed inputs and ambiguous ties.

The original scene target is linear, byte-quantized, with final lens/color
processing. The candidate Metal BGRA8Unorm_srgb target also blends in
linear space but stores differently quantized sRGB channels. The existing
dry player stock material and 903-vertex sidecar do not reproduce the
full optical mesh's kind0 halo triangles, fog/submersion or final
tone-mapping. This gate therefore claims neither exact scene pixels nor
implementation parity for all material families.

## Independent tests

From an integrated candidate checkout which has the exact source pin in
its Git object store:

```sh
# Supply the real locked Three package and authenticated fixture folder.
bash native/ios/city-lab/frame/advanced-render-gate-x33/verify-render-gate.sh \
  --host /path/to/locked/node_modules/three /path/to/sealed-fixtures
```

`SWIFTC`, `X33_TRANSACTION_SOURCE`, and `X33_SORTER_SOURCE` may point to
exact isolated owner files during pre-integration review. The harness
compiles the actual shared-pass transaction and actual sorter, not a local
copy. Both original order choices, all fixed/variable count guards, one
encoder identity/lifetime, preflight errors, failures at individual layers,
cuts at every currentness check, and late-last-layer denial are tested.
An encoder close itself may trigger invalidation; the *outer* actual
resource owner must recheck currentness after this call returns. The root
wrapper additionally must discard an unsuccessful private command without
submission and must keep real GPU ownership/device/target checks.

Five compiled one-change mutants independently prove red: opaque reorder,
transparent reorder, loss of fixed-draw count, loss of the post-draw
currentness guard, and missing encoder close. Compiler failure is not a
successful negative. The synthetic CPU reference checks 4,096 homogeneous
GL[-w,+w] to Metal[0,w] depth samples (including nonunit w), and independently
calculated pixel expectations including sky tie, coplanar opaque tie,
opaque occlusion, reversed optics winding, overlapping alpha materials and
late clear. It rejects 13 rendering controls; this is algebra and CPU raster
reference, not actual GPU.

On an actual Darwin Xcode environment:

```sh
bash native/ios/city-lab/frame/advanced-render-gate-x33/verify-render-gate.sh --iphoneos
bash native/ios/city-lab/frame/advanced-render-gate-x33/verify-render-gate.sh --macos-metal
```

The first requires real iPhoneOS SDK Swift typechecking and MSL compilation;
it does not run an iPhone. The second requires a genuine MTLDevice (no
software, virtual, paravirtual, Simulator or absent-device fallback).
The independent offscreen synthetic primitive probe encodes the actual
shared-pass callback transaction, one BGRA8Unorm_srgb+Depth32Float target,
one clear/store, explicit full viewport and GL->Metal remap. It reads back
actual completed commands to check both transparent orders and 13 deliberate
wrong blend/depth/cull/order/clear controls. The textures are not swapchain
drawables; no presented frame or FPS is reported. Actual original scene
meshes and actual player/sky/traffic/terrain/street shaders need their own
composed-source/device proof in addition to this controlled experiment.

Pre-integration verified on Swift 6.4.4/Linux: host transaction,
independent CPU reference, pinned Three sort contract and exact 3,080
source row sorter. Darwin SDK and real Metal runtime unavailable on that
host; these gates must remain separate, not marked passed. Retain the X32
production activation hold and require actual phone/Stage flight terminal
identity before any live rendering is authorized.
