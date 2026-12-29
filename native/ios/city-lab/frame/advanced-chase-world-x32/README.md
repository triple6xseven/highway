# X32 · Full original City Chase camera-world qualification

Separate **read-only, inactive** source-world and typed camera owner, based
on exact public X31 stage-binding candidate
`6a8e18e2c2f3df27a06c3a1b7160ed531bb2b66c` (tree
`33602496a5912b3e3232c545b42c6b5cf1000222`). Original source revision
`9c9b6057e748332cb172de3b7a96a4158debb9c6`, original source tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Node 24.24/V8 13.6.233.17 and
Three r187. No existing source, Stage, physics, legacy four-tile camera,
renderer, target, package, or app changes.

## Exact separate camera world

Run `generate-world-oracle.mjs` to regenerate the complete camera-static
obstacle archive and controlled source witness from the actual original
executable City modules. No copied physical-contact archive, proxy walls,
external geometry/audio, generated mesh, or fake terrain. Exact source data:

* Camera world JSON is **475,344 bytes**, SHA-256
  `ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182`.
  It contains 1,369 original serials and 324 original ordered nearby lists.
  1,419 total memberships, list length p50 3, p95 15, max 38. In 20,535
  actual source ray queries, list length p50 5, p95 28, max 38.
* Obstacle types: 1,073 generic slab records, 147 rock records (110
  profiled frusta/spurs), 36 canopy, 16 gallery lamp, 92 orchid and 5
  copper stem. Retain the original optional rotated mouth rails and
  source-generated column faces/rock profile axes, not replacement boxes.
  Dynamic tape shelters are 63 of the slab records.
* Reuse the already-authenticated X28 `CityTerrainVisualResource.heightField`
  (2,073,600 bytes shared read-only), with actual source wrap and **triangular
  interpolation** from the four source height samples. No nearest or
  bilinear approximation, tyre support/curb height, ridge/deck/roof floor,
  or additional physical tile. All camera-world coordinates are bounded
  finite ±10^7 m; an unsupported coordinate/ray (including a midpoint
  outside that domain) fails rather than extrapolating.

Native admission hashes/decodes the 475 KB immutable table once, checks
schema/membership, and uses the already-sealed immutable full X28 heights.
Each ray consults only the actual source midpoint list, in original order.
No per-frame hash, parse, file reads, global collision scan, new geometry,
or physics side effect. Exact original slabs, mouth rail local frame,
column near-plane/vertical half-space clipping, copper shear, rock bands
and stone spurs are implemented. A possibly intersecting dynamic shelter
**refuses** because there is no authenticated current fracture table.
Shelters outside original broad phase cannot affect the ray; never assume
a missing fracture state means intact or destroyed. No dynamic-shelter
qualification beyond this explicit unsupported boundary.

## Actual accepted source presentation

`CityAdvancedChaseCamera(binding:world:)` takes the separately qualified
`CityAdvancedVehiclePoseBinding` (actual advanced physical lease, verified
committed snapshot and display clock, same-clock warp effect). A camera
sample supplies actual display dt, explicit reset when needed, dimensions,
reach, owner pose-run and the actual pose sampling callback. The camera
requires the returned pose's immutable dt to agree and checks its accepted
pose owner before and after synchronous projection. The only supported
mode is ordinary grounded stock reduced-motion Chase (no optics, normal
motion/cinematic, rear/glance/cockpit/bonnet or ridge/tumble/flight/rigid
body). Source actual warp/reset governs boom reset; extending a squeezed
boom uses the true source damping, never snaps. Castle approach lookahead
and actual terrain eye-height minimum are now included instead of the
legacy court refusal. Width/height 128…16384, aspect .4…2.6, reach 292…464,
dt 0…0.1; no unknown view profile widening.

