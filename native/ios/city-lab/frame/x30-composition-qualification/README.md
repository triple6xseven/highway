# X30 independent offscreen composition QA

Owner: this directory only. Base: exact X29 source `53ede9d1ff2c5b68dea03ac3bb2bceeda78fd3a7` /
`aa7996aa1ee80776486861e9cb6b4551a6a0cdfb`. This is a **test** of the
shared-pass seam, not an app, new renderer, server authority, or production
binding. It does not activate City; it never commits the coordinator's
private command buffer, presents, installs, signs, or dispatches CI.

## Exact fixture archive and host gate

The X29 sealed Apple component archive (2.8 MB compressed, SHA-256
`001bedf8c1d08c2c9f76277d397adf7e7095427b7c29c0d111362a7a1846cbb8`)
contains **182 regular leaves, 18,861,748 uncompressed payload bytes**.
The extractor checks the complete archive hash before reading the bounded
tar, then its pinned manifest (including exact X29 source/tree), 181
per-leaf SHA-256/size receipts, paths, unique case-folded names, regular file
types, and exact distribution notices. It calls the existing moving traffic
owner's input validator, including the 144 original GL references. A one-bit
change is refused before a fresh destination is created. There is NO
network, regeneration or extraction to existing paths.

```sh
q=native/ios/city-lab/frame/x30-composition-qualification
bash "$q/verify-qualification.sh" --host /path/to/Highway-X29-sealed-Apple-component-fixtures.tar.gz
```

The host gate also verifies the complete original 14 City visual package
files (5,719,139 B), and stages the *separate* two physical owner files
(194,584 B) from verified traffic fixture bytes under their exact
`CityPracticeAdvancedAssetsV1` names before invoking the owner checker.
Neither the legacy visual package nor the visual renderer widens physics.
For a separately isolated owner worktree, `X30_TRANSACTION` can name the
exact real `CityX30SharedPassTransaction.swift`; after composition it
defaults to the adjacent source owner. No test-generated production stub
is used.

The Swift executable drives the **actual** shared-pass transaction closure
seam and independently observes preflights, one open, the four exact layer
callbacks with counts and one close. The observation key includes separate
owner/epoch/view/appearance/target IDs even when physical ticks repeat.
Synthetic observation mutants are not assertions about production source
authority. The positive trace is checked against an independent sequence,
and a compiled reversed-opaque transaction-source mutant must actually
fail. An independent reference rectangle/depth walk also cross-checks the
explicit expected sample sheet and four draw mutations; this isn't a GPU
emulator or renderer parity result.

## Real Apple gate, not inferred from host

```sh
bash "$q/verify-qualification.sh" --iphoneos
bash "$q/verify-qualification.sh" --macos-metal
```

The first requires a genuine Darwin iPhoneOS SDK, typechecks the Metal target
helper and real transaction source together, and compiles a separate probe
MSL library. It is an SDK test only. The second requires a real default
Metal device with a nonzero registry ID; it explicitly rejects known
software/virtual/simulator device names, and never falls back to a
simulated GPU or a mock encoder. A pass records the actual device name,
registry ID and real completed command-buffer readback. The positively
executed device test still cannot certify a physical iPhone, a displayed
frame, or game performance; a hosted device with unavailable capabilities
is a failure, not a skipped green check.

The GPU probe uses **seven synthetic colored quads inside the actual
shared-pass transaction**, not fake original City meshes. The exact
BGRA8Unorm_srgb/Depth32Float single-sample, same-object attachments have
one initial clear/store pass. Color and depth are private; the readback
blit is appended once to a command not yet enqueued, then waited to actual
terminal completion. Deep yellow street overdraw must be hidden behind
traffic; equal-depth opaque ordering must put street over traffic; both
visible additive glows must survive (no glow depth write). Uncovered border
and unchanged terrain samples detect a second clear. Separate real Metal
negative controls reverse the draw callbacks, clear all or only depth in a
second encoder, and incorrectly write glow depth. Foreign descriptor depth
and both foreign attachments must be rejected before rendering. A genuine
private command with an encoded terrain/clear then invalidated by a
same-clock cut is discarded, never submitted; readback of the previous
accepted target must still match exactly. A direct stale submission guard
must refuse before committing. A successful Metal command is never
reported as a drawable/presentation receipt.

## Full source composition gate (separate)

The X29 archive does **not** contain the source street mesh archive, an X30
logical frame or a new IPA. It cannot alone certify that all City layers
are present. For the actual X30 source GPU case, use:
1. This exact archive and its independently verified owner leaves.
2. The X28 original **19 models / 8,880 vertices / 13,320 indices** street
   pack exported from the pinned JS tree, with the original 310,800-byte
   `StreetMeshes.native.bin`, `street-mesh-catalog.v1.json` and
   `StreetMaterial.source.bin` (7,786 B), authenticated by the X30
   `package/composed-visual-v1/stage_visual_assets.py` and immutable
   `CityComposedVisualResources`. Do not substitute fixture geometry or
   publish a partial archive as complete source composition.
