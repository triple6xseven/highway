# Native City v1: Helios Plaza world data and bounded residency

This is an isolated Foundation Swift module, not linked to any current
HighwayNative target. The current app/release, renderer, assets, tuning,
music, web source and generated Xcode projects are untouched. The practical
target is the original City default arrival apron, not an invented driving
test map.

## Exact source and scope

Bundled web revision `9c9b6057e748332cb172de3b7a96a4158debb9c6`,
Git `src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`. City v4
`atlas.js`, `blocks.js`, `walls.js`, `street-plan.js`,
`street-footprints.js`, `helios-pools.js` are actually executed from
the source archive (only JS/JSON files, no protected media or art).
The initial City constructor actually calls `travel('orbital', ...)`:
the source orbital arrival is **X=0, Z=127, heading=0** in Helios Plaza.

Four real 120 m owner chunks: 170, 171, 188, 189, covering
X in [-120,120), Z in [0,240). All coordinates are metres; X east, Y
up, Z south, heading clockwise from north. The original periodic torus
is 2160 × 2160 m in 324 owner chunks. This candidate admits exactly
these four owner IDs, including periodic aliases of their coordinates.
No extrapolation/fallback outside the admitted tiles.

- Each tile contains 41×41 original Float32 samples from the shared 3 m
  terrain lattice, including exact boundary words (0 to ~7.10 m in the
  slice). The original cell diagonal and expression order are preserved:
  NOT bilinear interpolation. Native central differences require all
  four physical neighbours admitted, including across chunk seams.
- The physical source street-distance rule is the straight 120 m
  grid in this apron (the hairpin conditional is inactive). Each tile's
  four actual centreline edges have a deterministic **derived** grid
  key `ns:line:span` or `ew:line:span`; source `street==0` and all 41
  lattice heights are witnessed on each edge. Shared edges have one
  stable key and identical height words. These are adapter identities,
  not invented source road IDs, widths, traffic AI or turn graph.
- Static obstacle `serial` identities (38 records) preserve actual
  source owner/nearby membership, kind, bounds, height and shape tags.
  The actual optimized 16×16 source wall-negative mask is captured and
  independently recomputed for the qualified kinds, preserving the
  entire original candidate list/order in a nonempty subcell.
- Distinct breakable-street `id` identities (157 owned, 159 unique
  candidates) preserve half-extents, physical source fields and 36
  original 20 m contact bins per tile. Source prop **7961** is
  independently present in two owner tiles' contact bins; 7964 and
  7965 are external contact-only candidates from chunk 172. The loader
  refuses to reassign them to a nearby tile or a static serial.
- Actual pools 0/1 and four real Orbital Descent mouth-rail shapes
  retain independent floor/shape metadata. A mouth rail's enclosing
  bounds are not a physical contact shape; **no** pool/ramp/ridge/roof
  narrow-phase solver, City wall impulse, prop breaking, drive state,
  traffic, rescue, multiplayer or full City progression is ported.
  `baseHeight` explicitly means base terrain, not `floorAt`.

These tile boundaries are **physics data and streaming ownership**, not
a requirement that art be composed of squares. A detailed Blender/glTF
facade, material or LOD can use a separate renderer placement identity
mapped to the stable world/asset ID without modifying the colliders,
logical owner, vehicle state, or persisted breakable IDs. No geometry
is generated from a decorative mesh or imported into the solver.

## Admission and residency

The committed compact JSON fixture is 86,421 B including 26,896 B exact
Float32 lattice payload. Source SHA-256:
`4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0`.
A bounded file loader accepts at most 256 KiB; the source revision,
schema, coordinate/range/identity counts, exact owner/nearby/bins,
mask recomputation, finite lattice values, and bit-exact adjacent
seams are mandatory. The exporter regenerates the exact committed
bytes and compares SHA-256; this is source verification, not a claim
that the portable loader is a cryptographic signature validator.

