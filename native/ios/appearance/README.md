# Native cosmetic selection · Ashley lane

Independent value-only Swift port from the original source at
`e903161bb5eac7ffd39669eca4eea086f7ddf944`. This module owns only cosmetic
body-kit selection and local Stock/undo state. It is not linked into the
practice app, renderer, physics, network, garage UI or persistence layer;
project generation and activation remain the integrator’s responsibility. The
module lives outside auto-discovered core/renderer/platform/network roots to
keep all existing Xcode project outputs byte-identical.

- The original integer wire code (legacy 2-bit fields, extended wings,
  signature and selected workshop flags) is preserved. Typed decode refuses
  noncanonical or malformed input; `normalized` exposes the explicit legacy
  fallback policy for migration only. Raw fitting and slot reads reproduce
  the legacy no-op/default contract. Nothing changes the existing mechanical
  `TuningSelection`.
- `NativeBodyGarage` separates the equipped code from local undo per car,
  using the 33 source-authored vehicle IDs. Selecting the same part keeps the
  spare; a different part clears it; Stock/restore changes only its car.
  A fresh Stock toggle performs no write. The equipped-only accessor cannot
  leak the local spare into rendering/ghosts/network.
- Named looks preserve the existing sparse `garageBodyLooks` subdocument,
  detached normalized labels (including contextual Greek final sigma), stable row IDs and max six per car. No new
  storage namespace, whole-save overwrite or live storage migration is
  introduced. The exact three-way row-ID merge rejects conflicts atomically.
- A dedicated immutable appearance descriptor derives five typed keys
  `(vehicle ID, slot ID, authored part number)` from the unchanged integer
  code. The key is independent of GLB path, asset revision, materials,
  LOD, GPU handles and collider shape. Actual asset resolution and Garage UI
  remain integrator-owned. A missing model must not rewrite a saved choice.

## Reproducible verification

From the repository root, with Node and swiftc:

```sh
npm ci
sh native/ios/appearance/tests/verify-appearance.sh
```

The generator hashes the exact pinned original JS files before calling their
actual exports. It enumerates all 1,048,576 raw 20-bit values, retaining 5,400
canonical codes; all 216,000 slot-fitting transitions, 5,400 signature and
part readings, malformed integer cases, and 37,800 Stock/undo transitions
are captured. Native host checks compare every accepted/rejected raw code,
every resulting value, typed JSON decode/encode and unrelated car isolation.
Source JS tests are separate from compiled Swift evidence. The generated
oracle is ephemeral, not a game asset. No physical iPhone test or game
integration is claimed by this host gate.

The named-look gate adds 46 legacy/Unicode imports, 75 three-way merges, 198
insert/delete transitions and 27,000 derived stable key witnesses. Alternate
synthetic LOD/asset mappings preserve identity, not visual parity. Source
input is JSON-only and explicitly capped at 128 KiB per subdocument, with
malformed/oversized input refusing rather than overwriting local state.

## Actual ZXC front authoring pack (inactive)

The current source car (registry 31) is exported through its actual
`makeCar/customize` path. All five non-stock front options (Chin, Blade,
Attack, Signature and Workshop) preserve the entire original stock mesh
prefix and append only original source triangles. They retain exact
positions, float-decoded normals, original finish coefficients and index
winding across GLTFExporter/GLTFLoader round trips. The custom `_FINISH`
attribute preserves game material parameters; a generic viewer cannot
reproduce the legacy finish shader. No invented PBR or replacement model.
The two pack revisions A/B change vertex ordering and indices, **not the
art or LOD quality**; their bytes differ while every indexed triangle and
attribute is identical. They test payload replacement, not richer graphics.

The binding uses the existing catalog v1 from exact commit
`173cf8cc876df05af116f2e11d14b7c6a3e4f092` (both Swift and manifest hash
pinned). No copy of the catalog source or new format registry is maintained
here. An additive front part ID is
`vehicle.zxc-mobile.front.part-<authored number>`, with no legacy registry
ID or collider. Stock selects no additive asset. Current catalog names
its GLB format `blender-glb-v2`; these files are generated game-bake GLB
authoring inputs, not Blender-created models. The existing base geometry
and sidecar remain byte-identical with the same independent physics
reference. A catalog import descriptor is **not** a native runtime mesh:
the catalog deliberately rejects these GLBs for native admission, even
if the caller claims import capability. No fallback or implicit save write.

```sh
git fetch --no-tags --depth=1 origin 173cf8cc876df05af116f2e11d14b7c6a3e4f092
sh native/ios/appearance/tests/verify-zxc-front.sh
```

Actual Mac CI stages both complete catalogs and verifies all files via
CryptoKit, tests logical asset missing, file missing, byte tampering,
invalid collider authority, unsupported slots and native import refusal.
It keeps Stock/undo and saved names unchanged through both resource
revisions. Workflow output `ashley-zxc-front-authoring-only` contains
the ten source GLBs, two catalog descriptors and receipt, **not** the
already-existing base/islands files, a runtime package, a Metal mesh,
or an IPA. For a full staged catalog use the original assets at their
catalog package paths. Next: integrate the asset owner's real native
packed decoder and material pipeline; qualify visual output and body
attachments separately. Wings require stock-index removal semantics;
arches require existing visual wheel stance semantics. Do not silently
treat either as a front-style additive attachment.
