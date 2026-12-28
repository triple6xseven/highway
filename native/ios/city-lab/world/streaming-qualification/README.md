# X18: original City next-ring streaming data qualification

**Data-only host qualification, not a second driving/physics owner.**
The existing x17 native City session, four-Helios-tile archive, cache,
physics and app/renderer are unchanged. This separately verifies that the
actual source tile system can admit genuine neighbouring world data,
maintain stable collision identities and evict/re-enter bounded windows.
No alternate game mode, new collision/narrow phase, visual or production
activation is made here.

## Why the existing lane cannot cross its boundary

The existing schema1 `CityTileArchive` explicitly requires exact IDs
`[170,171,188,189]`, 38 static/159 street records, area4, the known
pools and no floor ramps. `CityTileCache.admit` also independently
requires those four `CityTileGrid.scopeIDs`; `CityTileGrid.streetDistance`
rejects owners outside that scope. This is a real data/admission contract,
not a rendering limit. The current native session remains correctly
fail-closed at an unavailable physical neighbour. The new native gate
actually loads the old fixture, then adds a genuine adjacent tile172
in its v1 wire form, keeping the original source pin/header: old reader
refuses `.invalidIdentity`, old live cache refuses `.invalidWindow`,
old street query refuses `.unavailableTile`, and old committed window
and metrics remain unchanged. No schema1 fixture or source is rewritten.

## Pinned actual source packs (schema2, data evidence only)

Original bundled City v4 revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.
The exporter actually executes `atlas.js`/`grid.js`, `blocks.js`,
`walls.js`, `street-plan.js`, `street-footprints.js`, `helios-pools.js`.
Only original JS/JSON source files are archived, no authored art/audio
or third-party media. Canonical source world 2160×2160 m periodic torus,
18×18 physical 120 m chunks, +X east, +Y up, +Z south. `blocks.js`
`chunkIndex` identifies measure-space owners; `visitSolidChunks` uses
wrapped shortest image and strict source nearby bounds. Source wall
queries use entire original ordered lists only in nonempty 7.5 m
subcells. Original street contact bins are actual 20 m corner-bin
membership, separate from a site's unique physical/placement owner.

Two explicit source-locked data packs, not one fabricated continuous map:

| Pack | Actual tile IDs | Source payload | Sealed Float32 heights | Static/street IDs |
| --- | --- | --- | --- | --- |
| `heliosRing` | 151–154, 169–172, 187–190, 205–208 | 421,901 B | 107,584 B | 95 / 620 |
| `torusSeam` | 7, 162, 179, 313 | 90,576 B | 26,896 B | 8 / 137 |

- The original four are included exactly; **12 genuinely additional
  contiguous source tiles** fill the bounded next ring, covering X in
  `[-240,240)`, Z in `[-120,360)`. Source seed, physical region and
  districtName are retained separately. The southern four actual tiles
  have physical region7 despite district label *Helios Plaza*, and
  contain actual house and additional prop types. The five original
  pools 0–4, actual Sunrise ramp4 in tile153, source walk placement
  metadata and original twilightMarket metadata are retained as real
  source records. These are explicit evidence of **additional unqualified
  floor/physical modes**, not permission to drive through them using a
  box or the old four-tile floor solver.
- `torusSeam` is two **separate** actual wrap witness pairs: 179→162
  across X `+1080/-1080` in the Little Giant Wood/Opal Garden area,
  and 313→7 across Z `+1080/-1080` at X `[-240,-120)`. The real
  east/west source edge is flat zero; the north/south source edge has
  genuine height variation 0–1.288210391998291 m and interiors up to
  17.40409278869629 / 6.956137657165527 m. It is not a painted flat test
  road. Preserved marble/canopy/house source records are **data only**;
  neither pair is enabled as a native driving or collision mode.
- Every tile carries the actual 41×41 original Float32 lattice words,
  bit-exact adjacent and real wrap seams. The original source triangle
  expression and global phase are preserved; no bilinear interpolation,
  clamping to an unavailable neighbour or invented height. Original
  source street-distance grid is witnessed in these particular packs
  (hairpin condition inactive, explicitly refused outside the scope).
  Stable derived centreline keys use modulo physical grid endpoints;
  nearest-image seam endpoints may differ by 2160 m but their wrapped
  coordinates, canonical key and 41 exact words agree.
