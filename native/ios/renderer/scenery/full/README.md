# Full periodic Canyon scene candidate

**Inactive.** The already qualified replay resources `../CanyonScenery.json`
and `../CanyonScenery.bin` are unchanged. This candidate fixes the real live
coverage defect without reducing range, geometry, projection, or game motion.
It must not be used by the app until a new explicit loader and simulator gates
qualify it. Do not retain both scenery GPU buffers for one scene.

## Exact source geometry and placement

The existing source archive oracle (`../export-canyon.mjs`) prepares all 20
original Canyon sections, including sections 14–18 absent from the replay
export. The new exporter writes **one copy per source section**. Every old
payload descriptor (75 body/halo + four skyline = 79) matches its qualified
counterpart byte for byte. Original UInt16 indices, Float32 `x,y,z,linearRGB`,
spatial windows, lamp centres and existing three painted skyline rings are
intact. No synthetic gap filling, normals baked into the unlit source
environment or triangle simplification.

| | Qualified replay | Full candidate | Delta |
| --- | ---: | ---: | ---: |
| Source sections | 15 | 20 | +5 |
| Body vertices | 107,714 | 149,547 | +41,833 |
| Body triangles | 124,597 | 173,056 | +48,459 |
| Halo records (data only) | 2,139 | 2,969 | +830 |
| Packed GPU payload bytes | 3,563,984 | 4,902,740 | +1,338,756 |

New resource contract, separate names:

| File | Exact SHA-256 |
| --- | --- |
| `CanyonFullScenery.bin` | `855827d88c2023507861e1e057604262b964932662d3e819b04f54cbe2e12177` |
| `CanyonFullScenery.json` | `bb9dc9caf2d1c0a3d2162087b43455f09cd311ce2a090f0949e74440127a5995` |
| `CanyonFullRibbonPlan.json` | `c9f3f0fb3337b9b63443eb6c14a73e8d5dee2b4f082d55a0765d9709a1d74757` |

**Schema v2:** `HWCANYN2` eight-byte magic, UInt32 schema `2`, UInt32
4,902,740-byte total, little endian. Absolute packed descriptor offsets,
strides and per-descriptor SHA-256 have the same proven layout as v1. The
manifest is 53,883 bytes; validate both whole-resource SHA pins, exact schema,
source tree/revision, route ID/index/layout/direction/length/width and
1,201-row centreline digest from the existing loader. Validate exactly IDs
0...19, nonoverlapping aligned offsets, zero padding, counts, finite values,
indices/window containment and descriptor hashes, exact skyline/lap and
section centres. V1 loader must reject v2, and vice versa. No arbitrary path,
implicit fallback, dynamic geometry bake, or unbounded cycle buffer copies.

In v2 a source section carries its original midpoint `center` rather than a
fixed replay `cycle`. At submission, calculate the source's nearest translated
cycle:

```
cycle = floor(dot(eye - center, lapTranslation) / dot(lapTranslation, lapTranslation) + 0.5)
translation = lapTranslation * cycle
```

This is JavaScript `Math.round` (ties toward positive infinity), not Swift
round-away-from-zero for negative halves. Use bounded finite camera/route
values and original source coordinates, not arbitrary supplied indices.
Feed the translation into the existing padded exact window/frustum selection
and shaders. No frame allocations or re-upload. The source's maximum AABB
reach from its corresponding midpoint is 184.456 m. The 335.1 m body range
plus that reach and a conservative one-metre arithmetic allowance is less
than 806.569 m, i.e. half the lap vector length. Thus a visible translated
body is always its section's nearest cycle. All other cycles are invisible;
no need to render duplicate copies. Retain the original depth and radial
fade, double-sided unlit original paint, and source sky-layer depth pins.
This proof covers opaque body geometry, not an implemented halo shader.

## Full sampled road ribbon

The independent `CanyonFullRibbonPlan.json` and actual unactivated Swift
builder `CanyonFullRibbon.swift` extend the qualified 2 m sampled native
ribbon to exact translated stations −2400…4800 using the same source fixture,
three strips (asphalt, both edge paints), colours, corner order, shared rows,
absolute centre dash phase, and original normal accumulation order. This
is not an attempt to redesign the existing native road shader or substitute
new art for it. It is necessary because a genuine live rail turn could see
beyond the previously generated −24 m starting tail. The 2 m reference
rows were source-rounded to six decimal places; in the three-lap control,
Float32 translated positions stay within 0.218 mm of the exact source
analytical sampler over all 3,601 rows. Do not round/reproject live physics.

