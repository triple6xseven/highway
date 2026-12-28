# Authentic native City ZXC draw owner (inactive)

Exact integration base: published pose `b7427c556d0ce703f26f96a9a24209382e096d2b`,
tree `21d1dc0a056c6360b2162ec15d6d9130bc3778a3`, original City web source
`9c9b6057e748332cb172de3b7a96a4158debb9c6` (Three r187). This is only the
stock clear local City pose's render submission, not app/stage activation,
new physics, a network vehicle renderer, new geometry, or camera parity.

## Exact renderer resource and view

Use the existing sealed `ZxcMaterialResource.load` unchanged. The actual
base/sidecar pin `2bb35b1ea71b80acae63d5effbf8e616adc08274` and original
City `cars.js` bytes agree; the independent original pose oracle additionally
checks **every 61,188 indexed source body/wheel/optical corner** against the
real existing native asset. Its exact source shader is the existing
`ZxcMaterialShaders.metal` SHA-256
`067de9093b9f774a296d8b3549dd804fe7b3bfc6dcb8e19a1a3c143b85aeb659`.
The caller provides the trusted library compiled from that exact native
material source (as other existing native owners do). The independent gate
compiles that same file; never provide an arbitrary user-defined library.

One owner allocates exactly four immutable GPU buffers once:

| Original packed resource | Count | Bytes |
| --- | ---: | ---: |
| Opaque vertices (actual raw finish and normal data) | 23,484 | 1,127,232 |
| Opaque indices | 56,796 | 227,184 |
| Optical vertices (actual normal and u/v/axis/kind data) | 903 | 43,344 |
| Optical indices | 4,392 | 17,568 |
| **Total** | | **1,415,328** |

Five opaque indexed draws use the exact same opaque index/vertex buffers:
body 0..<45,948, front left 45,948..<48,660, front right 48,660..<51,372,
rear left 51,372..<54,084, rear right 54,084..<56,796. Preserve the actual
source independent signed axle phases and Ackermann matrices already
admitted by `CityVehiclePoseBinding`; body/optics share exactly the sprung
model. One optical indexed draw preserves original panes (2,736 words)
then covers (1,656 words). No duplicate mesh, recalc, per-frame hash, static
fallback windows, vertex transform upload, textures or per-wheel resource.
Existing 176-byte uniform block per submission, **1,056 bytes** per frame.
Do not instantiate the Canyon/replay ZXC owner for the same City car as well.
The existing analytic dry material is reused as-is; PC lacquer/environment,
weather reflection, full source optical effects and browser color/tonemapping
parity are intentionally not claimed.

Two bounded square fixed witnesses (128…1024 pixels): `sectorOverhead`
exactly matches the existing City composite 240m nearest-periodic eye and
Metal clip matrix. `detailWitness` is a close-up orthographic *test* camera
with original Three `lookAt`, width/height eight metres, near .23/far 40 and
verified GL→Metal clip z conversion. It is not interactive Chase. Camera
position, wall boom, lens, shake and normal-motion camera remain separate.
No code substitutes the Canyon camera for City.

## Ownership / actual pass

`NativeCityVehicleDraw` derives a real resource only after acceptance by the
actual `CityVehiclePoseBinding` generation. It holds a weak binding; stale,
foreign, retired or invalid owner tokens never create a new command encoder.
No unauthenticated mesh/plan constructor is consumed. The caller must still
use its enclosing City stage epoch and invalidate pose tokens across
same-tick transitions. Resource construction is once per admitted owner;
per-frame generation does not re-read/decode or allocate geometry.

`encode` takes the real, not-yet-enqueued command buffer and actual render
pass descriptor and creates one encoder after validating: single-sample
2D BGRA8Unorm_sRGB color + depth32Float, same device/size, writable color,
clear depth 1, no other attachment/resolve/array slice. Its optional trusted
scene-opaque callback receives that **same** encoder and exact declared view
before any car opaque or optical draw. Car resets viewport/scissor/depth
bias/fill/cull/front facing/pipeline/depth state. Opaque depth `<` writes;
optical `<=` with no depth writes, cull back and original premultiplied-alpha
blend. No separate depth clear or second car pass. The callback must only
encode actual opaque scene content in the provided encoder, never end it,
commit/present, or change the authorized scene owner. Pose is revalidated
after the callback; a throw/stale result requires **discarding the command
buffer**, never committing a partial stale scene. This owner never commits,
presents, advances physics, changes a view or claims a whole City renderer.

## Verification

`sh tests/verify-city-vehicle-draw.sh --cpu-only` generates real source City
trajectories and original Three transforms, source asset exact sizes/digests
and index ownership, five independent source-pair receipt negatives and
independent fixed Three view projections. The Swift host drives the actual
native session from only recorded raw controls. It verifies both fixed
views, every real part matrix, the exact range/byte layout, stale and
invalid dimensions, foreign/retired owner, and no physics or patch mutation.
Linux host SHA negatives are only source receipt proof; the unchanged real
Apple decoder is separately exercised by `--metal`.

`--ios-sdk` compiles the actual arm64 iPhoneOS SDK Swift and original Metal
shader; `--metal` requires an actual Apple Metal device, uses the real four
buffers/shaders, reads actual color/depth, verifies nonblank varied stock
material, same-encoder scissor reset, actual optical visible change with
unchanged depth, identical physical pose with different real rolling phases
visible on GPU, same immutable GPU resource ID, bad-size/changed-digest
actual material-loader rejection, wrong attachment and stale/foreign/retired
no commands, and abandoned command on callback invalidation. The only
opaque-only control exists in the dedicated test build flag. No fake GPU,
CPU raster fallback, surrogate car or app/physical-device FPS claim.
