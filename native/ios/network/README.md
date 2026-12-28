# Network

Reserved for a native transport adapter using existing `src/link/` and
`bridge/` contracts. Preserve wire versions, room ownership, bounds,
encryption and Global/standings semantics. First qualify the existing IPA
origin fix, local test relay, and web/native interoperability separately.
No new backend, endpoint wildcard, credential storage or protocol migration
without a separate reviewed design.

## First offline code slice

`RelayProtocol.swift` is ordinary Foundation Swift (iOS 16, Swift 5
language mode). It validates the existing Worker scope/slot vocabulary and
constructs the fixed relay URL; it parses bounded incoming directory,
presence, relay admission and opaque envelope frames. It also encodes
canonical single/batched envelopes and models an explicit, one-shot relay
admission with the existing 8.9-second deadline. Time is monotonic
milliseconds supplied by the caller. A parsed "ready" is only admission to
a relay slot, not a joined game or authenticated peer.

Run the standalone contract fixture from the repository root on macOS:

```sh
swiftc -swift-version 5 native/ios/network/RelayProtocol.swift \
  native/ios/network/tests/RelayContractTest.swift -o /tmp/highway-relay-contract-test
/tmp/highway-relay-contract-test
```

The test file is not an application source. Both source and fixture are
offline: neither opens sockets, contacts the Worker, or stores keys. The
parser deliberately accepts canonical frames emitted by the existing
Worker/Bridge and rejects malformed shapes, roles, lengths and noncanonical
base64. This is not a cryptography implementation; a decoded ciphertext
must **not** enter game logic. Native scope derivation, verified P-256
ECDH / HKDF / AES-GCM with per-direction counters, encrypted handshake,
rate/queue/transport lifetime, reconnect and game/board protocol parity
remain separate gates before any opt-in online trial.