- Before regrouping indices, generate all 3 strips and dashes in the same
  qualified order, accumulate shared normals once. Adjacent sections share
  original vertex indices (no split-normal strip seams). Keep absolute
  station in the dash calculation: 2,400 mod 14 = 6, so merely repeating a
  baked dash mesh would be wrong.
- Regroup the **existing triangle indices** into 60 contiguous 120 m ranges,
  retaining triangle corner order. Build actual section AABBs from referenced
  vertices, not approximate boxes. `CanyonFullRibbonMetal` owns one immutable
  48-byte/vertex and 4-byte/index buffer pair. It admits the actual 720 m
  camera clip volume and merges adjacent visible ranges; no per-frame mesh,
  index rewriting, camera/projection changes or GPU sync. The caller must set
  the existing scene pipeline/depth and identity model beforehand.
- Full native model: 3,601 rows, 27,774 vertices, 24,684 triangles, 74,052
  indices; buffers 1,629,360 bytes versus 548,928 before (+1,080,432). All
  8,312 previous triangles / 520 centre dash quads remain in the new mesh;
  the original outer edge vertices at −24 and 2,400 gain real adjacent
  normals as the missing road is continued (interior normals must stay exact; supplied Swift gate checks this).
- For grounded station 0…2,400, |lateral|≤6.4 m, existing 7.8 m chase eye
  offset, projection 68° and aspect≤2.4, the farthest frustum corner is at
  most 1,453.534 m from the eye. The conservative z separation from any road
  in nonresident cycles ±2 and beyond is 1,583.106 m. Three laps suffice for
  every possible visible native road segment in this *geometry* scope.
  The existing physics and owner/terminal gates remain authoritative.

The native CPU gate has exact old/new source vertex/color/interior-normal and
triangle membership checks, actual section bounds, both translated seam controls, and
compilation needs macOS. No GPU or app integration is performed in it. The
current `CanyonLiveCoverage` gate for the v1 replay scene must continue to
refuse unsupported live camera coverage until the fully qualified v2 loader,
full ribbon and the integrator's updated geometry scope are actually active.
Never change that guard based on the existence of generated resources alone.

## Independent controls

`node --test canyon-full.test.mjs` regenerates every word from the actual
archived source, validates all payload descriptors and old byte-equivalence,
checks all original body window corners, and compares one nearest cycle per
section against the brute original indexed-window visibility across:

- 8,106 recorded old replay chase projections: **zero visible geometry
  changes**, across landscape, portrait and 2.4 aspect;
- 2,880 chase projections of the exact original ZXC Sport grounded 960-tick,
  three-hit rail trace: 471 previously missing views recovered, original
  sections 15–18 in previous lap, all original geometry retained;
- 3,636 independently swept full-route geometry controls, including both
  rails, side/rear views and positive/negative repeat, not falsely claimed
  as actual driven gameplay. In total 2,047,080 original placement checks,
  no missed or duplicate visible source body placement;
- 3,601 translated exact source-sampled ribbon rows and 8,312 old triangle
  corner/paint-phase A/B controls, with both translated seams preserved.

Peak observed body submission 65,890 triangles in ten section draws; no
native GPU timing, iPhone FPS/thermal claim, full real game physics parity
or actual full-route drive claim. The original additive light pass, weather,
shadow/reflectance stack and procedural sky remain separate work.

Reproduce from repository root with existing npm dependencies installed:

```
node native/ios/renderer/scenery/full/export-canyon-full.mjs --check
node --test native/ios/renderer/scenery/full/canyon-full.test.mjs
# macOS: above plus actual Swift CPU old/new native ribbon acceptance
native/ios/renderer/scenery/full/tests/verify-full-ribbon.sh
```

`--write` intentionally regenerates only this new candidate's three resource
files. Neither old replay asset is ever rewritten by this generator.