3. Three real SDK-compiled component libraries: X29 generated terrain
   context MSL, original moving traffic X29 material MSL, and X30 street
   opaque/glow MSL. Keep their native owner source checks and source-specific
   Metal parity gates separate.
4. Instantiate `CityX30SharedMetalCoordinator` with that exact admitted
   resource, genuine legacy/advanced owners and one isolated logical
   session. Resolve one real camera/look and snapshot, with common clips,
   viewport, material, appearance and actual current layer receipts for the
   same frame. Use a scene with nonzero terrain, moving traffic, opaque
   street and glow contributions. Call the actual `encode` -> coordinator
   `readback` (the command buffer is private); a tested
   `X30MetalTestTarget` can supply matching offscreen targets.
5. Check every returned layer contribution and target size against the exact
   source packet, plus readback color/depth/occlusion source witnesses.
   Repeat with stale/foreign same-tick logical frame and mismatched target
   and require no accepted new frame or altered accepted target; cut/Retire
   must not turn GPU completion into a presentation event. Also preserve
   the source's stock front/glow order and resource identity across cuts.

The sentinel probe is an independent preflight for that full composition
gate, **not its substitute**. Linux verified the archive and transaction
checks; this directory has not executed a genuine Apple SDK, GPU, actual
composed-source render or handset. No city-wide visuals, live Stage,
physical coverage extension, package release, or FPS result is claimed.

### Exact executable controlled perspective scene

The X30 logical corpus uses real original *orthographic* broad views, and
must not be passed to the centered perspective street uniform contract.
The additional generator in this directory captures the same source
`same-position-warp` orbital initial state (tick 0, x=0, z=127), from
the exact pinned X30 corpus, with the original Three r187 **perspective**
camera (75°, 852×393, eye [0,140,127], near .1/far 800, reach 400).
It drives the genuine original JS terrain/street/traffic view functions
using that one camera and stock physical state; no render loop, external
art, audio or generated substitute mesh.

```sh
node "$q/generate-perspective-fixture.mjs" /path/to/x30-cut-source.json /path/to/locked/three /tmp/perspective.json
python3 "$q/verify-perspective-scene.py" host-fixture /tmp/perspective.json /path/to/CityComposedVisualAssetsV1 /path/to/CityPracticeAssets /path/to/CityPracticeAdvancedAssetsV1
python3 "$q/verify-perspective-scene.py" iphoneos
python3 "$q/verify-perspective-scene.py" macos-metal /tmp/perspective.json /path/to/CityComposedVisualAssetsV1 /path/to/CityPracticeAssets /path/to/CityPracticeAdvancedAssetsV1
```

The generated source fixture is **38,654 bytes**; SHA-256
`a16f757d7bfdbaee0a0af9cce89b4776088702bb046d54fc77705f5fa1d7c257`
(two byte-identical actual generations). It is separately transferred as
test input, not committed as a game asset. The native host executable
builds the 73 real component/source files in one Swift module, compares
all 32 source terrain rows, all 49 moving candidates and seven actual
matrix rows (5 sedans/2 trucks), all 132 scoped street rows and exact
ordered model batch IDs, and 40 glow candidates. The exact expected draw
counts are **3 terrain + 2 moving traffic + 15 street opaque + 1 glow**.
Old-frame/currentness refusal is tested through the actual logical owner.
No real player appearance render is present: the opaque generic
appearance test token is a controlled observer, not an Ashley or body
asset replacement.

The `iphoneos` gate adds all actual Metal owners and the real full
coordinator to the same deduplicated source list, typechecks on the real
arm64 Apple SDK, and compiles the three separate exact component MSL
libraries. Unrelated existing Stage/legacy renderer bodies remain excluded
by their existing host-only compilation flags; the actual X30 Metal
component, coordinator and source witness are enabled and typechecked.
The `macos-metal` executable runs the actual source frame through
`CityX30SharedMetalCoordinator.encode` and its own private-ticket
`readback`, checks exact draw calls and nonclear pixel variation,
compares actual terrain-only readback to require nonterrain visible pixel
contribution, rejects stale same-clock encoded and frame tickets, foreign
same-numeric source, and wrong target dimensions without altering the
accepted target. A fresh same view redraw must match the accepted pixels.
This is a fixed-material source geometry composition test, not a fully
source-equal scene lighting reference, gameplay Chase, or full City GPU
parity.

**Status:** exact perspective source + native source plan, shared-pass
oracle, archive and portable negatives tested on Linux Swift 6.4.4.
Actual X30 SDK/Metal source frame and synthetic Metal probe still require
the separate real Apple gate; no runtime or IPA claim.
