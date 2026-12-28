# Offline native relay cryptography slice

This is **not** a connected native game and is not part of the application
target. It uses system CryptoKit (Swift 5, iOS 16) to reproduce the original
`src/link/bridge.js` Channel primitive. No socket, Worker traffic, persistent
key, game command, connection authorization or new authentication protocol
is present.

- One freshly generated local P-256 ephemeral key per agreement, 65-byte
  uncompressed X9.63 point exported as canonical Base64. CryptoKit validates
  the remote curve point. The private key owner is consumed on the first
  agreement attempt; a returned channel has its own lifecycle.
- ECDH P-256 fixed-width shared secret (the vectors include a leading zero).
  HKDF SHA-256, salt UTF-8 `scope.tag|channelKey`, info UTF-8
  `hw1|wireEndpoint` per direction, 16-byte AES keys. No additional AAD.
- AES-GCM nonce is eight zero bytes and a big-endian UInt32 counter. Each
  direction starts at 1; ffffffff is the last legal nonce. Wire payload is
  Base64(ciphertext || 16-byte tag), never CryptoKit's combined nonce format.
  An invalid authentication tag, wrong context, replay, out-of-order frame,
  fatal UTF-8 or exhausted counter closes the primitive. Authenticated text
  longer than 8192 UTF-16 units is discarded with its nonce consumed, exactly
  as in JS; an oversized outbound string is rejected before counter use.
- Mutable counter state is never copied as a value, restored, or persisted.
  Synchronous operations are serialized by a lock. Network delivery still
  needs ordered transport and bounded buffering; ownership, Stop, peer
  identity/friendship and room admission are separate layers. Agreement alone
  does not authenticate a player. Key material is not logged or persisted;
  no claim is made about zeroization of CryptoKit internals.

## Offline evidence

`tests/generate-vectors.mjs` uses the real JS private Channel via
Bridge.dial/route and real Node WebCrypto, intercepting only its socket route
and replacing key randomness with explicit fixed test scalars. It records
both directions for two existing tag formats, key exports, final nonce,
UTF-8/BOM results, malformed UTF-8 and authenticated oversized witnesses.
The last two plaintext witnesses use the actual key derived by JS Channel;
the reference Channel.accept confirms the outcome. All fixture scalars and
ciphertexts are intentionally public synthetic test data; never use them
outside these tests. Original bridge blob is pinned in the JSON file.

On macOS, run:

```sh
bash native/ios/network/crypto/tests/verify-crypto.sh
```

This first compares the committed fixture byte-for-byte against the original
JS, typechecks ordinary Swift with fixture hooks disabled, then compiles a
separate standalone runner with fixed-key/counter hooks explicitly enabled.
It validates deterministic ciphertext in both directions, leading-zero
ECDH, malformed key and tampered tag/ciphertext, wrong context and sender,
replay and out-of-order, final counter/exhaustion, UTF-16 limits/fatal UTF-8,
single-use agreement and concurrent counter ownership.

No claim of native interoperability, physical device performance, or live
network support is justified until macOS tests pass and separately reviewed
transport, session/permission and game wire parity gates are met.
