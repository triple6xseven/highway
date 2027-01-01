# Owner 115 · stock street route, Stage-ready source lane only

No product/default/menu/IPA activation. This directory extends the
independently qualified 39-owner host scope, NOT the previous live 38.
Old archive bytes remain untouched. Candidate scope and generated
payload use the existing city-next-owner-115 qualification unchanged.

## Why neighbors 114 and 116 are still unavailable

Direct original Node source probes (not inferred from visual bounds):

- Owner114, original rock serial272, tapered octagonal profile
  ratio 0.9443162606004624, base 14.076971686893705, middle
  11.06047775398791, crown 7.7926093266733005, split .84.
  At centre, source floor is rock top 19.369619656246993 m.
  At the simultaneously x=.49*w/z=.49*d point INSIDE the rectangular
  enclosing AABB, original `rockTopContains` is false, source floor
  **terrain 12.12192021002294 m**, not rock. Original centered wall
  contact depth 14.823184679842349 m, source wall occupancy touches
  12 cells beyond a generic box bound. A box replacement is provably
  incorrect for both support and wall response.
- Owner116, original rock273, source `rockProfile` is **null**.
  Source floor may choose its top 15.109843706300968 m, but the
  original wall branch for rocks always continues past the generic
  wall solver even when the profile is null. It must not invent a
  boxed wall hit. 28 source broadphase cells extend beyond the generic
  box. Other original records: columns 699/700, districtFixture
  reef-lock parts 1274–1276. Those shape IDs, their exact fields and
  response semantics are unqualified by the current 39 scope.

Both excluded. Further geometry work requires original rock crown/
body-band/narrow contact and original response (including no-profile
case) and new fixture/column responses; no shape is flattened or
dropped to permit a route.

## Real roadway through shared seam

Original untouched City JS initialized once normally at stock ZXC Sport
clear travel point (-199,-229, π/3), in admitted old133. Then 1,695 fixed
ticks with ONLY Stage-representable pedals (0/.4), no steering input,
no pose writes/teleports, no air/ridge/manual height. Road seam is the
actual source east/west street centered at z=-240. Both crossings
have original streetDistance<0.2 m; 1,532/1,695 source ticks are within
8 m of a source street. Owners 133 → 115 at tick466 → 133 at1440.
872 ticks normal service-brake Reverse. X ranges -199..-166.2272,
both new side-neighbor ±9 m samples remain outside 114/116.
Zero actual moving/parked source candidate contacts or counted wall
hits in this trace. These are qualifications for this bounded route,
not the full extent of 115.

After the continuous return, the untouched original `recoveryPoint()`
chooses cached genuine source road point inside 115:
x -172.28834616422307, z -243.20546433443948,
heading 1.0951930315256866, original station 30.256805667271546.
Explicit stock Recover after route is a separate transaction, not used
to traverse the seam.

## Visual ownership

Actual packaged original visual street data `StreetPlacements.native.bin`
was opened from the authenticated Build49 asset package. Its manifest
and payload match their original source hashes. Owner115 visual range
first3575/count23 matches all 23 owned source collision IDs, Float64
positions and the Float32 s/c orientation values. New visual props
already have source data; do not generate replacements.

The host overlay adds a named private road qualification start in the
actual CityPracticeStage and permits only existing proved exact scope39.
It keeps the actual lease, real arrow input reducer, current physical
session, existing CityHeliosAdmission, original traffic/recover gates,
and actual source packet ownership. Host-only Asterion scene admission
adds 115; existing full source palette/terrain/facade/street/palm/
skyline/parked & decor data remain unchanged. No new palm IDs.
The host path only runs with physicalQualificationOnly and explicitly
requires presentationAvailable=false. It cannot grant a drawable permit
or fabricate a display; no app or product world selector modified.

## Reproduce

`verify-host.sh <Build51-graph> <pinned-owner-repository> <Ashley-repo>
<sealed-old38.json> <full-height-source-dir> <physical-assets-directory>
<authenticated-app-resource-root> <city-next-owner-115-qualification-dir>`

The runner verifies original source tree and previous pinned graph,
executes the original rock counterexamples and exact digital route,
checks actual original 115 visibility inventory, regenerates authenticated
scope39 data, compiles isolated actual Stage source and runs host proof.
No generated route JSON, copied Swift graph or executable should be
committed to shipping assets. Apple SDK/Metal/drawable/user-device
qualification and product selector remain separate.

## Actual native Stage result · PASS

Actual Linux Swift, 191 source units, host physical qualification (not
a mocked Step). Real authenticated Build49 composed visual, full district
street placements, facade supplements, parked/traffic/palm/skyline/
landmark/glow package bytes; their own pinned loaders validate content.

- Old38: **125 committed ticks**, refusal on 126, atomic unchanged
  committed snapshot and revoked actual touch lease. No owner115 visit.
- Candidate39: **1,695/1,695 committed ticks**, exact original source
  position/altitude/velocity/azimuth/yaw/mileage (max residual 0) and
  gear, reverse, support, owner, street/traffic history decisions.
  Road entry 466, genuine reverse return 1440, 1,532 street ticks.
  Physically active 2 owners at peak (capacity4), one warm window
  change; no 114/116 owner halo exposed.
- 32 actual CPU source scene packets (same Stage epoch/physical owner)
  and 1,664 no-draw intervals consuming the exact actual camera/source
  path, not generated display receipts. Actual street selector chose
  eight original 115 prop IDs (1906,1907,1908,1909,5840,5841,9294,9295),
  with genuine terrain/facades, parked/traffic/decor owners.
- Explicit post-drive stock Recover: exact original point in 115
  (-172.28834616422307,-243.20546433443948), same physical owner,
  tick/time/mileage 1,695 unchanged; paused/recovered, touch lease
  revoked, stale previous run rejected. No Recover during traverse.
- Retired Stage releases physical height bytes; display remains false
  throughout. No Core vehicle GPU, SDK, raster, Metal command, actual
  drawable, iPhone FPS or playable-product claim.

Representative reproduction on the independent test workspace:

```sh
SWIFTC=/tmp/hwy-swift-bin/swiftc verify-host.sh \
  /tmp/hwy-swap/build51-candidate /tmp/hwy-swap/owner \
  /tmp/highway-ashley /tmp/hwy-next/damage38.json \
  /tmp/hwy-next/full-source-v3 \
  /tmp/hwy-city-route-limit/assets/CityHeliosPhysicalAssetsX44 \
  /tmp/hwy-build49/ipa/Payload/HighwayNative.app \
  /tmp/highway-ashley/native/ios/solo/city-next-owner-115
```

This qualifies an actual road route and recovery/source frame for 115.
The next product step is an explicitly selected new package/source
domain with separate current-build CI, real Apple source frame/Metal
readback, actual drawable/input release, and physical iPhone test.
Do not globally widen the existing production region or allow 114/116
as a UI change.