The immutable frame has a unique ID plus an ordered `presentationIndex`
(first 0, increments each accepted display sample, no same-tick/Recover
collapse), and `sourceContinuity`. The latter matches the owner's
`initialSourceContinuity` until a rejected/advanced source interval forces
explicit reset. On that late failure, previous frame becomes unavailable
and `currentSourceContinuity` changes. Later material ownership must not
claim an unobserved initial/consecutive source clock through such a cut.
Preflight failure before invoking a pose callback and duplicate current
pose refusal do not change this continuity. On a stale prior pose lease,
a failed/nil callback conservatively needs explicit reset because no
authoritative unconsumed interval can be established. Explicit Stage
pause/focus/mode/tick invalidation is still required; `invalidateFrame`
only retires camera publication, preserving boom history. It must not be
misused to reset every physical tick. Actual Stage integration is separate.

`view.clip`, `view.projection` and their explicit `glClip`/
`glProjection` aliases are **original GL Double columns**.
`view.planes` are normalized original WebGL planes. `metalProjection`
and `metalClip` convert clip depth to [0,w] only. Do not feed a Metal clip
matrix into X28/X30's GL frustum/terrain owner. `terrainInput` preserves
the exact same x,z/eye/planes/reach/size/tick for full-world X28 selection.
No presented-frame, GPU, actual camera draw or whole-frame Stage authority
is minted by the pure numeric helper or this camera-only owner.

## Reproduce

From repository root, exact original source git object and reviewed Three
dependency must be present. The independent X32 advanced pose binding
must be integrated or supplied by its isolated owner path. The full X28
and legacy packages, exact advanced physical assets and actual independent
original X32 pose/camera oracle are existing source-generated resources:

```sh
d=native/ios/city-lab/frame/advanced-chase-world-x32
HIGHWAY_NODE_MODULES=/path/to/original/node_modules \
node "$d/generate-world-oracle.mjs" "$newWorld" "$newWitness"
python3 "$d/verify-advanced-world.py" cpu "$context" "$legacy" \
  "$westTerrain" "$registry" "$rawRecoveryOracle" "$advancedSourceOracle"
python3 "$d/verify-advanced-world.py" mutants "$context" "$legacy"
# Apple SDK installation is required, not the Linux host:
python3 "$d/verify-advanced-world.py" iphoneos
```

The independent controlled source witness is 6,541,965 bytes SHA-256
`477f8b6889628b39d3176d94a104cf27c5af90dc2d5765a60207b95961bcfa96`.
The actual independent advanced source replay SHA is
`af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`,
raw physics/recovery SHA
`02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`.
Both original controlled package and witness were independently regenerated
twice and compared byte-for-byte; no generated payload committed.

## Actual preliminary Linux evidence

* **19,590** original permitted ray results exact (max clearance error 0),
  including original ordered limiting serials. **945** dynamic shelter
  broad-phase refusals. Original source coverage includes actual limiting
  slabs/rotated rails, all four shaped column types and profiled rocks.
  All **1,641** original periodic triangular height queries exact.
* **662** controlled actual source camera queries over the full wrapped
  world, **6** actual eye-terrain floor clamps and **23,956** exact selected
  terrain instances. Maximum camera numeric difference 6.821e-13.
  Controlled camera locations are not claims of native playable coverage.
* Actual native advanced physics independently replayed from raw source
  commands (no state injection): **9,686** ticks, **13** real Recover
  transitions, **4** actual unsupported physical advances refused. Actual
  accepted display projection compared to **3,080** original camera
  observations, **275** same-tick successive displays, **378** west rows,
  **2** actual source occlusions, **88,955** exact original selected terrain
  instance rows. Maximum matrix error 2.36014e-10. Original physical
  owner snapshot/wheel/traffic state unchanged by source camera reads.
* Actual same-owner duplicate, foreign pose, wrong display cadence,
  unsupported mode and late source interval cut/reopen rejected; current
  immutable frame/continuity ordering checked. Wrong or absent sealed
  world bytes and out-of-domain coordinates/rays also fail closed. Four
  separately compiled actual semantic mutants were rejected by their intended
  original-source assertions: guessed shelter state, wrong height triangle,
  immediate boom release, and omitted castle gaze.

This evidence is host CPU/source math only: no Apple SDK compilation in
this Linux environment, native Metal/lighting/presentation, physical
iPhone, measured FPS, new playable road, or unrestricted City runtime.
