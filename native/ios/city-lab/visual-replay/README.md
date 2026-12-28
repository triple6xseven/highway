# Partial City visual replay — original immutable frame admission

Inactive host integration of the existing four-owner Helios Plaza scope.
This does **not** link City into the iOS app, add a stage, replay input,
advance simulation or claim a rendered/playable City or an iPhone FPS gain.

## Exact source and asset join

* The world, ownership, 3 m height lattice and terrain receipts use City v4
  `9c9b6057e748332cb172de3b7a96a4158debb9c6` (`src` tree
  `b6ee798ba74c022ec92094864d083bbe56fb7cd1`). Owners are 170, 171,
  188, 189. The 12 physical Palm IDs are 6559, 6562, 6564, 6567, 6570,
  6574, 6597, 6600, 6602, 6605, 6608, 6612.
* The authored Palm import/pack/material source is
  `2bb35b1ea71b80acae63d5effbf8e616adc08274` (`src` tree
  `bdbde5d7dbbece7035d350a02891de8e59e17daf`). Keep this art pin distinct
  from the physical placement namespace. The source verifier checks exact
  Git blob identity across both revisions for the original GLB, island
  resolver, street-plan, nightlife, leaf-light, grid/atlas, street damage,
  forest-window and paving files; it invokes the actual **world-pinned**
  original Three r187 `makePalms`, not a translated JS matrix formula.
* `CityVisualReplay.install` authenticates the existing `palm-catalog.v1.json`
  and exact packed file using the asset owner's normal verified native LOD
  path and `NativePalmPack` reader; the reader authenticates again on load.
  The only currently supported tier is the authored native mesh. Import-only
  GLB, additional/different LODs, changed payloads/source/layout/materials
  and self-rehashed unsupported terrain are refused, not silently mapped to
  another model. The same validated descriptor installs through the existing
  `CityFrameBinding` only after all resource checks have passed. Failed
  replacements leave the previous generation and existing packed bytes intact.

## Plan only: existing owner, immutable evidence

1. The existing stage/world owner admits its `CityTileWindow` and constructs
   `CityRenderFrame` with the replay's authenticated generation and the
   selected candidate IDs/projected sizes. The existing cache owns its lease,
   revision and resident-set identity. A candidate is requested *before* the
   Palm owner's visual-hit hide test. The scope does not implement/reorder
   the whole forest's frustum, distance, eco pool or shadow selection.
2. The caller supplies `CityVisualReplaySample` copied from that committed
   frame tick: the original visual time and scoped owned Palm hit receipts,
   with stable `CityPlacementID` keys and reduced-motion setting. Do not
   synthesize `hit.at`, velocity, regeneration time or active time from a
   frame callback. The original source physical simulation/hit owner is not
   part of this fixture. Host hit inputs are controlled source presentation
   tests, not evidence that native City collision already works. Mismatched
   tick/ID, nonfinite/out-of-owner hits (including culled owned hits),
   unsupported common replay coordinates or resource mismatches are refused.
3. For each requested candidate, the replay reads the immutable frame's
   canonical collider X/Y/Z and **original separate angle/scale**. It delegates
   current hit/fall/hide/regrow/nearest image to `NativePalmInstance.matrix`
   exactly once, and constructs one `NativePalmDrawBatch` from the returned
   models. It does not duplicate that formula or reuse the frame owner's
   previous intact-only host matrix witness. The existing binding continues
   to supply its independent intact witness; this lane does not change it.
   Hidden/culled/falling/zero-size/growing models never delete or edit the
   underlying 12 stable physical collider records or invent a new collision
   shape. Contact-bin-only IDs are not another placeable Palm.
