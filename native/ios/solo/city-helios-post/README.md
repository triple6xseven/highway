# Original Helios pool post wall/contact qualification

Source only, no current 38-owner archive, Stage, renderer, application,
network/physical device, or live route-permission changes.

## Source and actual blockers

The original source pin is 9c9b6057e748332cb172de3b7a96a4158debb9c6,
src tree b6ee798ba74c022ec92094864d083bbe56fb7cd1. The source fixture
executes original Node24.24 City walls, blocks, floorAt and builds an
observational copy of exactly pinned source walls.js only to record
strike arguments. Every direct probe also runs the unmodified original
wall function on an independent identical state and must match its
complete body/history. The full-collision store/projection remains the
authenticated source record owner, not a second archive.

| Original owner | Actual statics | Special floor / remaining live gap |
|---|---|---|
| 152 | tower379 and pool3 posts1257–1261 | Generic pool3 floor exact; pool3/4 wall/rim-flight scope not the prior 0/1 scope |
| 153 | tower380 and pool2 posts1252–1256 | **Sunrise ramp4**, authored quadratic level/grade and stop/flight behavior, still refused |
| 172 | towers429–432 and pool4 posts1262–1266 | Same pool4 live guard, road and traffic/scene/recover ownership still need qualification |

All 25 original posts in pool0–4 are retained with exact IDs 1242–1266.
Original mast is a sceneProp box w=d=.79 at y=.24/top4.54; four cardinal
lamps are w=d=.37 at y=.36/top2.76. These are the authored **collision**
shapes; do not make a cylinder from a rendered mesh, expand the mast into
a pool, or invent an enclosing wall. All source post flags, geometry,
owner and pool identity must match. Existing tower response remains
separate. Original insideSolid with propPlacement=true skips heliosPost:
do not change breakable street IDs or placements.

## Geometry and pressure, not a fake wall strike

CityHeliosPostContact is a pure projection from a verified full tile and
its exact stable source serial, retaining the already-existing static DTO.
Its narrow query uses stock ZXC shape, pinned Node24 trig, four SAT axes,
rounded rectangular closest-point check in actual source iteration order.
A shallow SAT-positive diagonal gap beyond the .135m corner radius is
**not** a contact. For an actual rounded corner, original pressure-arm
pin is preserved (low=high=rounded.arm), instead of reusing face SAT
normal/pressure. Both ordinary face and true rounded query supply real
bottom/top, projected XZ and forward/right pressure coordinates. Source
insideSolid and top decision use strict vertical and respective exclusive/
inclusive horizontal boundaries.

This is not a second response solver. tests/prepare-probe.py copies the
SHA-locked old CityGroundedWallResponse and adds a **private host probe**
to feed the verified post pressure into the existing `apply` impulse
math, while original trip/endwise unsupported gates are left intact.
Old non-post face path retains the same equations. The host probe owns
no live lease or vehicle commit. Source-supported tipped cases still
refuse, not silently clamp or discard their impulse.

Result on Swift 6.2.3 Linux -O, real packed full store:
- 25 exact authored posts, 12,775 genuine original walls probes
  (7,250 faces, 300 rounded contacts, 5,225 no contacts including
  **300** deliberate SAT-positive separated negative corners).
- Actual existing response kernel with candidate pressure accepts
  5,679 non-tip contacts, including 2,450 projection-only contacts; all
  **1,871** actual source tipping cases remain explicitly refused.
- 6,000 original occupancy/propPlacement direct probes; 4,800 entire
  original full-tile occupancy checks and 1,600 full source floor
  height/gradient/identity checks (owner153 excluded from full-floor/
  projection because it still has real Sunrise floor ramp). 78 actual
  selected post-top cases checked.
- **316,834 numerical comparisons; max geometry and response residual
  exactly zero**. No iOS SDK or live device performance claim.

## Live seam still requires integrator

Authenticate source post in current full-tile owner; keep exact
wallCandidateIDs broadphase and original contacted-collider iteration
order. Query returns source Pressure; use it for the same current wall
body in existing CityGroundedWallResponseKernel. Refactor the existing
`apply` tail's shared impulse into a private function accepting the
verified nx/nz/depth/forward/right/pressureLow/pressureHigh; do not add
another per-tick wall owner or duplicate the original impulse. Bind the
new pressure to actual current lease/source serial and compare prior
contact query positions. The test-only hook bypasses no real game gate.

Keep atomic later-wall, floor, vertical/underside, tip, cross-tile and
geometry checks. Pool3/4 are not the previously admitted pool0/1
ground support/rim-flight scopes; qualify actual selected owner and
index before using them. A true source rounded/tip hit must not be
treated as a clear road. Source exact post projection may be complete
for these component cases, while physical vehicle dynamics (flight,
tip/end recovery, multiple walls, selected support) and camera boom
near these new geometry records still require separate qualification.
153 also has the **real** Sunrise ramp, which no archive whitelist
may make invisible.

## Reproduce

```sh
bash tests/verify-host.sh /path/to/Build51Graph /path/to/pinnedOwnerRepo \
  /path/to/cookedFullCollision /path/to/fullHeightSource \
  /path/to/prior38.json /path/to/CityFullCollisionStore.swift \
  /path/to/CityCollisionSourceProjection.swift /new/private/work
```

Source-only JS route captures also execute actual untouched City.step
from Orbital with steering/throttle commands, no injected pose:
East first enters 172 at tick672, 123.533m, no pool/wall/flight.
North first enters 153 at tick531, 127.084m, no pool/wall/flight before
that point. Neither JS route alone is a native-admission receipt.

Generated source oracle/archive binaries are local test artifacts,
not release assets. No changes to original graph, packs or source files.

## CI staging inputs

Same authenticated artifacts as the existing full-collision and Stage
qualification:
- city-full-source-input run **53016917648**, root height.bin, height.json,
  bends.bin, collision-source.json; download to $RUNNER_TEMP/full-source.
- city-expanded-admission-source-assets run **52888624109**; download to
  $RUNNER_TEMP/scene-assets. prior38 = damage38.json. Existing registry.json
  and owner traffic-only-elevation.bin have exact hashes
  913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5 and
  b816980b3d43822ad0bc77ea602dee51ec4dfba28c20e7c28e08018c70eaf3b9
  (used only by separate East route witness, not component).

Prepare exact Build51 graph via existing product-garage-entry/prepare.sh
and map/damage/playability/expanded/ city-budget-product overlays
(316 Swift files graph SHA 379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408).
Use Node 24.24.0 and host Swift. Regenerate cooked full collision with
existing exporter, no second artifact required:

```sh
b=native/ios/solo
python3 -B "$b/city-full-collision-store/export.py" \
 "$RUNNER_TEMP/full-source/collision-source.json" \
 "$RUNNER_TEMP/scene-assets/damage38.json" "$RUNNER_TEMP/cooked"
bash "$b/city-helios-post/tests/verify-host.sh" \
 "$RUNNER_TEMP/build51" "$RUNNER_TEMP/owner" "$RUNNER_TEMP/cooked" \
 "$RUNNER_TEMP/full-source" "$RUNNER_TEMP/scene-assets/damage38.json" \
 "$b/city-full-collision-store/CityFullCollisionStore.swift" \
 "$b/city-collision-projection/CityCollisionSourceProjection.swift" \
 "$RUNNER_TEMP/helios-post-work"
```

Source lock rejects changed input; terminal HELIOS_POST_HOST_PASS is
component evidence only (liveAdmission=false); no need to rerun unrelated
renderer CI. Keep logs, not generated 12k-row oracle or binaries.
