# Narrow Reef Whale cross-API difference diagnosis, source-only

Root actual Apple 53081607152/job164372411362 (artifact18377239910,
report-only) proves local depth-write and ordered transparent restoration,
but strict original same-format color/alpha/depth FAIL. This lane does not
activate the whale, relax thresholds, change materials, or rerun the previous
90 captures. The original qualification remains closed even if diagnosis
succeeds. The full actual native Stage/reef composition and XS Max are not
proved.

## Observed exact new source evidence

Previous original shader authenticated compact 46 Stage receipt extraction:
`effeccf549f2ca3090c29a8acebd77f37ae86fe240b60cdaeca135a0f56d521e`, exact
890-vertex/4,128-index Three asset `2293bdae...`. Root original MSL unchanged
`0de6f97ff011cc1cd8a10fb8adc39ee4281771b629fab903ac868dc9b2e711c6`.
Original actual GLSL reference ZIP SHA `4e3a717678f5e117fb1bdb18e81760ba9690ed8d281c242d6f149f3267b6a33f`.
Prior actual Metal receipt SHA `36fcc854eef7101b289ff533a707bcfa5e33c7afe47c2139b107ccabbc8fd018`.

On the two highest original active differences `north-spine-5691` and
`west-lateral-12783`, actual original WebGL2 four-attachment shader diagnostic
renders an exact original index expansion (no source vertex/color/UV change).
Original shader logic unchanged, unblended output only for diagnostic:
RGBA32F raw EOTF RGB+horizonFade, R32UI independent flat original primitive
ID `1+instanceID*1376+originalTriangleOrdinal`, RGBA32F local xyz+skin.x,
RGBA32F actual grid.xy + AA + skin.y (sentinel -999 for non-dotted region),
Depth32F, same source LEQUAL write and single-pass double-side. No composited
color marker, no unsupported primitive_id hardware capability. Four actual
MRT captures (A/B × two) all five planes repeat bitwise. **Both complete depth
planes are byte-identical to prior original stock indexed draws**, 1,989 and
1,331 depth-covered pixels all legal source triangle IDs. Actual original
GL 890 unique-vertex transform feedback captures clip, view-space mv,
deformed position+horizon, paint and local+skin with the same original
source expressions. All raw covered float values are finite here.

Actual raw GL diagnostic shader SHA:
- vertex `400bc064692065e92fa59a3a7e8405d9f264123d1dd9841284dbee11654ba248`
- fragment `d9a8955855d855ac2918b4f2379e07027187883938881fe805319d299b2af996`
- vertex arithmetic `f857f35b25b1ff06b26c7782ce9a514692c961744983fb9b21a95214219ee0ea`
- actual GL MRT receipt `51eadad2c936d400c22eb463a8f32c9dd4033f0dc1d12dd6e98774a67f4b8684`.
- actual GL MRT/depth+transform feedback raw plane ZIP `/workspace/scratch/54db85c7c904/whale-mrt-gl-reference.zip`, 460,752 B,
  SHA `507111662da61ecf918a549ce0788dc7ddc87ff30ed6b804a73c9fae5839b0a5`.
  Extract directly as GLM directory; raw gzip planes and actual receipt.

### Normalized blending control (actual GL observed, Metal pending)

Actual raw source EOTF shade contains out-of-range values: t5691 176/1,989
pixels >1 (2 negative), t12783 70/1,331 >1 (1 negative). Hypothetical clamp
order can produce differences up to 84/122 LSB on these actual final shade
samples. This is not yet a Metal diagnosis. Eleven source-only **fixed input**
raw Float32 RGBA values selected from actual GL output, exact bits and source
pixel/primitive identity in `blend-samples.json` (SHA
`ccddfbe7f40ba7cf27ce4df8e9749f988a3c6cce7240bf06280fad6b3e56cff7`).
Original constant marker shader, normalized RGBA8 and SRGB8_ALPHA8, exact same
background and original blend factors. Actual original GL on 11×1 target
produces byte-exact RGB prediction from **clamp-before-blend** on all 11
samples both formats (0 LSB). Clamp-after-blend prediction differs up to
122 LSB linear and 77 sRGB. Actual GL fixed output `blend-gl.json` SHA
`107caa773f1967d8fbef1e5664e48afbb46f2985d02203afce3b01fe5aaadb5f`.
Original GL clear background bytes linear `[5,10,19,102]`, sRGB
`[36,55,77,102]`. Actual Apple must render the identical captured shader
values to decide whether clamp/transfer/format differs. Do not explicitly
clamp production MSL or claim this is the source of the actual existing
mismatch until observed Apple control.

## Prepared Apple experiment, not yet run

