# Moving Asterion wet land: distinct original-source raster gate

The original wet-land shader branch is already present in the stock
Metal context translation. Do not invent a wet material or clamp it
to the historical .122 cap. Prior X40 SwiftShader cross-driver failure
remains failed; X43 demonstrated the original GLSL SwiftShader
interpolation error independently. This lane uses a new original Mesa
reference with the same X43 independent analytic geometry admission and
the **unchanged X40/X42** Apple raster thresholds. No runtime gate opens.

The exact original 2,461-frame Asterion capture
`29bafe87ed1165e600958c823eb2bf28250f0dfde7b2e90fc2253995429c2ba5`
contains 604 real moving wet frames above .122 up to .15 and 635 above
.15. Before any Apple draw, select the first and last chronological,
25% and 75% temporal ranks, and wet minimum/maximum of each cohort;
deduplicate. The result is ten exact original moving frames, five per
cohort: 572, 680, 838, 908, 1156, 1314, 1315, 1358, 1660, 1810. This
includes the .150002464 → .149927467 transition and actual peak
.180936337 at tick 908. All **abyss=0**, with real nonzero source clock,
original camera and terrain ordered LOD rows. Not a reef or water route.

Source proof: original GLSL, actual Mesa EGL/GLES llvmpipe 25.0.7,
original textures with implicit mipmaps, exact vertices/indices/source
camera, 896×414 RGBA16Float and depth32Float. A/B/A raw repeat equality and
A/B identical depth/alpha. B disables *only* original shallow caustic RGB;
all other wet/asphalt lighting retained. 2,334,415 covered source pixels,
1,164,942 changed RGB pixels in active cohort, zero across inactive cohort.
Source stable pixel grid is the original X40 grid / 5×5 depth and opaque
criterion, fixed before native. All 8,454 were independently matched to
real original triangles (max world 0.003238761 m and depth 2.793e-7;
unaltered 5 mm/2e-5 bounds). Two actual source executions and analytic
qualification reproduced byte-identical frozen gzip fixtures:
`SourceWetRaster.v1.json.gz` and `WetWorldProof.v1.json.gz`. These proof
assets are not shipping textures. The complete raw source A/B/A
unqualified witness is reproducible with `source-raster.py`; exact source
raw SHA ac682ce5fc490051bf52e3fce8256fbad4bc8031d57d15b1ce5458f7ad2ff5ee.

The actual Swift loader authenticates both reference/proof, original
source camera/Float32 material and same ordered LOD positions; all 373
source instances, 43 draws, 34,728 triangles match, including the actual
moving camera. Refuses altered/truncated fixture. Apple test retains
byte-identical original X40 RasterGPU prefix and X42 strict comparator;
only the distinct fixture, actual frame/count scope and terminal label
are adapted. Actual Apple MSL uses explicit iOS 16 deployment, original
fragment (no new branch) and exact B. If actual cross-device pixel
conditions fail, preserve raw diagnostics; do not lower tolerances or
authorize wet renderer on a partial result. On success this is solely
the moving wet-land terrain layer, not actual on-screen city, scene-wide
GPU/time parity, reef, Tide group, physical iPhone, or a new IPA.

Reproduction with existing pinned original owner, original frame witness
and staged `CityComposedVisualAssetsV1`, locked Three 187, numpy, Mesa:
`source-raster.py OWNER ASSETS THREE FRAME_WITNESS NEW_MESA_GZ`, then
`qualify.py OWNER ASSETS NEW_MESA_GZ NEW_QUALIFIED_GZ NEW_PROOF_GZ`.
The actual Apple test uses the frozen analytic-qualified reference via
`verify-apple.py OWNER ASSETS`.
