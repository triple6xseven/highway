# City stock tower material source witness

This next isolated visual-safety stage joins the exact original *tower-pack*
source geometry for the two genuine Helios collider-visible towers, 428 and
477, with the original stock facade shader and its real texture producers.
It neither draws a native City scene nor changes an app, renderer, physics,
collision footprint, lease, or drive admission. In particular **native draw
is always refused** by this scoped material API. Do not treat it as permission
to enable a wall-driving mode, or as Apple/iPhone rendering evidence.

## Exact source and textures

City source `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. The original
`facadeMaterial({},false,false)` vertex and fragment bytes exactly match the
tower pack receipt. The original ShaderMaterial stock defines are empty;
`DoubleSide`, non-instanced, non-PC, outside-facade. The source loaders execute
actual `asphalt()`, `lightbox()` and `shopSheet()` from the pinned user-owned
source archive, not redrawn signs, replacement colors or proxy art. The
receipt binds exact source blob IDs, actual Three colorspace and WebGLProgram
prefix identities, raster profile and complete resource digests.

| Source sampler | Base size | Exact resource / source treatment |
| --- | ---: | --- |
| `rough` | 512² RGBA8 | Same shared grain payload as terrain (`239401…`), no flip, repeat |
| `adverts` | 512×1024 RGBA8 | Full original 8-panel `lightbox()` Canvas2D, flip Y once, clamp |
| `stores` | 1024² RGBA8 | Full original 4-strip `shopSheet()` Canvas2D, flip Y once, clamp |

All original textures use **no sRGB sampling decode**, linear magnification,
trilinear minification, mip generation; the two Canvas textures use anisotropy
2, rough uses 1. The source performs sRGB EOTF itself at the final color.
Canvas images are opaque; alpha of the actual geometry's `tint.w` is instead
an integer kind. Keeping full atlases, not cropping only used slots, avoids
changing neighbors at an interpolation/mip boundary. Canonical texture row
order is that of a source GL upload: original Canvas row order flipped exactly
once, DataTexture row order untouched. No duplicate rough allocation is
required: borrow the already authenticated terrain `Data` at the resource join.
The immutable resource contract has a strict 7,340,032-byte maximum, exact
per-texture dimensions and independent SHA-256 pins, no dynamic filenames or
fallback. Of this, 1,048,576 bytes are the existing shared rough resource and
6,291,456 bytes are the two additional atlas base levels. Mip and GPU resident
usage are **not** measured or claimed here.

The host has no usable Chromium local executable in this run; actual source
Canvas calls run against the already installed `@napi-rs/canvas` 0.1.100 Skia
Canvas2D with Linux/x64 Node 24.24.0 and named font-family fingerprint. The
source operations are independently recorded (288 adverts, 9,408 stores),
including real original gradients, strokes, text and clipping, then their
actual resulting RGBA bytes are pinned. The exact font/raster pixels are a
**named host fixture only, not Chromium/Safari/iPhone pixel parity**, and
are never bundled as a final game asset by this stage. No new package is
added to the game. A future browser-origin atlas receipt must qualify the
real Canvas2D browser/font profile and freeze the actual resource bytes before
native rendering may use them. The generator emits the full actual bytes,
source operation traces and exact receipts only into the explicit temporary
output directory; no generated raster or user logs are checked into Git.

## Genuine original shader execution and scalar seam

A real surfaceless Mesa GLES 3.2 software render executes the byte-identical
original full stock fragment with the relevant **actual Three r187 highp**
ShaderMaterial precision (including sampler precisions), compatibility macros,
actual colorspace chunk and original camera declaration. It uses existing
packed original triangles, original tint/UV source attributes and an explicit
orthographic diagnostic clip mapping to place each real triangle in a 64×64
framebuffer. No substitute face or color branch is used. A separately built
instrumented variant captures actual source interpolants, normals, derivative
lanes, raw sampler RGBA/UV; the untouched original colors must agree with the
instrumented variant at each readback. The supplied synthetic dry, near-camera
uniform values isolate surface finish, not a production City atmosphere.
Texture minification is explicitly overridden to linear base-level sampling
for this separate source-formula witness only. Production mip/anisotropy,
Metal derivatives, screen-space dissolve and final scene projection are
still unqualified. Source GLES float buffers preserve color values rather
than an 8-bit screenshot comparison.

The Swift scalar contract takes the source measured derivatives and sampler
values, independently verifies texture addresses and the base-level bytes,
then evaluates the actual source finish and EOTF:

| Kind | Source finish | Authentic samples |
| --- | --- | ---: |
| 0 | paint × directional light | 1,512 |
| 1 | source procedural windows/doors, roof, accent stripes | 180 |
| 2 | source emissive tint ×1.22 | 1,080 |
| 4 | actual rough.g masonry and light | 432 |
| 15 | advert slot 3 HELIOS, source scanline | 12 |
| 19 | advert slot 7 RUSH, source scanline | 6 |
| 22 | shop slot 2 Moonflower, source rim and gleam | 12 |

The 1,078 actual triangles (all 3,234 samples) retain original geometry
identity; the 180 kind-1 points include 8 door, 112 other side and 60 roof
samples. Shader arithmetic agreement is a source-scalar gate, not a native
raster guarantee. For RGBA8 bilinear sampling the host compares ideal full
precision interpolation separately to a named 8-bit fractional-grid model;
actual GLES sample must stay within one raw channel level of the independent
quantized result, and ideal error is bounded per sample by their difference
plus that raw channel level. No unbounded color/image similarity tolerance.
Measured actual source normals can differ slightly on extremely thin trim
because the Float32 derivative is a near subtraction at large world position;
the probe checks a per-triangle rounding bound and uses captured source
normal, rather than inventing a native derivative convention.

Fail-closed boundaries: all native draw purposes, rain/mist/squall/abyss,
distance-blended/dissolved material, other kinds, PC relief/lighting, other
atlas slots, missing sources, malformed/oversize/wrong-profile receipts, wrong
row orientation, swapped/forged bytes and absent actual texture binding.
Source resource and scalar data are not an activation lease. Physical tower
IDs, geometry, collision safety margins, stage and frame paths are unchanged.

## Reproduction

Use existing locked Three r187 dependencies, the exact optional host Skia
Canvas2D package/environment that produced the pinned profile, installed
Mesa EGL/GLES shared libraries, Python 3 and Swift. Neither a browser login
nor source asset/audio download is needed. The test deliberately fails if
that exact host profile changes rather than declaring a new raster qualified.

```sh
export HIGHWAY_NODE_MODULES=/path/to/existing/highway/node_modules
export HIGHWAY_HOST_CANVAS=/path/to/existing/@napi-rs/canvas
bash native/ios/city-lab/frame/tower-material/tests/verify-tower-material.sh
bash native/ios/city-lab/frame/tower-material/tests/verify-tower-material.sh --negative-controls
# Optional actual Apple iPhoneOS SDK typecheck only:
bash native/ios/city-lab/frame/tower-material/tests/verify-tower-material.sh --ios-sdk
```

The original GLES shader and a separate instrumented program agree exactly
on all 3,234 actual samples. Two compiled wrong implementations (shift the
advert slot, omit source EOTF) must fail source witnesses. The host checks
wrong vertical Canvas orientation and a plain-tint badge proxy against actual
atlas samples; no generic box, substitute sign or solid-color fallback can
serve as source material. No protected/external media fetched. No Apple SDK,
Metal execution, actual City rendering, browser or physical iPhone claim.

Next: independently capture original browser-generated atlas bytes and
source texture sampler/mip witnesses on a named browser profile, transfer
stock material to Metal using exact Three source and canonical texture origin,
and require actual Apple GPU readbacks for all seven kinds on real geometry.
Only after full relevant visibility, environment, material and existing
lease/safety gates may the stage owner enable a driving candidate.
