# Full City source collision catalogue · storage lane only

Build 51's **Route limited** is a genuine physical-owner limitation: available
height data for all 324 tiles does **not** make new collision shapes supported.
This module introduces complete source data transport without changing
`CityTileArchive`, `CityTileLease`, live Stage, the 38-tile allow-list, Contact,
renderer/physics state, or saved geometry. It does not turn off route limits.

## Source and format

Reproduce the existing `../city-full-height-store/export.mjs` first, using
its exact pinned source and the actual sealed 38-tile damage archive.
`export.py` accepts its exact emitted collision-source JSON (SHA-256
`cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48`).
It verifies the prior archive SHA and exact projection of all 38 old
tiles, all 160 prior static records, all 1,414 prior street records,
including ordered memberships, original dimensions and prior mouth-rail
projection. The existing 38 archive itself remains byte-identical.
All 324 original owners, 1,369 static IDs, 11,310 street IDs, all 7 floor
ramp IDs and 5 pool records are retained. Shape-specific data includes
68 mouth rails (including full gate/branch data), 92 orchid stems, 5 tapered
copper stems (cross-section points/faces/axes), and all other original
optional fields. Missing versus false street flags remain distinct.
There is no AABB substitution or assumed support from a type name.

File layout: 16-byte `HWYCOL01` header (count and version as u32 little
endian), followed by contiguous owner packs. Each pack holds signed canonical
x,z, region, seed, ordered uint16 ID arrays (static owned/nearby, street owned,
36 contact bins), 16 wall masks, small typed JSON static/feature records
and binary street records with exact little-endian Float64 words, enum codes
and optional-field presence bits. It duplicates only actual shared/nearby
records, not an entire world array in each owner: 1,419 static and 11,352
street records across the file. The reference static JSON keeps the numeric
values, nested shape descriptors, gate labels and all authored flags,
while the bulk street geometry uses binary doubles.

- Source collision JSON: 3,256,830 B.
- Packed file: 1,775,144 B; sealed 324-entry manifest: 37,920 B.
- Combined 1,813,064 B, **44.33% less** than the source.
- Max owner pack: 10,022 B. Encoded equivalent upper bounds: 40,088 B
  committed, 80,176 B old+new while swapping. **These are wire size bounds,
  not measured Swift heap/RSS**; decoded collection and text allocations
  are separate.
- Files produced deterministically; do not check generated packs into Git
  if build/CI can regenerate them from the pinned export. File SHA-256
  `891fdd5f3ea9117d4f81c0d7b79fd572d0085e34dff1720ea6164f06accb56ed`;
  manifest SHA-256 `64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6`.

## Swift integration seam

`CityFullCollisionStore(fileURL:manifestURL:)` authenticates a bounded
directory and verifies file size/header. Use `verifiedTile(id)` for a single
immutable owner read, with no second resident cache when the physical Stage
owns snapshots. The independent storage test can use `install(ids)` to
atomically retain a maximum four owners: missing tiles verified first,
unchanged/reordered installs and resident access do zero disk reads, and
any failed read leaves the existing window untouched. Both reader and
store are synchronous, single-owner facilities (no thread-safe sharing
or asynchronous Stage lease). Use the existing CityFullHeightDigest:
CryptoKit on Apple, pinned CityArchiveDigest on host.

The stored types are intentionally distinct from the current qualified
`CityStaticCollider` and `CityStreetCollider`. Consumers must inspect
all optional shape flags. `wallCandidates` and `streetCandidates` provide
source **broadphase lists only**. They never prove a narrow contact,
validate a spawn, or confer admission. To expand genuinely, qualify original
contact kernels (raised/deck floor, ramps, pools, fir/rock, canopy, stems,
mouth rail and specialized props), seam/vehicle corner probes, and visual
ownership for each newly proposed region. Build52+ may not assume all
324 physically driveable merely because this catalogue can load them.
The old 38 keep their existing immutable source and admission semantics.

## Reproduce

```sh
python3 export.py /path/to/collision-source.json /path/to/damage38.json /tmp/full-collision
python3 ExportChecks.py /path/to/collision-source.json /path/to/damage38.json /tmp/full-collision
swiftc -O /path/to/qualified/CityTileArchive.swift ../city-full-height-store/CityFullHeightStore.swift CityFullCollisionStore.swift StoreChecks.swift -o /tmp/full-collision-check
/tmp/full-collision-check /tmp/full-collision /path/to/collision-source.json
```

Source/export qualification compares all old 38 against exact receipts
and rejects altered source/unknown fields/shape/number/membership/encoding
or prior archive. Native Linux host verification is separate from Apple
SDK/GPU or physical-device performance. Rollback: remove this catalogue
candidate without affecting current drive scope or any user save.

### Host receipt

Swift 6.2.3 Linux optimized executable (host digest extracted verbatim from
the qualified CityTileArchive; same existing CityFullHeightStore source):
all 324 owners / 82,944 wall bins / 11,664 street bins, every typed
source record compared, all serialized street Float64 words matched
bit-for-bit, all original ramp/pool records checked. Observed maximum
committed serialized equivalent 30,047 B, maximum transient 57,618 B;
10,000 repeated resident queries incurred zero reads; corrupted mixed
swap refused without publishing verified-but-uncommitted new tile.
Corrupted unresident tile, wrong header/size, altered manifest and invalid
owner/window explicitly refused. The independent Python packer rejects
six altered source variants and regenerates byte-identical packs.
Total verified-read+decode time was 64.5 ms across 327 reads on this
Linux host (not physical iPhone, not frame timing).
