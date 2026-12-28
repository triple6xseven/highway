# Explicit v2 native loader and renderer seam

**Inactive.** `CanyonFullSceneryData.swift` and `CanyonFullSceneryMetal.swift`
are new source files; no prior v1 loader, renderer, controller, app project,
workflow, resource, or live coverage guard was modified. Do not select v2 in
an existing app without qualifying its actual integrated build.

## Resource and scope gate

`CanyonFullScenery(device:library:colorPixelFormat:depthPixelFormat:sampleCount:asset:)`
loads only bundled `CanyonFullScenery.json` and `CanyonFullScenery.bin`.
It checks exact pinned whole-resource hashes, schema v2/`HWCANYN2`, source
revision/tree and unchanged 1,201 sample route digest, previous-qualified
receipt, exact 20 section IDs/120m centers and all 104 packed descriptors.
The 20 source centres are independently checked against the pinned source
sample rows; the claimed maximum section AABB reach and unique nearest-lap
proof are recomputed. It bounds startup allocations and all descriptor
arithmetic, validates header/count/padding/hash and every referenced UInt16
index against actual original window bounds. Finite vertices, halo records,
original geometry totals, skyline layer count and depth pins are validated.
No v1 fallback, arbitrary manifest-specified path, descriptor repair or
asset synthesis. The old loader rejects v2, the new loader rejects v1.

One 4,902,740-byte immutable shared GPU buffer is allocated after validation.
No duplicate body/vertex buffers, per-frame geometry, upload, readback or GPU
synchronization. CPU retains bounded immutable body window/coarse bounds
(2,715 original leaf AABBs) plus the pinned route samples.

## Encoder integration

The caller constructs the module once on the same Metal device/library,
BGRA8 sRGB target, depth32 float and existing AA sample count. Existing
`CanyonScenery.metal` entry points and 128-byte uniform layout are reused
exactly. A successful scoped frame must call:

```swift
let view = try fullScenery.prepare(camera: committedCamera,
                                  station: committedStation,
                                  drawableHeight: drawable.texture.height)
// Existing native sky; same clear/depth attachment as before.
fullScenery.drawSkyline(encoder, frame: view)
// Reset existing road/car pipeline/depth state before their draws.
// Draw qualified full ribbon with existing identity model/camera uniforms.
fullScenery.drawBody(encoder, frame: view)
// Draw sprung body/wheels/optics separately with their actual poses.
```

Prepare once from the same authoritative committed frame BEFORE encoding.
It accepts finite 0…2400m station and the existing 68° native chase camera
(aspect 0.4…2.4, near/far 0.1/720 and current orthonormal camera axes); its
matrix is verified against the existing native projection/view constructors,
not merely trusted from an aspect label. The actual eye must be within a
conservative 20m of the source centreline (the unchanged grounded/chase
scope). Failure is explicit: don't clamp, narrow the lens, hide geometry,
interpolate a tape, retry a different snapshot or continue GPU submission.
An original section's nearest cycle is calculated in Double with source
centres/lap and `floor(q+0.5)`, then all 20 cycle values are packed into a
single 40-bit frame value. Range selection uses that same validated frame and
qualified conservative AABB/window math; one contiguous range per
visible body, no second nearest-cycle calculation or transformed geometry
arrays. Only original opaque scenery/skyline shaders are active; halo data
is validated but the additive halo shader remains separate.

This scope is compatible with the provided three-lap ribbon candidate, not
proof of full ride physics/score/finish or new camera modes. Do not relax the
previous v1 replay-only guard just because the v2 resources exist. Actual
app integration must replace (not additionally render) the v1 scenery and
old short ribbon, and preserve the original frame ownership/terminal gate.

## Tests

`tests/verify-full-scene-loader.sh --cpu-only` compiles and exercises the
actual Swift loader and frame/placement/culling math on macOS, including
both v1 archived replay fixtures, pinned original ZXC Sport 960-tick rail
trace generated from archived source, all-route/side/rear/positive and
negative-lap controls, exact old descriptor/window/translation/skyline A/B,
and brute seven-cycle selection versus the packed one-cycle value. Wrong
v1/v2 combinations, header version, corrupt/truncated bytes and manifest,
malformed descriptor, wrong source revision/route and invalid camera/scope
are refused. This is intentionally a separate command from the GPU gate.

`tests/verify-full-scene-loader.sh` additionally compiles the original MSL
with `xcrun metal`/`metallib`, initializes actual v1 and v2 Metal owners in a
temporary host app resource container, and renders to small offscreen color
and depth attachments. Checks exact four matched v1/v2 replay images without
pixel differences at 1x, 2x and 4x MSAA whenever supported (unsupported
sample counts emit explicit skip evidence); also requires nonzero actual
restored pixels versus v1 for both the rear launch and positive-lap finish
cameras, and bit-identical repeated v2 readbacks of both. Explicit waits and
readbacks appear **only** in the test harness. A missing Metal device fails
this GPU gate; it is not reported as qualified by the CPU alternative.

On the Linux cloud used to author this module, the original-source fixture
generator and independent Float32 camera control ran successfully (4874 pose
configurations, 97,480 cycle-token slots, max 13.114m eye-to-centre distance;
all cycles in −1…+1). The v2 resource hashes are unchanged from the separate
full-scene export, whose original geometry and 2,047,080-placement oracle
already passed. Native Swift compiler and Metal execution are not present in
this Linux environment; native host and actual integrated iOS GPU results
are still required. No iPhone performance or visual qualification is claimed.
