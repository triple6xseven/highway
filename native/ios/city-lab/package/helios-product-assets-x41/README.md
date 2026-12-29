# X41 / additive original Helios product resources (inactive)

One explicit supplement for the existing native Lab. It is not a new app,
edition, physical solver, session, Metal shader, build, deployment or device
qualification. Existing X35 product `eb200f138079ed132900d3d88c0884c88f887fc0`
and its old resource folders remain byte-identical. Reviewed X40 source
`1ff7e316650b58575ec5a953b9366e63f4e57338` and original City v4
`9c9b6057e748332cb172de3b7a96a4158debb9c6`,
`src` tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`.

## Runtime package

Only **CityHeliosProductAssetsV1/** is introduced as a separate flat app
resource folder reference. The transfer archive contains six exact regular
leaves (no wrapper path in the tar):

| Runtime-relative path | Bytes | Owner (not interchangeable) |
| --- | ---: | --- |
| `Physical/terrain-helios-13.json` | 277,524 | X36 schema3 source physical archive of 13 IDs |
| `Traffic/traffic-only-elevation.bin` | 1,049,904 | X36 global moving-NPC base height, not player floor |
| `Contact/halo.bin` | 4,252 | X38 five read-only paired base/curb strips, not new tile owners |
| `Facades/ExtraFacades.native.bin` | 401,080 | original X36 visual-only supplemental geometry 77–84 |
| `Facades/SupplementReceipt.v1.json` | 4,761 | exact original supplemental geometry/material-reference receipt |
| `HeliosProductManifest.v1.json` | 2,150 | exact fixed receipt, activation false |

Payload 1,737,521 B; receipt plus payload 1,739,671 B. Transfer gzip tar
`Highway-X41-HeliosAssets.tar.gz`: **689,259 B**,
SHA-256 `de4123d89832498f73530e8dc40e6705faa51cdcfb00d5ca1b8eed2c8dba1e1d`.
Runtime manifest SHA-256 `4b42e16313243f2cb4fef873cd32aa71da8f58ab3d5ee299d86eeb5d9cbc630e`.
Whole compressed seal, source leaf sizes/digests, regular-file-only inventory,
paths, owner IDs, scope and source identities are fixed; no input-selected
digest or implicit fallback.

The package reuses exactly the current X35 **82** product resource leaves,
48,055,767 B, including the X33 preview's **59** payload leaves (18,320,864 B)
and its receipt, unchanged. New total: 88 leaves, 49,795,438 B; no second
terrain renderer, texture copies, NPC registry copies, base facade geometry
copies, Canyon or Ashley asset duplicates. Full original terrain visual
context, skyline, palms, parked/moving meshes, original facade material
textures/shaders, opaque street meshes and notices remain with their current
owners. Source-only X37/X38/X40 material/raster evidence and the halo
census are not runtime assets. Street placements, moving/parked draw
admission, dynamic building/skyrail/glow/sign families, actual camera and
stage ownership remain independent barriers. Resource presence is not their
qualification.

`LegacyX35Resources.v1.json` is an **offline verification receipt**, not a
runtime member. All 82 bytes/size/hash rows were read independently from the
actual published unsigned X35 IPA (14,882,435 B,
SHA-256 `c618cf60fd17787be9a722a0dd36776632c50508a1f0c28ea8beb90a119e1d74`)
and exact X35 BUILD-MANIFEST.json (SHA-256
`3064303cb04bb5b5be84ae7ca0ca8e16079f90616691e580b4c47b3f622bd1cc`).
No app binary or previous IPA is repackaged here. The original X33 transfer
archive's sixty members were independently compared to the same X35 receipt.

## Stage/verify (fresh paths only)

From this directory, choose a canonical existing resource-only reference
root prepared by the original X35 packaging owner. Work on a separate fresh
copy, with no modification to an existing app or published archive.

```sh
python3 package.py check
python3 package.py verify-legacy /canonical/X35-resources
python3 package.py extract "$PWD/Highway-X41-HeliosAssets.tar.gz" /canonical/X35-resources/CityHeliosProductAssetsV1
python3 package.py verify-app /canonical/X35-resources
SWIFTC=/path/to/swiftc bash tests/verify-host.sh /canonical/X35-resources
python3 tests/test_package.py /canonical/X35-resources
```

The same source bytes can be staged directly with `package.py stage`
instead of archive extraction. The deterministic transfer producer uses
Python 3.12.16, zlib 1.4, filename-free gzip (mtime 0, level 9), sorted USTAR
file entries, mode 0644, uid/gid/mtime 0. Check regenerates the canonical
compressed file and independently reads all leaves. Extraction/verification
does not recompress, and only the fixed verified compressed seal is accepted.
An incomplete staging folder fails manifest inventory; never treat it as a
valid resource. On macOS, supply canonical paths (e.g. /private/var rather
than symlinked /var) to the no-follow loaders.

For an exact already-published X35 IPA and corresponding verified report:
```sh
python3 package.py verify-legacy-ipa /canonical/X35.ipa /canonical/BUILD-MANIFEST.json
python3 package.py prepare-legacy-from-ipa /canonical/X35.ipa /canonical/BUILD-MANIFEST.json /canonical/fresh-reference
```
Only the locked 82 resources are copied to the fresh reference; no executable,
icons, signing data or arbitrary archive members are extracted.

## Typed host proof

`CityHeliosProductResourcesV1.load(root:)` uses its own exact manifest,
bounded no-follow file descriptors and actual independent source loaders.
It returns the separately typed physical source archive (requires exact
X36 loader overlay), NPC base atlas and contact-only halo. The existing
authenticated legacy timetable remains the one registry via
`trafficRegistry(legacy:)`. `loadFacades(base:)` accepts the existing
authenticated X34 building base owner; no new material or texture override.
Existing visual owners must still load and validate their own resources.
The loading function is explicit; nothing calls it from the shipped X35
baseline. No default, archive auto-detection, player state, scope promotion,
camera/renderer authority or stage tick is introduced.

Actual optimized Linux Swift host run: 13 physical data IDs, 67 static and
508 street records, 324 NPC-only base tiles, five paired contact strips,
100+8 visual-only geometry ranges, 288 original moving and 63 original
parked IDs. The actual physical cache refused all halo/visual/excluded IDs,
even while independent numerical read-only context was available. All 26
typed negatives rejected (foreign center/owners, wrong/default scope,
tamper, missing/extra, symlink/size/substitution). Independent Python stage,
archive and unchanged old resource inventory passed 13 additional negatives.
The actual X35 82-leaf reference plus the new 6-leaf staged folder passed
exact 88-leaf readback. This is data and host-source qualification only;
Apple SDK/Metal/integrated stage and physical iPhone remain separately
required before activation or replacement IPA.