Actual private MSL `DiagnosticWhale.metal` SHA
`c3f9068a7b276a1450856c391c839ff9ed7370ffacee176e7f8203ee44ab08d0`, appended
private diagnostic entrypoints to exact original SHA prefix. Uses actual
source index stream lookup for expanded ID, original source shader arithmetic,
flat integer primitive + three raw Float32 attachments, no blend in MRT,
original LEQUAL write. Actual Mac compute entry captures same source-only
vertex arithmetic at all 890 vertices, compared with actual GL transform
feedback; compute compiler is *not proof of raster vertex machine code*.
Final depth tag reports trusted primitive only when same-API entire MRT depth
exactly equals actual original stock depth, all integer IDs agree covered
pixels, raw MRT A/B repeat exact, current previous actual Apple stock hash
exact and original A/B stock repeat. No generic depth bias/coverage tolerance.

1. Two actual active packets t5691/12783: original root shader and root linear
   diagnostic owner (original lib independent of appended MSL) A/B base
   draw each exact normalized format = 8 actual render captures. Retain all
   actual raw color/depth for direct comparison to previous actual Apple
   receipt and original GL raw. A/B depth and byte identity required for
   trustworthy same-API attribution.
2. Four actual MRT captures A/B × 2, actual final topmost accepted primitive,
   raw interpolants, AA and shader color. Distinguish outer silhouette, true
   coverage differences, different winner away from silhouette, same winner
   near triangle boundary, and same winner interior. Largest shared depth
   ULP includes both actual tag IDs only if trust gate holds. Compare
   matched actual same-primitive fragment metrics separately from background.
   No-blend diagnostic topmost result is **not all previous transparent
   contributions** and cannot by itself prove full composited RGB cause.
3. Two actual compact vertex arithmetic compute captures (no route replay),
   source camera/instance words verified against prior real Apple. GL clip Z
   postprojection converted solely for comparing arithmetic; native original
   matrix remains unchanged.
4. One authentic dormant north-spine-0 stock marker background per normalized
   format (2 captures). Separates the clear sRGB one-LSB drift from any whale
   shader. Tiny same-input 11×1 normalized blend controls (two actual Apple
   commands) use exact original marker colors/Float32 shader input values
   and same blend factors. Compare both actual raw output and predictions;
   no tolerance. All raw Apple planes gzip retained (including failure).

Total 14 render captures + 2 compute diagnostics + 2 tiny blend commands,
not the previous 90-draw suite. Source-only private API, no Stage owner or
presentation grant. Strict original cross-API qualification still false
regardless of outcome; this is a causality/attribution diagnostic.

## Reproduction

    OLD=/tmp/hwy-reef-whale-qualification
    D=/tmp/hwy-whale-cross-diagnostic
    SRC=/workspace/scratch/54db85c7c904/reef-whales
    python3 -B "$D/prepare.py" "$OLD/compact" "$SRC/CityReefWhale.metal" NEW_GENERATED
    PLAYWRIGHT_DIR=/workspace/scratch/54db85c7c904/hwy-preserved-cache/orbital-node_modules/playwright-core CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp node "$D/gl-diag.mjs" "$OLD/compact" "$SRC/out/whale-asset.generated.json" NEW_GENERATED NEW_GLM
    python3 -B "$D/blend-samples.py" NEW_GLM NEW_BLEND_SAMPLES.json
    PLAYWRIGHT_DIR=/workspace/scratch/54db85c7c904/hwy-preserved-cache/orbital-node_modules/playwright-core CHROMIUM_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp node "$D/blend-gl.mjs" NEW_BLEND_SAMPLES.json NEW_BLEND_GL.json
    python3 -B "$D/compare-portable.py" --selftest

Mac actual, prior original GL ZIP and MRT GL ZIP extracted, actual prior
metal-receipt.json path, source files and compact pinned:

    bash "$D/run-apple.sh" "$SRC" "$OLD/compact/compact.json" "$SRC/out/whale-asset.generated.json" GL GLM PRIOR-metal-receipt.json NEW_OUT

Upload all `NEW_OUT/frames/**` including raw gzip planes, diagnostic JSON and
probe/compare logs. The runner compiles private MSL with iPhoneOS SDK iOS16
and Mac real GPU; original shader had previously compiled iOS16. Portable
comparator uses Python standard library only, no NumPy dependency. Swift
frontend parse, generated anchored MSL/GL source consistency, shell syntax and
portable synthetic arithmetic/classification selftest passed here. Actual
Apple compile/Metal execution not done by this lane, no CI launched. Source
probe `b850ed5d86c70c113ccc93fd7bde972a53b39326cb4168de5d205efb92b8d4fc`.
