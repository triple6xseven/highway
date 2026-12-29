# X37 expanded Helios source camera/material qualification candidate

**Do not widen the existing live view/material gate to all 13 tiles.**
A real source material counterexample was found in the south-east candidate
tile 190. Existing physical/session/appearance/Metal/IPA owners are
unchanged. This isolated proof is a controlled stationary stock Chase
source view, not an accepted live driving session.

## Original source comparison

- Revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`, src tree
  `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. Exact X36
  original 832-view fixture with 13 player tile IDs. Read actual
  `city/air.js` scene uniforms, original fixed Eco graphics/clock/rain/tide
  statements, source stock ZXC lamp geometry at a controlled stationary
  chassis transform. No fake shader pixels or physical replay.
- Actual existing Swift X32 `CityAdvancedChaseMath.project` and authenticated
  full-world camera obstacle/terrain resources, never a camera reconstructed
  from source expected matrices. All **832 camera views** agree with original
  eye, boom and 16 GL clip words (largest absolute Double residual
  2.274e-13). The actual new X36 two-lane Swift geometry loader and window
  planner reproduce **all 9,350** ordered original detail ranges using these
  recomputed native camera queries.
- **53,248** original material Float32 words; **53,040 bit-identical**.
  Remaining 208 are near-zero stock lamp direction residuals from Three's
  quaternion expansion vs direct native sine/cosine, maximum 1.61e-16.
  Entire 16-component source palette/atmosphere vector is bit-identical.
- Existing six physical tiles: 384 source views. The original existing
  four-tile material and facade owner are also exercised directly on their
  256 views, not widened; original rows/static ranges agree. All other
  allowed coordinates have only the new independent structural test lane.
  Existing live material constructor still rejects them.

## Blocking genuine source material branch

This region has no original local biome/pocket/quarter influence or ocean
depth. Source bounding boxes prove these masks are zero throughout
the closed [-240,240]² envelope; the actual allowed player area is the
13 nonrectangular IDs (pool/ramp 152/153/172 excluded). This **does not**
mean the region has zero `submerged`: the normal original wet palette
blend raises that scalar even on dry authored land.

From 20,800 original source 3m lattice points, maximum wet is
**0.29361863189636783 at (237,237)**; 1,228 lattice points exceed the old
.122 cap. Those points are on tile 190. The actual original wet palette
weight is Lipschitz-bounded by .0051/m in x and .0058/m in z (cubic
smoothstep max derivative 1.5/.79, max adjacent palette difference .77,
original warp derivative bounds). Any admissible position is at most 3m
from its own tile's sampled lower lattice point. Continuous bound
.293619 + 3(.0051+.0058) < .327. The .327 value is only a conservative
CPU diagnostic bound, **not an authorization to change the old GPU cap**.

| Original 832-view cohort | Count | Candidate status |
|---|---:|---|
| Existing typed four-tile owner | 256 | old contract checked |
| Other views below historic .122 envelope | 536 | structural candidate only |
| Above .122 but at or below .15 | 8 | refused |
| Above .15 | 32 | refused, original terrain caustics branch |
| Total | 832 | 792 bounded structural material plans, 40 refused |

The original terrain fragment logic gates shallow-water caustics on
`submerged>.15&&abyss<shoreHandoff`. The current native four-tile cap .122
was explicitly chosen below that branch. Do not mask the missing branch by
clamping water, marking these 40 views dry, changing shader conditions, or
moving the cap. The bounded candidate returns **8,899** exact source ranges
from the 792 below-cap views; all 451 refused ranges still have their
source geometry qualified structurally. Original X34 material/Metal
approval is not supplied for a new tile by this proof.

## Reproduction

```sh
D=native/ios/city-lab/frame/helios-material-camera-x37
HIGHWAY_NODE_MODULES=/path/to/node_modules node "$D/capture-material.mjs" /tmp/x37-material.json.gz
cmp /tmp/x37-material.json.gz "$D/SourceMaterial.v1.json.gz"
SWIFTC=/path/to/swiftc python3 "$D/verify-host.py" /path/to/CityComposedVisualAssetsV1 /path/to/CityAdvancedChaseObstacles.json
```

Actual Linux Swift 6.4.4 -O in Swift 5 language mode, original sealed full-
world resources, 593 refusal checks including all 40 above-cap views,
original material rejects of nonlegacy tiles, pool/ramp/foreign/wrapped/
nonfinite positions, noncanonical mode and invalid headings. Fresh original
source generation reproduced compressed bytes exactly. Raw material witness
SHA-256 `199812199a01b324c1cb965796d7e0f4934a7659d612742d1b42eb9204cc47c6`
(compressed SHA-256 `7c37c4dca1e10a0461db70dd8b6643f313865249d45fa30a6f77b6eab74ceff2`).

Next owner seam: connect authentic X36 expanded pose/appearance/session
receipts and existing source clock/terrain/lease ownership to a dedicated
expanded material gate; qualify the additional terrain caustic shader
branch on actual Apple Metal source frames (including around .122 and .15),
and only then decide live admission. Keep dynamic building omissions,
street scope, unqualified landmarks and actual Apple performance checks
separate. No approval to activate, release, or claim iPhone playability.
