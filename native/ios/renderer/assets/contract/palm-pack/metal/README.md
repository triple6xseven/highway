# Inactive City Palm Metal material/instance owner

This is a real Metal adapter for the **existing exact authored Palm pack**,
not a new scene, model, placeholder, City core, app path or collision owner.
All files here are separate from the previous pack and outside the current
Xcode project discovery. The previous pack/catalog, original Blender GLB,
City world/frame/physics, web game and generated projects remain unchanged.

## Source transfer

The shader transfers the two actual pinned Palm materials from
`src/city/nightlife.js`, `src/city/leaf-light.js`, `src/visibility.js`
and Three r187 color-space functions. No invented lighting, normal mesh,
texture or replacement geometry. It consumes the exact 77,188-byte
packed vertex/index payload: `.float3` position at byte 0,
`.ushort4Normalized` color at byte 12, stride 20, original UInt16
triangles and unchanged vertex ordinals. Apple documents the normalized
[vertex format](https://developer.apple.com/documentation/metal/mtlvertexformat/ushort4normalized)
and [fragment interpolation qualifiers](https://developer.apple.com/metal/Metal-Shading-Language-Specification.pdf).
The shader's `float4` color receives the original normalized *linear* RGB.

- **Stock:** original double-sided opaque, vertex-colored look;
  original `.37… .61 * reach` screen-space distance dissolve and
  `.88 * smoothstep(.03 * reach, .64 * reach, d)` haze. Apply the
  actual Three sRGB EOTF to display-space haze **once**, not to already
  linear mesh color. Convert Metal upper-left fragment pixel coordinates
  back to the original lower-left GL framebuffer coordinates for the
  exact coverage threshold. The caller must pass the **full physical
  attachment height**, not a logical viewport or point size.
- **Opt-in PC Palm blade:** the authentic 704 trunk vertices / 221
  rachis+leaflet sections retain the shader's vertex-ID mask, flat blade
  flag and centroid attachment/tip thickness `.82/.23`. Source face
  derivatives precede dissolve; Metal screen Y derivative is reversed
  for the original GL orientation. Source analytic Beer–Lambert leaf
  transmission, sunset bearing, linear pigment/extinction and dry
  factor `(1-submerged)*(1-abyss)*(1-.78*storm.z)` are retained.
  No pine atlas, unrelated PC effects, material substitution, invented
  point lights or forced relighting. The stock vertex/fragment entrypoints
  do not execute or interpolate the PC blade mask. A stock-only owner
  explicitly refuses PC rather than approximating it.

Caller supplies actual world view-projection, eye, reach, display-space
haze, weather and framebuffer height. Nothing chooses a fake City climate
or graphics tier inside this adapter. Output is linear color to
`.bgra8Unorm_srgb`; hardware sRGB conversion matches the native target
contract. No claim of identical whole WebGL compositor/tone mapping,
cross-GPU derivative/coverage rounding, MSAA phase or City image parity
follows from source algebra alone.

## Resource ownership and frame seam

`NativePalmMetal` is created once with the authenticated
`NativePalmPack`. It owns exactly **two immutable** vertex/index
buffers, 77,188 byte payload, and one stock pipeline plus optional
deliberately requested PC pipeline, matching the caller's color/depth
formats and 1/2/4 supported sample count. Source depth function is
less-or-equal, writes enabled, no blending, no face culling.
The owner does not create a command queue, pass, target, texture, timer,
renderer, frame lease, collision proxy or second asset instance.

`NativePalmDrawBatch` consumes already-selected stable world site IDs
and their immutable 64-byte visual matrices from the existing City
owner / `NativePalmInstance` projection. It retains ordering and
rejects invalid/duplicate IDs, non-affine/nonfinite/oversized transforms
and counts above the pinned source Palm pool of 48. A zero-scale
source fall/regrowth frame is legal. The world owner selects eco,
visibility and lifecycle; the draw cannot remove or retag a physical
site. Logical asset is `city.foliage.palm` with external collision
contract `city.street-plan.palm` (join by original world site ID in the
frame lane), never derived from crown bounds or visual root burial.

There is one instanced indexed draw for a nonempty admitted batch;
at most 3,072 bytes of model constants and two 112-byte stage uniform
snapshots supplied by `setVertexBytes` / `setFragmentBytes`.
Those small encoder-local constants are intentional per-draw copies,
not shared mutable instance-buffer uploads with GPU lifetime races.
There is no per-draw allocation or upload of **vertex/index geometry**,
no geometry CPU scan, no texture allocation, no hidden duplicate mesh
and no GPU waits in the adapter. The test-only GPU-byte/identity
witness checks those exact two immutable buffers before/after draws.
Zero sites result in no draw. No resource/graphics fallback or collision
substitution is permitted.

## Gates

Run from the pinned source checkout with installed original Three
dependency and Swift:

```sh
sh native/ios/renderer/assets/contract/palm-pack/metal/tests/verify-palm-metal.sh --cpu-only
# On an Apple host:
sh native/ios/renderer/assets/contract/palm-pack/metal/tests/verify-palm-metal.sh --ios-sdk
sh native/ios/renderer/assets/contract/palm-pack/metal/tests/verify-palm-metal.sh
```

The independent source JS fixture extracts original geometry and two
actual City source placements (site IDs 6567/6605) from `makePalms`,
verifies the actual stock/PC shader strings against the pinned source,
and evaluates source equations in an orthographic CPU reference raster.
Only the acceptance camera, explicit material controls and raster
samples are chosen for the test; no user scene, gameplay or device is
being simulated as a result. It rejects ambiguous triangle edges,
near-equal depth and dither thresholds for the pixel oracle. Real
geometry covers 7,512 CPU reference pixels for stock, 4,564 for partial
dissolve and zero fully faded. There are 998 real blade pixels with a
source PC transmission response of at least five 8-bit color levels;
submerged PC returns exactly the stock source image. Verify six source
frames, bounded instance/attachment/material input and stable IDs.

The **default Apple gate** compiles the actual Metal shader and native
Swift owner, authenticates the real pack with CryptoKit, creates the
actual device/pipelines, submits one real indexed instanced draw per
frame, and waits/reads BGRA8 sRGB in the standalone acceptance
executable only. A missing Apple device/compiler fails the gate, not a
silent CPU fallback. At 1× sample count it checks hundreds of stable
interior pixel colors/coverage, source-area sanity, PC transmission
and wet negative, distance dissolve and fully hidden/zero-site/
stock-only refusal, plus retained GPU payload identity/bytes across
draws. The oracle is a source-equation CPU raster, **not** a browser
screenshot. Bounded 8-bit RGB errors and small full-area edge tolerance
are declared in the actual Apple test, with exact interior alpha.
Multisample phase and integrated City scene still need separate
qualification. Linux CPU/source gate and Swift syntax parse pass;
Apple SDK/Metal execution and real iPhone are **unrun** here.
