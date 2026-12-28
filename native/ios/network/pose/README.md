# Inactive native primary pose validation

This is the next offline component after `network/multiplayer`'s message
header/order gate. It is not linked into the application or a live transport.
It neither changes the JS game nor adds a protocol, permission or endpoint.

## Exact source contract

The oracle imports the original `Duel.pose`/`Duel.receive`, City `readPose`/
`CityMatch.receiveCity`, immutable ridge profiles and geometry. Its reference
revision is `2bb35b1ea71b80acae63d5effbf8e616adc08274`; `PoseVectors.json`
and `PoseSource.json` record the source tree ID and 26 exact checked source
blobs. The independent manifest also pins the geometry resource. The
generator refuses modified inputs; it verifies the historical Git object
when present, and in a shallow checkout checks the actual working blobs
against the same manifest without fetching history. The canonical Linux
x64 Node24.24.0 fixture remains immutable (1,340,780 bytes, SHA-256
`3acd5b2dc8135d61564ead2826d5e4e1310803c981a06c82368a1c9235845c1d`).
The exact F32 table and generated Swift metadata are byte-identical across
both hosts; the canonical Linux fixture is also checked byte-for-byte on
Linux.

The initial macOS arm64 Node24.24.0 CI byte comparison reported final-digit
differences adjacent to the analytic bank witness fields. The numerical
comparison diagnoses the exact paths instead of assuming their cause. Only
on that explicitly qualified comparison host
can the regenerated **expected geometry** differ by <=1e-10 absolute
metres/radians (the existing native numeric gate and independent Python
model audit use this bound, ten million times smaller than a 1 mm wire
step). The comparison allows only the enumerated derived location
`along/side/floor`, Cathedral corridor `min/max`, and Orbital analytic
`bank` fields; finite values, schema/keys, every raw input byte, integer-
derived pose word, acceptance/malformed result, exact sequence/warp and
corridor lane/split and all deferred effect keys must match exactly. It
logs counted differences, exact first paths and max absolute delta. A
non-finite value, unsupported host difference, unlisted value change or
out-of-bound geometry drift fails rather than updating the reference.
The host oracle is written only to a new temporary file, and the same
native executable is run against both independent source oracles.

- Road: keep the original Number.isFinite/clamp/quantization semantics instead
  of rejecting out-of-range numeric car words, including JS negative ties,
  null/default fallback, separate unquantized arcade X and distance, dynamic
  strut override, optional tumble/flight words and non-finite fallback on
  overflow from finite `tumble` input. The output is the source's normalized
  primary **remote visual** pose, not local simulation, score, life, finish or
  impact authority. Header identity/order remains in `RoomInboundOrder`.
  The existing outer recognizer is intentionally stricter than JS property
  access on malformed primitive `car` values and deeply nested payloads.
- City: strict safe-integer millimetre/milliradian word count, exact masks and
  flags, optional tumble words and three prototype IDs, asymmetric field
  bounds; unmarked street/prototype samples retain the original numeric
  bounds, **not** an invented collision/ground/teleport authority. Ridge
  coordinates use the original toroidal map projection, exact F32 centre
  interpolation and authored widths. Ordinary corridor margin is 0.55 m;
  Cathedral uses its actual three paving corridors with the original 0.035 m
  wire tolerance, never an outer-width bounding rectangle. Orbital's exact
  analytic bank/elevation and gradient-derived bank angle use its original
  harmonic, crest, heading and bank tables, not an approximated flat plane.
  Altitude/along tests match `validLocation` (along <3.1 m, floor−1/+65 m).
  A different lane within the same divided span and warp is rejected; a
  genuine shared corridor or changed warp keeps the original acceptance.
- `RidgeRows.f32` is a generated immutable little-endian resource for
  `cg4-a41`: 17 routes × 1,284 rows × 5 channels (`x,y,z,fx,fz`) × 4 bytes =
  **436,560 bytes**, SHA-256
  `97dfa3eb9de51449dfe13fb19aec0d574dcb02eb3d879d61bc83a580ec534a38`.
  `GeneratedRidgeContract.swift` supplies the exact layout, stable pose IDs
  (including Bassline 15 / Orbital 16 / Eclipse 17), geometry revision and
  hash. A wrong/truncated/same-size corrupt blob throws before any use. The
  bounded reader uses only the 10 F32 channels in two adjacent rows plus a
  fixed small analytic contract; no scanning the whole terrain per packet.
  No road selection, preparation, mutable world cache or active model
  changes. World resources are not obtained from a remote packet.

## Ordering, ownership and deliberately deferred data

`RoomPrimaryPoseValidator.inspectRoad` and `PrimaryCityPoseJournal.inspect`
re-run the existing exact-raw motion header preflight against the admitted
seat/current lease. An old candidate does not become valid just because a
new lease happens to have the same visible packet fields. Geometry evidence
is not an authorization or committed runtime state. No peer packet is sent.

When a primary-only City sample is independently inspected, the caller may
explicitly advance the **local** order marker using the inactive
`PrimaryCityPoseJournal.confirmPrimaryOnly`. It owns the exact previously
confirmed receipt (one bounded raw packet) and local lease, not merely a
matching prior sequence. A subsequently validated sibling at the same
sequence, competing journal, old lease, interrupted queue, missing previous
history, invalid lane transition or stale packet cannot overwrite that
history. Parsing/preflight does not consume any sequence before confirmation.
The journal rejects confirmation if **any** still-unported envelope field
is present, even null/false/zero. This is intentionally not a live City
client and may reject many normal live packets at the commit boundary.

`deferredFields` lists the unprocessed envelope fields. Road `done/alive`,
reported score/points/hits/travel/jumps, all passenger generations (`mate`),
recovery (`halo`), City `street`, `clock`, `tread`, actual world contact,
local/remote effects, move/gather, finish semantics, role admission,
forwarding, replay, history and score writes remain unported. Unknown car
object keys are ignored by normalization, as in the source; they do not
become commands. The raw candidate is solely the exact subject of the
local inspection/receipt, not a forwarded or trusted payload. There is no
`commitRoad`, no authority proof, no bypass of the original order owner,
and no live integration.

## Tests

```sh
bash native/ios/network/pose/tests/verify-pose.sh
```

First six dedicated cross-host comparator tests prove the immutable pin,
allowed numeric witness and precise path, plus more than 20 negative
mutations (including sub-tolerance raw/discrete changes and invalid bank
witnesses). Generation executes the real original JS source against 49 Road samples,
2,561 City primary packets (2,337 geometry proposals, 1,236 wrapped raw
centres, 108 explicit torus-seam neighbours), and 21 ordered City receives.
Every one of 17 routes has positive and rejected location probes; banked
Orbital poses and both Cathedral splits, gap edge tolerance, invalid
cross-corridor motion and recovery/shared transitions are exercised. Bounds,
malformed words, prototypes, masks, unusual JS values and deferred fields
are explicit vectors. Native tests compare full normalized primary fields,
accept/reject decisions, location values and bank with a 1e-10 numerical
allowance only for analytic/libm geometry. Negative tests additionally
reject corrupt geometry, wrong mode/revision, duplicate validation at the
same sequence, absent history, invalid same-split transitions, departed
queue and stale lease candidates, non-primary instructions and commit of
unported effects. No sleeps, sockets, real game state or device.

The fixture can be checked with Node alone, but native Swift compilation and
execution on a macOS runner must pass before any native qualification.
