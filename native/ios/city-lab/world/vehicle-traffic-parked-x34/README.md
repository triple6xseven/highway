# X34 original parked City traffic — source-qualified candidate

Base `13c73e80b68215516b1fde415c7742f81287cd2d`, tree
`3f3a13d352ed465b589f3d9d96856e7e25ae0db0`. Original game source pin
`9c9b6057e748332cb172de3b7a96a4158debb9c6`, src tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. This is a new
isolated source candidate only. No production Stage, physical traffic rules,
old moving mesh/renderer, X33 common renderer, app target, IPA alias,
network, or release changed. It does not activate City on a device.

## Why parked is not a moving sedan

`src/city/parked.js` defines exact 63 original parked stable IDs in ten
source-ordered slot groups, including different deck elevations. The
existing sealed `CityTrafficRegistry` is already the actual physical source
(x/y/z/angle/side, hidden ledger) and intentionally has no visual color.
`src/city/meet-view.js buildMeets` does **not** use moving traffic's shader,
mesh, palette, timing, axle terrain or culling rule. It creates four exact
`silhouette(i%3,color)` variants, original facade material kinds 0/2/7,
source palette ff627e,93f4d0,8e77ce,eccd80. Their position, tinted bytes,
triangles, actual material and per-ID V8/Three Float32 rotation basis were
exported from the unmodified pinned source constructors, not approximated
by a new or borrowed sedan.

The immutable `HCPARK01` binary is 57,181 bytes, SHA-256
`8a177794423acdd734d37be4207833069ba61d934d49fde99b09d0dfa59123e2`.
Exact four model counts 704/704/728/704 vertices, 1056/1056/1092/1056
UInt16 indices. It contains original byte tints, position Float32 values,
indices and exact initial per-ID color and rotation words. Includes exact
source vertex SHA `94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db`
and full source fragment SHA
`a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7`.
The existing physical registry SHA is still
`913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5`.
The existing moving mesh archive and native draw owner are unchanged.

One `CityTrafficVisualMeshRegistryX34` joins the existing physical and
moving mesh owners with the additional immutable parked payload. The
parked draw owner allocates exactly **one vertex buffer and one index
buffer** for the four distinct source variants (45,440 + 8,520 = 53,960
bytes, no new texture or dependency). Group offsets retain source-local
indices and authored vertex/face order; the draw uses at most four source
color batches and bounded copied instance constants (48 matrices/3,072 B
per draw chunk). Empty selection performs *zero* encoder state writes or
draws. No per-frame mesh decode, SHA, rotation trig, terrain sample,
collision response or extra owner clock. The immutable source asset is
exported and loaded once, not rescanned per frame. Actual iPhone timing
and heat are not inferred from these allocation/command bounds.

The selector uses actual physical owner position and exact `parkedUntil`
against actual `TrafficPasses.clock` (`until != 0 && until > clock`,
including exact expiry), original V8 finite two-argument hypot slot radius
86/135 + 42, original toroidal nearest image, source Six-plane Three
sphere `(x,y+.81,z)` radius 3.4, and exact original color-batch source
compaction. No substitution of source sphere center for model anchor, no
moving-sedan solve, no road slope fitting or fake cars. The V8 finite
hypot expression uses existing V8 BSD notice at
`native/ios/core/physics/math/V8-LICENSE.txt`; private existing physics
helper remains unchanged. The source pure selector accepts controlled
world/quality tests; it cannot authorize a Metal draw.

## Current source + exact opaque order

`CityParkedTrafficAuthority(session:registry:archive:)` binds the actual
live physical session weakly and the same lease/current snapshot, actual
traffic ledger and same-clock warp. `begin()`, `capture(query,run:)`,
`matchesCurrent(frame,run:query:)` are read-only and latest-capture guarded.
Foreign session/authority, wrong query, unknown source, invalid recapture,
old capture, Recover, paused/retired owner, and actual session/ledger
change must fail closed. The outer Stage still invalidates/begins on actual
lifecycle cuts (pause→resume or failed physical step can leave a numeric
snapshot unchanged). No made-up new physical epoch.

