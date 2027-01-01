# Original Palm: exact post-selection homogeneous clip rejection

Private Build57 source/Apple diagnostic lane only; no shipping graph/CI edits,
no reduced quality, no claims of whole-device FPS. `CityPalmClipCertificate`
operates on the actual source-selected, source-budgeted Palm batch after the
original Stage selection and before the existing one instanced draw. It
retains all source IDs outside the draw receipt (original selection, dynamic
history, collision and source order unchanged). Only submitted IDs that
are proven fully outside a single homogeneous clip plane are omitted. No
distance/fade, screen-size, occlusion map, proxy mesh, LOD, shadow, texture,
shader, renderer reorder, or heuristic culling. Relative order and every
matrix/index/vertex/material of all retained instances stay identical.

## Why this lane

Build57 actual city facade rows: 167,564 indexed triangles across the 9 prior
actual source packets, only 210 repeated-position degenerate and 20 exact
ordered duplicate triangles (under 0.14%); 3/111 complete offscreen rows.
64-triangle clip slicing reduces modest vertex work but about doubles draw
calls. A distance fade/cutoff cluster candidate also increased commands:
no recommendation there. Palm has 3,356 vertices / 5,034 indices / 1,678
triangles each, while original broad sphere is 16m. It is an excellent
low-risk *local* geometry elimination, although not a large whole-city
guaranteed performance win. An exact vertex dedup only 7.8% of its stock
vertex rows; not included here.

## Certified source evidence

Exact original patched Build57 graph
`04ddd5b32ca79beaa309b0fb327e221bfef7207e3199ed1708734bdaafa87e1f` (344
sources) and actual east-clean Stage qualification tape
`21802f6b72c8ca6a5318065c956336635a6259caf0487bcf7990b32bc5135aad`.
Same physical owner, 4,170 uninterrupted source physical ticks and
78 admitted same-current packets. Original pose residual 0; owner chain
189→190→191→173→155→137. Actual Stage source packet consumes once; no
fake drawable/display. Existing package Palm bytes
`0346dca7d39af6d426dae872dcea8bd548ac73b3cf08467a009a84626b6b5d19`
validated by authenticated `NativePalmPack.decode` (all 3,356 vertices);
source witness `a0146406a598b66bed30a0202aa789f1512172cb00ebc9d8f6e4e748f8cb4744`,
proof `4c3ff5d80a44eedf662f4ab385b2254c7e41b274ce35cfbadf643842ea1f2795`.
The host independently verifies original file SHA before invoking the checker.

- 15/89 selected Palm instances removed in 11/78 sampled frames: 25,170 of
  149,342 Palm triangles (16.85%). Four whole instances-draw removals
  (360/3000/3047/3060). Peak 5,034 eliminated triangles per positive frame
  (t120 10→7 trees, t300 5→2 trees). Many east-route frames have no palms
  at all; do not generalize this as a 16.85% City-wide workload saving.
- 805,440 individually examined original vertex/float arithmetic controls,
  four multiply/reassociation/FMA orders at each of both shader matrix
  stages. All source vertices of every omitted tree lie strictly on the
  proven outside halfspace in all tested orders. Minimum certified negative
  upper distance magnitude 0.6375301480990841 clip units. Largest tested
  arithmetic residual -2.3288497924804688.
- Complete/tangent/partial geometry and near-roundoff controls retain.
  Nonfinite/nonaffine or reversed bounds fail closed (retain exact original
  geometry). Six positive synthetic plane controls only test mathematics,
  not source/render authority. Supported finite original Float32 input
  matrices, analytic two-stage `gamma16` operation envelope (wider than
  7 Float operations including reassociation/FMA); subnormal allowance and
  Double bookkeeping envelope included. Evaluates affine support over the
  *whole* exact source local AABB, never assumes all corners outside
  different planes are sufficient. Original MSL is unchanged. For GL→Metal
  depth use actual existing packed `p.palms.metalClip` exactly, not Double
  camera inferred from extent. No fragment interpolation assumption (no
  distance-based removal), only homogeneous triangle clip convexity.

## Private targeted Apple test (NOT RUN)

