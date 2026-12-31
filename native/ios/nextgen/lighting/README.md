# Afterglow dusk lighting: one key, one sky, real street materials

This receiver module is opt-in. It is not a new game, replacement physics,
repaint of the web city, or evidence that a phone runs faster. Match key
direction across road, sidewalk, facade, player and their eventual shadow
casters. The key is warm and relatively low; skylight is blue and remains in
shade; both belong to the same scene. A matte pavement, satin body and painted
metal need different responses, not different arbitrary neon color filters.
Emissive lamps are self-lit; an emissive sign does not spawn a dynamic light.

## Forward pass contract

The host packs `AfterglowLighting.Frame.dusk` once (four float4, 64 bytes).
The Metal header is original shader source designed for inclusion by an existing
opaque fragment function. For example in the street-slice fragment:

```metal
float sunV = 1.f; // if no qualified static caster map exists
float contact = afterglow::contactVisibility(localRoadTangent, chassisPatchMetres, gapAboveRoadMetres);
return float4(afterglow::shade(light, albedoLinear, normalWorld, eye-world,
    materialRoughness, materialMetalness, bakedAO*contact, sunV, emissiveLinear), 1);
```

- Terrain's existing Build51 CityTerrainContextMetal bindings use fragment
  buffers 0/1 and textures 0–2. In a separate opt-in PSO a lighting uniform can
  use fragment buffer 2; recheck every other owner's layout independently.
  Bind through the existing encoder and instanced draws, not one draw per light.
- World is Y-up, positions and chassis footprint are in metres, all color input
  linear. Decode authored sRGB constants once. Do not decode an sRGB texture
  lookup again. Output is tone-mapped **linear** for a .bgra8Unorm_srgb mapping:
  no shader gamma encode. Do not re-tone-map an already shaded legacy result.
- Stage opaque materials first; no retinting legacy transparent optics, UI,
  headlight bloom or UI speedometer. Contact applies to the near drivable
  receiver, not every distant facade (do not darken underneath bridges); gap is
  signed distance from receiver surface to underside, not camera/world height.
- Roughness floor 0.18 protects against hard subpixel pinpricks; Schlick Fresnel,
  GGX/Smith direct, hemispherical sky/ground diffuse and low-frequency specular
  fill. No claim of traced GI, offscreen reflections or local bounce transport.
- For biome color use an authored slowly varying field at the **receiver world
  XZ**, never a nearest-camera-zone toggle. Keep source vertex normals or
  physical *presentation* gradients on roads; no terrain/vehicle state change.

## Optional stable shadow budget

Two orthographic pages, near 96 m and far 288 m wide, share a 2-slice
512² depth16 array with compare sampling; no color, mip chain or MSAA.
Nominal depth payload 1,048,576 bytes, not measured Metal allocation.
The CPU projects the anchor into a stable sun basis and snaps to the page
texel (0.1875 / 0.5625 m). No dependence on yaw or camera FOV. Convert each
`layout.near.gpu` / `far.gpu` (48 bytes each); the CPU Page is NOT a GPU ABI.
Use the same quantized page for caster and receiver, render depth with clear=1
and less-equal testing. The header includes both casterClip and shadowVisibility.
Depth comparison bias is bounded in world texels; four nearest comparisons with
bilinear weights, no dither or per-frame rotation, eight comparisons only in the
34–42 m crossover. Beyond 128 m the realtime shadow contribution is zero.

Cache static instanced-caster pages only against **successful** render receipts
for transform, resource and static caster content. No more than 8/4 caster
batches; over-budget or stale pages use sky + optional analytic contact and
never the old map. An unready page must have its readyMask bit off. A receiver
must not bind or sample an unallocated texture: use the shader's no-map
variant/pass sunVisible=1 when no atlas exists. The car's optional tangent-space
contact patch uses no texture and zero extra draws; it smoothly disappears at
70 cm clearance. Real receiver normals, missing-page rate, caster cost,
grazing acne, tree aliasing and cockpit/road legibility need actual test drives.

## Validation

- Linux/macOS: `swiftc -O AfterglowLighting.swift AfterglowShadowGrid.swift tests/main.swift -o /tmp/hwy-light-check && /tmp/hwy-light-check`. 2,581 checks, including independent known sRGB values, grazing/backlit material bounds,
  contact fade, ABI stride/alignment, cache invalidation, shadow depth order,
  quantized camera motion and a no-map fallback.
- Apple SDK + real Mac Metal device: `bash tests/check-apple.sh` compiles the iOS
  shader targeting iOS 16, compiles the separate host library, compares 108
  computed GPU samples against Swift and reads four actual depth-comparison
  pixels (0, ~128, 255, 255). This is not an iPhone frame-time test.
- No performance claim until the exact same landscape route, resolution and
  assets are tested with the legacy and opt-in pass. Record first presented
  frame, p95/p99 presented interval, GPU ms, Metal allocation and thermal state.
