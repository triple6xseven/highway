# Four-tile City frame binding: measured CPU experiment (inactive)

The separate City Dev adapter obtains a real stage frame before its live Chase
sample. The stage's stock witness has twelve visible Palm placements. In
`CityFrameBinding.frame`, each visible placement selects a LOD, then rebuilds
a Set of referenced artifacts, sorts it, resolves hashes, materializes a
resource key and checks import-only status. For a fixed installed descriptor,
those fields depend on the LOD, **not** on the placement, pose or tick.

This test-only experiment prepares that metadata once per LOD when the actual
descriptor is admitted. Generation remains scoped to its exact binding and is
replaced atomically. Selection still uses the real projected size. It does not
cache poses, owner checks, physical evidence, matrix rows or world visibility.
A catalog with several LODs pays for every admitted LOD up front; the
unchanged catalog already validates every LOD and artifact reference.

## Reproduce

From the repository root, offline, with a working optimized Swift/Foundation
toolchain and Python 3:

```sh
bash native/ios/city-lab/frame/performance-qualification/verify-and-measure.sh
```

Set `SWIFTC` or `TMPDIR` when needed. The script runs entirely in a temporary
directory; it does not edit the existing owner. The precise benchmarked
`CityFrameBinding.swift` preimage is SHA-256
`061dc359ffc31ca866def45d339784ec7f1dd98c744c0249b0a3d3d5ec90a6e0`.
A changed preimage refuses the experiment until reviewed.

The original and candidate are compiled into the **same optimized binary**.
Each owns its own real cache, lease, world window, descriptor generation and
placement witness. Seven original source poses are exercised with all twelve
Palms visible (the actual scoped route), three visible and all culled
(counterfactual controls). Before timing, compare complete physical rows,
ordered placements, exact Float32 matrix words, LOD, bounds, payload hashes,
import flags and declared bytes. UUIDs must match their *own* current
generation, never the other owner's. The unchanged historical owner gate is
also executed against the candidate, including authentic matrix words,
alternative LOD and payload revision, bad catalog atomicity, foreign/stale
lease and stale visual generation. A compiled corrupt-digest candidate must
return a real frame and then fail the exact differential check.

Three fresh processes perform 350 paired warm-up calls per cohort and then
64 alternating A/B and B/A blocks of 48 calls (3,072 calls per variant,
per cohort, per process). p50 and p95 are **single-call**, nearest-rank
monotonic wall-time measurements in nanoseconds for the frame binding +
minimal consumed checksum, not aggregates of whole blocks. The crossing
block order helps expose drift; there is no brittle timing pass/fail
threshold. Descriptor installation is separately measured including the full
existing decode and validate path (64 installations per side per process).
Reported per-process ranges do not imply a pooled percentile.

These numbers exclude the rest of the stage, camera, Metal, GPU and actual
device. Reused source poses are not new independent wheels/physics samples.
No production owner, app, package or release path is modified. No handset
FPS, thermal, memory reduction or whole-frame speedup is inferred. Re-run
on the target device before prioritizing a runtime patch.

## Observed screening on the composed X26 host

Base `c0e0f2b9b9f43637adb8967124d50e6443b9ed00`, Swift 6.1.3,
optimized Linux x86_64. All values below are ranges of process percentiles
in microseconds, not pooled percentiles or device measurements.

| Visible | Baseline p50 | Prepared p50 | Baseline p95 | Prepared p95 | Faster paired blocks |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 12 | 15.08–15.46 | 8.57–8.70 | 21.52–37.60 | 9.99–13.93 | 182 / 192 |
| 3 | 7.78–10.53 | 6.15–8.52 | 8.77–15.18 | 6.96–12.70 | 176 / 192 |
| 0 | 4.79–4.91 | 4.80–4.94 | 5.16–7.91 | 5.09–7.89 | 88 / 192 |

Full-visibility paired p50 savings: **6.42–6.78 µs per binding call**.
Descriptor install p50: original 311–412 µs, prepared 316–368 µs (64 per
side/process); tails varied in both directions. No install or memory win
is claimed. Fully culled results are a useful control: without visible LODs
the expensive repeated work is absent and neither implementation consistently
wins. The isolated saving is real but small, so **prioritize a real City drive
and instrument the complete on-device frame before changing the runtime owner**.
