# Native City v1: actual floor/support and stock wall query

Isolated Foundation Swift candidate built on the exact four Helios Plaza
City tile archive parent `677a4e3c01c67cdfdf378cc9beb1abd6a0c4365e`,
tree `87ade1ec54bca5ee3b20435a988db1b67970fe15`. Uses the same
bundled web source revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
Git source tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, City v4.
Only this new `contact/` module and its tests are in this change.
It is not linked into any current Xcode target, changes no current
app/release or renderer/assets, and does not run the City vehicle.

## Real qualified contracts

`CityContactOwner` owns exactly one of the existing bounded
`CityTileCache` owners, created from the same immutable
`CityTileArchive`. A contact query must carry the current admitted owner
lease. No independently injected geometry, fallback tile, stale owner,
asset model or renderer transform can substitute for the physical
source records. Offline stock street mode only: prototype, ridge/deck
driving, online and prop-placement modes explicitly refuse.

* **Floor/support:** the actual `city/drive.js::floorAt` selector for
  source chunk IDs 170/171/188/189. Base terrain uses the real shared
  lattice and diagonal. Static slab tops use source ordering, inclusive
  footprints and height threshold, distinct from volume contact.
  Actual Helios pools 0/1 use their original twelve-sided clipped
  polygon, flat inner center, inclined basin, elevated rim, altitude
  threshold and gradients (`helios-pools.js::poolFloor`). The special
  four Orbital Descent mouth rails use their real local rotated
  footprint and source station-clamped terrain-feathered rail top,
  not their enclosing axis-aligned bounds
  (`mouth-rails.js::mouthRailContains/mouthRailTopAt`,
  `ridge-road.js::mouthHeight`).
  The slope is the actual **Orbital Descent** grade derivative
  4.821710994127848, extracted from source sampler 14, not Canyon.
  Its source double word, the independently witnessed anchor height,
  pool coefficients and rail thickness are pinned exactly.
  No painted floor ramps exist in these four owner tiles; the original
  parking and dawn dial court are outside the admitted world slice.
  Returned values are immutable support identity, height and gradient,
  not a body pose update; missing neighbour terrain refuses.
* **Volume/recovery:** actual `blocks.js::insideSolid` for current
  stock street queries, preserving strict boundaries, source candidate
  order, real local mouth rail polygon and graded bottom/top. Margin
  constrained to the original 5 m candidate apron. This is a true
  point-volume test used by recovery/contact separation; it is not
  whole-vehicle hit detection.
* **Stock body wall geometry:** one original admitted physical static
  collider (tower, sceneProp, portal, rotated mouth rail), in the source
  stock-body envelope: radius .135 m, rectangular core half-length
  2.245 m, half-width 1.005 m, height 1.35 m. Source tower trim, SAT
  axes/order, true rounded rectangle corner separation, mouth local
  frame and actual altitude overlap all retained. Output is a
  **geometric overlap witness** with source serial, normal, depth,
  bottom/top and proposed projected coordinates. No impulse is applied,
  no authoritative state is moved, no sequence of collisions is
  resolved. The original source `walls` updates pose before its
  speed/impulse branch; this test deliberately uses fixed altitude and
  zero velocity on ONE actual candidate to measure the source geometry,
  excluding underside/flight and sequential contact dynamics.

A render asset can change its facade, material, topology, or LOD without
altering these stable world/collider IDs or support behavior. The module
depends on the Foundation physical world archive, never on a visual
asset descriptor or graphics API.

## Real source gate

The JS oracle archives only the actual pinned JS/JSON source files and
executes the original functions directly. It does not reconstruct the
JS collision solver, mock a physical terrain, or obtain art/audio.
Source `floorAt` outputs actual support object identity. Actual original
`insideSolid` supplies point-volume decisions. For the stock wall
witness, the source `walls(game, previousY, [actualCollider])` is called
with no movement/air velocity, so the real source geometric correction
writes can be observed independently, including microscopic contacts.
The supplied candidate is independently constrained by actual source
`bodyWallCandidates`. All authored collider geometry comes from the
real source objects. Test pose samples are synthetic query points against
the real City; not a replay of a car driving.

Run from repository with pinned web commit fetched, Node v24.24.0 and
actual Swift 6.1.3 Linux x64 (no npm/Three/Metal/UIKit necessary):

```sh
git fetch --no-tags origin 9c9b6057e748332cb172de3b7a96a4158debb9c6
bash native/ios/city-lab/world/contact/tests/verify-city-contact.sh
```

Actual optimized Linux Swift gate on the bundled Node source:

| Scope | Genuine source probes | Result |
| --- | ---: | --- |
| Floor/support | 9,244 | 5,060 terrain; 3,041 pool; 882 solid; 261 graded mouth rail |
| Point-volume | 12,500 | 4,594 occupied, 7,906 clear |
| Single stock wall geometry | 11,488 | 3,359 source contacts; 8,129 misses; 221 rounded native contacts |
| Numeric parity | all applicable | max height 0, gradient 0, projected X/Z 0, vertical bounds 0 |

Source discriminators cover 210 false positives from a rail's enclosing
AABB, 261 true graded rail supports differing from its enclosing top,
56 nominal-circle points clipped by the actual pool polygon, and eight
true rounded stock-wall corner contacts plus eight SAT-only false
contacts. Includes actual solid boundaries, exact height thresholds,
real two-tile seams, periodic aliases, and the default Orbital spawn.
Actual owner tests cover unadmitted gradients/pools, invalid input,
four unsupported modes, stale leases, retire, cross/re-cross and
re-entry. The pure queries leave the committed world window unchanged.

The geometry witness does not verify force/impulse, correction ordering
between multiple colliders, dynamic prop knock/rebuild, curb/wheel patch
lift, full suspension/tyres/drivetrain, banked or divided route floor,
ridge transition, traffic, camera, Metal, online simulation or device
performance. No physical iPhone test or app activation. Next bounded
phase: actual curb support and vehicle motion/force integration against
these queries, then sequential source wall response and street-contact
lifecycle, extended onto the original Helios→Asterion 1.1 km route.

Discriminating temporary optimized Swift mutants (not committed) were
each checked with that exact actual source oracle and all four failed:

- Replacing the pool polygon metric with a circular `hypot` proxy:
  sample 47, floor 0.3273559815437194 instead of 0.3284392504564976 m.
- Using the rail enclosing box top: sample 1477, source rail 1336 floor
  0.8701808496700838 m instead of enclosing 1.2524277863679383 m.
- Accepting the mouth rail enclosing AABB for point-volume containment:
  sample 940, source false, mutant true at margin .94 m.
- Accepting SAT envelope without the exact rounded closest-feature
  rejection: wall sample 193, source no hit, mutant false contact
  against actual source tower 428 with false .035 m penetration.

The unmutated final optimized host gate passed every probe with the
original comparison tolerance (1e-12 support/vertical; 1e-10
projection) and observed zero max absolute error. All three native
Xcode generator `--check` modes remain unchanged; this isolated module
is not automatically compiled into an app.