4. Exact original terrain geometry remains owned by `CityTerrainPack`. The
   plan verifies shared base heights against the current frame window and
   returns four real source patch descriptors per resident owner, the source
   shared index template, byte offsets and nearest periodic origin. It keeps
   the qualified terrain payload/shader source digests separate from the
   Palm asset generation. It allocates no new per-patch vertex/index arrays,
   changes no physics heights, and does not derive a floor or material from
   visual geometry. Source geometry payloads are **145,696 bytes** (77,188
   Palm geometry + 68,508 terrain mesh) shared by the scope; a full Palm
   instance batch is at most 12 × 64 = 768 bytes. These are geometry/constant
   byte counts, not a Metal heap or application memory measurement.
5. A plan is captured evidence, not a command submission. At the point of
   use, `withAcceptedDraws` rechecks its resource key and the original frame's
   existing world lease/revision and visual generation. It supplies the
   canonical `NativePalmDrawBatch` (direct input of `NativePalmMetal.draw`)
   plus the exact immutable `NativePalmPack`, `CityTerrainPack`, and geometry
   draw descriptors inside a synchronous nonescaping callback. A stale plan
   is refused even when the new lease reuses the same numerical revision, or
   the newly installed descriptor has identical bytes. A repeated fixed pose
   in the same valid lease is intentionally replayable. The app integrator
   still owns `NativeStageModeCoordinator` run/tick authority, suspend/drain,
   actual GPU command submission/lifetime/completion and camera/weather.
   Captured plan values do not confer later live-submission authority.

No terrain stock material/late scene ink/textures, water/pools, structures,
PC terrain shader, other scenery, real camera/draw order/compositor, or
actual GPU submission is qualified by these geometry receipts. Never use a
flat fake palette or an unverified Metal shader as a surrogate for the
original scene. Next hook once terrain's real Metal material and other
resources are independently qualified: one explicit same-run fixed-pose
composite Apple test using the accepted plan, source camera/lighting,
original geometry and actual completion/readback, then only a separately
qualified stage/device path. The current lane never bootstraps that app path.

## Reproduction and tests

From the checkout, with Node 24, matching existing locked Three dependency
(0.187.0), Swift Foundation host, OS SHA-256 or CryptoKit. A sparse checkout
can use `HIGHWAY_NODE_MODULES` to specify the installed matching dependency
directory. Source archives cover the exact pinned local JS/JSON and authored
GLB only; no external assets, network or audio retrieval.

```sh
bash native/ios/city-lab/visual-replay/tests/verify-city-visual-replay.sh
bash native/ios/city-lab/visual-replay/tests/verify-city-visual-replay.sh --negative-controls
# Optional actual Apple SDK compiler only (no Metal execution):
bash native/ios/city-lab/visual-replay/tests/verify-city-visual-replay.sh --ios-sdk
```

The legacy intact frame (no native hit admission) is a real red control:
at original `hit.at=0`, age 1.8001 on site 6567, the old frame still emits 12
model placements and original `makePalms` emits 11; required exit code 17.
Then 31 actual JS source cases verify 343 matrices, all 16 Float32 lanes exact
(zero sign equivalent in JSON), five hidden and two collapsed source boundary
rows, and 480 terrain draw receipts across seven torus/seam poses, partial
owner eviction/reentry, source frustum/reach/eco selection, multiple/future/
cleared/zero-axis hits, reduced motion and fall/regrow times. The independent
source terrain verifier also regenerates all original 5,308 vertices, two
index templates, and exact stock shader provenance. The native host tests
check same physical records, empty visibility, real file tampering and
immutable loaded bytes, unsupported imported/new LOD/other asset revision,
rehashed unqualified shader, invalid hit/time/tick/coordinates, failed
admissions preserving authority, stale same-number restarted lease and
foreign cache/descriptor owner. The optional temporary mutation tests
remove the hit receipt, remove submission lease check and remove terrain
pin check; the exact same host proof must reject each matching error.

Linux host verification is **not** an Apple SDK or GPU execution. The
separate Palm Metal gate remains necessary for actual Apple rendering;
this lane deliberately makes no rendered City or installed IPA claim.