Generated private source overlay changes only `CityAdvancedPalmMetal.swift`
(exact original authenticated pack bounds and test-only selected/submitted
ID receipt), `CityAsterionSceneMetal.swift` (test-only readonly toggle/receipt)
and adds standalone `CityPalmClipCertificate.swift`. No production path is
activated; old paths and shader are unchanged. The output receipt still
reports actual submitted draw count, not the originally selected count,
and preserves all other layers. Source graph preflight real immutable
resources/13 original shaders, private graph
`be8cf9e19132ffcbdaac93cd1848959a98669ac089aa5cf875a8c036b4251297` / 345
sources, 95 original resources, 216 Mac Swift inputs; no Metal/IPA run.
Generated private owner SHA `653256ff207a1d410d19aa8c6e2b1983809c170fefd1a84548ada19351af7d59`,
scene SHA `09f98672c7ca1a85e697a4357f23456790d343ec9f2c208866475a48a49198a3`;
core `2415fc59d8987ccd50a39d006ff212cd5ccbc4dd879d6bb8244512dc6a44714b`.
Swift frontend parse and strict comparator selftest passed. Need actual Apple
SDK typecheck separate (this private Mac profile uses actual Apple Metal).

Actual private probe on one original route with 7 targeted authentic same
current packets: t0 cold 14 retained, t60 warm all retained, t120 partial
10→7, t300 partial 5→2, t360 complete removal 1→0, t1983 original empty,
t3047 complete removal 1→0. 42 narrow actual command/readbacks max, six
A1/A2 (independent baseline owner), O1/O2 (same candidate owner OFF), B1/B2
(ON) per target in alternating sequence. Source packet held through all
comparisons, consumed once and duplicate declined; shader libraries and
resource owner identical. Raw BGRA/depth/alpha strict all 126 frame pairs,
no tolerances or masks. Every non-Palm draw count exact; actual source/
submitted/removed IDs, cert upper, true Palm command count and original
retained matrices recorded separately. Apple same packet must match
host-predicted source membership and removal IDs; otherwise reject rather
than inventing evidence. Affected frames benefit timing must independently
meet >=.5ms paired median AND p95 delta, exceed actual A/A/O/O repeat noise,
and no CPU p95 regression. Cold/zero/no-removal controls excluded from gain,
never parity. Actual Mac timing is not XS Max performance. If baseline
A/A unstable or CPU/GPU benefits fail, do not activate or retry unchanged.

## Reproduction

    REPO=/tmp/highway-ashley
    OWNER=/tmp/hwy-swap/owner
    GRAPH=/workspace/scratch/54db85c7c904/wave48-capsule/selected48
    RES=/tmp/hwy-city-wave48-routes/resources
    ROUTE=/tmp/hwy-city-wave48-routes/tapes/east-clean.json
    BUILD=/workspace/scratch/54db85c7c904/palm-exact-build
    mkdir -p "$BUILD"
    SWIFTC=/tmp/hwy-swift-bin/swiftc python3 -B compile-stage.py "$REPO" "$GRAPH" "$OWNER" "$BUILD"
    "$BUILD/stage" "$RES" "$ROUTE" source-witness.json
    PALM="$RES/CityComposedVisualAssetsV1/CityPracticeAssets/city/foliage/palm.native.bin"
    echo "0346dca7d39af6d426dae872dcea8bd548ac73b3cf08467a009a84626b6b5d19  $PALM" | sha256sum --check -
    /tmp/hwy-swift-bin/swiftc -O CityPalmClipCertificate.swift HostChecks.swift -o "$BUILD/palm-check"
    "$BUILD/palm-check" source-witness.json "$PALM" clip-proof.json
    python3 -B palm-overlay.py "$GRAPH" private-generated
    python3 -B compare.py --selftest
    PATH=/tmp/hwy-swift-bin:$PATH python3 -B run.py --check-plan "$REPO" "$OWNER" "$GRAPH" /tmp/hwy-swap/scene-assets/registry.json /tmp/hwy-swap/scene-assets/asterion-facades /tmp/hwy-next/damage38.json "$RES/CityFullHeightStoreV1" /tmp/hwy-city-next-owner/north115.json /tmp/hwy-city-product56/combined41.json /tmp/hwy-city-wave48/wave48.json "$ROUTE" /tmp/hwy-palm-clip-out

Mac actual run: same authenticated inputs, Apple Metal/SDK available,
remove --check-plan. No CI or product/SDK/IPA changes made by this lane.