The archive holds four sealed height payloads. `CityTileCache` is a
main-actor, explicit current owner. It atomically chooses a required
set of 1–4 tiles inside that archive, decodes only newly admitted
tiles, reuses still-current ones, and retires absent ones. Captured
immutable windows are not authority: `accepts` checks owner lease and
revision. New owner or explicit retire invalidates stale requests;
malformed, over-capacity or unavailable requests cannot partially
change the committed window. Same requested set does not decode or
change revision. Cap 2 holds 13,448 B of decoded heights; an atomic
one-tile replacement observed 20,172 B of height payload in the cache
transition, with worst-case old+new bounded by 26,896 B. Other metadata,
ARC/array overhead and caller-held immutable old snapshots are not
included in these byte counts. No arbitrary external file or
unbounded asynchronous task is loaded.

## Reproduce

Use the actual pinned web commit (fetch its source if a shallow checkout
does not contain it), Node v24.24.0 and Swift 6.1.3 Linux x64:

```sh
git fetch --no-tags origin 9c9b6057e748332cb172de3b7a96a4158debb9c6
bash native/ios/city-lab/world/tests/verify-city-world.sh
```

The exporter archives the exact source pin and refuses a different
source tree. `--write` is only explicit author regeneration; the test
uses `--check`, so it never rewrites the committed fixture. No npm,
Three.js, Metal, UIKit or renderer asset required.

Linux optimized Swift vs actual source:
6,724 bit-exact Float32 lattice words; 5,332 position, street-distance,
ordered collision-candidate and owner probes; 5,227 gradient probes
(including wrap aliases and source terrain triangle boundaries). Max
absolute height/road distance/gradient error **0** on this host.
296/1,024 static wall subcells nonempty; 3,966 empty and 1,366 nonempty
wall queries in the test. Sixteen centreline edge occurrences, twelve
stable keys, four shared edges. A two-tile cache crosses and re-crosses
the real seam, unloads/re-enters and restores exactly the saved spatial
sample's base height, road distance, static and street IDs. No vehicle
save/runtime or driving is claimed.

Fourteen malformed/admission fixture refusals cover source pin, duplicate
identity/owner, geometry, truncated/nonfinite lattice, single-bit seam,
missing/duplicate memberships, corrupted wall mask, special floor,
oversized memory/disk inputs. Separate cache tests cover duplicate/
over-capacity/unavailable request sets, invalid coordinates, stale
owner, idempotency, exact reuse, no partial admission, eviction and retire.

Twenty alternating host CPU timing pairs on 800 identical two-tile
window requests and the same base-height samples: reuse decodes 801
tiles, forced fresh-owner cold reload 1,600. Host timing includes
cache/admission and cold epoch creation; not an iPhone frame/GPU
benchmark or total RSS measurement. See the emitted
`CITY_CACHE_CPU_PROFILE` for current measurements.

Future acceptance: extend real Helios Plaza → Asterion route (existing
1.1 km web fixture in `docs/PERFORMANCE.md#predicting-street-uploads`),
qualify complete actual floor/wall/drive transitions, then wire a
separate Metal candidate to the physical world and actual touch input.
This slice is not yet a playable City build.

Final actual paired Linux run: reuse p50/p95 1.743/2.714 ms versus
forced cold-owner 3.730/5.701 ms per 800 two-tile requests (n=20).
This reduces actual decoded tiles by approximately 49.9%; that result
is independent of the wall-clock timing noise. Native source parity
and exact old/new cache sample results were unchanged.

Discriminating temporary Swift mutants (not committed) were separately
compiled with the same actual source oracle and tests. Disabling only
the horizontal exact seam comparison caused the finite one-bit seam
corruption to be accepted (test failed). Replacing the independently
recomputed wall mask equality with a length-only check caused the
zeroed nonempty wall cell to be accepted (test failed). The original
strict implementation refused both, in addition to the other 12
malformed fixtures. Project generation `--check` passed unchanged for
recorded, practice and practice UI-test targets; no app activation.
