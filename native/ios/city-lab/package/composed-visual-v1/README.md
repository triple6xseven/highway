# X30 isolated original City visual resource composition

One immutable admission point for the X29 developer visual renderer.
It consumes original source resources at
`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`
(tree `b6ee798ba74c022ec92094864d083bbe56fb7cd1`) reviewed on public
X29 `53ede9d1ff2c5b68dea03ac3bb2bceeda78fd3a7`.

This is **not** an app bundle, an IPA, GPU authorization, or an expansion
of the admitted physical world. Terrain visual selection has 1296
periodic regions over 2160 m. The admitted four legacy physical/street
owners remain `170,171,188,189`; street mesh lookup still uses the
exact four-tile 140-site catalogue. Traffic contains the two original
moving mesh kinds, not a license to render every traffic state.

## Exact staged fixture

`CityComposedVisualAssetsV1/` contains a pinned 6,927-byte
`CityComposedVisualManifest.json`, with SHA-256
`7d325dde1103e5b72e37b896becb0a82f53cac3114fe47bcbbac36a1b778734f`.
The manifest binds every file path, byte count and canonical content
digest; 27 original resource/notice files total 11,031,009 bytes.

* `CityPracticeAssets/`: the original 14-file package.
* `CityTerrainVisualContextV1/`: the five files of the original X28
  visual context, including one periodic R32Float height lattice.
* `MovingTraffic/moving-mesh.bin`: exact X28 sedan/truck mesh archive.
* `StreetMeshes/`: original X28 `street-mesh-catalog.v1.json`,
  `StreetMeshes.native.bin`, `StreetMaterial.source.bin`.
* `StreetAdvertAtlas/`: original X29 `street-atlas.v1.json` and
  `StreetAdverts.rgba8` with 11 actual source mip levels.
* Original `LICENSE` and `V8-LICENSE.txt` notices.

To stage from the reviewed X29 sealed component fixture archive (or
another tar.gz containing the same exact named original resources) and
the canonical original street producer, from repository root:

```sh
lab=native/ios/city-lab
q="$lab/package/composed-visual-v1"
# Exact original source object and locked Three r187 required.
node "$lab/world/vehicle-street-mesh-qualification/export-street-mesh.mjs" --check /tmp/StreetMeshes
python3 "$q/stage_visual_assets.py" stage /path/to/Highway-X29-sealed-Apple-component-fixtures.tar.gz /tmp/StreetMeshes /tmp/CityComposedVisualAssetsV1
python3 "$q/stage_visual_assets.py" verify /tmp/CityComposedVisualAssetsV1
python3 -B "$q/test_stage_visual.py" /path/to/Highway-X29-sealed-Apple-component-fixtures.tar.gz /tmp/StreetMeshes
python3 "$q/verify_composed.py" /tmp/CityComposedVisualAssetsV1
```

The staging tool selects fixed archive members only, verifies exact
original digests and sizes before any output is published, refuses
duplicate or missing selected members, and moves a newly verified
directory into place. Other X29 fixture references and draw tapes do
not enter this composed asset root. Only original project resources
and notices are used. No downloaded/upscaled art, music, altered
material bytes or generated game assets.

## Native setup

`CityComposedVisualResources.load(root:)` authenticates the receipt
before decoding paths, verifies the bounded exact regular-file layout
(including rejecting linked directories and nonregular files), and
uses the existing independent owners:

* `terrain: CityTerrainVisualResource`, with its validated selection,
  geometry/height bytes and the one source texture owner.
* `traffic: CityTrafficMeshArchive`.
* `street: CityStreetMeshPack` and
  `streetCatalogue: CityStreetVisualCatalogue`.
* `adverts: CityStreetAdvertAtlas`, linked to the exact street fragment
  identity, not a substitute texture.
* `archive: CityTileArchive`, explicitly `.legacyFour`, exactly
  authenticated before decoding.

The context and material hashes are already checked by the X29 terrain
owner; street, moving mesh and advert hashes are checked by their
existing original source owners. Do not retain a second raw packed copy
or hash these bytes again per draw. Legacy files not used by the
composed renderer (old terrain geometry, palm resources and notices)
remain verified for exact package continuity but aren't retained as new
render owners. The returned value cannot be fabricated via a public
memberwise initializer; use one value per visual setup.

The caller supplies stable installed root paths during admission. As
with the X29 loader, independent source payload seals authenticate the
actual owned bytes even if an external process changes files. This is
not an adversarial concurrent directory-lock protocol. No resource path
is used by the returned visual value after admission.

For the separate logical frame qualification, pass the verified
`CityPracticeAssets` location to the existing
`CityPracticeResourceBundle` loader. If that path needs the already
reviewed `CityPracticeAdvancedAssetsV1`, supply its separate original
exact resource directory to its own owner. Neither that separate
physical pack nor the dynamic traffic registry is substituted by this
visual bundle. GPU frame and physical ownership remain separate.

## Evidence

Actual Swift 6.4.4 Linux x64 and canonical Node 24.24.0 source production:
two independently staged compositions byte-identical across 28 files
(including receipt), six staging failures (missing/duplicate/linked/
corrupt archive member, corrupt street source and no overwrite).
Native admission exercises the true source owners, 24 independent
negative controls across all material/asset schemas, partial reads,
self-issued receipt, links/special entries and exact immutable lifetime.
The actual selector finds 112 original region rows within the controlled
test numerical frustum, including rows outside the local physics tiles.
The gate also compiles actual defective consumers and requires their
specific assertions to fail. Compilation alone is not rendering
evidence. Apple SDK compilation, GPU readback, runtime iOS, visual parity
of the full composed frame and handset performance are separately gated.
