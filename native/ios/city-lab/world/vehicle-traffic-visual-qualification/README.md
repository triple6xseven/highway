# Original moving City traffic visual data authority (X27, source-only)

Independent additive candidate from exact sealed composed baseline
`c0e0f2b9b9f43637adb8967124d50e6443b9ed00`, tree
`e4abdfab5769f712edafe38893791247683e4bef`. Only this new directory is
owned here. The exact existing 32 production Swift physics source files
and all existing X25/X26 tests remain byte-identical. Nothing links to
the actual stage/app/Metal renderer, changes the live practice project,
adds mesh assets, authorizes shipping or claims visible graphical City.

## Original source contract, not invented NPC simulation

Pinned original `9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, original actual files
`city/traffic-view.js`, `city/traffic.js`, `city/signals.js`,
`traffic-road-pose.js`, `city/atlas.js` and `city/parked.js`/`meet-view.js`.
The existing native `CityTrafficRegistry` is already source-authenticated
and holds the stable 288 moving timetable identities plus 63 parked
identities. The actual `CityVehicleSession` owns the current committed
traffic clock, hide/cooldown and burst history. A visual view must not
restart or separately simulate this clock/physics, substitute the old
contact window, invent NPCs, or read a stale pre-Recover snapshot.

The original moving view has its OWN conservative `TrafficWindow`,
visits source corridor/lane/ID order at `min(reach*.84, eco?170:267)`
with the player's nearest toroidal position; `TrafficContactWindow` is
only 16 m. A fresh bounded direct visit in exact source order yields
current analytic candidates, not stale cached poses. Skip a moving car
when `clock < hiddenUntil[id]` before any terrain/camera query. Moving
source paint index is sedan `id%4`, truck `4+id%2`; brake shader bit is
`abs(laneSpeed)<.94*abs(cruiseSpeed)`. Heading uses immutable lane
cruise direction, NOT live speed (queued zero-speed cars preserve their
actual direction). Actual source moving visual wheels are baked static
body geometry boxes (sedan two axle stations per side; truck three),
not spin, steering, separate tyre contact or suspension channels. Do
not add a fictitious wheel angle or spin to match a non-existent source.

The original source sphere culling is center elevation +1, radius 2.6
(sedan) or 6 (truck). For a visible candidate, fit source height at the
four precise axle corners: halfwidth `(truck?2.45:1.92)*.47`, front
`(truck?-3.72:-1.28)*dir`, rear `(truck?4.01:1.29)*dir`, `dir=-forwardZ`.
Actual `axleHeights` uses original wrapped triangle interpolation,
matching admitted native source `baseHeight` at these four coordinates.
Actual `trafficRoadPose` slopes both pitch and crossfall from the
axles, source matrix root y is `(a+b)*.5-gz*front`. Use its operation
order and column-major Float32 values exactly. The source instance
matrix's word3 (palette) and word7 (brake) are shader metadata, **not an
ordinary affine/homogeneous matrix**. The future renderer must honor
this source layout or use clean geometric transform + these separate
metadata fields. Do not pass the encoded matrix as a general transform.

The original caps 28 cars per paint after sphere culling, compacts
rows by model, not stable fleet ID. Where a preceding car's center
height is unadmitted we cannot know its actual sphere visibility, so
source paint occupancy may be uncertain. The candidate tracks safe
lower/upper occupancy counts and refuses to fabricate exact capped
visibility when these disagree. No compacted instance index is exposed
as stable ID. This real source corpus does **not** hit paint cap28;
that branch/uncertainty requires separate source/renderer qualification
before claiming complete arbitrary-range batch behavior.

Parked `meet-view.js` is another original visual owner with separately
baked silhouettes/colors, slot range, source stationary orientation
and stable parked IDs. The current native registry does not retain
its required paint/color field. Here we qualify only its exact
`parkedHidden` IDs from the SAME current traffic history, not parked
mesh/render rows. Moving and parked explosion IDs share the original
namespace (parked IDs offset by fleet.count). Source actual chip
visibility consumes current ordered bursts with age 0...1.25, hides
when quiet, gives 5 chips per eligible burst in Eco or 10 otherwise.
Here qualify only identities, age/nearest periodic anchor and actual
chip count, not the separate particle rotation/scale/mesh/material.
Nearest-motion-vector render candidates and actual source shader
lighting/palette/material/GPU submissions also remain separate work.

## Existing physical owner, separate visual height authority

`CityTrafficVisualAuthority` is a bounded read-only source-data adapter,
not a second City, collision, renderer or clock owner. It reads the
actual live X24 `CityVehicleSession` and its immutable physical lease on
the main actor; requires the actual qualified traffic history and
Recover warp identity. It takes the existing separate verified visual
cache/window lease, fixed four original visual tile IDs
`[170,171,188,189]` (tests use independently decoded exact legacy source
archive). Each data capture uses only the actual committed player,
clock/history and that live visual height window, the supplied current
camera query and explicit outer generation. It does NOT borrow the
six-tile physics archive or current western active physics window to
pretend additional visual resources exist. Actual admitted visual
terrain comes from the same existing bounded `CityTileCache` and
`CityTileWindow.baseHeight` APIs; no fake elevation, flat plane, stale
height or geometry substitution.

The `frame` includes immutable source stable rows in actual order,
explicit dispositions, original 16 Float32 instance words for a qualified
pose, and separate logical parked hiding and eligible burst readouts.
No external window or mutable simulation owner is retained by a frame.
Maximum moving candidate rows is 288, parked hidden IDs 63, bursts 6;
no per-frame procedural fleet, network, GPU allocation or contact cache
mutation. The current straight bounded visit is not a measured mobile
CPU/GPU speedup. Direct source equality of this bounded visit vs the
original cached source TrafficWindow was checked across actual views.

* Hidden: exact current source ledger, no terrain/frustum/pose work.
* Missing center: actual center tile not in the visual window; cannot
  qualify the original sphere/frustum decision. Mark unavailable, not
  invisible even if original globally loaded source would cull it.
* Frustum culled: exact actual admitted center height/camera sphere.
* Missing axles: source center is admitted and source sphere visible,
  but actual required axle samples are outside current visual data.
  Mark unavailable by precise missing IDs; no source draw silently
  dropped or fake matrix created.
* Paint capped/uncertain: conservative source occupancy accounting.
* Pose: exact current source transform candidate for all admitted
  samples, with original paint/brake and model metadata.

`completeSourceCandidates` is a completeness statement about these
logical moving-source rows, **NOT permission to submit even a complete
frame**. It must not be used to replace actual material/asset/camera/
geometry authorization. An incomplete frame may be inspected for future
qualification; it is not an alternate lower-quality graphical game.

### Lifecycle/authority contract

The existing stage has separate actual run/view/material/resource
generations. The new data adapter has an explicit generation token
for that outer owner to begin/invalidate. `matchesCurrentSource` checks
same adapter identity, caller's actual current generation and camera
query, current actual native tick/clock/warp/player anchor and accepted
visual window revision. It is not a latest drawable/presentation
receipt. The outer stage must invalidate on pause/resume, rebind,
resource/view retirement and successful Recover; public session
snapshot cannot reveal a pause followed by resume at identical tick.
No hidden stage epoch is invented and no caller-supplied snapshot,
traffic ledger, warp or destination is an authority API. The physical
owner is referenced weakly and its live history validated on each
capture; retirement/foreign identity cannot revive it.

Actual successful same-clock Recover is a particularly important
counterexample. The original source Orbital action at tick0 has
identical x=0,z=127,time=0 before/after, yet warp goes 0→1. An old NPC
visual data frame must be stale even with identical camera, clock,
tile IDs and body center. The real west-return and truck-patch
Recover also change warp at constant clock; hide/burst history remains
owned by the same native session, not a second timetable. Stage has
to revoke old generation independently before publishing a new view.

## Actual pinned source observation and proof

Linux x86_64 Node24.24/V8 `13.6.233.17-node.66`. The generator extracts
only actual pinned original JS/JSON Git objects (no original source
edits), uses the original project's already installed Three dependency
version 0.187.0 (REVISION 187, checked against pinned package-lock),
and runs the actual `makeCityTraffic` CPU `InstancedMesh.setMatrixAt`
writes. A transparent observer of the actual original TrafficWindow
callback associates each real written source row with its stable
original fleet ID; genuine Three `OrthographicCamera`/`Frustum`
queries observe real source sphere decisions, not a simulated GPU
or modified rendering algorithm. Source primary and independently
run witness City steps receive the same raw commands; actual traffic
ledger, contact cache and history verified unchanged by visual observation.
The controlled CPU cameras are not the actual app chase camera. Native
feedback receives only the raw commands and its own actual current
recovery selection, never source expected body/traffic state; controlled
camera query planes are external fixture inputs, not physics state.

Four actual original source traces, raw commands replayed by exact
native stock local X24 owner; separate live physical hysteresis and
fixed visual four-tile cache: west-return (1,500 ticks, Recover307),
truck-patch (585 ticks, Recover285), parked-hit (200 ticks), actual
same-position Orbital warp (30 ticks, Recover0). Actual source view
samples at regular and real hidden/burst/recovery transition ticks;
three original CPU view profiles per sample (wide, close quiet,
tight Eco), source actual `range` and `frustum` tests. 177 source views
out of 59 captured frames. The source visual-query witness is not fed
into native simulation other than ordinary external camera planes.

Concrete actual source geometry boundaries:

| source moving ID/tick | actual center | actual missing axle IDs |
| --- | --- | --- |
| sedan198 / tick420 in two independent traces | (-117.2,239.54881570180362), tile188 | 206 |
| sedan180 / parked-hit tick136 | (-117.2,1.1785840753400407), tile170 | 152 |

All are actually drawn by the full original CPU source with known
global terrain. Native local visual scope MUST mark these as unavailable
even though center is supported, not approximate edge height. Actual
truck209 becomes hidden at west-return tick258 with hideUntil
9.149999999999995; actual expiry first observed at tick1098/time
9.150000000000121. Current native source ledger correctly re-admits
that logical original ID, regardless of unavailable visual height.

Actual optimized Swift 6.1.3 Linux result:

* **2,315** independent raw City ticks, 177 actual original Three CPU
  views, **3,757** exact stable ordered source moving candidate IDs;
  281 actual source available transforms with **4,496 exactly matching
  Float32 matrix words**, including spare-w metadata and signed zero.
  24,023 additional numeric comparisons all exactly equal, max 0.
* 87 hidden moving rows; 3,208 missing visual-center rows; 3 real
  missing-axle source rows; 2,397 actual original source draws require
  unavailable visual heights. 178 exactly qualified source frustum
  culls (all-source observed culls total 992, others unavailable local
  heights). 37 complete logical views, 17 nonempty, exact actual
  model-batch stable ID order compared in complete views. No real
  source paint cap hit in this corpus.
* Actual 16 expired-hide samples; 198 stopped rows (source queue
  direction retained), 594 brake rows, 884 truck/2,873 sedan logical
  rows. Exact 9 parked-hide views, 32 actual burst-eligible views,
  **240** source actual chip instance count (not chip matrix proof).
* Three actual same-clock Recover actions including the true same-
  position/time warp, all 2,315 previous-tick readout freshness checks,
  14 exact typed lifecycle/invalid refusals, foreign visual lease/
  generation/owner, wrong camera query, stage invalidation on pause,
  physical retirement and visual replacement/restoration stale windows.
  Read-only captures preserve exact native committed snapshot, current
  physical tile IDs, actual wheel owner and actual traffic history.

The actual Swift 6.1.3 optimized test compiler encountered a SIL
ownership verifier crash after the extra current-camera query check was
added to the large test function. Resolved by extracting a tiny
`@inline(never)` test-only current-source check helper; the runtime
source adapter is unchanged, actual optimized gate green. No weakened
optimization/tolerance or substituted compiler is used.

## Reproduction and next actual gate

From the reviewed checkout at repository root; the project's installed
exact original Three package (e.g. original lock's `node_modules/three`)
must be available. No additional dependency or protected media fetch.
The producer checks actual named Linux x64 Node/V8, original pinned
source tree, pinned Three version/lock metadata and actual imported
Three REVISION. It does not install packages or claim validation of an
unavailable tarball's integrity. Source oracle SHA-256
`773931764b865f2c9b92255ba76a8f6b9ccf7872a9829f5bfa637c8416b18736`,
2,309,799 bytes. Producer rerun checks exact size/hash, no generated
payload in source commit. The three source resource inputs are exact
already authenticated X25 legacy/west/traffic registry artifacts.

```sh
q=native/ios/city-lab/world/vehicle-traffic-visual-qualification
python3 "$q/verify-visual.py" prepare /tmp/fresh-visual-oracle.json /path/to/node_modules/three
python3 "$q/verify-visual.py" host-linux \
  /path/to/terrain-legacy.json /path/to/terrain-west.json /path/to/traffic-registry.json /tmp/fresh-visual-oracle.json
