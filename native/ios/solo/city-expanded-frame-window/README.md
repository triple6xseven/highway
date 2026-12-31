# City frame budget — Build50 follow-up

Physical Build50 reports: ordinary City 506/506 actual presentations, 29.7 FPS,
CPU source/encode mean 11.3 ms, GPU command mean 13.8 ms; Expanded City
180/181 actual presentations, 30 FPS, CPU 8.1 ms, GPU 15.3 ms. No quality
advantage or same-device Web comparison demonstrated. Both 986×455;
the user did not enable the optional detailed timing trace.

The existing one-in-flight path can miss a 16.7 ms callback when the CPU
plus GPU work exceeds a refresh interval. The above means are consistent
with this hypothesis but do not establish it. Present intervals, callback
cadence, GPU busy, requested rate limiting and drawable wait are different
measurements.

## Diagnostic-only product overlay

Exact Build50 graph -> 314-source candidate. Keeps existing command
ownership, resolution, materials, scene, physics and graphics. Adds
bounded last-run classified callback counters, copy-only last-60 p95/p99
and max, Expanded drawable-acquisition sample ring and pre-pause first
display/tick snapshot. Expanded now records the existing opt-in callback
pacing when Record is enabled. Counters describe classified callbacks
(after the existing eligibility checks), not an inferred FPS; they reset
at Resume. The normal HUD and network remain unchanged. No per-frame
disk or server writes. These fields do not retroactively label previously
stored reports, and the sample tails are not full-run percentiles.
No new IPA or performance improvement claimed by this diagnostic overlay.

## Two-flight candidate, NOT part of the product overlay

Separately compile the proposed bounded Expanded presentation ledger
against the exact original first-display gate/types. Before first display
the slot remains single; at most two later commands, stale/failed
terminals, out-of-order presentation and both-drained restart are checked.
52 schedules, including all 24 permutations twice; receipts in these host
tests are synthetic, not an actual GPU or display qualification.

Do not switch the live controller to two pending commands yet. Required:
actual Apple offscreen A/A/B command overlap with distinct color targets,
same queue, unchanged depth/color results and no in-flight storage
mutation; matching multi-flight metrics and pause/retirement; actual
XS Max presentation and thermal measurements. Ordinary City remains its
separate single-slot Stage. No reduced visual budget or invented receipt.
