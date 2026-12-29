# Frozen garage frame mailbox and actual adapter seam (Ashley)

This patch builds on the exact X44 c2400efa / 192-source paused Stage
candidate. It changes four reviewed owner preimages only in a disposable
overlay: Stage (actual receipt scope), Stage adapter (existing layer and
callbacks), frame ledger (shared command slot), original garage host
(seal closed editor). The previous 222-source Apple wave replaces the
host with its newer mechanical-guard version before applying the same
close seal. The new SDK graph has 223 inputs, both original flag sets.
No other application or shared checkout is modified.

One latest dirty selection + one command in flight; request coalescing
includes yaw, generation, and drawable extent. A real paused frame uses
the existing Stage renderer, depth and CAMetalLayer, never a new display
link, queue, run token or solver update. The adapter schedules at most
one main-actor task per dirty/terminal edge and one bounded deadline
per actual submitted command. Its exact command identity occupies the
existing drive ledger without creating driving FPS/input observations.
The original garage receipt gate remains authoritative for durable Apply;
two matching actual callbacks are required, not just terminal success.

An older generation or stale command is refused. Timeouts and GPU
failures do not automatically retry, nor does timeout release an
outstanding GPU flight. Actual terminal or drain is required. Explicit
retry creates a fresh submission ordinal. Cancel's rollback must be
displayed before releasing the frozen scope; a board must have actually
closed, then the old host is sealed. A scope loss on background/resize
revokes UI authority, never grants Resume; until controller qualification,
the adapter must retire the real scene on that path.

Host verification uses the immutable receipt declarations cut from the
exact real Stage source plus the actual frame ledger with one reviewed
extension, actual garage receipt gate and new mailbox. 8,343 assertions,
4,096 rapid part edits collapse to two command admissions (initial and
latest); 100 same-generation orbit edits collapse to one. Both orderings
of terminal/presentation, stale/failed/foreign claims, missing callbacks,
retry, close/drain, and clock reversal. These are **synthetic callback
ordering tests**, not measured GPU throughput or physical display.

Run:
- Generate the existing authenticated combined and paused graphs.
- `python3 verify.py /path/to/paused-graph` (Swift host).
- `python3 verify-sdk.py /path/to/x44 /path/to/combined /path/to/paused --apple`
  (actual iPhoneOS SDK; without --apple lexical only).

Still not enabled in the actual game controller. Next: attach the existing
right-side UIKit boards to the actual paused adapter, place the vehicle
clearly in the uncovered landscape preview region, qualify focus loss
rollback/reopen and foreground layout without stale receipts, then prove
actual drawable presentation, Apply/Cancel and save/relaunch on iPhone.
No new IPA or fourth application, no claim of physical phone success.
