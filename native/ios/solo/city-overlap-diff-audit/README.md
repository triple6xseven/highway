# Expanded City overlap divergence attribution — diagnostic only

The authenticated prior run 53025807963 artifact SHA-256
`adf75759aa4609b5119d1e31d064496fe2d0a4c95f9b1437ff89132968cfafca`
already defeats the simpler claim that shared depth alone explains the
mismatch: A/A serial controls differed, and independent-depth A2/C still
differed at 9120/9121. All recorded depth, alpha and selected-source
fingerprints matched. The pixel mismatch is not accepted as "visually close."

## Source/geometry hypothesis and exact evidence

`prior-pixels.py` authenticates the previous artifact, each recorded
raw color/depth capture against that lane's frame digest, and the complete
104-frame ledger. `prior-pixels.json` contains only the union of actual
changed coordinates, with pinned SHA-256
`6353ccfb1d10cb957134782d897f7ed5a1c1d6b231978c80bf14cbe0dbe4e975`.
Counts are unions over all captured four lanes (not per-pair numbers):

* tick 0: 6 / 3 even-x, roadside background;
* tick 9120: 30 / 29 even-x;
* tick 9121: 19 / 18 even-x;
* tick 9361: 10 / 10 even-x.

Thus 57/59 pixels in the visually identifiable fluted column regions
occupy even x, often several vertically consecutive pixels in columns
x=196/202/etc. Their depth words and alpha bytes are identical across
the four lanes. This points much more strongly to fragment quad helper
lanes / derivative or mip sampling behavior than a large dynamic geometry
or depth ownership race; it does not yet exclude later transparent
overdraw or raster implementation differences.

The original column source is `src/city/monuments.js`:
`temple(column) → olympian → band(...,14,stone,5)`. The alternative
Asterion portico has kind=4 beveled faces; the fluted shafts in the
captures look like the ordinary kind=5 band, not the exception.
The construction is in the actual sealed facade geometry.
`CityAsterionSceneMetal` encodes this in near or fade facade pass.
`CityBuildingsVisualMetal.encodeAsterion` uses the real shared rough
texture, original material vectors and exact dynamic/static native
facade pipeline. The authenticated Buildings shader source is the donor
`native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal`
SHA `267eb79f…`. The branch computes:
* `n = normalize(cross(dfdx(world), -dfdy(world)))`;
* `wall = float2(abs(n.z)>.5 ? streetUV.x : streetUV.y, world.y)`;
* `rough.sample(roughS, wall/8).g` (linear, mip-linear, repeat);
* `.5+.5*cos(tile.x*12.566)` ribs and light/rim.

Derivative sampling occurs after possible nonuniform distant facade
discard and inside material branches. The 2×2-lane concentration is a
specific reason to inspect implicit gradients and interpolants here,
rather than reduce quality or blame all GPU work. Tagging into the
existing sRGB color target with exact unchanged depth/readback will test
the visible layer. Alpha and depth equality on an unmodified frame
alone is not proof of shader attribution.

## Actual Apple offscreen diagnostic

```sh
python3 -B verify-abba.py --check-plan REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE OUT
python3 -B verify-abba.py REPO OWNER GRAPH REGISTRY FACADES DAMAGE38 ROUTE OUT
```

Use the **prior** exact Build50 source graph SHA `15e42e86…` for direct
comparison with its failed artifact. Known Build51/53 graphs are also
authenticated by the runner, but their results are a separate revision.
The input graph and checkout are never modified. The test-only graph
adds just a read-only accessor for the actual immutable rough texture.
The actual stock pixel shader, source geometry, renderer, draw order,
dimensions and material assets are otherwise unchanged.

In one actual Mac Metal process and one queue, round trips occur in
A1(serial), B1(overlap), B2(overlap), A2(serial) order. Every lane replays
the original 11,262 physical ticks, 52 previously selected adjacent
pairs / 104 real frames, all original source fingerprints, and dedicated
tracked depth/color for each flight. Each B must witness a nonterminal
prior actual command before encoding the second. Both actual command
terminals and texture readbacks are completed before reuse.
A1/A2 additionally repeat the exact same still-authorized suspect packet
inside one test-only source closure and record four extra attribution
variants: material-kind tag, rough sample's encoded bits, light
(normal-derived) encoded bits, procedural ribs encoded bits. This is
diagnostic-only; no duplicate source closure admission, no physical
CAMetalDrawable, no invented gameplay start, no product packaging.

Each variant uses the original vertex shader/geometry, same actual
pass and shader-specific output only. Exact full layer counts, depth
readback hashes, and tag marker validity are required for attributing
mismatched pixels. Later transparent layers can alter diagnostic
markers; such pixels are explicitly unattributed instead of assumed to
be facade. The raw scalar encodings use byte coding through the existing
sRGB render format; this is a probe of encoded output, not raw float
readback from an unmodified shipping shader. If shader compilation
or debug encoding itself changes behavior, that result is diagnostic
and cannot be used to approve rendering equivalence.

The comparator stores all findings before strict gate failure. It checks
all source/owner/draw/stock color/depth hashes, actual independent-depth
overlap, same-packet immediate repeats, rough mip bytes (hash from actual
GPU texture before route), and all debug depth hashes. It captures the
previously missing tick 7680. A tag must map to the same material in both
serial controls before assigning a kind. For confirmed kind=5
coordinates, it records which bit-coded rough/light/ribs probes changed,
without interpreting a different scalar as a tolerance allowance.
Compare exact full-frame stock output first; only then consider a
separate derivative/mipmap diagnostic modification. This test is not a
performance benchmark because serial controls include additional debug draws.

Interpretation:
* If exact same-packet stock A/A repeats fail, no dependency on
  inter-frame overlap is needed to reproduce the bug.
* If debug tags confirm kind=5 and rough bytes differ while light/ribs
  remain unchanged, investigate implicit sampler gradients/mip
  quantization; if light/ribs also differ, investigate interpolant
  derivative computation and primitive boundaries. A/A differences are
  a blocking result even if B1/B2 would otherwise match.
* If tags unrecognized or depth differs on diagnostics, no attribution.
  Use an actual ID/depth attachment probe or explicit output read before
  proposing a shader change.
* If this same-process run is entirely exact, the prior nondeterministic
  evidence still existed; reproduce on more actual runs before activating
  overlap, then prove a physical XS Max visible/durable frame test.

Host completed: prior raw bytes authenticated; generated Swift lexical
parse success; original 95-resource/13-shader plan verified with 4
additional diagnostic-only shader variants, 210 selected offscreen Swift
sources. Test graph `6994158e9087ace18dba605b173908599ebc1a2ea56bfff6f34fc2bd41cafc9f`.
Actual Apple Metal shader compilation and GPU execution remain pending;
no physical device, no release candidate, no repo writes.