Original r187 `WebGLRenderer` gives each InstancedMesh a lazily cached
bounding sphere when its first visible batch is sorted. It retains that
sphere across subsequent instance writes and visible counts. Intra-parked
opaque order uses material/order/variant (identical for these four) then
**homogeneous GL projected z**, not perspective divide, then actual object
ID (color construction order for equal z). Simply drawing colors 0,1,2,3
was wrong: genuine first Orbital frame sorted [0,2,1,3].

`generate-parked-order.mjs` uses real original `buildMeets`, real Three
`computeBoundingSphere()` on first visible batch, actual r187
`WebGLRenderLists` and independent combined source population witness.
It established the sealed initial Orbital body (x=0,z=127) at
physical tick/clock/warp0 with exact source prefixes [[31],[28,32],
[29,33],[30]]. All four cached centers/radii come from those actual
instanced geometry unions, not estimated visual bounds. Actual full
source list parked subsequences (outside the parked lane, other source
objects still require the outer coordinator's original order) matched
all 3,080 original camera samples, 1,903 nonempty color-batch draws,
13 actual local order sequences including empty. `CityParkedTrafficSortSource`
computes just the same source homogeneous z using those validated cached
centers; the independent original ordering witness SHA is
`4e636b02a22ffdf21b2d3b734dbc1208a89a76d4bd15e3911fb0be9b8af25955`.

**Actual typed integration API, no raw/default sort fallback:**

1. One actual Stage/scene retains one `CityParkedTrafficAuthority` and
   one immutable `CityTrafficVisualMeshRegistryX34`. Capture initial
   `Frame` using actual first material camera/frustum (`CityTrafficVisualQuery`,
   low/Eco, quiet, source reach). Use the genuine existing first
   `CityAdvancedClearMaterialFrame` (Chase presentation index0 dt0,
   source material clock0) *before* upload / first preview index1.
2. `CityParkedTrafficOrderOwner.prime(authority:run:frame:materialOwner:first:)`
   accepts only actual current typed X32 material from its genuine owner's
   `withAccepted`, same exact parked frame physical owner/tick/warp/body,
   exact verified initial four source color/ID/matrix prefixes, validated
   actual frustum/clear stock Eco. If a different viewport produces the
   exact same first prefixes, the sphere union is exactly the same;
   otherwise **refuse**, do not fabricate sort state. Unknown first
   visible initial poses, partial prefixes and other initial starting
   points remain unqualified. Retain the same order owner and actual
   material owner across all intended same-scene camera and physical cuts
   (invalidate/rebegin parked authority; no reseed). A newly built scene,
   retired owner, or foreign material—even a separate genuine material
   owner on identical physical/camera/appearance data—cannot borrow the
   seed. `retire()` is terminal.
3. `CityParkedTrafficMetal(device:library:archive:)` uses one immutable
   original parked buffer pair, one stock clear facade pipeline and
   Depth32Float LessEqual write, DoubleSide no cull. Its constructor
   doesn't create a pass, start a command, or present. `isOwned(by:)`
   checks device. Distinct `highwayCityParkedVertex/Fragment` names.
4. From the current accepted Stage candidate, capture parked authority;
   `prepare(authority:run:query:frame:orderOwner:materialOwner:materialFrame:)`
   uses the actual same typed material owner/frame (not raw uniforms),
   derives actual original GL clip and current visual clock, viewport,
   prepare source plan and authenticated sort. `Plan.drawOrder` exposes
   local source sorted color groups. `validate(command:descriptor:plan:)`
   seals exact descriptor/command/color/depth before caller opens the
   sole shared encoder, requiring actual device, single 2D color
   `.bgra8Unorm_srgb` and `.depth32Float` targets, sample count1, exact
   viewport, render-target usage, clear/store, no resolve/other attachments.
5. The outer coordinator owns current Stage receipt including same
   camera/current material, one exact encoder/viewport/scissor, shared
   full opaque ordering vs other layers, clear, end, commit and display.
   `encode(encoder,validated:current:)` checks both actual source and
   order/material custody before and after, same target identities and
   single-use token; the actual draw order is exposed in `Receipt.drawOrder`.
   No call here creates/ends the encoder or submits/presents. Metal cannot
   introspect an encoder's descriptor, so coordinator must create its
   one encoder from this exact validated command/descriptor. If any
   layer fails or is cut, do not submit a partial scene.

## Clear stock mobile facade material subset

`ParkedMaterialCore.h` translates only actual authored kinds 0 (plain
light), 2 (emissive 1.22), 7 (rim/flash), exact original skyline blend,
original screen-dither dissolve (.76 cutoff, original .88 reach for
non-solid), source display palette, actual separate **visual** material
clock, and Three EOTF. In clear mobile source abyss, storm, squall and PC
branches are explicitly excluded; no texture sampler used by these three
modes. `CityParkedTrafficPlan` requires the existing fixed clear Eco quiet
material lane (305.76 m exact Double source reach, actual validated
CityStockTerrainUniforms), never substitutes traffic clock for visual
animation time, binds same six frustum planes via shared clip checker.
The actual qualified corpus has numerically equal visual and traffic
clock; separate source fields are retained and controlled source shader
flash tested. Materials of other climate/PC/underwater/quality/ride types
are not qualified. The original source full `facadeMaterial` material and
all other texture/lighting branches remain untouched.

Metal shader converts GL z after world projection exactly like shared
X30 layers, reverses screen-y derivative/origin for source normals and
actual gl_FragCoord dissolve, emits **linear** through Three EOTF into
the caller's sRGB color target once, no color-swizzle or repeated transfer.
Original opaque depth LessEqual/write enabled, DoubleSide, blend off.
No fixed artistic palette or substitute parked geometry. Real source GLES
checks compile the **full original shader**, the unchanged core, and
separate candidate matrix/target; GLSL/Mesa is not Apple MSL or iPhone.

## Reproduction and evidence

All source fixtures are generated from exact source Git objects and
existing pinned Node24.24/V8/Three0.187.0; no downloaded arbitrary assets or
user private data. No fixture is committed as a deceptive substitute asset.
Generate the existing raw oracle and original source as documented X32,
plus `--traffic` old source and actual component oracle. The new exporter
independently replays actual original `City` constructor/travel and raw
commands on the parked321 and combined320 trajectories, recording true
actual original warp1 (the older --traffic source tape omits warp). This is
not a fabricated default 0. Controlled all-world slot probes and exact
expiry/direct source lifetime are explicitly separate from actual native
playable trace authorization.

```sh
lab=native/ios/city-lab
q="$lab/world/vehicle-traffic-parked-x34"
node "$lab/world/vehicle-session/tests/generate-session-oracle.mjs" /tmp/oracle-recover.json --recover
python3 "$lab/frame/advanced-original-source-x32/verify-advanced-source.py" /tmp/oracle-recover.json /path/CityTerrainVisualContextV1/HeightField.r32f /tmp/advanced-source.json
node "$lab/world/vehicle-session/tests/generate-session-oracle.mjs" /tmp/oracle-traffic.json --traffic
node "$lab/world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" /tmp/traffic-registry.json /tmp/traffic-component.json
node "$q/export-parked-source.mjs" /tmp/oracle-recover.json /tmp/advanced-source.json /tmp/oracle-traffic.json /tmp/traffic-component.json /tmp/traffic-registry.json /tmp/parked.pack /tmp/parked-source.json /tmp/parked-shaders
# Existing exact X32 material witness from advanced-look-x32/tests/generate-material-oracle.mjs
bash "$q/verify-parked.sh" /tmp/parked-source.json /tmp/parked.pack /path/MovingTraffic/moving-mesh.bin /path/CityPracticeAdvancedAssetsV1 /tmp/oracle-recover.json /tmp/oracle-traffic.json /path/material.json
python3 "$q/verify-facade-gles.py" /tmp/parked.pack /tmp/parked-source.json /tmp/parked-shaders /tmp/advanced-source.json /path/material.json node_modules/three
# Independent X34 population-owner source witness from its separately assigned exporter.
python3 "$q/compare-population.py" /path/population-final.json /tmp/parked-source.json
node "$q/generate-parked-order.mjs" /tmp/parked-source.json /path/population-final.json /tmp/parked-order.json
node "$lab/frame/advanced-chase-world-x32/generate-world-oracle.mjs" /tmp/world-pack.json /tmp/world-witness.json
bash "$q/verify-order.sh" /tmp/parked-source.json /tmp/parked-order.json /tmp/parked.pack /path/CityPracticeAdvancedAssetsV1 /tmp/oracle-recover.json /tmp/advanced-source.json /path/CityPracticeAssets /path/CityTerrainVisualContextV1 /tmp/world-pack.json
```

Exact actual source witness SHA
`0e423276cc219e2c0ce69660b169c060e0b772244326c93187ae7b41aee09964`;
5,135,660 bytes. Original traffic oracle SHA
`89a5a27000d55ed32570e2de880e89102016fcc0bee93dcafdc796aa472d81d0`,
component oracle SHA
`22fa81be425aeb14a56ccc1684f1ac155374138a91ad8a2fd21d28b2c04b73e1`.
Independent population fixture SHA
`250e873d1e493b7291a8199239247b5bf3897fcbbb5d181244f79a1472cd7ef2`;
all 3,080 original source rows, 2,701 actual selected parked rows and
1,903 source nonempty prefix SHA/IDs matched independently.

Actual optimized Swift 6.4.4 Debian13 native/CPU source result:
3,945 genuine source selector queries, 8,044 selected parked rows,
128,704 exact Float32 matrix words; all 63 stable IDs; 263 hide cases,
1,962 wrapped rows, source slot threshold/diagonal/expiry probes.
3,512 actual same-session source cases across 10,116 native raw ticks,
4,925 exact live native rows/78,800 matrix words, 252 actual live hide
cases including actual original parked destruction, 13 same-clock Recover
operations, 2,702 current stock material plans and 378 original source
out-of-material-region refused. 14,111 source/identity/lifecycle checks,
four actual unsupported physical step cuts with unchanged physical state.
Five independently compiled semantic source mutations failed their exact
expected assertions: threshold equality, inclusive hide expiry, wrong
y anchor, omitted frustum, stale source capture. Not compile-failure credit.

Actual order gate: 3,080 actual original order samples and all 1,903
source homogeneous GL z keys bit-exact (absolute error 0), 13 exact
source order sequences. The actual X32 material, camera, pose and real
Ashley selection owner (its existing inert asset-store fixture only) are
compiled against exact original physical and visual packs. Real first
material index0/preview1 dt0, 248 actual native ordered frames, same-clock
Recover, pause/resume fresh current source, exact same retained scene;
unknown prefix, duplicate genuine material owner, wrong first camera,
foreign owner, stale source and retired seed reject (258 actual refusal
checks). Four independently compiled order faults were red at their precise
actual assertions: original incorrect ascending color order, normalized
NDC rather than original homogeneous projected depth, attempting to reseed
at the later presentation index1, and borrowing the original seed with a
separately genuine material owner on the same camera/appearance. No arbitrary
camera or material input allowed by the Metal prepare API.

Actual Mesa GLES3.2 llvmpipe/Depth32Float/sRGB comparison: 27 source
renders (3 actual original Chase, 792 actual Chase covered pixels; 24
controlled original source mesh/distance probes). All 99,275 shared
covered pixels exactly equal RGB bytes, zero coverage differences and
zero >1-channel error. Candidate precomposed GL clip variation changed
239 pixels; incorrect non-sRGB target changed 99,100 original covered
pixels. Five actually compiled shader controls yielded clear red:
wrong derivative normal 22,788 changes; wrong flash 62,737; missing
EOTF 99,100; missing dissolve 102,710; wrong solid cutoff 48,070.
The exact MSL includes the same core; Linux GLES is not an Apple GPU.

Optional `HIGHWAY_PARKED_APPLE_SDK=1 bash "$q/verify-order.sh" ...`
compiles Apple Swift SDK/Metal source on a real Apple Xcode host; it uses
actual Apple SDK with the already-existing inert Ashley asset store host
fixture, not the live app's Metal asset owner. No Apple SDK or GPU execution
is claimed by this cloud Linux run. The X34 integrator must verify actual
Apple target, real shared color/depth GPU readback, alpha/depth ordering
relative to all other original City materials, full lifecycle, actual
physical iPhone and IPA before publication. No City FPS, global arbitrary
first-visible history, nonstock/desktop/weather, full game or production
playability claim.
