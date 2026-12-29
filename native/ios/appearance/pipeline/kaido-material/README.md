# Authentic non-period dry vehicle material (Kaido)

Isolated material candidate, not an app, not an active City renderer.
This uses original Kaido ID 1 and its independently authenticated body
and canonical local wheel basis from `../kaido-base/`. ZXC remains on
its existing PERIOD_COAT/transparent-window material. No physics, asset
catalogue, shared renderer, IPA or existing app is changed.

## Source scope

Original `bodyMaterial` source with SOLID_COAT enabled, PERIOD_COAT disabled:

* Source body vertex paint math (original pink side and warm top tint),
  raw trim and rim coefficients, brake circuit and fixed factory finish.
* Source tag-5 opaque tinted cabin parallax (side/windscreen distinction,
  row-vector eye × model rotation), source seat silhouettes, clearcoat and
  reflected sky. The body still writes depth; no separate translucent mesh.
* Original dry analytic reflection, including the fragment-stage
  interpolated paint-panel predicate rather than an interpolated category
  approximation. No ZXC neutral overhead/studio term.
* Source USE_INSTANCING/SOLID_COAT wheel path: single local wheel vertex/
  index stream, four real instance matrices; original double-sided raster
  semantics, no per-frame mesh rebuilding.

Explicitly **excluded/disabled** in this contract: stripes and vinyl;
glyphs (already excluded by the authenticated stock base); precipitation,
underwater/abyss, pass-road, distance strips, environment captures/local
lights, PC lacquer, coverage fade, optional paint depth, browser tone-map,
color-space and fog chunks. Output is pre-postprocess linear RGBA.
A zero-length eye direction in the native vertex cabin normalization has a
safe fallback; valid nondegenerate source input remains the same math. The
qualifying app must admit only the supported profile. Other vehicles still
need their own exact geometry, material tags and pipeline admission.
Do not label this full browser or iPhone graphics parity.

## Three distinct gates

    bash native/ios/appearance/pipeline/kaido-material/verify-kaido-material.sh --source /tmp/qualified-kaido-base /tmp/new-material-oracle
    SWIFTC=/path/to/swiftc bash native/ios/appearance/pipeline/kaido-material/verify-kaido-material.sh --host /tmp/qualified-kaido-base /tmp/new-material-oracle
    # Carry exact verified Kaido basis and oracle artifacts to the Apple runner:
    bash native/ios/appearance/pipeline/kaido-material/verify-kaido-material.sh --apple /tmp/qualified-kaido-base /tmp/new-material-oracle

The source lane needs Node 24, locked npm dependencies and Linux Mesa
libEGL.so.1/libGLESv2.so.2 with surfaceless EGL OpenGL ES 3 and
EXT_color_buffer_float. No Chromium/browser download, no Python packages,
network call, model or device needed. Python executes the **actual pinned
source shader strings** on a real GLES driver (local llvmpipe software
rasterization; not Apple GPU or an independent Python shading formula).
It adapts the GLSL ES 300 syntax, disables/removes specifically the
platform fog/tone-map/colorspace includes, sets unsupported uniforms to
zero, and adds test-only fixed clip position/point size and multiple
floating-color attachments for coat and panel observation. No authored
dry vertex or fragment formula is rewritten. Source SHA and all 97
historical inputs are checked. Candidate reference rows originate from
real authenticated body/wheel vertex streams and real wheel rig frames.

Local source result: OpenGL ES 3.2 Mesa 25.0.7 llvmpipe; 103 probes, 309
RGBA32F results (coat, panel and final dry color); 102 actual mesh vertices
with varied cameras/model rotations/paint/rim/brake, one explicitly
synthetic factory-tag-6 probe (not a stock Kaido triangle). Probe bytes and
oracle bytes are checked by SHA256SUMS at transfer. The reference files
from this run have digests:
`5611ef7d6136660b76276fa503aaf1520951bb5e951174d8f46aa7219c135be4`
and `befbaf0336be71af643ba2deee54e7638b3cfab16b4905d2630ae62be5220f34`.
These are local driver receipts, not universal cross-driver bit equality.
CI should transfer and seal outputs from the same exact attempt.

The portable Swift gate has passed under 6.1.2: 176-byte uniform ABI,
240-byte compute probe ABI, all 103 inputs validated, 45 real fixed-size
wheel pose checks, 16 negative parameter/identity/rig checks. This is
not an Apple SDK or shader compiler result.

The Apple gate is separate: real iPhoneOS SDK Swift typecheck and Metal
offline library compilation; macOS CryptoKit and host checks; real Metal
compute dispatch comparing all 309 actual GLES vectors with the same
shader core used for rendering (absolute tolerance 0.00006/component,
reported maxima). Also render the authentic stock body + instanced four
wheels into actual private GPU color/depth targets under two cameras and
perform byte-exact same-GPU A/A readback. Test real visible response to
paint, rim and brake without coverage changes, independent wheel phases
and Wing None. The offscreen check does not claim exact browser-vs-Metal
scene pixels, compare calibrated physical lighting, prove accessory
assembly, or inspect a physical iPhone.

`KaidoLegacyMetal` owns only reusable pipeline/depth state, not the
renderer, geometry, draw loop or application. Integration must bind
verified immutable resources once and retain through terminal submission;
shared City renderer still controls actual ownership. Do not silently
render the unsupported branch or replace the incumbent qualified ZXC
pipeline. Apple gate results remain outstanding until actual CI evidence.
