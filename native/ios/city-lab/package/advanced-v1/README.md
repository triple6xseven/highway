# Advanced City physical resource add-on v1 (inactive)

This is a **separate developer-only package**, not a new game mode or a
replacement for `CityPracticeAssets`. The real original-source files are:

| Add-on path | Bytes | SHA-256 |
| --- | ---: | --- |
| `terrain-west.json` | 129,503 | `f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8` |
| `traffic-registry.json` | 65,081 | `913a47c3522023e703550920648cb84fd4dfaab7cd555b39fb7f66d0501944f5` |

Total: **194,584 bytes**. This only seals inputs for the physical
`.qualifiedWest` archive and source traffic registry. The original, separately
packaged 86,421-byte *four-tile* visual world remains at
`CityPracticeAssets/world/HeliosOrbitalTiles.json`, with SHA-256
`4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0`.
Its four tiles [170,171,188,189] are not replaced with the six-tile physical
archive [169,170,171,187,188,189]. No new terrain tiles, NPC meshes, camera,
material, scheduler, policy, graphics, or game-world authority is granted.

## Canonical preparation and portable verification

From the repository root, with the original source objects and the actual
X25 source generators available:

```sh
lab=native/ios/city-lab/package/advanced-v1
mkdir -p /tmp/city-advanced-export
python3 "$lab/prepare_advanced_city_assets.py" prepare /tmp/city-advanced-export/CityPracticeAdvancedAssetsV1
python3 "$lab/prepare_advanced_city_assets.py" verify /tmp/city-advanced-export/CityPracticeAdvancedAssetsV1
bash "$lab/tests/verify-advanced-package.sh"
```

Preparation requires **actual Linux x86_64, Node v24.24.0, V8
13.6.233.17-node.66**. The unchanged generators read pinned original City
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`. The producer verifies that pin,
five exact generator/source-lock inputs, the canonical X25 output seals,
and the existing legacy visual source identity. The actual generated
traffic component test tape is transient and never enters the output folder.
A pre-existing destination, altered bytes, wrong layout or source is rejected.
No generated data is committed. Only two regular files are accepted in the
final flat named folder, even when verifying on another platform.

Transfer the **unchanged verified folder** from the canonical Linux producer
to Apple. On Mac use only `verify` (portable Python, no original-source
regeneration or replacement V8); do not regenerate an Apple-native or
ARM-specific version. No new dependency or media download is needed.

## Future explicit developer integration

`CityPracticeAdvancedResourcesV1.locate(in: Bundle)` finds the actual
`CityPracticeAdvancedAssetsV1` folder, or `.load(root: URL)` reads
a correctly named standalone folder. It returns two immutable, size- and
SHA-checked `Data` values: `.terrainWest`, `.trafficRegistry`. The loader
uses the existing native owner's `CityArchiveDigest`, not another crypto
dependency. The receiving stage must still explicitly and independently
authenticate:

```swift
let physical = try CityTileArchive(data: resources.terrainWest, scope: .qualifiedWest)
let registry = try CityTrafficRegistry(data: resources.trafficRegistry)
```

The existing legacy visual package and its sandbox declarations are **not
modified**. A future target selecting this lane must add the new loader and
exact two-file folder copy/verify declarations only to that separately
reviewed developer target, and explicitly select the independently qualified
native stage lane. Additional existing Swift dependency paths (relative to
`native/ios/city-lab/`) are:

- `world/vehicle-recover-transition/CityRecoverTransition.swift`
- `world/vehicle-checkpoint/CityCheckpoint.swift`
- `world/vehicle-green-start/CityGreenStart.swift`
- `world/vehicle-traffic-qualification/CityTrafficRegistry.swift`
- `world/vehicle-traffic-qualification/CityTrafficResponse.swift`
- `world/vehicle-street-response/CityStreetResponse.swift`

No Xcode project, shipping workflow, public IPA or existing 14-resource
package is changed by this add-on. The Linux gate uses actual source
generation and real native archive/registry readers, plus a host Foundation
Bundle locate witness and negative controls. It does **not** certify an
advanced session, west visual/camera scope, iPhoneOS SDK, GPU draw, device,
or app activation.
