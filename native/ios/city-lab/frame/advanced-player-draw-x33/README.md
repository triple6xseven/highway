# X33 Advanced player — one existing immutable stock draw owner

**Qualification candidate only.** Base `fa816bd5069f6e05a76e22c346bb45e296877b43`
(tree `1be178adf1eddb5625623bdefbd3ef7b7632c6ba`). Original City source pin
`9c9b6057e748332cb172de3b7a96a4158debb9c6`; existing art source pin
`2bb35b1ea71b80acae63d5effbf8e616adc08274`; actual Ashley appearance source
`fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f` (`native/ios/appearance` tree
`6bd93c11701b2041c759f6105c1597246fc93d60`). This folder does not modify the
old player owner, renderer, physical session, Stage, project target, stable
build, or existing release. The X33 integrator explicitly selects the
sum-of-layers candidate. This is not a second geometry store or second
simulation/presentation owner.

## Why the old path cannot simply be switched on

`CityVehicleDrawPlan` has a useful sole private initializer including the
source order of the stock body/four wheel/optical index ranges. Its legacy
admission takes a legacy pose binding or a legacy shared Chase view, not
X32's actual advanced material/camera/appearance receipt. The old native
Metal player class only draws under that old capability. Instantiating a
second legacy binding or treating the old matrices as current would bypass
same-clock Recover, new camera, and effective Ashley appearance custody.
The old Chase path also provides a CPU-converted Metal clip matrix; X30
shared shaders instead use actual GL clip columns and convert z *after*
projection. Passing the former to the latter incorrectly converts depth
twice and can make actual road/vehicle contact incorrect.

The original stock Three solid body/wheels use DoubleSide, depth test and
write true, LessEqual, renderOrder -2 and -1 respectively. The old native
solid pipeline uses `.less`. X33 advanced selects `.lessEqual` explicitly,
without changing the old default. The original source optical draw is one
FrontSide transparent mesh with depth testing LessEqual, no depth write,
One/OneMinusSourceAlpha for RGB and alpha. Keep one authored optical draw,
not separate sort items for the subgroups. The X33 transparent-order owner
separately determines original ordering of that object against street glow
using the original full optical bounding sphere. Do not invent a fixed
order based on the truncated native sidecar bounds.

## One authenticated source and actual immutable buffer owner

* `CityAdvancedPlayerDrawPlan.prepare(materialOwner:frame:)` is read-only:
  accepts from the *actual* X32 material owner, which accepts the actual
  advanced pose/Chase and actual committed Ashley stock look. It uses exact
  source ids, physical-owner identity, snapshot, warp, tick, dt, eye and
  dimensions. Old/current owner checks require the actual owner; no equality
  of numeric data alone can prove ownership. It cannot issue new samples,
  ticks, camera, receipt, or pose. No input, physics, or appearance mutation.
* `make-player-overlays.py <fresh disposable directory>` checks exact SHA256
  of the three legacy files before output. It adds a same-file seam to the
  **existing** `CityVehicleDrawPlan` private range/model initializer and
  **existing** `NativeCityVehicleDraw` private sealed resource loader,
  reuses its command helpers, and generates a distinct shader entrypoint
  variant. This avoids copying those loaders or formulas into a second
  renderer. No tracked production file is changed by the script.
* Existing `ZxcMobile.json` and `ZxcMobile.materials.json` are byte-pinned
  to `3f818304af4fea4e524cf86d69e5c8757aaf7b44bcffe33037891f7c2cc46dca`
  and `26f39f7fe56b844365c1a4d0de5b8350d04a5f13063c8467d8dfa4d7e7eb2cfd`.
  The actual legacy private loader validates digest, schema, vehicle 31,
  paint C2CBD8 and rim FFFFFF, exact element counts/groups and ABI before
  allocating exactly four buffers (`1,415,328` bytes). A Stage owns one
  advanced player instance across frames, not one instance per frame or
  both old and new players for a single vehicle.
