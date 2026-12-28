# Explicit clear Helios Chase low-submerged material lane (inactive)

The original stock terrain shader already implements the small land-atmosphere `submerged` blend. The existing uniform initializer stays **unchanged**: `CityStockTerrainUniforms(values)` admits `0...0.01`. Only a later source-authorized stage may deliberately call `CityStockTerrainUniforms.clearHeliosChase(values)` for its genuine current clear atmosphere. It accepts `0...Float(bitPattern: 0x3c8f61fb)` (`0.01750277541577816`), additionally requires the entire `storm` vector to be zero, and retains the original zero `abyss`, zero `squall`, stock/desktop and finite uniform constraints. It retains all 16 Float4 vectors, exact 256-byte upload and source values. No additional per-frame hash, mesh, texture, history, rendering branch, clamp or mode state is added. Neither existing fixed/shared Chase source nor production app is activated by this change.

## Why this bound exists

Regenerated exact original pinned `9c9b6057e748332cb172de3b7a96a4158debb9c6` City physics, vehicle presentation, camera and original `makeAtmosphere` source witnesses produce 2,712 source views: 2,587 within legacy stock, 125 real clear original samples above legacy `.01`. The latter comprise 41 each of the east-seam landscape/portrait/resize traces and one each of the ridge-boundary landscape/portrait initial source. They have 35 distinct Float32 values from `0.010027579963207245` to the exact maximum word above (source raw Double `0.017502776179873857`). All have `abyss == 0`, `storm == 0`, `squall == 0`, stock desktop detail zero. The successor Float32 word is deliberately rejected; no extrapolation to a wetter climate or actual underwater regime.

The verified original GLSL and unchanged generated production MSL contain only two relevant direct `submerged` paths:

- Source asphalt base, within original `seal > 0`: `mix(vec3(.096,.071,.172), vec3(.025,.092,.146), submerged)`, subsequently processed by the same full original road material, noise, lane paint, haze and lighting.
- Original shallow caustics block, only when `submerged > .15 && abyss < .38`. This is inactive in every newly qualified row; all original branch expressions remain intact. Reef branch also remains inactive (`abyss == 0`).

Independent host arithmetic against the source-extracted GLSL literals validates every new row and their exact upload words; the historical `.01` clamp is a **negative** control. The original source SHA and original production shader SHA remain unchanged. The numeric result is a **direct source asphalt input blend**, not a CPU replica of the complete fragment or claimed WebGL image parity. Actual color/depth response uses real Apple Metal below.

## Qualification

```sh
# Canonical Node 24.24.0, Linux x64 and Linux Swift. Optional HIGHWAY_NODE_MODULES
# must point to the existing Three r187 locked dependencies. If /tmp is small,
# set TMPDIR to a large private writable directory outside the git checkout.
sh tests/verify-clear-submerged.sh --cpu-only
sh tests/verify-clear-submerged.sh --prepare /private/empty/clear-submerged-receipts
# Apple iPhoneOS SDK compilation:
sh tests/verify-clear-submerged.sh --ios-sdk
# Transfer only the canonical generated synthetic receipts to real macOS Metal.
sh tests/verify-clear-submerged.sh --metal /private/clear-submerged-receipts
```

The first command regenerates the source trajectories and original material; the latter canonical preparation includes the exact authenticated stock texture package. The generated test-only probe appends the **literal** production MSL expression and shallow predicate to the exact byte-verified unchanged shader. The actual Mac gate reads back all 125 source inputs with the actual 256-byte Metal uniform ABI, and draws two exact original perspective east-seam views using real terrain buffers/material/texture/depth. For each, the sole negative control changes `submerged` back to `.01`; the genuine image must differ at some actually covered pixels, while actual depth/geometry/coverage remain identical. No fake GPU, alternative mesh, CPU framebuffer or app/phone performance claim. Missing actual Apple compiler/GPU fails the Apple gate. Earlier 69 stock probes, exact texture SHA seal and existing legacy/fixed gates stay separate and unchanged. The source fixture and GPU-test-only shader are ephemeral prepared receipts, not duplicated runtime material assets.