- All physical static/street placement records are retained as the exact
  UTF-8 bytes from `JSON.stringify` of the original source objects,
  including source flags, complete mouth-rail source metadata, existing
  physical IDs and all serializable fields (not just rewritten boxes).
  Actual source pool/ramp records and extra tile placement metadata are
  retained separately as raw bytes. These **source-serialized** objects
  are not claimed to be a copy of JavaScript functions or a qualified
  new collision shape. The original source static owner/nearby/mask and
  street owner/ordered bins are structurally recomputed for the actual
  data types in these two packs; canopy stem broad-phase extent is
  preserved even though no canopy narrow phase is activated.
  In particular actual old contact-only IDs 7964/7965 retain their
  original identities and become visible as the actual owned sites of
  new tile172, while old tile171's original contact bins stay identical.
  No migration/reassignment to new visual assets.

The committed `source-lock.json` is deliberately compact rather than
checking in two duplicate large source-derived archives. In the host
qualification, Node24.24/V8 on canonical Linux regenerates exact
payloads from the pinned original source and checks the committed lock
including full archive, per-tile lattice/metadata and record-list
SHA-256 digests. Native bounded Foundation Swift independently validates
structure, exact source membership, raw geometry, special metadata,
canonical Base64 and all original shared seams, then checks the exact
locked archive size and SHA-256 before publishing an archive. Digest
constants are fixed in the reader, **not trusted from the input**.
The portable SHA-256 uses a reusable 64-word schedule (FIPS 180-4),
validated against standard padding vectors and independent Node digests;
no external dependency, signing key or cryptographic signature claim.
Structurally valid alterations to source mass/height/metadata are still
refused by the byte lock. Shape/placement bytes are never interpreted as
new **physical collision semantics** in this qualification.

`heliosRing` SHA-256 `28eab4dcfacd70fea26863e26144062618d0d5db7a734a0f512d40d2828d57cb`;
`torusSeam` SHA-256 `3abf32fb2dc582999313fb20bb347dc3ed6012b362f758568bea8ec472ebf1ac`.
Old exact four source fixture SHA-256 is independently compared and all
its lattice, grid edges, memberships and original record fields remain
identical. A different legitimate future source revision still requires
an explicit pack/version update and new qualification; no auto-expansion.

## Bounded data-window ownership and real source traversal

The host-only `CityStreamingArchive` retains sealed raw tile payloads
and physical source metadata (bounded archive file/read cap 512 KiB).
Decode Float32 arrays only for admitted tiles using a distinct host-only
`CityStreamingCache`; it cannot be converted into or installed as
`CityVehicleSession`'s current physics/cache lease. The design mirrors
v1's existing explicit one-owner lease+revision, cap1–4, idempotent
same-set admission, decode only newly requested, reuse still admitted,
retire absent. Validate entire request before publishing; a stale token
returns nil before validating any request; a failed/duplicate/over-cap
or unavailable set leaves prior window and metrics unchanged. Different
owners or epochs with equal revision numbers and tile sets are NOT
current authority. Previously captured immutable window values can be
retained by a consumer, but are no longer accepted by the current owner.
Retirement releases the active cache and invalidates the lease. No
second mutable driving state, renderer, simulation clock or runtime
admission is added.

A source data-only required-window planner chooses exactly the actual
centre, gradient neighbour locations and 9 m along-grid lookahead/back
physical owners (plus the bounding gradient corners), cap≤4, not a
new steering or motion algorithm. The source-qualified Helios grid
route contains 718 original spatial samples along a continuous 2,114 m
real centred street route starting/returning to the orbital source
location, crossing and re-crossing all four old limits while remaining
in the admitted next ring. A separate 162-sample real east/west wrap
and 162-sample north/south wrap data query course are tracked under
separate lease epochs; these disjoint witness courses are **not a
continuous vehicle drive**. Exact saved spatial sample height, gradient,
road distance, lookahead and ordered source IDs restore after real tile
eviction/re-entry with no fake support. No `floorAt`, actual wheel hit,
vehicle save/recovery or Asterion full-route claim is made. The future
production owner must replace/generalize the existing v1 archive/cache
through its same authority, qualify each actual new floor/collision
shape and expand source-window physics tests before admitting new
regions to the genuine native session; do not instantiate this test
cache as a second physical owner.

## Reproduce the actual source gate

```
bash native/ios/city-lab/world/streaming-qualification/tests/verify-city-streaming.sh
```

