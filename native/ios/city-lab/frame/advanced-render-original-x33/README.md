# X33 actual original Three draw-list and material order witness

Source-only qualification of the original project, no WebGL framebuffer,
Metal submission or presented pixels. Base
`fa816bd5069f6e05a76e22c346bb45e296877b43`, original source
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src` (tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`). Canonical Linux x64
Node 24.24/V8/locked Three r187.

## Real original source order

Instantiate actual original source stock mobile player, terrain, street
props/glows, moving traffic and sky constructors, preserve the source
town/hero hierarchy and relative material construction order. Reproduce
the actual original 9,686-tick Recover route from raw commands; use the
prior sealed X32 genuine Chase camera/body matrices (3,080 samples),
not synthetic camera positions. At each sample execute the original
source draw-selection callbacks. Feed actual source object/geometry
identities to the **verbatim Three r187 WebGLRenderer.projectObject**
traversal and original `WebGLRenderList.sort`. The renderer's GPU
geometry-upload call is replaced by returning that same actual source
geometry, not by a new sort or camera algorithm. This is the CPU list
entry point; GPU draw, fragment/depth/color readback and absent full
City objects are outside this witness.

All 3,080 actual source lists contain the body/wheel first and sky last
opaque. Relevant source order:

1. Player opaque body, `renderOrder=-2`; then wheels `-1`.
2. Street opaque and moving traffic, order 0. Source street material
   is created before moving traffic, so its ordered batches precede
   moving traffic. Equal-material items follow actual Three variant,
   projected depth and object-ID comparison; per-row source order is
   recorded, not independently promised pixel equality for opaque
   equal-depth ties in a grouped native renderer.
3. Terrain inner bins `renderOrder=1`, outer bins `2`.
   Every one of these source lists had active terrain bins in
   ascending ID order.
4. Sky opaque `renderOrder=90`, back side, depth test LEQUAL,
   depth-write off, vertex shader forces clip Z to W. It fills
   remaining clear depth pixels after opaque geometry and **before**
   transparent; do not model it as an alpha layer.
5. The single original ZXC combined tail-halo/window/headlight-cover
   mesh and original street glow Points are transparent, equal group
   order/render order zero. Both depth-test LEQUAL and do not write
   depth. Actual order is dynamic.

The optional original player contact shadow defaults **off**
(`src/graphics.js playerShadow:false`). If enabled it is an
additional transparent item at order -2, not qualified by the fixed
stock lane. Original other scene art is omitted; no extra transparent
sky object was visible among the actual selected source lanes in this
corpus.

## Exact transparent owner input

Three r187 compares groupOrder, renderOrder, descending projected
bounding-sphere-center **clip Z** (no perspective divide), then object
ID. The exact original neutral optical world matrix is identity;
the genuine sprung-body world matrix maps its **full original**
combined sphere center, not a center derived from reduced native
indices. Exact source data:

* Original optical geometry: 919 vertices, 4,416 indices, position
  SHA-256 `903730b22f221a31a07f8ee8182110c05b2e738bd11e901535b7266c5a198eea`.
  Center `[0,0.9126139283180237,0.019661664962768555]`,
  radius 2.4088959782697184.
* Original full street glow Points: 2,497 vertices, position SHA
  `58bbf9056b922a3e188138455eb7cbade7757d02a5d69770d723fa5e6bc4a1eb`.
  Center `[-0.01300048828125,30.118191719055176,0.00048828125]`,
  radius 1495.1732046869456. The actual original geometry index
  window selects a varying subset (110–126 rows in the X32 corpus);
  it does not change this original full sort sphere.

**1,814** actual lists sort glow then optics and **1,266** reverse.
Zero ties; minimum absolute clip-Z gap 3.2979554724228812.
The first Orbital frame compares 128.19965194538662 against
5.7916458095713494; the first original-pass frame compares
-97.02420918198739 against 5.791645809571364. A fixed sequence is
therefore incorrect. Exact ties (object creation identity must then
be known) are outside this numerical corpus; do not invent a stable
tie order for unavailable source object identity.

