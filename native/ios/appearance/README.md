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


## Actual ZXC body authoring pack (inactive)

The current source car (registry 31) is exported through its actual
`makeCar/customize` path. All 28 authored slot choices (including five stock
choices and explicit Wing None) are mapped. The 22 new accessory meshes use
only original source triangles. All 5,400 valid combined kits are proved
against actual source geometry, using the exact oriented triangle multiset
including duplicate counts. Stock vertex prefix is unchanged, and stock
indices are unchanged except the exact authored factory-wing cuts.

The GLTFExporter/GLTFLoader round trip preserves exact source positions,
float-decoded normals, original finish coefficients and index winding.
The custom `_FINISH` carries game material parameters; a generic viewer
cannot reproduce the legacy finish shader. No invented PBR or replacement
model. Two pack revisions A/B change vertex ordering and indices, **not the
art or LOD quality**; bytes differ while every indexed triangle/attribute
is identical. **Supersedes earlier authoring artifacts:** Three r187
`Float16BufferAttribute.getComponent` returns raw half words rather than
shader-facing values; the original GLB exporter inadvertently serialized
those words as float numbers. This revision uses original getX/Y/Z/W
accessors, compares every individual part against independent half-float
decoding, and verifies valid stock shader finish ranges. Geometry/indices
and durable selections are unchanged, but GLB digests intentionally change.
Do not use the older authoring packs for material rendering.

The binding uses the existing catalog v1 from exact commit
`173cf8cc876df05af116f2e11d14b7c6a3e4f092` (both Swift and manifest hash
pinned). No copy of the catalog source or new format registry is maintained
here. An additive part ID is
`vehicle.zxc-mobile.<slot>.part-<authored number>`, with no legacy registry
ID or collider. Stock selects no additive asset; Wing None explicitly
removes factory wing without adding any geometry. Current catalog names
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
invalid collider authority, unsupported slots, changed base revision and
native import refusal. The full assembly plan verifies all 5,400 kits in
both packs; 5,594,040 source accessory triangles per revision. The independent
source exporter proves the factory wing's two exact half-open ranges in
the original stock opaque body index buffer: 12198..<12372 and
25956..<26130 (116 triangles). It maps all 45,948 native body indices to
actual source positions, after source glyph/degenerate removal. The Swift
plan admits those ranges only for the exact certified base SHA; future
base revisions need their own qualified range witness. Arches retain the
original visual wheel-X stance offsets 0/0.028/0.067/0.073/0.067 metres,
checked against all four actual source instance transforms at rest. This
is not a new physics wheel-track setting; dynamic steering remains owned
by the existing renderer/physics integration.

Stock/undo and saved names stay unchanged through both resource revisions.
Workflow output `ashley-zxc-body-native-pack-candidate` contains 44 corrected
source GLBs, 44 native packed candidates, four catalog descriptors and
receipts, **not** the already-existing base/islands files or an IPA.
For a full staged catalog use the original assets at their catalog package
paths. Next: qualify actual visual output, wing index suppression and visual
wheel transformations in Metal. No renderer, Garage UI or device acceptance
is implied by these host tests.

## Native packed accessory candidate

Reuses the existing 128-byte `HWNMESH1` v1 envelope used by Palm layout 1
and Helios pool layout 2 (verified neighboring source commits
`e465364` and `47bbd4a`). The latest City tower branch `77140fa` uses
separate position/tint/UV buffers, not a new envelope layout. The current
chase-stage branch `257e958` has the same exact ZXC material Swift/shader
files as the Ashley source. Main `4305507` is the release/workflow branch,
not the composed City runtime; do not merge its web tree over this lane.

Candidate namespaced layout ID `0x5a584301`, flags 4: Float32 position3,
normal3 and raw decoded signed finish4, disk stride 40, UInt16 indices;
root zero, bounds and originating GLB SHA in the existing header. No shared
layout registration has been made; the integrator must approve the ID.
The existing catalog `native-mesh-v1` identifies the packed artifact.
The source GLB digest remains separately recorded as a provenance receipt.
Both revisions use the same stable component IDs; 44 exact payloads. Revision B reverses the vertex table and remaps all indices. Individual bytes and digests must differ; the indexed GPU attribute stream must be bit-identical. The receipt and native tests check both properties, rather than mistakenly requiring raw A/B buffers to match.

At admission the Swift decoder validates actual catalog/material/mesh
capabilities, payload size/hash, envelope, source hash, layout, offsets,
bounds, finite values, signed finish and index ranges. It expands once to
the *existing* `ZxcOpaqueVertex` (48 bytes, field offsets 0/16/32), not a
second vertex struct or a raw 40-byte binding to the shader. MAC host
tests compare the exact expanded buffer bytes and UInt16 indices to
independent authoring-side SHA-256 receipts and reject nine deliberately
authenticated bad payloads plus a post-admission tamper. No GPU draw claim
follows from the host ABI test.

Integration gate: actual Metal upload/readback and draw using the existing
material shader; cache filtered 45,600 stock body indices for Wing None,
leaving wheels and optical groups unchanged. Nonzero cosmetic stance must
move each visual wheel outward at neutral and nonzero rack; keep stock
fast path and the existing stock-only contact support under roll/pitch.
No physical width/rack, simulation, common renderer, or Xcode edits here.

## Vehicle-only actual Metal qualification

