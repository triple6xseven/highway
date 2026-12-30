# Asterion original atmosphere, 36-owner source candidate

The previous Helios 13-owner material math explicitly excluded local biome,
quarter, scenic pocket and reef masks. Extending its scope without extending
the authored source model would produce the wrong atmosphere. This separate
typed source sampler uses the pinned original zone palette, warped smooth
biome weights, sequential local blends, pocket weights, depth/haze and dusk
grading for the sealed 36-owner canonical domain. Snapshot overload accepts
the existing Stage's current physical readout; coordinate-only overload is
a source probe, never a renderer permission. Original older material type,
scope, renderer and admission are unchanged.

Original Three r187 makeAtmosphere is executed directly (read-only original
pinned source capture helper), on 2,461 original corridor snapshots and 900
grid controls covering all 36 physical owners. No recorded camera or raw
palette is passed into native. Swift test compares actual Stage location and
output, plus 36-owner controls, source mask weights, old overlap and refusals.

**Key blocker:** original source showed 1,361/3,361 samples above the old
.122 submerged envelope (1,239 actual corridor plus 122 grid), 717 above
the .15 caustic threshold (635 actual corridor plus 82 grid), no actual
abyss samples. 863 samples have nonzero local influence. The maximum source
wet amount is .301897317 on the grid, .180936337 along the corridor.
It would be wrong to turn the expanded renderer on using dry/legacy material
or clamp the original wetness. X40 cross-driver raster gate remains failed,
X43 analytic investigation is a different proof; neither is replaced here.
No GPU frame, UIKit, production render or new IPA claim. Next: compare actual
expanded material and visibility on the same typed Stage camera with
authentic terrain/facades, then qualify wet shader/Metal raster and material
admission with the original authored colors and caustics intact.
