# X27 City street visual authority (host qualification only)

This additive component preserves the original City street object identity,
physical contact metadata and renderer inputs. It does **not** link a new mesh,
physics solver, material, scene, app target, or alternate mode. Source pin:
`9c9b6057e748332cb172de3b7a96a4158debb9c6` / `src` tree
`b6ee798ba74c022ec92094864d083bbe56fb7cd1`.

## Exact scoped source catalogue

`street-plan.js` owns the stable ID, site kind, placement, yaw, slope,
palette seed and collision shape. Four visual tiles (170/171/188/189) own
157 IDs: **140 street-view props, 12 palms in their existing separate
owner, and 5 invisible challenge posts**. The four-tile physical contact
registry has 159 entries: the two contact-only outside posts (7964, 7965)
are not placements. Never make a renderer instance from a contact bin or
asset range. Both the exact legacy and qualified-west physical archive can
supply the same four-tile catalogue; western art is not qualified here.

The authored source field projection is locked once at catalogue admission:
`37ae62f9b0cc42dcded355d256d903c5e935546d5bd1e2da86a88cb9344946e3`.
The binary digest covers each of the 157 owned IDs, owning tile, kind,
sound and exact Double physical and visual metadata (optional field presence
and original JSON zero normalization). The independent JS oracle takes
these directly from the pinned source catalogue, not the native archive or
its projection. No per-frame digest or renderer mesh-derived collider.
A palette mutation that the old physical archive accepts is rejected here.

The scope has 14 original prop kinds (bench, bin, board, bollard, fountain,
hedge, kiosk, lamp, phone, pot, railing, shelter, signal, table). Lamp and
farLamp are two visual batches of one stable site. No duplicate geometry,
changed art, or fabricated source `farLamp` asset is in this component.

## Actual source lifecycle and inputs

The existing `CityStreetResponseKernel` owns physical `StreetState` hits.
Only the existing live `CityVehicleSession` supplies the committed event map,
body, simulation clock and, when present, actual traffic clock. The visual
projection does not call `step`, `tick`, `knock`, join/receive, pause/restore,
advance simulation or mutate a contact map. A history without a committed
local street clock cannot be treated as an intact post-tick prop scene: it
is refused (the previous legacy `refuseContacts` policy remains untouched).

| Source phase | Source visual row | Existing physical hit suppression |
| --- | --- | --- |
| No hit | Intact original matrix and palette | No |
| Hit `0 <= age < 16` | Reduced motion: absent; normal: original fragment/mast row through 2.65 s, fade over 1.74–2.65 s, then absent | Yes |
| `16 <= age < 16.56` | Original full model regrows/fades; age word `-1`, exact `smoothstep` alpha (zero-alpha row at age 16 retained) | Yes |
| `16.56 <= age < 16.58` | Intact visual | Yes |
| `age >= 16.58` | Intact whether or not old event is still in source map until next prune | No |

Lamp/kiosk glow point goes to exact source `y=-4000` only during the first
16 seconds; the lamp/prop and physical lifecycle are not one flag. The
row signal word comes from the existing `CityGreenStartKernel.signalAt`
using the committed traffic clock (the original fallback is simulation
time); a broken signal instead carries the original rounded impact
velocity. Source JS `event?.vx || 0` correctly clears negative zero on the
upload, without changing the existing physical hit's original rounded word.

`CityStreetVisualRow` is the actual source per-site CPU batch candidate:
16 Float32 instance matrix words, 3 Float32 palette words, 4 Float32 event
words. The matrix is column-major with **non-affine metadata in row 4**;
never pass it to a generic affine model/normal matrix helper. Fixed four
SIMD4 columns avoid a heap matrix per site per frame. The source's exact
nearest toroidal image, per-kind distance reach, near-car fade including
close-bumper protection, lifetime, farLamp LOD threshold and original event
opacity are preserved. The glow receipt is the actual source point position,
8-bit tint and Float32 extent, not the downstream point shader's visibility.
Normal-motion receipt carries real source mast/ballistic impact age and
velocity; **fragment vertex motion itself is not implemented**. Reduced
motion correctly omits those broken draws rather than fabricating motion.

`CityStreetVisualBinding` borrows the actual session/lease, reads only the
current committed snapshot, and issues one opaque current frame receipt.
No external history or time can authorize that receipt. The pure projection
is a numeric stage, not authority to encode a frame. All 140 fixed visual
keys remain independent of the rolling physical cache. The frame records
physical residency for staleness and separates the fixed visual scope.
A post-tick, same-tick superseded sample, foreign/retired owner, changed
window or changed pause phase cannot be accepted. A stage must call
`invalidate()` during each actual epoch/window/view cut, including same-tick
pause→resume or A→B→A admissions that the public session snapshot cannot
observe. Same-tick Recover changes actual snapshot/warp, so old receipt
fails even though simulation time and damage ledger do not advance.

The current receipt stores conservative visual state, not permission to
use an arbitrary camera. Future renderer must join the accepted stage
`CitySharedChaseView`, same actual `CitySessionSnapshot`, live material
clock/reach from the original **Double source** calculation (not rounded
Float32 shader upload), input mode and visual tile/window epoch. It must
also retain source `nearbyCells` row-major district traversal, district AABB
frustum and per-site sphere test, plus exact per-kind capacity (130 for
lamp/farLamp/pot, 70 otherwise). Row candidates alone are **not** a complete
submitted instance list. Never silently omit the unsupported domains.
The enclosing stage serializes all frame work; no physics mutation inside
the nonescaping accepted renderer callback.

Next renderer owner must export the untouched `street-models.js` real
position/index/tint/hinge stream, preserve hinge/part motion (`rollPart`,
ballistic/mast branches), signal material, advert atlas, exact source
fragment/coverage/fog, and original glow/air-light accumulation. Source
model and renderer SHA-256 and per-model typed buffer hashes/counts are
produced by the independent oracle; there is no generic replacement mesh,
collider-to-render substitution, separate physics tick or app activation.
Static shelter fracture, remote/replay events, west art, global batch
capacity/frustum, sky/air-light effects, normal-motion shader and GPU
performance are not qualified by this component.

## Reproducible gates

Use Swift 6.1 host, Node 24, actual Three.js r187 (`HIGHWAY_NODE_MODULES`
points to the installed original dependency directory):

```sh
sh native/ios/city-lab/world/vehicle-street-visual-qualification/tests/verify-city-street-visual.sh
# Optional exact original X25 qualification bundle (verified by its own tool):
sh native/ios/city-lab/world/vehicle-street-visual-qualification/tests/verify-city-street-visual.sh --qualified-bundle /path/to/canonical-bundle
```

The generator archives exact pinned JS/JSON and package metadata only.
It runs untouched `makeStreetProps` against actual Three CPU scene,
PerspectiveCamera, Frustum, authored geometry and active instance buffers.
It reads actual source rows from their existing matrix/color/event attributes,
not a copy of the Swift equations. It checks every owned prop, original
farLamp thresholds, signal phases with independent clock, toroidal copies,
near-car occlusion, 14 real StreetState contact kinds at 15 age boundaries
in normal/reduced motion, and five real raw-control City.step trajectories
against untouched twins. It records model geometry digests for the next
renderer owner. No pixels, audio, external textures, or runtime fixture tape
are used by the native component. A future Metal gate must exercise actual
compiled shader and readback, not equate these host rows with GPU output.
