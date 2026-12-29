# X40 original full wet-terrain raster A/B/A gate (isolated)

X39 qualified the actual Apple compute path at 663 fixed-LOD probes. That
is not a full raster or derivative/mipmap proof. This candidate adds the
actual missing **terrain raster** source side and an independent executable
Apple test harness. No existing stock/render/material/session/app/IPA
file is changed. No live wet cap is widened.

## Real original source raster

- Original revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
  source tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187.
  Recreate the actual original stock Chase cameras from the exact X36
  832-view tape and original X37 material witness; all **40** withheld
  camera eye, boom and Double GL clip matrices match exactly. Preserve
  separate original view/projection matrices for WebGL and combined clip
  for the existing native context vertex shader.
- Actual original `paving.makeGround`, original 8 indexed/instanced
  inner/outer source surface LOD bins and original texture factories.
  Check all original template/index digests and all six texture digests,
  actual original CPU selection, exact ordered LOD IDs and nearest-image
  origins. No synthesized tiles or geometry from AABBs.
- Actual Three WebGL2 raster (Chromium SwiftShader software path) into
  896×414 RGBA16Float, Depth32Float, no antialias, original implicit
  mip/derivative sampling, original inner/outer coverage and fragment
  shader. Use actual nearest heightField and bendField and mipmapped
  rough/cityInk/tideMap; no LOD0 override as in the X38 compute probe.
- A = actual unmodified original source fragment. B = **solely** replace
  caustic additive RGB factor `vec3(.19,.89,1.)` by `vec3(0.)` at that exact
  line in a separate shader program. Leave submerged asphalt mix,
  material masks, all other shading/fog/depth/geometry untouched. A again.
  Actual color half-float readback and original float depth-texture
  readback by exact nearest copy into float color (not reconstructed
  vertex depth).
- Green on all 40 frames: **A/A exact color and depth SHA**, A/B exact
  depth and alpha coverage. Actual 205 draw calls, 383,376 instanced
  triangles and 1,649 source patch instances per 40-frame A cohort.
  9,532,385 covered source pixels. 32 caustic-active views change
  7,615,165 covered RGB pixels on the negative shader, maximum source B
  difference .1875 linear. All eight views above the historical cap but
  at/below the caustic threshold stay A/B byte-identical.
- Record 34,599 deterministic interior reference sites (826–932 per
  frame): opaque 5×5 neighbourhood, smooth depth, source depth below
  .999, original color A and B decoded from actual half-float raster.
  Coordinates are top-left for Metal readback. Full source A/B/A color
  and depth hashes are stored, not multi-megabyte screenshots per frame.
  Source `outer` metric is only a depth>.999 diagnostic, not the LOD
  outer-batch count; actual bins are recorded independently.

The raw sealed `SourceRaster.v1.json.gz` payload is 5,719,117 bytes,
SHA-256 `22d2a1336a583e55ca6ff5fec73863bfbf8f82c29c1426855d34d7c39acf605c`
(compressed ~1.2 MiB SHA-256
`cc87cab6e9715e0dae91c0596e116cc1c727818baf16ffae6fc0a5eeeecb20ab`).
Two independent actual source rendering runs on the same backend produce
byte-identical compressed data. No user logs or private device images.

Actual Swift 6.4.4 Linux -O host verification used the existing sealed
`CityTerrainVisualResource` and actual `CityTerrainVisualContext.select`.
All 1,649 original patch IDs and Float32 world origin words, eight-bin
ordered selection, 205 actual draw count and 383,376 triangle count agree.
Truncated and one-byte-mutated fixture are rejected by the actual Swift
loader. The Apple Swift source parses here; Apple compiler/device not
available on this host.

## Mandatory independent Apple gate

`verify-apple-raster.sh` builds the **actual unchanged** generated context
MSL (SHA-256
`efa0ee4af6fffae696e2c33552592f9e43254ba97b74c075942a899e419f1146`)
and B (single exact RGB contribution replacement, SHA-256
`315f8ffc7e56f2f9641c4a348af6ad929656fb8dd50a349c967499478ef48323`)
with real macOS/iPhoneOS Metal SDKs, no-fast-math. It draws real original
sealed LOD resources and original mipmapped textures with the corresponding
inner/outer function constants, geometry, projection and raw authentic
source uniforms in a **test-only** buffer. Production
`CityStockTerrainUniforms` cannot be bypassed by this fixture.
Test targets intentionally use linear RGBA16Float, not the production
sRGB framebuffer, to measure the material.

Predeclared fail-closed raster gates, distinct from X39 compute math:
- Every actual A/A half-color and float-depth readback identical, every A/B
  depth/alpha sample identical, all original nonempty draw counts and
  triangle counts exact. Color addition must be nonnegative and finite.
  Above-threshold views must show >1,000 changed pixels each, at/below
  threshold views must show zero.
- Cross-source/device total coverage difference at most 0.5% of frame
  pixels (1,854), changed count difference at most 1% (3,709).
  All preselected stable interior reference sites must be opaque;
  every float-depth difference <= 2e-5.
- At each reference site/channel both linear color errors A and B must be
  <= .006 + .025×abs(source channel). The error of the actual branch
  differential A-B must be <= .003 + .05×abs(source differential).
  These new raster comparison limits are **set before the Apple run**,
  separately from the already passed X39 compute limits. They allow
  modest inter-driver filtering/derivative and half-float error but do
  not admit missing geometry, missing coverage or absent caustics.
  No averaging away failed sites and no tolerance widening if it fails.
  Per-frame and aggregate diagnostics report all failed comparisons.
  Full source/Apple whole-city parity is outside this terrain-only gate.

This Apple harness and strict cross-device raster thresholds are
**unexecuted here**; actual Apple compilation, rendering and pixel
comparison remain mandatory. A failure is an investigation result, not a
reason to clamp or approve the current live shader. Even green terrain
raster cannot activate expanded area, missing dynamic façade/street
layers, gameplay, frame authority or stable IPA; require actual native
session/camera/material ownership and physical iPhone test separately.

## Reproduce

From repository root; exact source commit available locally, locked
Three/Playwright dependencies, actual cloud Chromium:

```sh
D=native/ios/city-lab/frame/helios-wet-raster-x40
A=/path/to/CityComposedVisualAssetsV1
HIGHWAY_NODE_MODULES=/path/to/node_modules CHROMIUM=/path/to/chromium \
  node "$D/capture-raster.mjs" /tmp/x40-source-raster.json.gz
cmp /tmp/x40-source-raster.json.gz "$D/SourceRaster.v1.json.gz"
SWIFTC=/path/to/swiftc bash "$D/verify-host.sh" "$A"
```

Actual Apple runner, independent of production app and separate from the
earlier compute test:

```sh
bash "$D/verify-apple-raster.sh" "$A"
```

Do not claim GPU readiness or iPhone FPS from the Linux WebGL/Swift
success, source shader compile or only one Apple draw.

Intel macOS portability: the actual `rgba16Float` readback uses an explicit
IEEE binary16-to-binary32 decoder rather than Swift's unavailable Float16
constructor on that host. `verify-host.sh` checks all 65,536 words against
native Linux Swift Float16 conversion, including signed zeros, signaling and
quiet NaNs, subnormal and infinite values. No shader/fixture/threshold changes.
