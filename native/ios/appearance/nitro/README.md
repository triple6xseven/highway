# Nitro look: source garage, draft and original ornaments

The original option IDs, factory appearance, seven non-stock colors, four non-stock shape IDs and custom 24-bit tints come from `src/nitro-looks.js`. The UIKit editor keeps preview edits separate from Save; this is intentionally transactional rather than the browser UI’s immediate write. It never changes fuel, tuning, physics, the driving camera or audio settings. Factory and custom black are distinct. Restoring stock after a previous write leaves a revision tombstone; untouched factory cars have no file. The 24-byte per-car HGNT v1 record is bounded, CRC-checked and atomically replaced. Stale and unknown records fail closed, do not reset other preferences, and cannot overwrite a newer revision even after A→B→A.

## Single Native Lab integration

On the main actor create one `NativeNitroStore(directory: appSupportURL)` and, for the current vehicle only, `try NativeNitroGarage(store:store, vehicleID:id)`. Present `NativeNitroBoardController(session:session, audition:optionalOwner, isCurrent:isSameEditableGarageSession, onClose:...)` **in the existing garage**. Finish the previous editor/route first; owner predicate must also guard saves and audition. Retire this controller before replacing its scene/vehicle or disposing the host. A color/effect edit never starts the engine. Without a real audition owner, Preview nitro is disabled; it does not pretend to play an effect. If/when an owner exists, inject a bounded Play for the requested original ID and exact draft, and Stop that retires only that owner. The original 1.05-second visual boost envelope is provided by `NativeNitroBurst`; the host must respect sound settings, Stop, background and vehicle changes. No editor control installs a driving effect.

Prepare `NativeNitroPrepared` when the displayed car or look changes; it uses the existing verified Three.js linear-color table. `NativeNitroParameters.resolve` derives tint, shape ID and the active ember draw count from the caller’s existing tech/firing/visible/eco decisions. It does not derive visibility from a button press, allocate meshes or create a buffer. For live driving, use the displayed owner’s look (not the local preference for every car); no peer fields or network permissions are added here.

`NativeNitroOrnament.metal` is the actual fragment coverage for bubbles, butterflies, hearts and stars, with source antialiasing and bubble highlight. The engine owner must supply original quad UVs, per-instance position/tint and time, depth test, and additive premultiplied blend in its existing pooled pass. Shape 0 uses the original stock streak, **not** this fragment. The fragment does not install a second renderer. This is not a port of the whole plume/spark vertex animation, engine audition or optical/sound stack.

## Reproducible checks

Run with repository npm dependencies installed:

- `bash native/ios/appearance/nitro/verify.sh --host` runs real JS preference and effect code, then Swift: 600 frames across 10 modes, 33 original IDs, a 95-tick actual Rev trace, corruption/version/scope/stale/ABA and cancel checks. Floating-point tint channels compare exactly as Float32. No device performance claim.
- `--source-gles` (Linux + surfaceless Mesa ES3) rerenders the **original complete ember fragment supplied by makeEffects**, not a duplicated mathematical oracle. Captures red with tint (1,0,0), verifies zero GBA over four 64×64 RGBA8 swatches (16,384 pixels), checks the frozen lossless reference. Source fragment SHA-256 `94da7dfc8eab09bddc3a2e1e070e2d0f880e15876632071cca034282a6d4d981`. Preserve the source/digest and justify reference changes rather than regenerating to match unexpected output.
- `--sdk` (Xcode with Metal tools) compiles the actual UIKit controller and Metal fragment for arm64 iPhoneOS. `--apple` additionally draws four swatches on a real exposed macOS Metal device and compares every channel against the pinned GLES reference (red ≤2/255, GBA exact zero). The reference uses the same UV orientation and no postprocessing. Neither a Swift-only test nor a headless Mac draw is a physical-iPhone gameplay test.

### Fine derivative repair, 29 Dec

The actual Apple test on cb6531b failed shape 1 at two of 4,096 pixels
(maximum 3 LSB, no GBA errors). Source pixel 1111 was 196; Metal
reported 199. The independent mathematical witness reproduces the exact
coarse derivative trace (199 at 1111, max 3, two over threshold), while
all four frozen actual GLES rasters exactly match per-row/per-column
fine derivatives. Coarse derivative can be much worse on other glyphs
(24, 6, 45 LSB respectively). No reference or threshold was altered.

On the existing affine camera-facing ornament quad, exchange the
already-computed scalar distance between the horizontal and vertical
neighbors in a fully active quad. For an incomplete quad evaluate the
same neighbor distance using the affine UV gradient, rather than read
an inactive lane. No additional mesh, render pass, allocation or texture.
Full active quads still compute the glyph once; incomplete quads need
two extra distance evaluations only. The existing constant clip W and
uniform shape ID are caller contracts. See Apple Metal Shading Language
Specification sections 6.10.3 and 6.11.1.1.

The derivative witness separately compares 24,576 affine fallback
samples, plus all 16,384 original source pixels. Actual Apple test now
preserves the original full-triangle every-pixel gate, adds a
two-triangle quad and odd clipped/scissored edge render (41,588 sampled
pixels plus 7,564 unchanged clear pixels). Red tolerance remains at
most 2 LSB, zero GBA for all active pixels. Physical iPhone performance
and live garage installation remain separate. The actual Vinyl step in
52487205838 passed Apple SDK, CoreGraphics and Metal independently,
so this focused Nitro retest does not rerun it.
