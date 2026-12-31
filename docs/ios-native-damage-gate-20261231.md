# Expanded City damage raster gate, 31 December 2026

Exact Ashley commit 40138b5, GitHub run
[52879733578](https://github.com/triple6xseven/highway/actions/runs/52879733578).
Authentic Apple SDK 305 sources, 13 Metal libraries and 47 iOS16 AIR targets.
Six independent native Stage/GPU/appearance owners, actual source input,
full scene + isolated facade readback; strict A/A/B.

| Route | Tick | Pair | Full color / depth changed | Facade color / depth | Outside mask |
|---|---:|---|---:|---:|---:|
| Arch | 0 | A/A and A/B | 0 / 0 | 0 / 0 | 0 |
| Arch | 443 | A/A | 0 / 0 | 0 / 0 | 0 |
| Arch | 443 | A/B | 132942 / 133368 | 132942 / 133368 | 0 |
| Shelter | 0 | A/A and A/B | 1 / 0 | 0 / 0 | 1 |
| Shelter | 366 | A/A | 0 / 0 | 0 / 0 | 0 |
| Shelter | 366 | A/B | 41510 / 41532 | 42991 / 43013 | 0 |

All source states matched exactly. The sole pre-contact shelter difference
was full-color pixel (867,123), ff544b44 vs ff544b45, identical depth
3f7f0d71, no isolated facade difference. Thus the remaining discrepancy
is not in the isolated facade encoder. No cause in the remaining
full-scene layer is asserted. Strict gate still failed, not relaxed.
Both original damage effects visible within the isolated facade mask.
No activation or physical iPhone validation; continuous product travel
into the extra tiles still needs proof.
