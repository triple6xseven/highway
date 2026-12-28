# Original two-tower stock façade — source-only Metal qualification

Independent inactive renderer lab from exact reviewed public `db595cdd32cd0f49df005836fd397483fd3fde5b`, tree `42b55ef331a32e3bf8597d833076b23d49e0ace7`.
The original `tower-pack` and `tower-material` owners, actual source GLSL,
physical archive, stage, terrain, traffic, appearance and app projects are
unchanged. This is **not** a stage draw/admission owner, a shipping visual,
a whole City renderer, or a claim that wall driving can be activated.

## Genuine source inputs, not new authored art

Original City v4 source `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src`
tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This accepts the
exact reviewed two-tower geometry 428/477 (792 original packed vertices,
3,234 local UInt16 indices, 1,078 actual triangles). The owner stock GLSL
vertex SHA `94383cf3…`, fragment `a794120c…`, full exact manifest, original
vertices/indices, named material receipt and untouched actual GLES script
are verified by full SHA-256. No generic box, synthesized sign, palette,
texture approximation or unrelated external art is introduced.

The original owner-generated **named Linux/x64 Skia Canvas2D** texture
receipt `5ff08e776d79f3b65021bf301b0da20a086e2d1368a8db35dc86fe9a1882cbea`
provides 7,340,032 actual base-level bytes: rough (repeat), advert panels,
and storefront strips (clamp). The owner-generated canonical GL upload
row order is preserved exactly, **no second Y flip**, no sRGB texture
sampling decode. Full atlas bytes remain intact. This is the named host
raster fixture, **not browser/Safari/font-pixel or production mip/anisotropy
parity**. A future real-browser atlas receipt must qualify those separately.

`tests/reference.py` accepts that exact authenticated owner fixture only,
executes the unchanged owner's real Mesa GLES 3.2 software reference again
on all 1,078 actual source triangles, and verifies byte-identical actual
`gles-probes.json` SHA `d1076c3fe032adbd32a11cbf0db1bb94ae57a8c45a61f5eea0c67f3cd28054f3`.
The actual original and instrumented GLSL colors agree on 3,234 samples;
source normal/interpolant/texture lanes and synthetic dry-near uniforms
are captured, then packed into a fixed 12-float4 ABI. Derived binary SHA
`c554fe2a7b93adbcb7b6edd19f41819aa894a72eb6eab68eac6cbeeb473d0ebe`.
Apple consumes these exact source-authenticated bytes; it does not
regenerate or substitute a different host raster. No texture, oracle or
binary generated here is committed to Git or installed by the app.

## Material and vertex contract

`TowerFacadeKernel.h` is **one actual shared source math implementation**,
compiled as C++ on Linux and included by the real MSL compiler on Apple.
It preserves source stock paint lighting (0), window/door/roof/stripe (1),
neon (2), rough.g masonry (4), authored advert panels (15, 19), authored
storefront rim/gleam strip (22), exact source EOTF and opaque alpha 1.
All actual source material kinds outside these seven, rain/mist/squall/abyss,
distance blending/dissolve, water, other source atlas slots and PC relief
are unqualified: the shader refuses the unsupported environmental/kind
branches rather than painting a substitute. Its diagnostic texture
samples use explicit level 0 and exact original repeat/clamp orientation.

`TowerFacadeStock.metal` receives the original 24-byte packed vertex ABI
(`packed_float3`, unnormalized `uchar4` raw tint/kind, explicit original
`float2` corner UV). It uses the original local `streetUV`, world model
transform, source GL view/projection (normal indexed entry), actual lower-
left GLES derivative convention `cross(dfdx(world), -dfdy(world))` on the
Metal top-left framebuffer, and source GL `[-w,+w]` to Metal `[0,w]` depth
clip conversion. No tint alpha misuse, no physical collider substitution.
The actual fragment returns **linear** RGB via original Three EOTF, alpha
1; depth test/write and no blending/cull are explicitly checked in the
separate GPU harness. A diagnostic-only vertex entry reproduces the source
GLES per-triangle clip mapping on deindexed **original actual triangles**,
never a proxy. The normal indexed vertex entry is tested separately using
actual original local index offsets and a calculated real orthographic GL
projection, plus a 2,160 m original torus model translation/local UV check.

## Evidence and how to run

Linux actual repeated original source execution: 1,078 triangles, 3,234
source samples, seven kinds; original vs instrumented GLES max error 0.
Shared C++/MSL math compiled Clang `-O2 -ffp-contract=off -fno-fast-math`:
all 3,234 actual source comparisons pass the pre-existing `2e-6` scalar
and UV bound, max scalar `2.68221e-7`, max UV `2.38419e-7`, original
packed XYZ interpolation error `3.05176e-5` m; all 8 door, 112 upper and
60 roof samples, real source normals/tints/UV/kind, depth conversion and
opaque alpha checked. Five independent compiled wrong shared-kernel
implementations must fail: remove original EOTF, shift actual advert
slot, incorrectly use Metal down-Y as GLSL up-Y, omit GL depth remap, or
wrong opaque alpha. Seven independent exact reference tamper controls
(change each source texture, GLES or packed lanes; extra file, symlink)
fail closed. These are source/portable host checks, not actual Metal
compiler or Apple GPU evidence.

```sh
# Generate canonical reference from the actual original owner artifact (or
# first run the owner's documented material exporter on that named profile).
q=native/ios/city-lab/frame/tower-facade-metal-qualification
python3 "$q/tests/reference.py" generate AUTHENTIC_OWNER_PACKAGE NEW_BUNDLE
python3 "$q/tests/test-reference.py" NEW_BUNDLE
CXX=clang++ bash "$q/tests/verify-tower-facade-metal.sh" --negative-controls NEW_BUNDLE
# Actual Apple iPhoneOS SDK MSL + Swift source typecheck only:
bash "$q/tests/verify-tower-facade-metal.sh" --ios-sdk
# Actual Apple ARM64 Mac Metal source-only proof; same canonical bundle:
bash "$q/tests/verify-tower-facade-metal.sh" --apple-probe NEW_BUNDLE
```

The real Apple harness **requires** actual `MTLDevice`, real compiled
MSL, its actual command queue, exact source geometry and texture bytes,
and completed readback. It computes all 3,234 actual source-captured
lanes with the shared MSL kernel and compares to original GLSL; a second
actual GPU compute pass samples the exact real base-level texture inputs,
with one raw channel level of ideal bilinear error and unchanged `2e-6`
source formula tolerance. It separately rasters representative actual
triangles for every kind, both towers, all real sign/store triangles,
and real door/upper/roof categories; checks actual measured world/normal/
UV/paint/derivative/UV/texture lanes against source/geometry and independent
scalar formula, reports actual cross-raster differences without inventing
an image similarity tolerance. It verifies actual indexed source projection
and torus translation, sRGB attachment bytes (one raw channel level),
opaque alpha/depth readback, both near/far draw orders, unsupported weather
and distance discard. No fake GPU fallback. Actual Apple SDK and GPU
**have not run on this Linux host**; Swift syntax parse is not Apple
compile evidence. The new lab is not included in any Xcode app target.
No claim of native production raster parity, actual phone performance,
visual coverage of all City props, or game activation follows. Further
browser atlas, mip/anisotropy, weather, distant/dissolve and real stage
integration/safety/device gates remain separate.
