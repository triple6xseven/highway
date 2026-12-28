# Original Helios partial replay — composite Metal gate

Inactive standalone compositor for the original four-owner Helios City
scope, world `9c9b6057e748332cb172de3b7a96a4158debb9c6`, exact reviewed
combined world/geometry tree `f0304aa` (`b2a1e0c`), visual replay `ed441dc`,
and stock opaque terrain material `d88dd77`. The last two owned source lanes
are consumed unchanged. No application, Info.plist, Xcode project, live
camera, collision/floor, world cache, input, network, appearance or release
changes. **Linux host acceptance is not Apple compilation or an actual Metal
image.**

## Single immutable admitted source scene

`CityCompositeAdmission.withAccepted` wraps the existing
`CityVisualReplay.withAcceptedDraws`, which itself checks the exact original
world lease/revision and visual resource generation. The callback receives
an immutable source-approved Palm batch with actual hit/hide/regrow matrices
and terrain byte-window receipts. No new cache, tile selection, culling,
placement traversal, hit state, elapsed time or fallback mesh. The existing
terrain Metal API consumes owner IDs and a near pose; the composite adapter
constructs that existing plan and compares **every** concrete source patch
ID, owner, template/vertex byte window, index count, nearest torus origin,
and source identity with the original replay receipts before drawing. The
original stable Palm IDs must be in the physical evidence; hidden/camera-
culled instances remain physical evidence but are not rendered. The installed
original mesh/payload generation plus terrain and shared material texture
SHAs identify one resource owner; another descriptor generation requires a
new accepted owner. Failed/stale/different generation cannot encode any draw.

This qualification uses the existing stock oracle's fixed original local
palette/uniform state at orbital `(0,127)` and overhead acceptance camera
`(0,52,120)`. The camera covers the canonical 240×240m scope; for the original
wrapped pose, shift the same camera to the nearest periodic image. This is
not a live follow-camera or a recomputed weather timeline. Original source
wet/mist/dry material parameters are shared between the ground and Palm
adapters: one eye and projection, reach, display-space haze, actual source
submerged blend, storm density and physical framebuffer size. The native
stock material keeps its authored shader formulas and source textures; the
original Palm adapter keeps its authored vertex colors and its own original
source haze/dissolve. No palette substitution, lighting or handoff invented
by the compositor.

| Shared source resource | Base payload |
| --- | ---: |
| Terrain immutable 16 source patch geometry + 2 shared index templates | 68,508 B |
| Authenticated authored Palm geometry | 77,188 B |
| Both mesh resources | **145,696 B** |
| 5 original stock terrain source texture base payloads | 5,430,080 B |
| Terrain draw constants (16 × 80 B) | 1,280 B |
| Palm instance constants (12 × 64 B max in this scope) | 768 B |

These are source/constant payloads, not total working-set or FPS estimates.
Metal allocation is only through the two separately owned real adapters;
no repeated upload for each patch, extra tree geometry or CPU/GPU substitute.
`NativeCityCompositeMetal.encode` validates the currently accepted replay and
resource identity synchronously. Both actual draw calls share **one open
BGRA8 sRGB / depth32Float encoder and viewport** with the adapters' original
less-equal depth tests. No clear or change of target between draws. Actual
native mode/session ownership and retaining any submitted GPU resources until
command completion are the future platform's responsibility. The gate
retains both owners and awaits real command completion; no simulation tick
is advanced by rendering.

## Reproducible verification

Use original locked npm dependencies (Three r187; `HIGHWAY_NODE_MODULES`
may point to an existing matching checkout), Node and Swift Foundation
host. For the Apple modes use native Apple SDK and the actual Metal toolchain.

```sh
bash native/ios/city-lab/frame/composite-metal/tests/verify-city-composite.sh --cpu-only
bash native/ios/city-lab/frame/composite-metal/tests/verify-city-composite.sh --ios-sdk
bash native/ios/city-lab/frame/composite-metal/tests/verify-city-composite.sh --metal
```

The host command runs the original replay lane's actual source makePalms/GLB
oracle (no audio or live game), source geometry/terrain witness and original
stock source material/texture witness. It then uses real authenticated native
pack readers and existing visual-replay admission. **31 cases, 343 exact
source Palm matrices, 480 source terrain draw receipts** through the new
composite adapter, all 12 physical identities unchanged as appropriate; 69
actual-source stock numeric component probes match host Float32 (zero absolute
error). Original source torus image and source material state changes retain
the correct shared GPU resource key. Wrong fixed view, stale world revision,
restarted equal-number lease, stale/new descriptor and wrong replay owner
cannot invoke the callback; all-culled Palm batch keeps physical identities
and admitted terrain. This is a verified host contract, not image generation.

`--ios-sdk` requires actual Apple compilation of both existing MSL libraries
and the new Swift adapter against the iPhone SDK. `--metal` requires actual
macOS Metal compilation, real GPU device and both native resource adapters.
A single-source actual draw/readback gate checks:

* original full terrain and authored Palm source IDs, visible Palm pixels
  versus all-culled (same existing physical metadata); all interior ground
  pixels covered with no hidden visual seam;
* the same accepted plan in ground→Palm and reverse draw order, same depth
  attachment. At most four 512×512 readback pixels may differ for exact
  depth-tie ambiguity; real independent depth composition cannot be replaced
  by simple order-dependent overdraw;
* actual source dry/wet/mist pixel changes, actual source seam-left/right
  fixed-camera equivalence, original hit hide (11 drawn Palm / 12 physical),
  actual periodic-img geometry IDs/coverage, owner eviction to left-only and
  full reentry. The original wet-noise 160m sample period need not divide the
  torus extent: do not claim identical wrapped stock RGB;
* stale prior world window and retired lease must cause **no actual GPU
  draw**, demonstrated by the untouched clear readback.

These Apple gates are prepared, not executed or claimed successful on this
Linux host. The composite gate checks actual dimension, geometry/depth,
source receipt and material responses; it is not complete WebGL pixel
parity, terrain material GPU component equivalence beyond the independent
stock lane, full City rendering, actual native iPhone launch/FPS, or a
playable mode. If an actual gate fails, preserve the error and fix its exact
owned path rather than accepting a static image, approximate shader or CPU
fallback.

Next step after independent Apple qualification: add the separately authored
static architecture/props, complete original late scene texture and material
inputs through the same asset contract, and connect only the verified scene
resources to the existing native stage/frame lifecycle. Original physical
contact/motion, live input and networking remain separate. No architectural
rewrite is necessary to add detailed native assets to these stable source
identities.
