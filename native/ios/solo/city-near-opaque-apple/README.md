# Build57 City near opaque specialization — independent candidate

Source-only lossless candidate. No repository/product/CI/IPA edit.
User device report: City requested60 actual30.5 FPS, GPU p95 18.228ms at
986x455, CPU sourceEncode p95 10.4ms; no assertion that this candidate
restores 60 FPS.

## Why this may help without quality loss

The exact shipping selected48 source graph is 04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f
(344 Swift files). Build57 source manifest and the exact local graph match.
The original facade material contains precisely one discard statement, behind
`if(draw.w==0.f)`, only for the already-authored outlying fade. Existing
`CityBuildingsVisualMetal.encodeAsterion` explicitly filters `row.inner==inner`
and binds `draw.w = inner ? 1 : 0` to both vertex/fragment. Near rows always
use 1.0; this makes the discard block unreachable. But they use the same
shipping fragment entry that contains discard, preventing potential
opaque hidden-surface-removal optimization by the driver.

Apple specifically discusses discard-containing fragment shaders as
visibility-feedback shaders rather than fully opaque and how hardware
hidden surface removal can eliminate shaded overdraw on Apple GPUs.
See [Apple WWDC20, Optimize Metal Performance for Apple silicon Macs](https://developer.apple.com/videos/play/wwdc2020/10632/)
and [Harness Apple GPUs with Metal](https://developer.apple.com/videos/play/wwdc2020/10602/).
Actual benefit is GPU/compiler-dependent; the virtual Mac device's result
cannot stand in for the physical iPhone XS Max.

Append one dedicated `cityX34BuildingNearOpaqueFragment` entry cloned from
exact original fragment source. **Only** the existing discard block is
removed, since it is provably unreachable in near rows. All original
material branch arithmetic, derivatives, rough texture fetches, lighting,
fog, colors, alpha, normal calculation and original shader helper functions
are identical. Original merged Buildings MSL prefix SHA
55e39bee43d776c3795c46c06197edb6c8c03166b24607e56404b8a9096ca750
is preserved byte-for-byte, including original dynamic vertex transforms.
Inverse reconstruction of cloned fragment passes exact source byte comparison.
No forced early_fragment_tests attribute or derivative rewrite, no depth
bias, no resolution/LOD/detail/shadow/color/texture change. No draw/triangle
elimination or reordered submissions. Additional immutable near
static/dynamic PSOs, selected only when original row inner==true. Outer,
landmarks, parked, terrain, other owner files and legacy path unchanged.
Shader/owner tests pin actual stock source and shader bytes; exact existing
draw-state/vertex/index/sampler/texture code after pipeline binding is
byte-identical. With stock library that does not contain the new near entry,
no new PSO is created and old behavior remains.

Do not infer that the prior post-composited marker issue caused actual lit
nondeterminism or that this candidate fixes it. Prior lit/Tag failures
remain valid negatives; no relaxed image gate.

## Real selected Build57 source packet proof (Linux, not GPU)

Actual source graph, real selected48 and light source qualification, original
digital east-clean tape SHA 21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad.
Actual 4,170 physical ticks from default Orbital, residual **0.0**, owners
189→190→191→173→155→137, real original arrow/pedal contacts, max 4 physical
owners, 9 prepared current immutable packets, duplicate packet rejected,
actual pause and retirement. Host optional appearance uses the established
CPU-only logical selection fixture with actual source descriptor/catalog.
No actual GPU appearance or display claim. All 85 resource leaves used
by this source/Apple recipe match delivered Build57 manifest bytes.
Actual witness SHA 8a147ad78c63406a34644584ccb48ccbecf6c99f05625d293ea5b9c7331214a9.

Actual selected packet rows: 111 facade draw calls (15 near), 167,564
original source indexed triangles (24,306 near). The source contract
independently checks every selected row's existing draw.w mapping, original
range and old/new source draw code; no extra owner or view accepted.
Both actual t1983 and t2003 have zero near rows (real negative controls).

### Host geometry raster opportunity proxy (not measured GPU work)

Exact authenticated source vertices/indices, homogeneous authored clipping,
actual host camera/Float clip/31 dynamic matrices and source row order,
986x455. CPU sample-center raster excludes exact edge ties. Only near
facades included, no external occluders or inferred GPU tile behavior;
this is a conservative interior-sample **opportunity proxy**, not actual
fragment invocations or device timing. GPU can already reject some of
these; no claim that all work would otherwise be shaded. Exact pixel
parity must be separately proven by actual GPU images.

|Actual route tick|Owner|Near triangles|Near interior sample candidates|Final unique near interior pixels|Intra-facade hidden opportunity|
|---:|---:|---:|---:|---:|---:|
|0|189|1728|14771|8067|6704|
|930|189|4982|773994|132066|641928|
|1056|190|4726|914971|161733|753238|
|1828|190|768|514|480|34|
|1983|191|0|0|0|0|
|2003|191|0|0|0|0|
|3047|155|4018|984833|160235|824598|
|3945|137|4042|1145693|185416|960277|
|4170|137|4042|612037|128605|483432|
|TOTAL| |24306|4446813|776602|3670211|

~82.5% potential within-near group overdraw in sampled packets; 3,336,692
samples already behind earlier near geometry under CPU draw-order depth.
This is meaningful reason to test opaque PSO specialization, not a percent
FPS or GPU savings claim. Raw witness/raster source receipt SHA
06349b5e051f19a453eb57040064b26e0c71ef23b02042487f7112c60fb5c75f.

## Narrow actual Apple test recipe (prepared, not executed)

One exact Build57 selected48/light source graph, 4,170 original route ticks,
5 real sampled source packets; all skipped intervals follow original source
observation. Source selection from host result: t0 cold setup; t930 old
Orbital dense; t1983 real zero-near negative no specialization possible;
t3047/t3945 dense new actual owners. At most 30 full actual draws, not
another broad geographic rerun. Actual Mac offscreen device required;
no fake displayed permit, no IPA, no app target, no product activation.

For each immutable accepted packet, baseline A1/A2 (authentic old Buildings
library), O1/O2 (candidate library, near specialization OFF), B1/B2 (same
candidate owner/resources, specialization ON). AB/OBA paired order alternates
by tick. Every actual command terminal, both actual raw BGRA and depth
readbacks, original identical 16 draw counts, actual same packet source
fingerprints and no duplicate closure. Every one of all 15 pair comparisons
of six renders must have exactly zero changed color/alpha/depth words.
No LSB/pixel thresholds or attribution waivers even if actual A/A
nondeterministic. Distinct test owner setup/allocatedSize values retained,
not a new product texture/memory delta. Candidate O and B share one owner
and one texture/geometry set. Actual GPU start/end time and CPU encode
wall-time captured for each draw; readback excluded.

Timing is targeted diagnostic only: exclude tick0 cold and t1983 no-near
from claimed active performance gain, but require full exact image/depth
parity at both. On other 3 packets, measure six paired OFF→ON GPU times
and actual CPU encode deltas. Only consider further qualification when
strict image equality AND median paired GPU gain ≥0.25ms AND positive
p95 GPU gain ≥0.25ms AND median gain exceeds observed original A/A and
candidate-O/O same-packet timing noise AND CPU p95 doesn't regress.
A weak result is a legitimate rejected optimization, not license to
lower quality. Even favorable actual Apple test requires real iPhone
unchanged-route timing, thermals and stable FPS before shipping. This is
not product/release qualification; productQualified=false regardless.

The optional actual runner separately compiles the candidate real iPhoneOS
Metal shader at iOS16 target, plus actual current City Mac Metal graph. No
actual Apple SDK/Metal run by this lane.

## Source preflight and files

- Real source-only host proof PASS as above; independent source-equivalence
  and resource/packet contract PASS; actual source-derived raster report.
- Swift frontend parse of private owner/scene/probe PASS.
- Exact raw all-pair comparator negative selftest PASS.
- Full authenticated graph/resource/shader Apple input source plan PASS:
  graph **65f5460921e2ba869ca29ac8a79448817855419cef3a593adba7eb0a6bda3807**,
  344 private source inputs, 95 original City resource leaves, 14 shaders
  (13 original + one specialization), 215 Mac Swift inputs. Final sample
  target selection updated after authentic source evidence; selected target
  change does not affect graph/shader/resource digest; final Swift parse
  and comparator passed again, no repeated expensive assembly.
- Candidate MSL ee3ece4abbb17bad47d9316a3b83bc216f973a2211ff8f3c4d4fe25db243fd58;
  private facade owner 84c76b297ee62e7b3508d23e0ca38dc82b68f8798f6771555a837fd09be5a6cd;
  private scene accessor 017188c13b60c4ce65a4feed5819cedf49db00d9dc6bf1cf47ddd19f3ef33197.

Source-only files: near-overlay.py, StageCapture.swift,
StageHostExtension.swift.txt, compile-stage.py, source-contract.py,
raster-opportunity.py, probe.py, PairCapture.swift.txt, compare.py, run.py,
this README. Retain source-witness.json, raster-opportunity.json, route.log,
source-contract.log and plan.log as actual proof. Generated private Swift/MSL
are test overlay outputs, not shipping files.

## Reproduce

    REPO=/tmp/highway-ashley
    OWNER=/tmp/hwy-swap/owner
    GRAPH=/workspace/scratch/54db85c7c904/wave48-capsule/selected48
    RES=/tmp/hwy-city-wave48-routes/resources
    ROUTE=/tmp/hwy-city-wave48-routes/tapes/east-clean.json
    BUILD=/workspace/scratch/54db85c7c904/near-opaque/build
    mkdir -p "$BUILD"
    SWIFTC=/tmp/hwy-swift-bin/swiftc python3 -B compile-stage.py "$REPO" "$GRAPH" "$OWNER" "$BUILD"
    "$BUILD/stage" "$RES" "$ROUTE" source-witness.json
    python3 -B raster-opportunity.py "$RES" source-witness.json
    python3 -B near-overlay.py "$GRAPH" "$OWNER/native/ios/city-lab/world/city-buildings-visual-x34/CityBuildingsVisual.metal" "$REPO/native/ios/solo/city-facade-dynamic/DynamicVertex.metal.txt" NEW_GENERATED
    python3 -B source-contract.py "$GRAPH" NEW_GENERATED source-witness.json "$RES" /workspace/scratch/54db85c7c904/build57-qualified/BUILD-MANIFEST.json
    python3 -B compare.py --selftest
    PATH=/tmp/hwy-swift-bin:$PATH python3 -B run.py --check-plan "$REPO" "$OWNER" "$GRAPH" /tmp/hwy-swap/scene-assets/registry.json /tmp/hwy-swap/scene-assets/asterion-facades /tmp/hwy-next/damage38.json "$RES/CityFullHeightStoreV1" /tmp/hwy-city-next-owner/north115.json /tmp/hwy-city-product56/combined41.json /tmp/hwy-city-wave48/wave48.json "$ROUTE" /tmp/hwy-near-opaque-out

Actual Apple test requires same original source resources; remove --check-plan
on Mac. No CI launched. Root should not ship until measured and strict.
