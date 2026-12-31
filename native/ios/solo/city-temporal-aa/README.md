# Original road/facade temporal AA candidate — no activation

The existing terrain `dashInk` and facade `x34ink` anti-aliasing are
already gradient-aware, but their old broad-footprint amplitude tends
toward zero and varies with pixel phase even when the footprint covers
multiple periods. In motion this can cause distant fine dashes / window
stripes to fade and shimmer. We do not add a fullscreen pass, render
target, textures, samples, geometry, MSAA, or lower resolution.

The candidate preserves original authored close-range ink exactly for a
half-footprint <= 0.25 period, smoothly transitions, and for >= 0.5
period returns the correct stripe coverage mean (duty cycle). Existing
pinned source functions are replaced only in generated **candidate**
copies. The actual Build 49 and previous complete game shaders remain
unchanged.

## Source result

8 actual authored periods/widths, 256 phases, 12 footprint ratios:
6,144 nearby samples exactly unchanged, 18,432 broad samples, zero
phase variation on unresolved stripes, period repeat error <= 1.49e-14.
Against analytic box coverage, broad RMSE fell from 0.216247594 to
0.033625494 (~84.45% reduction). This is an analytical filter experiment,
not captured gameplay pixels or a measured FPS improvement.

## Apple qualification

The same actual old/candidate helper is used in two kernels. Compile
the complete candidate terrain/facade shaders and both kernels for
real Apple iPhoneOS 16. Actual Mac Metal tests 262,144 footprints per
load, 12 fixed dispatches per submitted command, warmup and 11 paired
alternating rounds with preallocated shared buffers. Resolved samples
must remain equal and broad mean energy correct; compare actual
GPU median and p95 on near and mixed loads with an explicit small
noise budget. Reject nonfinite or missing timings and slow candidates.

A microbenchmark pass is only a shader-candidate gate. The next step is
real full-scene A/B using several moving camera phases, exact unaffected
geometry/depth, and CPU/GPU/memory timing at identical render resolution
on Apple Metal, then same-device XS Max testing. Do not silently enable
the new shader or claim faster device FPS based on the analytic test.

## Initial Apple run

Run 52889047925, job 163736357966: real iPhoneOS 16 compilation of all
three libraries passed (7 AIR triples); the Metal executable rejected its
timing budget, but a top-level Swift trap discarded buffered stdout
including the measured values. The candidate remains inactive. The
diagnostic-only follow-up flushes both timing vectors and summary before
returning the same nonzero failure. The shader, workload, repetition
count, tolerance and no-activation gate are unchanged.
