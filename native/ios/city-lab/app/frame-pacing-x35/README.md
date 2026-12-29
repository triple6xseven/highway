# X35 native City frame pacing (source candidate)

The direct iOS port is not modified. The candidate measures actual
CADisplayLink callback **arrival wall time** (CACurrentMediaTime), total
callback dwell, gap from previous exit to next entry, matching actual
drawable presentation intervals, world-CPU submission time, and successful
matching Metal command GPU time. A pending presentation/upload observation
means only the existing adapter command slot was retained at callback
entry: it does not assert GPU work was still executing. GPU time absent
is counted, never filled with zero. No cadence assertion from FPS alone.

The opt-in local Copy log includes six constant-space summary distributions
(1ms upper quantile buckets through 100ms, explicitly larger tail buckets
and an overflow count), exact counts ≥50ms, max, p50/p95/p99 upper bounds,
and idle-dominant slow callback counts. No precise timestamps, private
identities, controls, coordinates, network data or raw device information.
Actual focus/pause/restart/retirement cuts prevent timing across different
runs. Matching real command/presentation guards remain intact. Increase
bounded aggregate event limit from 60,000 to 2,000,000 and per-distribution
sample limit to 432,000, nominally one hour of 120Hz callback samples.
Storage is constant, not an unbounded log of all frames.

Correct the old hardcoded "X33" HUD prefix to "Native Lab" while preserving
actual version, build and exact source SHA. No layout or input changes.

## Reproducible gates
- `bash verify-pacing-host.sh`: 10,000 exact synthetic actual-shaped inputs,
  99 long idle-dominated intervals, one busy callback negative, 432,000
  sample ceiling, 2M event ceiling, privacy/frozen report (2,536B),
  duplicate/foreign/cut/invalid/absent GPU tests, old diagnostic receipt
  regressions retained, compiled wrong-attribution mutant denied, exact
  source drift and repeat byte parity verified.
- `python3 verify-pacing-sdk.py --graph-only`: actual X34 source graph joined
  with these disposable overlays, 152 real Swift paths, lexical parse only.
- `python3 verify-pacing-sdk.py`: actual iPhoneOS SDK/ten MSL libraries
  required; no app publication or physical GPU claim.

This candidate does not change the active X34 build. It is the next
diagnostic step to distinguish callback/OS scheduling gaps from source
preparation, GPU cadence, and presented frames. Physical iPhone tests
remain required; this is not a measured FPS improvement.
