# Original named body looks, native shelf

The existing Body panel now accepts the separate app-local shelf owner and
authoritative read of the equipped body kit. `Save equipped` reads durable
body state, never a transient preview. Six rows per stable vehicle ID,
24-hex row IDs and original Unicode name normalization. Each per-car HGBL
v1 record has an exact revision, strict bounded decoder and atomic write;
empty shelves retain a small revision tombstone to reject A→B→A conflicts.
There is no full profile import, body/finish overwrite or physics edit.

The body edit session holds the **complete previous draft including the
reversible Stock spare** while browsing a named look. End preview restores
that exact draft. Normal part, preset and Stock actions first leave the
transient look and operate on the earlier valid draft; e.g. Street keeps
its previous wing, not the browsed wing. Named Apply validates the exact
captured row against the current shelf *inside* the edit transaction, then
rechecks the real display lease before saving the body kit. A missing or
changed row writes nothing. Delete requires explicit captured row/revision
confirmation; the previous draft is restored before attempting deletion.

`ZxcNativeGarageHost` injects this shelf into the existing Body panel along
with a focus/scene-checked authoritative read of durable equipped state.
The Finish panel remains mutually exclusive. No separate renderer or app.
The existing Agent X app still must activate the host and actual paused
one-shot display receipts; UIKit SDK and actual app/device tests remain
distinct.

## Checks

- `bash looks/tests/verify-look-shelf.sh` real file tests and iPhoneOS SDK on
  Mac: max6, 33 stable IDs, bounded 694 bytes, malformed records, Unicode
  duplicates, stale revisions, actual failed atomic save, no preview writes.
- `bash garage/tests/verify-garage.sh` checks full draft/spare restoration,
  exact named Apply validation and stale receipt refusal.
- `sh integration/tests/verify-garage-binding.sh` exercises the real shelf
  with the shared appearance selector and independent finish store: deleted
  selected row cannot save an old body or alter the applied finish.
- `sh ui/verify-ui.sh --sdk` real UIKit with existing body/finish owners;
  the XCUITest requires the actual unified app and real displayed receipt.
