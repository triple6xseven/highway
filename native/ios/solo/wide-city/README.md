# City Wide capture: source coverage candidate (inactive)

Requires exact X44 owner + Ashley 287-source HUD/Canyon candidate, digest
`033ec619e4e5512298a259de881951bc2e884fb785424a5c055f51300669fc6e`.
Overlay adds one typed numeric capture helper and changes three exact camera,
sky and skyline owners in an **isolated 288-source graph**
`45843ac32e5035874362b9ba783cf65fb49b9d05513348ceb955d52291b732da`.
The actual Stage, common render owner, physics, default camera and public
IPA remain unchanged. The stock sky and skyline APIs retain their stock
projection guards; only an explicit lens plan for the matching extent and
base FOV permits its precise capture projection. A foreign lens, stale
narrow frustum, untyped wide projection, or forged stock projection cannot
pass the corresponding numeric gate. This is not a render admission.

The host audit executes the real native camera math and authenticated City
terrain, collision/boom source, 100 detailed building meshes, 713 distant
skyline records and original 875m sky mesh. Four existing legacy live
tiles; 11 × 11 stationary positions, 16 directions, 3 display models
(896×414, 960×400 and 414×896), two Wide strengths (70% and 100%). No
missing detailed tile exceptions for 11,616 candidate views, nor narrow
stock views. Wider selection adds 135,347 terrain, 279,867 skyline and
36,980 facade cumulative row occurrences. At most 55 terrain rows, 126
skyline rows (within the existing 128-per-draw limit), and 102,930
selected facade indices. Counts are CPU source selection, not rendered
pixels, actual draw calls, measured GPU time or device memory.

The old plane/AABB broad phase is conservative. Widening removes 437
terrain and 448 facade candidate occurrences behind the capture, not
necessarily actual visible geometry. The audit explicitly proves each
removed terrain box and each removed facade window is rejected by an
expanded frustum plane or unchanged radial bound. It also checks
homogeneous clip inclusion (same z/w and narrower scale of x/y) and refuses
a stale stock frustum or ambiguous projection. No radius or quality change.

Reproduce:

```sh
python3 -B native/ios/solo/wide-city/verify.py /path/to/clean/x44-owner
```

This qualifies stationary coverage in four existing tiles, not every City
area, every camera position, all dynamic scenery, physics, UIKit, or actual
Apple GPU rendering. Before activation, integrate one real Stage camera
receipt, widen every related consumer including props, moving and parked
traffic, and validate actual output through the existing common Metal
pass, Wide capture/resolve and physical iPhone. The expanded City
diagnostic tiles have a distinct admission/asset contract. Do not remove
those guards or claim full-city coverage based on this audit.
