# Native encrypted relay channel (not gameplay admission)

Production CryptoKit P-256 fresh ephemeral ECDH, HKDF-SHA256 with actual
scope tag and channel key, directional AES-128-GCM keys, one big-endian
32-bit counter appended to eight zero bytes, opaque ciphertext||tag exactly
like the original Bridge Channel. No persistent private key, no plaintext
fallback, invalid points/tags/skipped/replayed counters cause channel
closure. One verified ACK offer queued before responder encryption, no
stale counter or reuse on reconnect; at most 12 independent channels,
8.5 s handshake expiry, one existing transport and its bounded FIFO.
A decrypted packet is still not an authenticated player or valid game
packet: room admission, friend identity and game validators remain separate.
Explicit world/home scope derivation matches original SHA256; automatic
nearby IP discovery is not claimed or faked. No production service contact.

The native socket sends the dedicated Origin `highway-native://localhost`
instead of impersonating Pages or Capacitor. Current deployed compatibility
is not established. Separate backend proposal
`ashley/native-relay-origin-20261229` at
`0c5a7a949eec18bb840f828960c84db70bd1768a` (current main base at creation)
adds precisely this origin only to WebSocket routing, not HTTP CORS,
leaderboard writes, or diagnostics. Actual Worker/local hibernating directory
and original Pages/Capacitor tests pass 10/10. Not merged/deployed.

Actual original browser Channel (test-only export of unmodified source)
executes WebCrypto with fresh ephemeral fixture private keys in two room/
guest and presence contexts. Oracle contains no user keys. 24 encrypted
packets in both directions include Unicode, BOM, 8,192 UTF16 boundaries,
empty messages. Official Apple Swift Crypto 3.12.3 at exact revision
e8d6eba1fef23ae5b359c46b03f7d94be2f41fed (test-only) matched every wire
ciphertext and plaintext; replay/skip, tampered GCM tag, invalid curve
point refused. Production imports only CryptoKit. Pure native admission
2,000 monotonic counters, early ACK, expired and backwards time negatives.
Real Apple macOS CryptoKit and arm64 iPhoneOS object check separately;
actual device socket/server/channel/game interoperability remains untested.

`verify.sh --host-crypto` executes the original JS and Linux Swift Crypto
oracle; `verify.sh --apple` performs real CryptoKit and arm64 iPhoneOS
object compilation. NativeEncryptedRelay is an explicit opt-in owner for
a future single Native Lab lobby; not installed in the current offline IPA.
