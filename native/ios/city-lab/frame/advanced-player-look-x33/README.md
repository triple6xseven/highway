# X33: original stock player optical / street glow ordering

**Qualification only.** This is a new, narrow read-only ordering owner, not a
new renderer, player material, physical session, GPU/Stage owner or
production activation. The existing X32 typed Stage candidate and actual
Ashley `ZxcAppearanceSelectionOwner` remain authoritative. The root shared-pass
transaction owns the enum and draw sequencing. No caller-supplied raw camera,
model, distance, look, light subset or sort key enters production admission.

## Exact source contract

Original City source `9c9b6057e748332cb172de3b7a96a4158debb9c6`, `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`, Three r187. Exact existing art
revision `2bb35b1ea71b80acae63d5effbf8e616adc08274`; original and art versions
have identical SHA256 on all **97** provenance inputs. Existing immutable
`ZxcMobile.json` SHA256 `3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca`
and material sidecar `26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd`
are unchanged. Stock ID31 C2CBD8/FFFFFF, no custom plate, kit or stripe.
Original body/wheels use DoubleSide, depth test/write, LessEqualDepth,
normal disabled opaque blending and render orders -2/-1. The original single
combined optical object uses FrontSide, LessEqualDepth, depth test, no depth
write, CustomBlending One/OneMinusSrcAlpha, render order 0. Source street-glow
Points have additive RGB `SRC_ALPHA, ONE` and alpha `ONE, ONE`, depth test,
no depth write. Source meshes and original shaders are reconstructed directly
by `tests/source-stock-contract.mjs`, including actual source shader hashes.

The original combined optical geometry has **919 vertices, 4416 indices**.
Its index-kind runs are halo0 24, pane1 1968, cover2 828, pane1 768, cover2 828.
The existing sidecar deliberately omits halo0 and groups the remaining
903 vertices and 4392 indices by optical kind. Do not equate this isolated
sidecar's grouped order with the original transparent draw order. After the
omitted halo, the exact source sequence in grouped sidecar index coordinates
is `[0..<1968, 2736..<3564, 1968..<2736, 3564..<4392]`. All **4392** actual
Float32 XYZ corners match the original sequence bytewise (SHA256
`204163b3494a0b178783070d1b62fe1baa7613881e5ea5666e21b159e6803fe7`); correctly
reordered native UInt16LE index bytes SHA256
`b0bb7d631fb1a5a4deeadef76625b6d471d97278341c3307e9e9446be01ff248`.
This is not a GPU execution receipt, and this owner does not upload/repack/draw.

Original r187 `WebGLRenderer.projectObject` uses Vector4 sphere center
`applyMatrix4(object.matrixWorld).applyMatrix4(_projScreenMatrix).z`, **without
perspective divide**. Both original objects have equal group/render order 0;
`reversePainterSortStable` then compares descending clip Z, and uses actual
object IDs for exact ties. No source creation ID authority in this native
path, so equal or near-equal unknown ties refuse rather than guess.

| Original full geometry | Original sphere center | SHA256 Float32 positions |
|---|---|---|
| Complete street glow Points (2497) | `[-0.01300048828125,30.118191719055176,0.00048828125]` | `58bbf9056b922a3e188138455eb7cbade7757d02a5d69770d723fa5e6bc4a1eb` |
| Complete optical Mesh (919) | `[0,0.9126139283180237,0.019661664962768555]` | `903730b22f221a31a07f8ee8182110c05b2e738bd11e901535b7266c5a198eea` |

Optical sphere center transforms by the actual accepted **same** sprung
body affine transform and same GL clip matrix; street sphere world matrix is
identity. The omitted-halo 903-vertex subset alone has center Z
`-0.24683833122253418` (incorrect for original sort). Original glow window
changes submitted draw range but never invalidates cached world bounding
sphere. Independent actual original `local-lamp6033` source damage witness:
first impact at tick 24, bulb Y goes 10.871844291687012 to -4000; across 97
actual damaged rows the warm cached sphere remained constant. Recomputing a
cold/damaged sphere would instead put center Y at -1968.770751953125.

