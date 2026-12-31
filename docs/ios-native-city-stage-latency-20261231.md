# City Stage latency — Apple offscreen diagnostic, 2026-12-31

[GitHub Actions run 52906165216](https://github.com/triple6xseven/highway/actions/runs/52906165216),
job 163792370579, SUCCESS. Tested Ashley source
`4ea8ba090ebb31105baa71a6a4682dd0c030917f`, the unchanged selected-38 Build49
graph `0a1a22504d926a5ffe98c531b7b0c8265bdf9230fbd99789f47e6a75327e43ed`,
compact route `1f466df4008b4131e5f71ebde649732d426a16fdc31c7b94e92b76a136761293`.
Two sequential fresh processes, one optimized macOS Metal probe, Apple
Paravirtual device. Source graph, 95 resources, 13 shader plans retained.
No iOS link, change in quality, new IPA, or actual drawable/physical-device
qualification. The existing [Linux receipt](../native/ios/solo/city-stage-latency/host-receipt-20261231.md)
is independent.

Each run committed 11,262 original ticks, visited and rendered eight owners,
sampled 60 offscreen frames with nine readbacks, skipped 11,203 intervals,
held at most four physical tiles, max pose difference
2.5757174171303632e-14. Both actual latency and repeat gates passed.

| Component | n/run | Run 1 p95 / p99 / max (ms) | Run 2 p95 / p99 / max (ms) |
|---|---:|---:|---:|
| Stage.advance, steady | 11250 | 0.091588 / 0.130010 / 0.581351 | 0.086117 / 0.110025 / 0.318836 |
| Stage.advance, owner-only transition | 7 | 0.090619 / 0.090619 / 0.090619 | 0.084318 / 0.084318 / 0.084318 |
| Stage.advance, physical tile window | 5 | 0.126230 / 0.126230 / 0.126230 | 0.124670 / 0.124670 / 0.124670 |
| Observe-only scene | 11203 | 0.145977 / 0.193281 / 0.392046 | 0.137062 / 0.155350 / 0.378079 |

Zero-elapsed baseline 0.065970 / 0.068020 ms. No individual observed advance
or observe-only scene interval exceeded 8.33 ms (nor 16.67 ms) in either run.
For seven and five samples, counts and maxima are more informative than p95.

| Tick | Transition | Run 1 advance (ms) | Run 2 advance (ms) |
|---:|---|---:|---:|
| 2 | owner | 0.085929 | 0.065472 |
| 234 | owner | 0.058415 | 0.066178 |
| 1909 | window | 0.102063 | 0.076541 |
| 2198 | owner | 0.068885 | 0.084318 |
| 3961 | window | 0.077483 | 0.072647 |
| 4250 | owner | 0.055102 | 0.070200 |
| 5874 | window | 0.072151 | 0.106314 |
| 6129 | owner | 0.084979 | 0.078298 |
| 8938 | window | 0.099006 | 0.078454 |
| 9226 | owner | 0.090619 | 0.078985 |
| 10253 | window | 0.126230 | 0.124670 |
| 10576 | owner | 0.066290 | 0.071000 |

The same window-change tick 10253 was the slowest of five in both runs,
but the maximum remains only ~0.126 ms. Steady maxima were tick 5951
(0.581351 ms) and tick 1 (0.318836 ms); tick 1 appeared in the first
run's top three at 0.316768 ms (cold first committed step). Observe-only
maxima were different ticks 5258 and 3236. The Linux 35.18 ms observe-only
wall-clock outlier was not observed on these Mac runs; cause remains unknown.

Separately, sampled render preparation/encoding CPU p95 was
6.058085 / 6.094954 ms; GPU command duration p95
11.210745 / 10.082564 ms (60 samples per run); sampled Metal device peak
38,293,504 bytes in each standalone route probe. These metrics have different
scopes from the earlier Build49 combined relic/Garage/route job. They are
not an end-to-end frame-time sum, live presentation cadence, process RSS,
or iPhone FPS.

**Decision:** The measured physical terrain window is not a demonstrated
CPU bottleneck on either host. No evidence supports enlarging the cache
or reducing visual fidelity here. Investigate actual display/callback timing,
GPU workload and thermal state on XS Max, against the same route and quality
as the web edition; use a long soak for retention/heat issues. Do not equate
offscreen cadence with live frame pacing.
