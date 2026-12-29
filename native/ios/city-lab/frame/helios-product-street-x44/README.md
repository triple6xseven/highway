# X44 — original expanded street visual scope, current Helios stage

Base public `ec5add3f573fa263bf6162bc2562c1ef4ee79b00`. Original City
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. X44 is an
additive visual qualification in an authenticated, disposable stage graph.
No existing app, physics, X30/X41/X42/X43 renderer, asset registration,
package, permission or player/traffic tile scope is changed. Full product
presentation remains explicitly refused.

## Original street placements, not extra collision ownership

The old X27/X30 street catalogue intentionally authenticates 140 props and
40 glow points and restricts the visual owner to four source tiles. That
is not the original complete visual district list. It cannot authorize
the X41 expanded City poses and must not silently return an empty scene,
reuse the old 40 bulbs or apply a 13-tile physical mask to visuals.

`capture.mjs` authenticates original pinned source/Three and invokes
**actual** original `makeStreetProps` and its original draw callback.
One disposable read-only instrumentation addition exposes the original
instance IDs, actual Float32 instanceMatrix/instanceColor/event buffers,
district AABBs and original point geometry/index. There is no substitute
geometry, physics edit, replacement selector, new shader or synthesized
street art. The immutable full visual index contains:

- All 324 original districts, exact source drawable membership/order and
  original expanded AABBs (including original non-drawable site centers
  used by their AABBs). Of 11,310 original street-plan site IDs, 9,807
  are genuine drawable placements (18 authored kinds + farLamp LOD).
- Exact Double origin X/Y/Z and signal delay, source RGB palette,
  precomputed original Float32 static matrix columns (original rotation,
  rise, gradient metadata), exact source height/radius per kind.
  No collision shapes/forces/terrain or player admission.
- All 2,497 original initial bulb points, ordered by global original site
  ID. Exact original Float32 xyz/extent and normalized RGB8 tint. Exact
  full original street Points bounding sphere center
  (-0.01300048828125,30.118191719055176,0.00048828125), radius
  1495.1732046869456, as already qualified by X33.
- One runtime binary 705,752 bytes, SHA-256
  `e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960`,
  plus 985-byte manifest SHA-256
  `5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7`.
  LE header 32, 324×56-byte district records, 9,807×64-byte props,
  2,497×24-byte glow records. Payload gzip -9 equivalent 222,778 bytes.
  Only these two new resources would be needed for later activation.
  Existing 19 original meshes, source material and original complete
  advert atlas are reused unchanged: **zero duplicated new mesh/texture
  resource bytes**. Source proof is NOT a shipping asset.

Native reader copies immutable source bytes, checks exact manifest/payload
digests, validates dimensions, ids/membership, kind, palette, signs,
finite placement words, source sphere and all ranges. It retains one
sealed byte buffer, compact district table and bounded candidate and
glow index arrays. Per-frame iteration reads only candidate districts'
source records. Source original 120m toroidal row-major enumeration,
AABB and exact sphere, range, farLamp LOD, capacity, near-car fade and
actual traffic-lamp signal clock are retained. The source glow window's
final per-light predicate is exact; a bounded full 2,497-point scan only
on cell/reach rebuild is an analytically equivalent omission of the
source's conservative packet coarse check. No whole-world per-frame
GPU upload. Source IDs remain visual-only and no static source row
becomes a physical collision candidate.

## Genuine moving source views

Same X41 actual source replay 1,202 views and actual physical/pose/camera
receipt (X38 1,200 real ticks, two routes). Original stock Eco, reduced
motion, no street hit history, source reach 305.76, 896×414. Source
capture calls original Street draw using already-qualified genuine X41
source state, camera/frustum, source time and actual traffic clock.
Exact existing X41 visible population order/count comparison remains.
Record actual original ordered batch IDs and SHA-256 of each complete
96-byte/row source ABI: 16 matrix words, 3 instanceColor words + 0 pad,
4 event words. Record actual original glow trim indices mapped to source
site IDs. No oracle matrix supplied to the native selector.

- 30,699 ordered opaque rows, 145 distinct IDs, 16 selected mesh families.
- 112,988 ordered original glow IDs, 164 distinct; maximum 100/frame.
- 1,202 per-frame exact recorded draw counts versus existing X41 source.
- Five independent translated/torus source controls through real original
  draw including ±2160, different districts. These are comparison-only,
  not alternate Stage authority or player admission.