This regenerates and checks the exact source packs into a temporary
bounded workspace, compiles the new isolated reader with the unmodified
v1 source, and compares original source evidence on optimized Swift6.1.3
Linux x64 / Node24.24/V8. Actual source payloads are **not** fetched from
an art library or committed as new giant media/fixtures. Canonical source
JS math and payload digest are explicit; Apple source-generator/host
or physical iPhone qualification not established by this gate.

- **33,620** bit-exact original Float32 words; **15,620** exact original
  source height, road distance, periodic owner and ordered collider-bin
  probes, **15,438** exact gradients, 12,778 clear/2,842 occupied genuine
  wall queries. **866** individual exact original serialized record
  SHA-256 witnesses. All **80** real grid edge occurrences, **26**
  adjacent seams including both real world wraps and one nonflat wrap.
  Maximum numerical source error is zero in this host gate.
- **1,042** actual spatial route samples, **71** changed windows, 40
  newly decoded / 156 reused / 35 retired tile references along the
  measured route sequences. Observed peak transient decoded height
  payload 26,896 B. Explicit four disjoint old/new tile replacement
  peak 53,792 B (8 tile payloads during atomic transition), steady cap4
  26,896 B. Whole sealed ring archive height bytes 107,584 B; witness
  raw heights 26,896 B. Raw archive metadata, object/ARC overhead and
  caller-retained snapshots excluded from decoded-height accounting.
- Exact paired 718-source-sample host route n=12: rolling/reuse p50
  **0.798089 ms**, p95 **1.003378 ms**; cold owner p50 **4.088443 ms**,
  p95 **4.233982 ms**. Actual decoded tiles **34 vs 1,559** (97.8% fewer),
  identical actual source sample checksum `3487.7036695572524`. Same
  terrain/gradient/lookahead requests, not a frame-time benchmark.
  Full bounded source archive load/structural verification/SHA-256
  p50/p95 ring 13.56205/13.719366 ms, seam 2.678755/2.68814 ms (n=7
  each). Host screening only, no physical iPhone FPS/RAM/thermal claim.
- 21 distinct malformed/structural/source-lock/oversize corrupt input
  refusals (old source pin, type, duplicate owner/records, truncated or
  nonfinite lattice, new adjacent and both wrap finite-bit seam errors,
  actual nonempty mask/bin membership, real ramp/pool ownership,
  wrong region, valid-but-changed height/mass/placement metadata, valid
  extra serialization byte, bounded file and cache capacity). Matching
  revision foreign owner and new epoch lease, idempotency, actual
  required admission, missing neighbour, stale/failed transition,
  exact reuse and retirement all pass independently.

Ten independently compiled optimized negative mutants fail the unchanged
actual source gate (structural checks are independently discriminating
before the final byte lock):

- omit exact native payload identity: structurally valid finite interior
  source height tamper incorrectly accepted;
- replace actual terrain triangle with bilinear interpolation: actual
  Helios probe4 source height mismatch;
- omit either actual modulo neighbour seam: the finite north/south or
  east/west wrap-edge corruption loses the specific structural seam
  refusal and is detected only by final byte lock;
- check wall mask or street bin lengths only: actual corrupted source
  occupancy or bin loses the specific structural membership refusal
  (final byte lock still protects it);
- remove same-owner window identity: different owners with equal
  revision and tile set wrongly accepted;
- accept a retired/stale lease: invalid request is inspected instead of
  ignored as stale;
- omit active admission capacity: actual five-source-tile set wrongly
  accepted;
- decode every new admission instead of reusing current tiles: actual
  route no longer matches exact bounded window/decode accounting.

The original v1 gate independently reran GREEN (6,724 lattice words,
5,332 source probes, 5,227 gradients, 14 malformed refusals and actual
bounded owner/re-entry checks). All three existing generated project
checks remain unchanged. No existing source or fixture is edited.

A sensible next **physical** integration is the two additional western
region4 tiles169/187 alongside the current four: actual ordinary tower
geometry, no new floor ramp/pool in those two tiles and real street
sites of already observed kinds. That still requires explicit actual
source floor/geometry/support and raw-command transition qualification
on the existing single native owner, including cross/recross, true
correction/curb/street and selected-floor state; do not activate the
southern region7, Sunrise ramp, added pools or the disjoint wrap witness
as a consequence of this data-only test.