* Actual legacy body then four wheel commands use ranges 0..<45,948,
  45,948..<48,660, 48,660..<51,372, 51,372..<54,084, 54,084..<56,796
  from the stock UInt32 opaque index buffer. One optical command 0..<4,392
  uses the exact *original* post-halo source triangle order. The authenticated
  sidecar groups kind1/kind2, originally alternating runs
  kind0:24 (omitted by native resource), kind1:1968, kind2:828, kind1:768,
  kind2:828. The advanced-only loader restores sidecar spans
  `0..<1968`, `2736..<3564`, `1968..<2736`, `3564..<4392` once before the same
  single optical index buffer allocation. One optical draw, identical
  geometry, attributes, buffer bytes and one-time load; no extra per-frame
  work. The original legacy path still uses byte-identical grouped indices.
  The independent actual stock Three source verifier in the X33 stock look
  owner (`advanced-player-look-x33/tests/source-stock-contract.mjs`) compared
  all 4,392 indexed corners bytewise. Actual restored UInt32LE index SHA
  `a9b23c9e9870b951c6b0507fa4d8c490ad63dae9eebd09e4da1383ffbd9e9125`
  and original indexed XYZ Float32LE SHA
  `204163b3494a0b178783070d1b62fe1baa7613881e5ea5666e21b159e6803fe7`;
  1,596/4,392 reordered words. Legacy grouped UInt32LE SHA
  `3540ca4ee067059dc9f8a21ee995ae7b5f0d6851790571db9901d47cb7252837`
  remains unchanged.
  Model for optics is the sprung body. Six distinct 176-byte uniform copies
  use current original transforms, GL clip and eye/brake. No altered wheel
  offsets, body pose, brake response or custom art.
* Distinct `zxcAdvanced*` vertex/fragment entrypoints use exactly old dry
  analytic shader formulas and only add `z=0.5*(z+w)` after each vertex
  projection. This is exactly the same shader-side depth transformation
  selected by the composed City frame; no preconversion, no double sRGB
  encoding, no double alpha multiplication. Output is native linear RGB
  into the caller's `.bgra8Unorm_srgb` color target with `.depth32Float`.
* `NativeCityVehicleDraw.makeAdvanced(device:library:baseURL:sidecarURL:
  materialOwner:frame:)` returns nil for stale receipt before reading the
  asset; correct advanced library required. `isOwned(by:)` rejects a legacy
  owner even if the device happens to match. `prepareAdvanced(accepted:
  current:command:descriptor:)` is the candidate preflight before opening
  any encoder. The actual Stage admission integration supplies the
  `Candidate.materialFrameForPlayer` read-only accessor and scoped
  `current` callback; this X33 folder alone is not a Stage activation.
  Prepared carries current stage receipt, exact material and physical
  ownership, exact command/descriptor/color/depth identities, token and
  plan. `validateAdvanced(_:current:command:descriptor:)` verifies actual
  descriptor formats/usage/dimensions, camera, stage and source again.
* Caller sets viewport/scissor and owns exactly one encoder/command,
  clear, finish, commit, display. `encodeAdvancedOpaque(_:prepared:current:)`
  emits original body then four wheels once, `encodeAdvancedOptics` emits
  the one optical draw once after that same encoder's opaque phase.
  These methods never open, clear, end, commit, or present the encoder.
  Both check current source before/after, reject foreign encoder/token,
  wrong layer/reentrant call; a failed layer forbids publication of the
  partial command by the coordinator. Old callers retain the original
  legacy pipeline names, depth comparison, own viewport/scissor, and
  command behavior. X33 shared transaction/real Apple readback belongs to
  the separately assigned composed host and verifier.

The generator produces:

| output | SHA-256 |
| --- | --- |
| `CityVehicleDrawContract.swift` | `c85f81925f8d753b5f4afa86ee610ec9aefa21a3259ba50831e74c94d419d86c` |
| `NativeCityVehicleDraw.swift` | `a4d3525d60a7d4d21660487cf26647ae7f0c1866e9ab9894051b4350e5a3fb0b` |
| `ZxcAdvancedPlayer.metal` | `a2bb531cbb2ac35cfd38aa078bba274ecbbcdf4c78bb2daae9243cf4953d3c81` |