python3 "$q/verify-visual.py" mutants \
  /path/to/terrain-legacy.json /path/to/terrain-west.json /path/to/traffic-registry.json /tmp/fresh-visual-oracle.json
```

The same sealed original source inputs and exact 32 compiled production
source manifest can be passed independently to actual Darwin Apple Swift
with `host-apple`; this is a source-side host qualification only, no
actual GPU or iOS runtime approval. Existing X25 true Intel Apple/SDK
gate is prerequisite; it does not automatically qualify these new
visual data paths on ARM64. Do not activate advanced graphics yet.

Next minimum actual rendering gate: authenticate additional visual
terrain tiles/axle sample coverage (152,206 are genuine discriminating
examples; 2,397 actual source draws unavailable in this limited corpus),
port actual source independently owned sedan/truck mesh/material/palette
and exact instance shader metadata, parked source display color/slot/
mesh authority and burst chip transforms; feed actual stage-approved
camera/view and current physical source receipt, then actual Apple
CPU/Metal and real app/device gates. No substitution of physical terrain
for missing visual resources, no stale redraw/camera/appearance claims.

The sealed producer independently regenerated byte-identical actual
original oracle output after adding the observer non-mutation assertion.
The final exact optimized wrapper repeated all source counts above.
Six independently compiled semantic source-adapter mutants are red:

* Ignore hide: actual west-return tick258 truck209 source hide before
  terrain/frustum fails.
* Flatten source pitch: actual initial wide source sedan180 matrix
  Float32 word0 differs (not a synthetic flat-road counterexample).
* Treat missing axles as culled: actual tick420 sedan198 source draw
  with missing admitted axle terrain fails.
* Ignore same-clock warp: actual same-position Orbital Recover0 admits
  old source-view identity and fails freshness.
* Ignore current query: actual wrong current camera query marked current.
* Ignore accepted visual revision: actual replaced/restored identical
  visual IDs resurrect stale source-view identity.

All compiled with the same optimized genuine Swift compiler and failed
the actual native/source assertion, not a compiler or fake test result.
A same-size one-bit-corrupted oracle was refused by the fixed input
SHA before compilation. The actual `host-apple` action refused this
Linux host before any substituted compiler. Neither result is a Mac,
handset or GPU qualification.
