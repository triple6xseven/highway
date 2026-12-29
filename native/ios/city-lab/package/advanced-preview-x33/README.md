# Exact advanced native City preview asset prerequisite (X33)

One source-resource payload for a native preview build. No new app,
bundle identity, edition, signing policy, release alias, executable,
shader library or actual GPU qualification is created by this package.

Verified source resource archive
`Highway-X33-PreviewAssets.tar.gz`, **3,351,189 bytes**,
SHA-256 `bcef73c573bd56b6b8b69de6bfb90e022d4546967cfebc59a376ade46ad40ac8`.
This compressed original resource package contains 60 fixed regular
members, not an IPA: 59 payload files total 18,320,864 bytes and the
15,386-byte exact `AdvancedPreviewResourceManifest.json`
(SHA-256 `6b80c39e2943c066cb4b2e04b6d36966b56d5577a3ed2eb6fbfb0d66f1ddd636`).

## Original owner inputs and runtime locations

For the isolated native City preview, copy these direct resources
to the existing native app bundle root, preserving folders:

* `CityComposedVisualAssetsV1/`: exact reviewed X30 visual
  resource folder, including its legacy `CityPracticeAssets/`,
  full periodic terrain, traffic/street models, advert atlas,
  original material textures and both unchanged license notices.
  The original legacy physical/street scope is not silently widened.
* `CityPracticeAdvancedAssetsV1/`: separate exact six-tile
  original physics and traffic resource folder.
* `CityAdvancedChaseObstacles.json`: exact original full-world
  camera solidity archive, 475,344 bytes with SHA-256
  `ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182`.
  It remains a camera resource, not new physical collision authority.
* `CityAdvancedSkyX33/SkyPositions.bin` (5,940 bytes) and
  `SkyIndices.bin` (4,992 bytes): exact separately authored
  X33 sky resource geometry. Original rough/tide textures are
  **already** in the composed terrain-material owner; no duplicate.
* `ZxcAppearanceStockV1/catalog.json` and all 25 exact catalog
  artifacts of **one** original Ashley revision a: three pinned
  original seed assets and 22 original native accessory payloads.
  Default stock selection still needs the entire authentic catalog
  resource inventory for the existing runtime owner. The two
  stock vehicle files live once at
  `ZxcAppearanceStockV1/vehicles/zxc-mobile/geometry.json`
  and `ZxcAppearanceStockV1/vehicles/zxc-mobile/materials.json`;
  use these exact paths for the original stock render input.
* `AdvancedPreviewResourceManifest.json` exact receipt.

This is the original stock asset/kit lane, not cosmetic parity or
proof of physical motion beyond separately qualified scopes. No
other appearance revision, temporary GLB export, source trace,
diagnostic log, original shader source outside its existing
required asset pack, WebKit shell, audio content or app identity
is introduced.

## Fast safe source transfer into a build

From repository root:

```sh
q=native/ios/city-lab/package/advanced-preview-x33
python3 "$q/stage_preview_assets.py" extract "$q/Highway-X33-PreviewAssets.tar.gz" /path/to/target/GeneratedPreviewAssets
python3 "$q/stage_preview_assets.py" verify /path/to/target/GeneratedPreviewAssets
```

The staging wrapper `GeneratedPreviewAssets` is **not** itself a
runtime bundle folder; retain the five direct resource paths above
and receipt via independent Xcode file/folder references. Copy
neither extra texture nor stock model to the app root. After
building an actual flat iPhoneOS application, verify the packaged
resource paths/bytes before IPA packaging and again in a staged
actual app if appropriate:

```sh
python3 "$q/stage_preview_assets.py" verify-app /path/to/ActualProduct.app
```

This gate authenticates all original resources and the exact
appearance catalog, rejects duplicate flattened resources,
nonregular members, missing/extra contents and wrong bytes.
Executable/bundle/signing/icon/Metal library/IPA/runtime admission
is independently owned. Synthetic layout tests below are not
actual iPhoneOS builds.

The archive is made lexicographically by path, regular-file-only,
mode 0644, uid/gid 0, timestamp epoch, gzip -n -9. The extractor
checks the entire exact compressed seal before parsing and never
calls tar.extract or accepts caller-supplied paths: every member
must match a pinned manifest row, with exact size/hash/layout.
Publish only the complete new verified staging directory; no
runtime unpacking, network fetch, resource mutation or overwrite.

## Rebuild from the real original owners

Obtain the already sealed original X30 composed folder and
separate advanced folder from their existing source producer
contracts. The generated Chase obstacles must come from the
existing original `frame/advanced-chase-world-x32/generate-world-oracle.mjs`;
the generated sky directory from the exact published sky owner
`9dd33991bdfdd8480708dedc7491b5fbbe0c86e8` or its exact committed
fixture subset. The staging CLI admits that precise sky source
manifest and geometry, retaining only the two runtime geometry
files.

Ashley: checkout the original owner commit
`fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f` in a separate
source checkout, with exact Node 24.24.0 and locked Three r187
dependencies installed. Retrieve the exact original seed catalog
from commit `173cf8cc876df05af116f2e11d14b7c6a3e4f092`:
`native/ios/renderer/assets/contract/catalog.v1.json` (SHA
`57573d6dd78988b0f2c3d5f4168e9100bb3700b9c710867dd0e968e24e69c696`).
No modified seed or inferred stock IDs. Then:

```sh
python3 "$q/prepare_ashley_stock.py" /path/to/exact-ashley-checkout /path/to/exact-catalog-seed.json /tmp/RestoredAshleyA
python3 "$q/stage_preview_assets.py" stage /path/to/exact-composed-and-advanced-parent /path/to/exact-obstacle.json /path/to/sky-source-dir /tmp/RestoredAshleyA /tmp/GeneratedPreviewAssets
python3 "$q/stage_preview_assets.py" pack /tmp/GeneratedPreviewAssets /tmp/RebuiltPreviewAssets.tar.gz
```

The first invocation runs the **unchanged original Ashley**
`export-zxc-front.mjs`, `pack-zxc-body.mjs`, and official
`restore-zxc-qualified-pack.py` / `verify-zxc-qualified-restore.py`
contracts. Both original revisions are qualified during source
production; only exact revision a is returned. Its catalog SHA-256
is `ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81`.
It has 25 authentic artifact rows (6,478,044 bytes) plus 124,024-byte
catalog; 26 exact runtime files. There is no reimplementation of
Ashley body-kit generation and no independent newer look revision.
Source qualification remains distinct from already separate Apple
SDK/GPU approval.

Actual reproducibility: original Ashley exporter exercised 5,400
kit compositions and 5,594,040 triangles, producer produced 44
native accessory payloads across the two revisions (737,480 bytes);
the official restore accepts exact source artifact transport and
rejects corrupt/missing/extra payloads. Independently rerun original
source preparation and compare restored revision a byte-for-byte.
Unified preview staging creates the same 60 exact files; archive
repack and bounded extraction are exact. `test_preview_assets.py`
exercises actual stage, archive parser and app-resource verification
paths against deliberate corrupt, missing, extra, linked, partial,
foreign manifest, overwrite and flattened-resource inputs. These
are package gates, not a physical handset or visual release result.