## Owner lifecycle

- Construct `CityX33TransparentOrderOwner(materialOwner: actualOwner)` once
  for the actual advanced scene. `prime(_ initialMaterial:)` may run before
  asynchronous resource allocation (and does **not** make a draw receipt).
  Requires actual current accepted material, presentationIndex=0, zero
  display interval and zero/empty actual physical street-damage history.
- `prepare(accepted:current:)` runs only under the actual X32 live typed
  admission scope. Validate actual physical ID/snapshot/camera/material
  identity, scoped flags and exact look from the same existing Ashley
  owner. Check current before and after the synchronous real material read.
  A first actual candidate may prime lazily if the initial conditions hold.
- Warm globe provenance persists through same-source Recover/resize, not a
  new physical owner or failed camera continuity. Late unprimed/damaged
  first view cannot fabricate the cache. Stale/foreign or nested callback,
  scope revocation, altered/unsupported kit, ambiguous sort, retirement
  fail closed. No sort result authorizes command submission or presentation.
- No production app changes in this folder. Current scoped original clear
  view only: no rain, lens effects, original halo0, tire smoke, other
  transparent families, original full game, or device/Metal/FPS readiness.
  Existing native dry analytic shader is **not** exact browser source
  shading: the original even in clear City has nonzero submerged tint,
  original fog, tone mapping and output color/gain; group ordering is not
  pixel parity.

## Verification

Linux Node v24.24.0, Three r187, Swift 6.4.4. Fetch already-pinned source/art
and Ashley commits locally if missing, install locked repository Node
dependencies; tests take no network. Use independently generated source
witnesses from the X33 source owner (actual original Three render-list and
source traces, not native-generated values). Tests deliberately use the
existing actual shared-pass enum source supplied by the integrator.

```sh
node native/ios/city-lab/frame/advanced-player-look-x33/tests/source-stock-contract.mjs
node native/ios/renderer/assets/materials/export-zxc-materials.mjs --check
bash native/ios/city-lab/frame/advanced-player-look-x33/tests/verify-source-order.sh \
  advanced-source.json order.json native/ios/city-lab/frame/stage-advanced-metal-x33/CityX33SharedPassTransaction.swift
```

Source order witness SHA256
`0b4873512a5bc9baea2b4ad70a3ee2b1d391c89b4ff122e352b511d566baacc1`, advanced
source SHA256 `af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`.
All 3080 source rows, 1814 glow-first, 1266 optics-first, no ties, exact
clip Z error 0.0, minimum gap 3.2979554724228812. Malformed/NaN/projective
model and ambiguous-tie controls rejected. Compiled mutants reverse comparator,
actual 903-vertex subset center, damaged recompute center and perspective
divide must reject independently.

`tests/verify-actual-order.sh` uses the exact existing X32 9686-tick original
replay, adds typed actual order checks without modifying X32 source, and
uses exact Ashley owner with its own original host fixture. Arguments:
canonical original recover tape, advanced source tape, regenerated material
oracle, legacy City resource root, advanced resource root, terrain context
root, original chase-obstacle pack, exact Three order witness, canonical
original street tape (for real lamp6033 impact), actual shared-pass Swift
source. Regenerate material oracle using unchanged X32
`advanced-look-x32/tests/generate-material-oracle.mjs`. It tests typed
material authority, not a complete Stage Candidate/Metal frame; the latter
requires the separate root integration qualification and real phone evidence.

Observed Linux typed replay: 2702 admitted (1814 glow-first, 888
optics-first), 18 genuine initial primes, 2738 order negative checks,
378 west source material refusals and 4 original blocked physics rows;
13 Recover, 203 viewport resizes. The actual native local lamp6033 hit at
original tick24 is accepted with a warm cache; cold actual damaged-first
prime and lazy order both refuse. Existing X32 material checks retain
215910 exact and 250 bounded words, plus 8877 existing negative checks.
Original immutable exporter check and four existing native material tests
also pass. None of these CPU checks is an Apple GPU or playable City proof.
