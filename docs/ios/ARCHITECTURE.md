# Native iOS experiment: architecture decision and boundaries

## Decision

Keep the existing game and server authoritative while testing a native
renderer on the primary target (iPhone XS Max, landscape). Use a thin
Swift/MetalKit platform shell and Metal renderer for a first vertical slice.
Compare a shared portable core (Rust or C++) against the existing JS reference
before choosing the long-term core language. Do not select an engine or
commit to a full port before device measurements. Unreal is not the first
choice: it would require adapting procedural geometry, materials and
physics, and Epic's current compatible-device list starts at iPhone 11.
See [Epic iOS requirements](https://dev.epicgames.com/documentation/unreal-engine/ios-ipados-and-tvos-development-requirements-for-unreal-engine)
and [Apple Metal profiling](https://developer.apple.com/documentation/xcode/analyzing-the-performance-of-your-metal-app/).

## Preserve / adapt / replace

| Domain | Existing authority | Native contract |
| --- | --- | --- |
| Vehicle dynamics | `src/physics/`, [physics contract](../PHYSICS.md) | Preserve units, timestep, assists, presets, collision inputs and score rules. Export deterministic reference inputs/outputs; port only measured hot paths after parity. Never silently change Sport or Noobies. |
| Vehicles & tuning | `src/cars.js`, `src/physics/upgrade-parts.js`, vehicle profiles and existing garage selections | Stable IDs, part IDs, tuning semantics, save schema and presentation. Export data rather than copy a second manually maintained registry. |
| Routes / world | `src/touge-track.js`, `src/city/`, `scripts/road.rs`, existing layout/version constants | Same road elevations, lane geometry, finish gates, collision and route IDs. Stream a minimal existing route first. Procedural geometry/visual assets can be baked or regenerated, with provenance. |
| Rendering | `src/world.js`, `src/graphics.js`, materials, cameras and scenery | A new Metal pipeline: explicit lifetime, frame pacing, culling, streaming, texture residency and quality controls. Preserve art intent and compare visual witnesses; no implicit reduction of settings. |
| Networking | `src/link/`, `bridge/`, room/record/replay contracts | Shared Worker backend and compatible protocol. Native transport adapter only after positive and negative parity. No new player authority, secrets or score schema. |
| UI / input / audio | `src/style.css`, `src/touch-layout.js`, `src/drive-camera.js`, game audio modules | Native landscape safe-area layout, input ownership and explicit lifecycle. Preserve configurable HUD, controls, gas-lock behavior, engine sound and identity. Native UI is not required for the first rendering benchmark. |
| Diagnostics | `src/ride-trace.js`, `diagnostics/`, [Device Lab](../REMOTE-DEVICE-LAB.md) | Distinguish frame CPU/submit/GPU, memory, thermals and background lifecycle. Opt-in bounded logs; never send raw private input or identifiers. |

## Ownership

`native/ios/core/` owns simulation/data adapters; `renderer/` owns visual
resources; `network/` owns transports; `platform/` owns application
lifecycle, UI and device input. No cyclic dependency from simulation to
rendering/UI. The renderer consumes immutable frame snapshots, not writes
to authoritative simulation or network state. The platform is the only
owner of native lifecycle and view creation. Native targets are not linked
into the browser bundle.

The existing Capacitor wrapper is a separate release path; maintain it
until native acceptance. It is not a Metal renderer. No generic desktop
engine upgrade or whole-game rewrite is authorized by this decision alone.
