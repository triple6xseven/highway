# Native relay transport (not yet a gameplay admission)

Actual Foundation URLSessionWebSocketTask owner for the existing fixed
RelayAddress WSS endpoint and canonical RelayWire/RelayAdmission. This
module is not connected automatically; activate only via a future explicit
online lobby owner, after encrypted channel interoperability. No backend
change, new URL/path, credentials, plaintext fallback, remote messages or
live server test. Relay ready is not an authenticated player.

The transport has one receive loop, one outstanding async send, one
deadline wake with a generation token; socket, write and timer callbacks
cannot resurrect a retired session. Ephemeral session, no cookies/cache/
credentials, rejects HTTP redirects, strict typed parser and maximum
49,152-byte messages; rejects binary or malformed frames. Shutdown on
background, explicit stop, error or timeout; no reconnect behind the user's
back. Typed reasons distinguish full/taken/timeout/protocol/server errors.
The opaque ciphertext event MUST only go to the future verified encrypted
channel layer; it must never be treated as game input.

Batching preserves original source six-millisecond pair and 46-millisecond
multi-peer cadence, 24 envelopes / 49,152 bytes per wire frame. Urgent
ping/pong/impact/away callers, handshakes and goodbyes flush in order,
not out of order. Under actual URLSession congestion, one outstanding
send and 131,072 B aggregate application FIFO cap, 64 frame cap, 8.5 s
write deadline; close rather than drop a ciphertext/counter. The hub
heartbeat uses the original 7.6/21.5-second interval, 56-second silence
gate, 6-second sample gate and 17.5-second freshness. Hub RTT is separate
from peer RTT; no external performance claim. Queue runs independent
of display or physics and does not poll every frame.

Tests invoke the original Bridge.post/flush implementation with an
isolated deterministic fake socket, clock and timer, then run real Swift:
461 operations and 101 exact serialized writes over one and multiple
channels, including maximum-size frames, timer flush and immediate
urgency. Native-only negatives cover congestion, stale/duplicate send
completion, failed write, reversed time; exact hub RTT expiry. Linux
compiles the actual FoundationNetworking WebSocket adapter, Apple CI
compiles a true arm64 iPhoneOS object. These tests do not contact the
live relay or prove a peer handshake; local loopback and CryptoKit
ECDH/HKDF/AES-GCM plus game admission/interoperable packet ownership
are the next gates. No fourth app.
