# Original City biome particle lane

Original source: exact pinned `src/city/air.js` and `biome-air.js`.
One immutable 384-point Float32 stream, generated from original atlas hash;
all 1,152 source float words match. Buffer size 4,608 bytes, one point draw
when visible (128 Eco, 384 original full quality). No fresh particles,
individual meshes, texture allocations, additional render pass or queue.
The optional Metal encoder uses normal source-alpha blending, depth test,
no depth writes, original local wrap, flicker, point-size (1–6 pixels) and
point-coordinate circular fade. Native uses separate original GL view and
projection, then converts depth to Metal.

The native source-only Stage owns an independent value-state BiomeAir. It
uses the existing exact palette influence masks and actual accepted display
clock; candidate state commits only when that same source frame is accepted.
An invisible frame still updates previous clock, but cannot accumulate drift
for a future visible frame. The 0.1-second cap, reduced-quality original
point count, weighted smooth transition across contributors, positive modulo
phase and absent visibility threshold are unchanged. No simulation or audio
clock changes, no invented particle effect or changed graphics preference.

The source witness executes actual Three makeAtmosphere over 2,461 original
physical trace/camera frames (550 visible) and 625 separately labeled visual
control specimens (439 visible), covering all four satellite biomes,
Solstice snow, seams, reverse/repeated clock and long gaps. Controlled masks
are source-test inputs, not evidence that these districts can be driven in
the current native game. Compare against same actual accepted native Stage
and previous pose/terrain/material/traffic receipts; reject stale frames and
invalid particle inputs. Independent actual Apple GPU compute and offscreen
point raster tests use original source seeds and uniforms, not a screenshot
proxy; require normal visible output and depth-occluded zero output.
iPhone Metal is compiled with explicit iOS 16.0 minimum and the Build41 gate.

The optional point lane is not yet admitted by the real expanded City
compositor. Existing product/IPA unaffected; full transparent render-list
ordering, wet/abyss shader qualification and physical phone tests remain.
