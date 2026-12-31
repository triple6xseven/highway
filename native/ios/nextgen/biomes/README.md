# Tidal Switchyard: continuous biome field v1

A native design slice, not web parity or a second app. This module has no renderer, physics, frame clock or save-state dependency. Legacy City looks and existing districts are unchanged. Use only in the `tidal-switchyard` prototype's canonical, unwrapped X/Z coordinate frame (metres). Do not apply globally, rebase to a camera position, or persist the "current biome" for gameplay.

| Look / stable material ID | Route anchor X,Z | What the driver sees |
|---|---:|---|
| Tidal waterfront `0x5101` | dock (−110, −90) | Cool reflected sky on damp loading aprons, salt air, lower-roughness asphalt. |
| Freight market `0x5102` | market fork (5, 15) | Drier, warmer ground under the foundry and awnings; clearer air at the fork. |
| Glasshouse terraces `0x5103` | glasshouse (95, 120) | Green bounce from planted terraces, intermediate roughness and moisture. |

Two curved banks, 66 m and 78 m wide **along their respective normals**, use quintic fades. Their centres shift gently across the route, rather than snapping along square chunk boundaries. Combining both gates as a partition of unity also handles locations where both are active. RGB values and density blend in linear space; there is no discrete biome threshold. The field authors visual cues, not pedestrian geometry or vehicle physics.

**Streaming seam.** When admitting a cell, call `TidalBiomeField.requiredLooks(minimum:maximum:)` on its closed canonical bounds including any geometry/filtering halo. Bind/cache each indicated stable look once (3 maximum, often just 1). The conservative support bound tests the entire cell, not corners or last frame's vehicle position. If the integration samples outside that cell or displaces vertices in XZ, expand the halo appropriately.

**Rendering seam.** Sample `TidalBiomeField.sample(xz:)` at fixed world positions while populating a stream tile, at shared material vertices, or when updating a player-position atmosphere probe. The three float4s are RGB ground tint + roughness, RGB indirect fill + wetness and RGB airlight + density per metre. Leave authored indirect fill separate from direct-light visibility; the wetness field is *not* tire friction. Upload cached vertex/probe data through the existing renderer. Do not query the CPU field per pixel; do not lower resolution, change LOD or build meshes per draw. Invalid coordinates or inverted bounds return nil rather than choosing an arbitrary district.

Bounded CPU work: two gate evaluations per sample, fixed-width SIMD/vector arithmetic, no loops over scene content, arrays, dictionaries, per-call resource creation or heap-backed state on the query path. Shader/GPU layouts and texture availability are the integrating renderer's responsibility. The look values are not new texture files. There is no device-level speedup or quality claim until an equal-resolution landscape iPhone capture exists.

## Reproduce the qualification

From this directory:

```sh
swiftc -O -parse-as-library TidalBiomeField.swift tests/TidalBiomeChecks.swift -o /tmp/tidal-biome-check
/tmp/tidal-biome-check
```

Tests examine all three authored endpoints, 50:50 midpoints, first/second derivative behaviour at shoulders, reverse-order replay, irregular tile coverage, seam continuity and rejection of invalid input. The test also prints an uncontrolled host CPU smoke benchmark: 500,000 samples including palette interpolation and a checksum, not a Metal/iPhone benchmark. Render-side acceptance remains the same route at fixed sun/camera/resolution, in both directions, with capture across both banks and no unloaded midpoint materials.