- Source proof JSON 2,153,173 raw bytes, SHA
  `628eb7e70e788089abe100fd8bfc267983bab2d16fe0306ca80730b4f5b91888`.
  gzip 284,326 bytes. Two real source captures byte-identical.
- Independent Python diagnostic over pack/source drawing math: zero
  opaque row/batch/word-digest discrepancies on all 1,202 actual views.
  This by itself is not native execution.

## Same current source-frame ownership and shared Metal compatibility

`verify.py` authenticates the exact X41/X43 verifiers and their original
X38 49-file Swift graph. Existing X43 disposable read-only X41 accessor
is preserved. A new disposable X41 receipt field retains that actual
owner's **already calculated material vectors**; no second clock, camera,
expected pose injection, material input or physical tick. X44 observes
the actual accepted X43 glow receipt **before its pass consumption** and
uses the exact same X41 current frame identity and source continuity.
Both receipts must still be current. New current receipt is bound to
both owners, exact stage presentation, source order, authenticated
visual resource object and source material ABI. Missing/wrong receipts,
stale/duplicate presentation, reordered or unavailable geometry,
unsupported actual material and ALL street contact history are refused.
No alternate dynamic fragments, extinction or regrowth behavior is
invented. Current routes prove zero hit history, not future contacts.

The scoped X30 shader uniform lane contains 17 float4s, from exact
current original camera and X41 actual material/clock (dry reduced
source). The old typed expanded material gate remains refused: this
subset test does not authorize full material/appearance or product.

`CityX44StreetMetal` uses the existing X30 MSL, old immutable geometry
and advert texture, no new game shader. One resource allocation;
6 float4 (96B) per opaque row in <=42-row constant copies (4032B),
one <=128-point/32-byte glow constant buffer (4096B max), exact
original indexed geometry offsets/capacities. No per-frame mutable
Metal buffer or new physical resource. Current exact scope selects
<=100 points; any future count >128 refuses rather than splitting
or hiding source glow. Target/receipt/resource identity preflight
before opening shared encoder. `prepareGlowNeighbor` binds the actual
street glow to the existing X43 same receipt and source transparent
transaction (all three relative orders), no new encoder or command/
present/timer authority. The opaque prefix in full product must still
be integrated with every other actual source group. Source visual
street admission does NOT clear broader X41 blocker automatically.

On actual Metal Apple host this stronger disposable verification
replaces only the existing X43 sample tests at actual source trace
helios134 ticks 0/257/261 with **actual original X30 street mesh and
glow + X42 building glow** in one shared encoder and genuine source
relative ordering. Only the optics neighbor and depth-control draw
remain synthetic test probes. Common target left half depth0 must
remain black, right half contains actual visible original layer work.
Original X43 standalone verifier remains unchanged and is independent.
No original optics/full city raster claim. Apple run not yet verified.

## Reproduce

```sh
D=native/ios/city-lab/frame/helios-product-street-x44
HIGHWAY_NODE_MODULES=/path/to/node_modules node "$D/capture.mjs" --check
SWIFTC=/path/to/swiftc python3 "$D/verify.py" \
  /path/to/x38-oracle.json /path/to/traffic-registry.json \
  /path/to/CityComposedVisualAssetsV1 \
  /path/to/CityAdvancedChaseObstacles.json /path/to/terrain-west.json
```

Source capture exact Node24.24/V8 13.6.233.17-node.66/Linux x64. The
existing X41 physical/visual witness and original X42/X43 owner tests
retain their source pins. Actual Apple GPU, full product material and
appearance, traffic/contact authority, original skyrail/relic/pine and
all other layers, and actual physical iPhone performance remain
separate. No IPA, deployment or stable download changed.

## Measured native host result

Actual Linux Swift 6.4.4 `-Onone`, exact original X38/X41/X43 graph:
1,200/1,200 physical commits and 1,202/1,202 Stage visual/glow receipts.
All 30,699 ordered original street rows and **every 96-byte instance
matrix/tint/event digest** match actual Three, all 112,988 glow IDs match.
All 30,699 selected original opaque rows are outside the legacy four
visual owners. Exact 79,653/81,736 Float32 shader uniform words,
maximum absolute residual 9.7144515e-17. Eight glow trim rebuilds and
four district cell rebuilds over 1,202 actual frames. Five original
translated torus controls and 2,412 X44 refusals (tampered/missing pack,
missing model, foreign owner, duplicate and stale current receipts).
X43 9,662 negatives and all three relative orders remain exact. The X41
1,202/1,202 full product-frame gates still refuse. Real Apple-only
shared pass prepared but not yet Apple compiled or executed.