`ZxcAccessoryMetal` owns one shared opaque pipeline (the existing
`zxcMaterialOpaqueVertex` / `zxcMaterialOpaqueFragment`), its depth state and
immutable per-mesh uploads. Bind the real 48-byte GPU ABI and UInt16 index
buffer once per draw. There is no import, buffer allocation, readback or
synchronization on the encode path. It takes the caller's existing sprung
uniforms; it neither samples nor updates physics or cameras. The candidate
is not part of the shared Xcode project yet.

The separate ARM Mac CI gate requires an actual Metal device and shader library:
44 GPU blits of uploaded vertex/index data to independent SHA-256 receipts;
22 accessories × two deterministic views/poses; exact repeat A/A and
equivalent-revision A/B for each pose; visible non-flat pixels, coat response
and no draws for invalid uniform values. Real stock body/optics are drawn
with and without one front accessory in the same pass, retaining existing
opaque-before-optical ordering. Stock and fitted repeats are exact; a
genuine visible front change must exist across the two views. The harness
has no terrain, so it does not weaken or claim the existing City repeat
gate. Real iPhone SDK compilation is a separate step, not an app run.
Full kit composition, Wing None, stance with steering and shared scene
admission remain independent gates.

## Whole-kit preparation, mask and stance candidate

The exact stock Wing None mask caches 45,600 remaining stock body indices
(two authored ranges / 348 indices suppressed), never edits stock wheels,
optics or the verified collision footprint. Zero cosmetic stance returns
nil, preserving the existing stock grouped draw. Nonzero stance returns
four side-specific visual uniforms; actual source Three wheel transforms
use the widened rim x in the visual Ackermann denominator. The committed
rack angle, physical wheels and support maps remain untouched.
`zxc-stance-oracle.mjs` samples the real original makeCar/drive matrices
(75 cases, 300 wheels) at zero and both steering extremes; the native gate
compares local and rolled/translated output and exact stock index digests.

`ZxcAccessoryKitStore` binds one verified catalog revision to a private
identity. Preparation admits every requested part before publishing cache
additions. Current maximum 22 distinct meshes / 512 KiB, with exactly
432,324 uploaded bytes for the qualified source revision. Stock is empty;
a failed selection cannot partially commit a cache. Render receives a
prepared immutable snapshot, no package I/O or buffers created in that
frame. Foreign owner snapshots fail closed, and no global cache or
runtime activation is introduced.

The additional real Metal gate uses a test-only base split witness with
the actual material shaders and existing optics; checks every 5,400 kit
selection in two revisions, exact stock restoration, exact full signature
A/A and A/B, visible Wing None/widened/fitted changes at neutral and rolled
poses, transactional failure on a tampered last part, and rejection of
foreign prepared snapshots. No shared Xcode/renderer changes. Physical
iPhone validation and integration of the cache with the live frame owner
remain separate.


## Independent Apple qualification and artifact handoff

The hosted ARM runner cancelled before executing any step in run
52304693610. The Intel macOS host/SDK and actual Apple ARM Metal jobs
are therefore separate: the former verifies the source oracle, Swift
host, full offscreen test typecheck and iPhoneOS shader compilation;
the latter remains a mandatory real-device Metal readback gate. It
runs only after host parity succeeds, downloads the exact same-run
qualified artifact and restores existing pinned stock files from the
checkout (SHA-256 and length checked). It does not re-export or change
the meshes. The restoration witness independently refuses tampered,
missing and unlisted payloads before the artifact is published.
Host/SDK success is not Metal execution; neither is physical iPhone proof.

## Current-selection authority and City axle phases

The reviewed canonical City owner has distinct committed front/rear
wheel spin. The widened local transform now preserves both phases in
Double precision (the Canyon adapter deliberately uses zero phases);
the original Three.js wheel-instance oracle adds 450 steering/phase
cases / 1,800 matrices, including reverse and independent axle phases.
See [CITY-INTEGRATION.md](CITY-INTEGRATION.md) for the exact shared owner
and separate versioned cosmetic receipt boundary.

The current-selection owner seals every prepared result to a unique
request generation, preventing the A→B→A late result from being rebound
to a later identical kit. A host test links the actual owner to a
deterministic test-only store and executes all 48 completion orders
(144 stale completions rejected) without claiming GPU execution. The
real kit GPU fixture additionally exercises current store identity,
failed preparation, reentrant refusal and retention of an old submitted
snapshot through an actual command's terminal wait.

The first separated GPU job also cancelled before any steps on
macos-15 (52307977189 / 161774928398); host and iPhoneOS SDK were green.
The next host job probes actual Metal-device availability on its already
assigned Intel runner and runs the same GPU fixture only if an actual
Metal device is returned. Nil is recorded as unavailable, never as a
GPU pass. The independent Apple ARM GPU gate remains mandatory.

## X34 native garage integration lane

The existing stock/kit measurements above are for `fc5f2e3`. The next lane
adds the source-ordered City advanced-player adapter, persisted Swift garage,
UIKit body board, exact presentation-confirmation bridge and Kaido authoring
pilot. See [X34 handoff](integration/X34-HANDOFF.md), [garage UI](ui/README.md)
and [asset pipeline](pipeline/README.md). These are explicit single-product
integration inputs, not an activated release; check the current workflow's
actual Apple results and the physical device gates separately.

See [Saved looks](looks/README.md) for the original named kits with guarded transient preview, and [Kaido base](pipeline/kaido-base/README.md) for the source-authenticated next vehicle body/wheel material and buffer contract. These do not modify the live shared City or physics owners.

See [native mechanical setup](tuning/README.md): original typed selection/calculation, separate saved future-drive values and UIKit controls, without implying the current stock-only Stage has installed a modified tune. The latest exact X35 pacing graph has a separate SDK qualification mode.