A separate actual original `local-lamp6033` trajectory from exact
`oracle-street.json` replays 120 raw ticks. Real hit at tick 24
changes bulb row 2005 y=10.871844291687012 to -4000. For 97 real
damaged observations, actual Three retains its first-render warm
full sphere and diagnostic clip Z. Deliberately recomputing after
that damage would move center Y from 30.118191719055176 to
-1968.770751953125 and the held diagnostic camera's clip Z
from 128.19965194538662 to 379.3245369882627. This probe uses a held
genuine previously captured X32 camera only to call the original
street update; it does not claim that camera is the lamp trajectory's
actual rendered view. Cold first render with pre-existing lamp
damage is a distinct, unqualified source case.

## Exact material and color boundaries

Opaque body/wheel are DoubleSide, depth-write true, depth-test true
LEQUAL; optics FrontSide, custom blend RGB/alpha ONE and
ONE_MINUS_SRC_ALPHA. Street glow is source non-premultiplied
AdditiveBlending, RGB SRC_ALPHA+ONE, alpha ONE+ONE. All exact material
flags and actual original shader hashes are included in the manifest.
The optics shader combines pane/cover premultiplied-like gain with
alpha-zero additive halo in one draw; don't substitute two generic
blend modes or sort individual panes.

The actual stock mobile origin uses the normalized intermediate
`WebGLRenderTarget` (UnsignedByteType, depth buffer true; no mobile
float HDR). Three r187 non-XR target shaders select working
linear-sRGB; original body/optic colorspace chunk is identity in
this target, before fog; original street/traffic/sky custom shaders
explicitly apply source sRGB EOTF, while glow outputs its own tint
square and source alpha. The final original lens applies
`sRGBTransferOETF(image)` for the canvas. A linear normalized
Metal intermediate is a different claim from final presented
canvas color; no double conversion or framebuffer pixel equality
has been established here.

Stock original factory input is paint 0xc2cbd8, rim 0xffffff,
stripe false, kit0, blank saved plate. The blank saved plate renders
the original default glyph text HIGHWAY; the existing native sealed
asset omits tag-4 glyphs. Actual mobile live player source also
passes `closeCarDetail:true`, using wheel position stream 1,114
vertices/2,712 indices; legacy sealed native source uses the normal
wheel stream 1,118 vertices/2,712 indices and a different hash.
Actual body and full optical geometry are identical across those two
source modes. Do not equate the existing legacy wheel/glyph asset
lane with exact live stock browser pixels merely because its pose
matrices and original depth/order contract are qualified.

## Reproduce

From repository root, exact original Git objects and Three 0.187.0
dependencies available (set HIGHWAY_NODE_MODULES as appropriate):

```sh
lab=native/ios/city-lab
q="$lab/frame/advanced-render-original-x33"
# Prior exact X32 original recover + grounded source witness:
# generate-session-oracle.mjs ... --recover
# advanced-original-source-x32/generate-advanced-source.mjs ...
node "$lab/world/vehicle-session/tests/generate-session-oracle.mjs" /tmp/oracle-street.json --street
python3 "$q/verify-render-source.py" /path/to/oracle-recover.json /path/to/advanced-source.json /tmp/oracle-street.json
```

Generate individual exact witnesses via
`generate-render-source.mjs RECOVER ADVANCED NEW_ORDER_JSON`
and `verify-glow-cache.mjs STREET ADVANCED NEW_CACHE_JSON`.
The original source order file (2,369,941 bytes, SHA-256
`0b4873512a5bc9baea2b4ad70a3ee2b1d391c89b4ff122e352b511d566baacc1`)
contains `rows` keyed by trace/tick/warp/phase/actionIndex with
exact actual `glowZ,opticsZ,order,opaque` and source material palette.
The exact actual damage diagnostic is 745 bytes, SHA-256
`4b16edd14f580f43a1c6fe903f11a9fb7088be89c54cb62f244b70731a378747`.
The large data files are not tracked; the deterministic source and
manifest suffice. Repeat actual generation exactly; deliberate
fixed-alpha ordering, early sky, and recomputed-damaged-sphere
mutants must fail their corresponding semantic source assertions,
not compilation or setup. These are actual CPU source-list tests,
not native/iPhone proof, rendering or performance metrics.
