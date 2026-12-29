# X36 Helios Plaza: source visual coverage (not an app activation)

**Finding:** widening the player rectangle alone does not work. The original City renderer selects eight façade tiles north of the X34 mesh archive. On the seven additional driving tiles, 45 of 448 sampled Chase views need at least one of these; 117 of the 5,080 original detailed tile draw ranges would otherwise have no geometry. Source player ownership is not source visual ownership: a camera on an ordinary tile can see objects on a pool or a ramp tile without authorizing the car to enter it.

## What was measured

From original City `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. Thirteen allowed player tiles, 104 ground-level spots within six metres of the stock road centreline, outside original solids at 0.6m height with 0.9m margin. Eight headings per spot, stationary, level grade, stock reset Chase camera, no wing/shake/look-back, 896×414 landscape, Eco/reduced, original game camera boom collisions, terrain clamp, lens/projection and original source visibility selectors. These are **controlled source views**, not an actual driving replay or a guarantee of wheel support. No pool/ramp player samples (152/153/172). No traffic/physics/UI/Metal/device/IPA changes.

| New player tile | Views | Views missing old detail geometry | Original geometry required beyond X34 |
|--:|--:|--:|:--|
| 133 | 64 | 12 | 77–81 |
| 134 | 64 | 11 | 78–82 |
| 135 | 64 | 11 | 79–83 |
| 136 | 64 | 11 | 80–84 |
| 151, 154, 190 | 192 | 0 | none in the sampled headings |

Across **all 832** views, original `draw.shadowCasters()` submitted 9,350 detail ranges. Independent Python traverses all 324 original tile metadata records, recreates camera-plane and spatial-window tests and material filtering against actual binary vertices and indices. Source and checker agree for every tile ID, start/count, excluded dynamic indices, inner/facade choice and wrapped offset. The witnessed set contains 95 detail tiles, of which 87 already match the original vertex and index bytes in the old pack. Remaining eight have 18,985 original vertices and 48,660 original indices, in source order.

**Beyond the samples:** for every point in each closed 120m tile (conservative at edges), any direction, compare all padded source spatial leaves and all possible original world translations to a horizontal radius of 305.76m Eco reach plus 6.14m stock ground-camera offset. This ignores frustum and vertical distance, so it is a superset for these cameras. It finds **the same eight** additional tiles, not just eight lucky sampled misses. This bound does not apply to a new lens/reach, wing, rear-offset rig, shake, pass, portrait or arbitrary developer camera. Keep runtime missing-ID refusal and camera validation.

## Data and remaining gaps

- `MissingFacades.bin.gz`: original Float32 XYZ + UInt8x4 tint/material and original local index type/order, zero-padded as X34. Raw 401,080 bytes, SHA-256 `7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7`; compressed 162,181 bytes. `coverage.json` contains per-tile offsets, counts, hashes, continuous envelopes, selection counts and omitted features. Reuse existing windows/materials, do not change X34's authenticated binary in place. No fake geometry, no textures or player files in the supplement.
- `sampled-views.ndjson.gz`: only deterministic synthetic test inputs and original CPU selections, not user/device logs. Uncompressed SHA-256 `3e8614d1f456e6939e7028ebbcf959639364213b6d48707d4cce16b40551203a`. Detail rows are [id, start, count, omitted dynamic indices, inner flag, xOffset, zOffset]; terrain rows [bin, patch].
- Seven new tiles: 336 distinct original terrain patches across all eight terrain bins, 447 distinct skyline placements, 34 palms, 6 parked cars. The terrain pack contains all 1,296 patches; skyline source IDs were checked against its authenticated 713-placement pack and palms against the 76-site table. Being in a resource is not equivalent to Swift accepting this frame; for example `CityAdvancedPalmCatalogue` still verifies the old physical archive, as it should.
- All 19 opaque street model slot types occurred on the expanded sample (plus glow). Their existing 19 mesh slots do not include the full placement catalogue: X34's street draw authority remains four-owned-tile. Other gaps are measurable: 36,168 dynamic building indices in 62 new-tile views, 43,227 building glow points and 862 skyrail instances over those views. These totals count repeated source draws, not distinct world objects. The eight façades alone do **not** close these omissions. Unmeasured: moving traffic/contact, active event markers/relics/ferries, GPU pixels/material parity, FPS and physical iPhone playability.

## Reproduce / integrate

Offline verification (repo root, Python 3, no npm or GPU):
```sh
D=native/ios/city-lab/frame/helios-render-coverage-x36
python3 "$D/verify.py"
```
Real original-source recapture (Linux x64 Node v24.24.0, installed locked Three 0.187.0, source pin in git):
```sh
HIGHWAY_NODE_MODULES=/path/to/node_modules node "$D/capture.mjs" /tmp/coverage.json /tmp/extra-meshes.gz /tmp/views.gz
cmp /tmp/coverage.json "$D/coverage.json"
```
Offline verification rejects one-byte corruption, truncation and removal of the final record. The original archive alone reproduces the 45 failing expanded views. For integration, give the existing building owner a **separate authenticated supplemental resource**, preserve all decoder/layout/coordinate/camera gates, and add exact-ID/material/draw-range verification for expanded packets before enabling those frames. Then qualify the street placement/visibility authority and the omitted families, actual Apple Metal render and iPhone frame times. Do not mark the City playable, enlarge a rectangular runtime gate across excluded pool/ramp tiles or alter the stable download on this evidence.
