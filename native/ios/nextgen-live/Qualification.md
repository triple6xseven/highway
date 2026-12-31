# Tidal Sport: continuous routes to East Gate

This host-only fixture drives the existing ZXC 31 Sport owner at 120 Hz on the actual compiled district. It starts at the *first supported road-strip boundary*, about 11 m from the Signal node center, with its back wheels still on the Signal apron. The vehicle crosses entire junctions without respawning. No coordinates, velocities, heights, wheel transforms or route progress are written to the game; the only per-tick input is the same `PassAssistCommand` used for steering, gas and the service brake. Topology curves and turns are a guide **for this test**, not player assistance.

The fast waterfront and the market fork start from the same spawn. One continues through Drydock to Tidal Quay, one chooses Traders Row. The ridge option takes the narrow uphill road from Signal. The script checks real center/wheel sections every tick, an unbroken road/junction sequence, actual braking before the bends and a slow controlled stop near East Gate. It rejects a disconnected turn and a reversed one-way exit. The final state plus a rolling witness over every sampled pose, mileage and velocity must agree on an independent replay of each route. Wall time and CPU samples are informational only, not part of gameplay acceptance.

Run `SWIFTC=/path/to/swiftc bash check-routes.sh /path/to/checkout /path/to/build51-source-graph`. The existing source projection checks the assembled Build51 graph SHA-256 `379efd336cc9dc873b38e6c6dd960e15dee3d428c22e7de0e0ce34135e3bd408` before compiling. This test uses no external dependency, does not alter source files, and does not turn on any menu route. Reproduce the original run on Ashley `c143282d2b85bd2a389d7677e1c324a446bf46ec`.

Host simulation does not establish Metal presentation, touch UI behavior, actual iPhone frame times, friction at extreme speed, crash handling, network parity, or a full world swap. This test covers three selected routes in one original district, not every possible turn or full City.

## Results (Swift 6.2.3 Linux, release optimization)

| Route | Ticks / simulated seconds | Travel (m) | Maximum guide error (m) | Braking ticks near junctions | Replay witness |
|---|---:|---:|---:|---:|---|
| Sluice → Quay → Kiln | 5,520 / 46.000 | 488.149 | 0.207 | 620 | `1ac9e7c0875efc7c` |
| Switchback → Glasshouse → Orchard | 6,321 / 52.675 | 576.048 | 1.430 | 621 | `d8a90dd8a7595008` |
| Sluice → Traders → Lantern → Orchard | 6,952 / 57.933 | 623.252 | 1.922 | 926 | `f21293e6787a891a` |

Across six plays, 37,586 actual ticks. All three drove into `junction.east-gate`, stopped within 1.18 m of its center, with zero obstacle hits and zero on-route wheel or body section errors. On each initial slow rollout the back wheels were still over the adjoining Signal apron for a combined 107 wheel-samples; they never reentered it. All three reached around 13 m/s before slowing to around 6 m/s in the bends. A control run at a constant 6 m/s reached East Gate in 10,085 ticks with zero errors of contact or topology, but failed the qualification because there were no braking inputs approaching the junctions. Complete host frame or iPhone timings are not measured.
