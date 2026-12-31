# Temporal antialias candidate — rejected at GPU timing gate

The source-only candidate in Ashley commit `43393b11` preserves nearby
original ink and improves the analytic broad-footprint filter error
from 0.216247594 to 0.033625494 (84.45% reduction). It is **not active**
in any IPA. Real Apple iPhoneOS 16 compilation succeeded for both
candidate full shaders and the probe: 3 libraries, 7 AIR triples.

The first Apple test [52889047925](https://github.com/triple6xseven/highway/actions/runs/52889047925)
rejected the timing budget but a Swift trap lost buffered metrics.
The logging-only follow-up `754b0bb` preserved timings and did not
change any shader, sample count, warm-up, or budget.

Actual repeat [52889486956](https://github.com/triple6xseven/highway/actions/runs/52889486956),
job 163737840622, Apple Paravirtual device, 262,144 elements,
12 dispatches per submitted command, 11 alternating paired samples:

| Load | Baseline median ms | Candidate median ms | Baseline p95 ms | Candidate p95 ms | Gate |
|---|---:|---:|---:|---:|---|
| Near | 3.247097 | 3.556208 | 7.953937 | 4.458142 | Pass |
| Mixed | 2.909211 | 2.885682 | 3.118319 | 3.942060 | **Fail** |

The mixed median is effectively unchanged, but the mixed p95 rose
26.4%, exceeding the unchanged limit of 1.10 × baseline + 0.10 ms.
Both sets used valid GPU timing; the numeric sample coverage checks
passed. The actual gate remains false. These times are per synthetic
GPU command, not per game frame or iPhone FPS. Do not retry unchanged
or activate the candidate based on median or analytic accuracy alone.
A later different implementation must prove full-scene visual quality
and GPU/frame pacing, not just mean throughput.
