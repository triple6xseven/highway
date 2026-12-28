# Inactive multiplayer message and admission contracts

This Foundation-only slice is separate from the offline relay frame codec
and CryptoKit primitive. It is not linked into the application, does not
own a real transport, and sends nothing. No new endpoints, authentication,
permissions, scores, or wire versions.

## Ported boundary

- `RoomPacket` preserves the existing raw JSON and 8,192 **UTF-16 code unit**
  ceiling. It classifies the exact replaceable shapes from `party.js`:
  `state.done === false` and `cityPose` without a truthy `street`. In
  particular, an empty street object/array is truthy; an absent/null/false
  street is not. Critical frames (ordered inputs, ping/pong, completion,
  impacts, away, street changes) are not replaceable. Unknown types may be
  classified for transport but are not interpreted by the typed reader. Exact 8,192 versus
  8,193 UTF-16 boundary decisions are also checked against both JS senders.
- `RoomPressure` reproduces the original party/LAN/relay and Hotspot QR
  pre-send admission thresholds, including the print-slice low priority,
  movement queue >2 or socket bytes >4,096, and hard control queue >16 or
  socket bytes >65,536. QR has no local encryption queue count or special
  print policy. Bytes here are the transport's buffered bytes, not the
  JSON character count. An admitted write is **not** a peer acknowledgment.
- `RoomOutboundQueue` is a one-channel, serial-owner model for the party
  path only. Congested movement is refused **before** its builder runs;
  a built packet must match the admitted classification. Reliable admitted
  packets remain FIFO, at most 17 outstanding (the source rejects when the
  previous count is >16). Local receipt is separate from queue admission;
  failure/disconnect retires all pending writes, and a late, duplicate or
  reentrant completion cannot confirm the next channel generation. The
  sender must later use the original game's fresh pose scheduler, not retry
  an old replaceable pose or silently reorder reliable controls.
- `RoomInboundOrder` models exactly one previously admitted sender with a
  local connection lease and caller-supplied existing match/mode/version.
  A departed queue revokes inbound eligibility even before inbox cleanup.
  Typed ping/pong matches finite timestamps against the bounded 11-probe
  issue window, strictly newer matching replies, 30-second RTT ceiling and
  foreground reset. Away validates the version, safe sequence and Boolean,
  uses the host's admitted seat rather than client-supplied `via`, and
  ignores stale revisions. Typed downhill/tandem inputs retain source
  60-word packet / 360 pending tick bounds, packed 30-bit word checks and
  the two explicit versus-practice reset words. A local sent watermark is
  advanced only by explicit local admission credit; actual physics
  consumption is a separate caller-owned action.
- Road and City pose **headers only** can be checked for match/version,
  already-admitted sender and sequence/time/warp order, then yield an
  exact-raw `needsPoseValidation` candidate. No pose state changes on
  preflight. The fixture commits ordering only on the real original JS
  pose validator's positive receipts, and proves an old validation cannot
  overwrite a newer sequence or revive a disconnected seat. Equal road
  timestamps/new warps and strictly increasing City sequences retain
  their distinct existing rules; no new monotone City warp rule.

## Not ported or qualified

Road pose clamping, City pose numeric/terrain/branch/bank validation,
passenger generations, street/contact/recovery/finish semantics and
round transitions still belong to the original game. A future pose
adapter must independently validate the exact candidate.raw before calling
the order receipt method. That method does not validate or authorize any
world data. This pure model also does not implement room clock alignment,
smoothed motion latency, peer silence timeouts, admission/fan-out rollback,
real send scheduling, encrypted ordered socket transport, or live
reconnection. Attach/disconnect are explicit; no automatic reconnect or
additional permission exists.

## Reproducible tests

```sh
bash native/ios/network/multiplayer/tests/verify-room.sh
```

The vector generator executes the real original JS `sendPacket` and
`Peer.send` with in-memory channels, plus the real `Tandem.receive`,
`RoomProbes`, `receiveAway`, `Duel.receive` and ordinary
`CityMatch.receiveCity` ordering cases. All seven source blobs are recorded.
It compares 1,960 transport decisions (including exact thresholds and
truthy/false street cases), 50 input receipts, 28 probe events, 20 away
receipts and 16 ordinary pose-order receipts. The Swift runner checks
those vectors, malformed and oversized JSON, exact raw forwarding,
pre-build rejection, FIFO bounds, generation ownership, matching local
receipts, stale/failed/reentrant queue completion, explicit input
consumption, and deferred/late motion validation. No real network traffic
or game state is exercised by the native fixture. Native compilation and
execution are required on macOS before claiming qualification.
