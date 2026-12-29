# X42 exact original SkyRail and relic source layers

**Host source/CPU qualification only.** Base public
`374ff5795a0d04923d187716cd58708c8c1cbd8e`. Original City
`9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, locked Three
r187 and original Node v24.24/V8 x64 reference. New source assets and
selector are isolated; no live scene, stage, physics, Ashley, app, IPA,
shader gate or deployment change.

## Exact source mesh and dynamic instance provenance

`capture.mjs` opens the pinned source Git tree, authenticates the
existing X38 1,200-input original source tape and X41 1,202 dynamic view
witness, re-executes original `City.step` (two exact named source travels),
and uses the actual original Three `skyRail(scene,facade,Geometry)` and
`makeRelics(scene)` constructors. Every original position, traffic
clock, time and warp is checked against the sealed X41 witness. Its
actual source GL camera clip selects the real frustum; the original
instance-prefix matrix SHA is checked on every single view. No native
physics receives expected poses or matrix rows.

- `landmark.skyrail`: original carriage mesh 672 vertices, 1,008 indexed
  elements, exact Float32 position and Uint8 tint bytes, original UInt16
  indices. Capacity is the original 72 rows. Batch-local order is the
  source lines, directions, periodic train offsets and carriage offsets—not
  an invented persistent train ID. Original source sphere radius
  6.9140980034842725 m covers the actual carriage at either orientation.
- `landmark.relics`: original nonindexed extruded emblem mesh 636 vertices,
  including exact Float32 position, normal, UV and color. The complete
  70-record original collectible ID/location/jump/zone registry is retained.
  In this particular moving source tape there are 687 selected relic
  instances across 687 views, IDs **23 and 60**, and all source hunt
  ledgers are empty (`left == 70`). No native hunt/collection authority
  has yet been provided; these are captured source-only instance words,
  not a fabricated live native relic state or a completed relic port.
- Original source mesh/placement data in `AssetPack.v1.json` is
  61,462 bytes, SHA-256
  `8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3`.
  Captured `SourceInstances.v1.json.gz` raw 1,414,128 bytes, SHA-256
  `403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45`,
  gzip SHA `96a316d8ef3fc8e3839b7be402088f1fe80999db6595582aef85eb256be3e6cb`.
  Two independent exact source captures match bytes, not just counts.

The actual rail `facadeMaterial(false,false)` vertex and fragment GLSL
are retained verbatim in gzip containers (including original whitespace), including `USE_INSTANCING_COLOR` behavior:
kind 2 multiplies the exact per-carriage **linear** instance color; a
second sRGB decode would be wrong. The rail material is DoubleSide.
The original relic Three `ShaderLib.basic` source texts (MeshBasicMaterial
with vertexColors, FrontSide) are retained separately with their exact
Three license. These are provenance inputs, not a fully linked GLSL
program or a qualified MSL conversion.

## Native typed selector, actual owner and independent controls

`CityHeliosRailRelicAssets` authenticates the exact sealed pack, bounded
file size, typed attribute shapes, finite values, every raw attribute/
index digest and original index range. Its data represents the true
stored mesh; no fallback mesh or guessed world placements.
`CityHeliosSkyRailSelection` calculates original periodic train timing,
wrapped nearest-image placement, actual line gradient and frustum sphere
predicate, ordered Float32 matrices and linear colors. The proof deliberately
uses the existing X37 canonical Node24 trig reference and current X41
source visibility reach 305.76 m, finite canonical center and bounded
traffic clock. This is a typed CPU draw plan only and cannot authorize a
physical cache, accepted camera, GPU submission or product frame.

Actual native Stage integration is an **isolated test seam** inside the X41
already accepted camera closure. `verify-actual.py` authenticates each
existing host gate/source, substitutes disposable host copies only, and
preserves the full X38 replay and X41 owner tests. The selector receives
the actual committed native body's x/z, actual `trafficHistory.clock`,
and actual current accepted native camera/terrain planes and reach, not
the sealed expected source pose or camera.

Linux Swift 6.4.4 host results:

- **1,202/1,202 actual current native source-camera views**. 727 views have
  rail, 475 are empty, **2,360/2,360** ordered carriage matrices and
  instance colors match the original **byte for byte**. Both genuine
  physical routes still pass 1,200/1,200 ticks. All X41 actual material,
  geometry, visual authority and 1,202 product refusal tests still pass;
  the old skyrail/relic readiness blockers are intentionally not removed.
- The moving route exercises original horizontal lines 0 and 2 (727
  and 1,633 carriages respectively). Separate **256 explicitly synthetic
  source VIEW controls** through original Three `skyRail` verify 995
  carriage rows, 59 empty views, all four original line indices including
  both vertical lines and periodic nearest-image boundaries. Native
  matrices and colors are byte-exact. These controls deliberately give
  a different `g.time` than traffic clock to witness source clock
  preference. They are not native driving routes, new physical authority
  or a claim that all City terrain is playable.
- Standalone source-camera test additionally rejects invalid clocks,
  unsupported reach, changed source asset bytes; one-second traffic-clock
  change changes actual result. The source synthetic control raw SHA
  is `86c97c7e9f0adf9eaf06de2bb3bdac55228d2b773797a6008797ee4e47ef9451`.

## Reproduce

From repository root, exact original source git object/Node/Three
available:

```bash
q=native/ios/city-lab/frame/helios-product-skyrail-relic-x42
HIGHWAY_NODE_MODULES=/path/to/node_modules node "$q/capture.mjs" \
  /path/to/x38-oracle.json /absolute/fresh/source-output
# Compare the generated AssetPack, SourceInstances, ControlSelection and
# four gzip GLSL files against the committed byte seals.
SWIFTC=/path/to/swiftc bash "$q/verify-source.sh"
SWIFTC=/path/to/swiftc python3 "$q/verify-actual.py" \
  /path/to/x38-oracle.json /path/to/traffic-registry.json \
  /path/to/CityComposedVisualAssetsV1 /path/to/CityAdvancedChaseObstacles.json \
  /path/to/terrain-west.json
```

The latter retains exact source and runtime gates from the existing X41
host harness. Source matrix fixtures and shader provenance are evidence
only, not app resources. The future asset preparer can package the exact
immutable mesh/registry pack; future renderer owner must qualify the
actual instanced facade material, fog, color/opacity/culling semantics,
native shared command/depth/order, Apple Metal draw and real device.
Relic gameplay ledger and collection behavior are independent blockers;
do not infer them from the static source witness. No iPhone, Apple GPU,
FPS or release claim.
