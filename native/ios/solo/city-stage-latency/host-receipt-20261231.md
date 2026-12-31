# Optimized selected-38 Stage latency, 2026-12-31

Exact Build49 graph `0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed`,
original route JSON `9eeaf2c7293d0c3d9aca6968dcdb8a300b59ff0bc884280260b69ad54fab28f9`.
Swift 6.1.2, x86_64 Linux cloud, `-O -whole-module-optimization`.
Two sequential fresh process runs of the same compiled test executable
(SHA256 `30686d03fcaa6f5c9c722461895a58fc786c9006f9c8d0e39bb7cc17dd32d24d`).
Times in milliseconds; not a mobile or Metal benchmark.

| isolated block | samples/run | run 1 p95 / p99 / max | run 2 p95 / p99 / max |
|---|---:|---:|---:|
| advance, steady | 11250 | 0.060821 / 0.198230 / 2.412867 | 0.086871 / 0.224730 / 6.989526 |
| advance, owner change only | 7 | 0.040110 / 0.040110 / 0.040110 | 0.027782 / 0.027782 / 0.027782 |
| advance, tile-window change | 5 | 0.049545 / 0.049545 / 0.049545 | 0.311521 / 0.311521 / 0.311521 |
| source, observed only | 11062 | 0.104017 / 0.260063 / 1.961225 | 0.109385 / 0.233814 / 35.181186 |
| source, full scene | 200 | 0.642471 / 1.320937 / 2.301779 | 0.725446 / 0.964828 / 4.065745 |

All five tile-window transition times, in route order:

| tick | run 1 | run 2 |
|---|---:|---:|
| 1909 | 0.035493 | 0.142676 |
| 3961 | 0.049545 | 0.049595 |
| 5874 | 0.034142 | 0.034452 |
| 8938 | 0.030406 | 0.244519 |
| 10253 | 0.029305 | 0.311521 |

Seven owner-only transitions occurred at ticks 2, 234, 2198, 4250, 6129, 9226,
10576. Baseline zero-elapsed advance: 0.021052 / 0.010285 ms. Never exceeded
8.33 ms on an advance in either run. One observed-only source interval in the
second run exceeded 16.67 ms (35.18 ms); no matching repeat spike was observed.
This is wall-clock including potential host descheduling. It cannot establish
a cause and is not evidence that the iPhone is free from stutters.

Result: both processes exit 0; exact unchanged earlier gates, 1,215,949
comparisons on full original route (1,053,282 bit-exact), peak four tiles,
five physical cache swaps, eight owners, three persisted pickups after
explicit restart, future bits retained. Both independent 1,412-ray checks
report maxError=0. No physics/quality/shader changes. The measured seams are
not a demonstrated CPU bottleneck on this host. Do not spend engineering
effort or extra memory on a speculative tile cache expansion based on these
numbers. Measure the actual Apple offscreen owner separately and prioritize
live-device timing/presentation/thermal evidence before lowering quality.
