# Actual command availability diagnostics (source candidate)
Build51 physical device showed 235/477 callbacks without a new submission while
one command was pending. This does **not** prove the GPU was executing for
each such callback; it could already have completed while its MainActor
receipt had not been consumed. The exact Build54 source-only overlay records
a status snapshot only on each already-blocked driving callback: queued,
scheduled, terminal awaiting consumption, or unavailable. Scheduled is not
proof of active GPU execution. It separately records matched successful GPU
end→handler, handler→MainActor, and submission-before-registration→GPU start
samples using bounded original 60-record rings; failed/missing or unordered
GPU timestamps are not made into durations. No timestamp or command IDs are
exported, only counts/tails in the existing local Copy log.
Nothing touches draw cadence, GPU resource lifetime authorization, physics,
resolution, source admission, or submission gating. One observed reference
is cleared on exact existing terminal match; no ring growth or sorting in
frame loop. New report is a diagnostic only, never a new FPS guarantee.
Host check: 100 matched events, 5 refused/missing times, ring wrap, reset and
2,000,001 saturating observations. Exact Build54 graph 343→344, Apple SDK
typecheck via dedicated lane; no product activation or IPA.
