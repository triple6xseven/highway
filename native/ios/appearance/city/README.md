# Agent X handoff: fit ZXC to the existing X34 player

**Inputs:** Ashley base `fc5f2e3b8ffe782d9548f0f5b302f92e88ecb46f`;
unified Agent X `9f121590d9e512a2134ac77395d44f1adf21949d`. ZXC ID 31.
No new app, stock resource upload, City checkout edit or release change. On
unmodified X34 the stock-only gate still applies. These Ashley sources and a
six-seam review proposal are for the existing unified Native Lab; adding the
files to a repository is not adoption, presentation, or publication of an IPA.

## Shared contract

1. Reuse the Stage's **one** `ZxcAppearanceSelectionOwner` and existing
   authenticated store. Its bundled catalog A already includes all 22
   original nonempty packs; SHA-256
   `ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81`.
   UI request/prepare/commit outside drawing. A preview is an accepted
   generation, not a save or a screen receipt. A menu selection alone
   cannot authorize drawing. Never hot-swap another owner's snapshot.
2. Within the real `CityAdvancedClearMaterialOwner.withAccepted` scope,
   `ZxcX34KitFrame(accepted:stock:)` joins the authenticated equipped look
   to the exact advanced camera and pose, including independent front/rear
   wheel spin, sprung body and existing chassis. Stance affects only the
   four visual pivot transforms. Keep existing stock geometry, stock PSO,
   optical sort and stock five-draw path unchanged for kit zero.
3. For non-stock only, use `ZxcCityOpaqueKit.encode`. Bind the exact X34
   advanced opaque PSO, LessEqual depth, no cull. ABI: UInt32 stock original,
   UInt16 packs, 48-byte position/normal/finish at vertex slot 0; 176-byte
   original GL clip + body/model/eyeBrake/paint/rim at slot 1. The shader
   performs GL→Metal depth conversion **once**. Rebind the stock vertex
   buffer before the four wheel ranges. One later original-order optics
   submission on its existing transparent owner. No second encoder or PSO.
4. The immutable prepared recipe, not a caller integer, determines the exact
   opaque count: 1 body or 3 original body slices if the factory spoiler is
   suppressed, plus at most 9 ordered accessory spans, then 4 wheels.
   Use the captured source generation/catalog, recipe count and real command
   identity/terminal/present receipts; never infer a display from count.
   Stage must retain the actual submitted look until terminal drain, even
   if a new menu selection supersedes it. Stage/epoch and GPU command
   ownership, physics, and device lifecycle remain with Agent X.

Original JS slots do **not** simply draw front, skirts, arches, rear, wing.
Signature and workshop groups can come first, and ordinary side geometry
interleaves left/right by slot. Concatenating each part once in slot order
changes 4,984/5,400 original triangle sequences. Comparing exact position,
normal and finish for every ordered corner and then the *production Swift*
span recipe against the JS spans covers 16,782,120 corners, 32,040 spans
over all 5,400 kits. It does not by itself prove a visible pixel difference.
No new GPU buffers/draw-time mesh construction. The four stock buffers
(1,415,328 bytes) are unchanged; filtering into a new UInt32 wingless body
would cost 182,400 bytes. Existing indices use zero extra bytes at a cost of
two extra submissions only for a removed/replaced spoiler. Verified parts
share immutable buffers across kit changes; one catalog is capped at 22
meshes/512 KiB. No claim about improved frame time or physical device heat.

## Reproduce / transfer

Use a **separate clean detached** Agent X checkout of the exact review SHA;
its git object store must also have the original Ashley, X31 `6a8e18e`
and terrain/base `60f19a3` inputs used by the unified graph scripts.
Use the repo's locked npm install (`three`). From Ashley:

    A=native/ios/appearance/city/tests
    python3 "$A/check-order.py"                         # JS + actual Swift CPU
    "$A/verify-city.sh" --graph "$X34"                 # source-only, not a compile
    "$A/verify-city.sh" --sdk "$X34"                   # real iPhoneOS SDK + shader
    "$A/verify-city.sh" --render "$X34" "$PACK_HOST"   # real macOS Metal readback

`PACK_HOST` must hold the original 44-row native receipt and both
`native/a`, `native/b`, not re-rendered placeholders. The GPU check renders
five original looks from two poses (40 independent JS wheel matrices), reads
A/A, binary-distinct A/B and stale controls, compares all color bytes against
one merged-original-body reference with the same wheels/optics, and prints
measured upload bytes/visible deltas. It uses actual X34 shaders but is an
offscreen **player** qualification, not unified City scene presented or an
iPhone run. Refusal to create a Metal device is a test failure.

For patch review, `mkdir "$EMPTY"; python3 "$A/qualify-x34.py" "$X34" "$EMPTY"`.
`$EMPTY/qualified/` contains the six complete proposed graph inputs; the
owner's source of X33 player and X34 stage are generated overlays. Port
changes to their **owner-controlled generators**, not checked-in generated
copies. The six bounded replacements are: material-look admission, typed
player plan, real player opaque emission/metrics, exact pass count and stage
call forwarding that count, and existing resource construction retaining the same store and omitting its unused standalone PSO. Source digest drift or ambiguity fails closed.
The SDK qualification uses the owner's existing single-app graph, with
these inputs and Ashley's UI/garage sources; it never packages, pushes or writes
to Agent X's checkout. Existing product/IPA remains stock until Agent X adopts
the six seams and the garage entry, then proves a real City presentation.

The X34 resource proposal opts into `.boundOpaqueOnly`. This uses the shared player PSO/depth: the accessory store constructs zero standalone pipeline/depth objects rather than one each. `encode` on a bound-only store refuses before encoder writes; only the authenticated existing PSO seam can bind its immutable uploads. The legacy fixture keeps its default path. No frame-time or memory-driver estimate is inferred from this object-count reduction.
