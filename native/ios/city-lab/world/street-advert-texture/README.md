# Stock City: native street advert atlas

The stock kiosk alone uses material kind 3. This resource carries the **original CanvasTexture**, not a drawing of the sign or a replacement for the street shader. It is an opt-in asset boundary, not a change to the app target, Stage, physics or active City renderer.

## Production integration boundary

Load the canonical `street-atlas.v1.json` and `StreetAdverts.rgba8` at asset admission. `CityStreetAdvertAtlas` accepts only the pinned sizes/digests, snapshots backing storage, validates an exhaustive 11-level layout once and exposes lifetime-bounded reads. A later renderer may create `CityStreetAdvertMetal` once per device/bundle, not per prop, frame or Recover. Its 512×1024 `.rgba8Unorm` texture receives every mip explicitly. It uses clamp-to-edge, linear mag/min, linear mip filtering and anisotropy 2. Do **not** substitute `.rgba8Unorm_srgb`, generate new mips on Metal, vertically flip again, or treat byte colour as linear final colour. The original source fragment applies its transfer function **after** shading/fog; applying a second decode during sampling would alter the result. Row 0 is WebGL v=0. Preserve original UV `(tile.x, 1-(5+1-tile.y)*.125)`: this selects **CASSETTE**, not any of the other seven atlas rows. Future iOS GPU upload/draw must still be tested; the optional Apple-host test reads back every mip when available.

The linked source street program uses only `adverts`; shared GLSL declares `rough` and `tideMap` but the real original WebGL2 linker eliminates both. Source Glow has no active sampler. A compiled mutation that actually samples the two uniforms makes both active. This does **not** imply they are unused by other materials. No placeholder, fallback sampler, fragment variant, Glow simulation, unsupported asset ID or global draw authority is supplied. Validate actual site/frame identity and geometry mode before submission; the atlas does not authorize stale visuals.

## Canonical capture and verification

The exporter imports the unmodified stock generators and Three.js r187 modules through a localhost-only Playwright page. Every source module is checked against the exact Git tree (`9c9b6057e748332cb172de3b7a96a4158debb9c6:src`, `b6ee798ba74c022ec92094864d083bbe56fb7cd1`); the primary Three build modules and X28 fragment identity are checked. No game, audio, telemetry, external fonts or external media run. Browser tooling is optional for regeneration, never an app dependency. No binary texture is regenerated on iPhone.

From the repository root with the pinned source commit locally available, the locked Three package, Chromium and Python Playwright:

```sh
D=native/ios/city-lab/world/street-advert-texture
python3 "$D/export_atlas.py" /tmp/highway-street-atlas --browser /path/to/chromium
sh "$D/tests/verify-native.sh" /tmp/highway-street-atlas
```

`--source-worktree` may name an existing source checkout; only bytes matching the pinned original Git blobs are served. `--three` can name the original npm module directory. The capture destination must be outside the checkout. Normal export refuses foreign raster/version/pixel digests. `--candidate` is an explicit research-only capture of an unqualified alternate result and cannot make the native reader accept it. Browser font substitution and mip generation differ across systems: share the sealed canonical bytes with the Apple build instead of regenerating against platform defaults. Reference capture used Linux x64 Chromium headless shell **158.0.8127.0**, ANGLE SwiftShader, the local Arial fallback (`Liberation Sans`), `--font-render-hinting=none`, Three **0.187.0**. No font files are copied.

The test uses the real `nightlife.js:lightbox()` CanvasTexture, actual street `ShaderMaterial`, genuine WebGL2 linking, framebuffer texture readback of all 11 levels, and a byte-for-byte comparison of level 0 against the real top-down canvas after one row reversal. To isolate actual source fragment execution it pairs the already compiled *unmodified original fragment* with a fixture vertex stage supplying chosen interpolants. The 720 centre probes of its advert path in clear, near-camera conditions are compared with the independent captured texel + source EOTF reference; in this capture all channels matched exactly. Reversing rows breaks 548 probes; omitting transfer breaks all 720. This is not a draw of the whole real kiosk on Apple GPU, a physical-device launch, a guarantee on every browser rasterizer, or an FPS benchmark. Original positions, palette, materials, physical sites and billboard/glow logic still belong to their existing owners.

- Atlas payload: **2,796,204 bytes**, SHA-256 `693f2fc9a76a24571bcd6dc91a64e9260a694bffbddf911b26aa16e358b6bbe9`.
- Canonical descriptor: 2,860 bytes, SHA-256 `7886183fe27219ce4de1853745abd608f6b57d5d57c5aacba9edf629d3595453`.
- `verify-native.sh` builds the actual Swift admission code and tests 129 source UVs, every mip, external backing mutation, foreign size/bytes, invalid resource IDs, unsupported material kinds and invalid coordinates. On a Metal host the test additionally requires a real default device and exact texture readback; on Linux no Metal result is claimed.
