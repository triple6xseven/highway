# Mid-descent streaming check

With dependencies and Playwright Chromium installed, run:

    node tests/landscape-sector-matrix.mjs --sustained-stream

The runner builds a **test-only** bundle, starts a loopback server and uses a
single browser worker. Set `CHROMIUM_EXECUTABLE` to use an installed Chromium.
No external requests or network writes are needed. The gate is opt-in and does
not change a public game bundle or CI performance thresholds.

City → Violet Fang is entered through its regular menu. Only the stationary
starting pose is seeded, 1500 m into the Blue Hour section. One native touch on
Gas drives 220 m continuously across two 120 m boundaries. Defaults: 544×252
CSS landscape, DPR 1, Eco, selected resolution 60%, fixed 30 FPS, clear weather,
adaptive graphics off. The actual framebuffer is emitted with the result.

The JSON row's `stream` object records section completions, resident range, GL
geometry range and scene-wide vertex/index upload calls and bytes during each
`world.draw` submission. Allocation-only bytes are separate. Reported submission
duration includes CPU/driver overhead, and the next draw-start gap also includes
pacing, simulation, scheduling and capture overhead. `no-complete` means no
section **finished** in that draw: incremental prep or previously prepared
geometry may still be present. Uploads are not necessarily from the section
just built. There is no GPU timer, device-FPS target or attribution of stalls.
Compare like configurations and use actual phone logs for hardware conclusions.