## Verification

Use the existing pinned X32 original physical replay and real Three r187
pose/Chase witness. Regenerate with the documented existing Node24
commands and the canonical X28 height field; regenerate the existing X32
obstacle pack. No copied oracle, asset, npm dependency or private user log
is committed here.

```sh
lab=native/ios/city-lab
q="$lab/frame/advanced-player-draw-x33"
node "$lab/world/vehicle-session/tests/generate-session-oracle.mjs" /tmp/oracle-recover.json --recover
python3 "$lab/frame/advanced-original-source-x32/verify-advanced-source.py" /tmp/oracle-recover.json /path/to/CityTerrainVisualContextV1/HeightField.r32f /tmp/advanced-source.json
node "$lab/frame/advanced-chase-world-x32/generate-world-oracle.mjs" /tmp/world-pack.json /tmp/world-witness.json
SWIFTC=/path/to/swiftc bash "$q/verify-player.sh" /tmp/oracle-recover.json /tmp/advanced-source.json /path/to/CityPracticeAdvancedAssetsV1 /path/to/CityPracticeAssets /path/to/CityTerrainVisualContextV1 /tmp/world-pack.json
```

The actual Swift 6.4.4 Debian13 `-O` host gate compiles the sealed 32 native
physics sources, real X32 owners, and actual imported Ashley selection
owner with its existing inert CPU asset-store fixture (no simulated Metal
implementation). Exact source tapes 66,157,197 and 14,876,247 bytes carry
SHA-256 `02a63e6044532aff10354becd779daa58e8839167f8cb2c1d10d4dfcea3aa2b7`
and `af7612dda719c693a770356ccdeab0936738689ec667e81b410919e4592cca2e`.
World pack SHA-256 `ace047060e89090078105f89f02167c6a871a502fd1d3ae2f9872e7ad4624182`.

Actual host result: 9,686 source raw ticks, 13 genuine same-clock Recover
operations, 3,080 original source samples, 2,702 current stock draw plans
in admitted X32 material region, 378 outside refused, four unsupported
physical steps blocked. 259,392 matrix elements max absolute
`2.842170943040401e-14`; 54,040 GL-clip/eye/brake uniform words
(51,145 exact Float32 bit patterns, max absolute `2.2918922e-15`). 8,085
stale/foreign check operations plus actual Ashley pending/committed A-B-A
behavior: pending B retains A, committed nonstock B cuts A, later identical
A is new custody and cannot revive prior receipt. Physical snapshots remain
unchanged throughout draw preparation, failure and retirement. Four
separately compiled semantic faults change actual GL depth, wheel matrix,
old-source acceptance, and the post-halo source index ordering; the harness requires the expected precise red
for each rather than treating compilation failure as a mutant kill.

## Explicit limits

The existing native dry stock analytic material and ordinary baked stock
wheel mesh are **not** full original live visual parity. Source owner's
actual Three witness established `closeCarDetail:true` for the live hero:
normal source wheel 1,118 vertices, close 1,114, both 2,712 indices; original
body and full optical object unchanged. Original optical full mesh includes
kind0 halos; existing authenticated native sidecar excludes them. The real
source full optical sphere (original position SHA
`903730b22f221a31a07f8ee8182110c05b2e738bd11e901535b7266c5a198eea`)
center `[0,0.9126139283180237,0.019661664962768555]`, radius
`2.4088959782697184`, 919 vertices/4,416 indices is used by the independent
X33 ordering owner. There is also original fog, submerged/look/wet/detail,
actual source post-color reflection gain and local effects not fully
ported. No checker accepts a nonstock committed Ashley kit, out-of-region
material, airborne/tumble, reduced-motion alternative, cockpit, arbitrary
quality/weather, or unrelated physical owner. Do not hide these debts by
calling an approximated analytic shader a real original WebGL material.
The host seam is evidence of CPU custody, source transforms and immutable
draw ABI only. Real Apple SDK/MSL compile and actual Metal readback are
separate X33 integrator gates; physical iPhone frames, FPS/thermal behavior,
full City coverage, final original image parity, and production release are
not established here.
