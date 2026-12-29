# X29 · City terrain context draw

Experimental, offscreen component. No stage, app, renderer registry, physical
coverage, CI, or Ashley file is changed. Depends on the companion X29
`visual-context-resource/CityTerrainVisualResource.swift` (source commit
`adead9ffb58acbf42d0a4ca8cc6dfd48bb86c6c4`), and the native X28 selector.
Source base `6e312a7b9b02403c2ee4ea33905c7110a9d93205`.

**Change:** instead of applying the old prebaked-height shader to four raw
LOD templates, the vertex stage instances the source's packed float2
translation, samples the true periodic 720² R32Float lattice, then applies
the original trail, garden and lane inputs. Shared source XYZ/UInt16
geometry is uploaded once per renderer, not expanded per tile. The loader
has already authenticated those bytes, including the five original shared
ground textures. Mips for the three source mipmapped fields are built once
at setup. Near and dissolve rings share the original stock fragment body;
a function constant specializes two pipelines. The deliberate WebGL→Metal
adaptations are `clip.z=(clip.z+clip.w)/2` and lower-left coverage coordinates
`(position.x, targetHeight-position.y)` on a full-size offscreen viewport.

The renderer creates its own selection cache from that admitted resource.
A stale or foreign current-selection receipt is refused before a render pass
can clear its target. Camera position/reach and the six normalized source
frustum planes are checked against the supplied Double matrix before GPU
float packing. Returns an encoded **batch count**, not a presented-frame
receipt. It does not submit frames or have a stage or display handle.
Initialization alone submits an upload blit for immutable texture mips.

Each nonempty bin becomes one indexed instanced draw, in source order.
The largest supported source scan visits at most 19×19 origins, i.e.
2,888 bytes per bin even in the impossible case that all land in one bin;
inline origin data stay below the 4 KiB Metal byte-setting limit.
This is not a measured frame-time or memory improvement. Shader library
generation pins the full source material and original stock MSL, rather than
copying or hand-maintaining another large paving shader. Compile the generated
MSL into a **separate library**, not into the current app metallib.

## Reproduce

Use the real X28 context and canonical CityPracticeAssets, not the physical
six-tile archive. Set `HIGHWAY_NODE_MODULES` to the pinned original Node 24 /
Three r187 modules. Build the unchanged source selection witness in a new
temporary directory, as documented in `../visual-context-selection`.
Run the native checks using Swift. To include a real WebGL2 source reference,
set `PLAYWRIGHT_DIR` to the installed Playwright module directory and
`CHROMIUM_PATH` to the browser binary, or use Playwright's installed Chromium.

```sh
d=native/ios/city-lab/frame/terrain
node "$d/visual-context-selection/generate-source-witness.mjs" "$tmp/regions" "$tmp/trace.json"
bash "$d/visual-context-draw/verify-draw.sh" --webgl "$pack" "$cityAssets" "$tmp/trace.json"
```

On an installed Apple SDK, the independent `--iphoneos` gate typechecks Swift
with Metal, compiles the dedicated MSL and links a real iPhoneOS metallib.
On a Mac with a real Metal device, `--macos-metal` additionally encodes and
reads back a top-down pass: nonflat colors, filled central terrain, near/far
dissolve, no pixels beyond reach, and no reuse after a cut. Both use the same
four positional arguments. The trace is only consumed in host mode. Neither
gate is replaced by the Linux results.

## Evidence and bounds

* Optimized Swift 6.4.4/Linux with the **actual** X29 resource loader, original
  camera selection and all four real source templates: 151 source frames, 779
  nonempty batches, 5,765 ordered instances, all eight bins. Separate controlled
  Three r187 matrices for 151 camera inputs packed exactly; all 151 one-unit
  clip translations were refused against the previous frusta. Four deliberately
  broken native implementations must be rejected (origin swap, byte-vs-index
  offset, wrong template, outer material disabled).
* Chromium 158, ANGLE/SwiftShader WebGL2, real original GLSL vertex transform
  feedback at those Swift origins: 2,335,404 world XYZ components compared
  exactly against independently indexed lattice/geometry values, including 607
  periodic-image rows. This checks every vertex in each chosen template (using
  POINTS for transform feedback), **not** triangle rasterization or Metal
  execution. All template offsets/counts and index bounds checked separately.
  The legacy baked-vertex control places a real full-LOD vertex at 0 instead
  of 8.313871383666992 m. Tiny PlaneGeometry residuals are deliberately not
  counted as that negative.
* Real original GLSL dissolve evaluated at seven distances in a 67×41
  framebuffer. At 315 and 316 m all 2,747 pixels survive, at 332/358/384 m
  2,487/1,375/265 survive, and at/after 400 m none survive. Reading the
  unflipped vertical coordinate at 358 m misclassifies 1,358 pixels. CPU
  threshold comparison skips cases within 0.0005 of the decision (possible
  backend rounding); the occupancy counts themselves use all actual pixels.
* Tested **no Metal device or iPhone** on Linux; the MSL/Swift Metal path
  needs the genuine Apple gates above. No GPU-equivalence, display, FPS,
  stage-owned authority, complete City or phone-playing claim. Current texture
  inputs are the authentic initial ground palette/ink; not the later authored
  scene ink, other meshes, water, or desktop/extra weather qualification.
