# Native Lab online runtime boundary: actual source and local wire evidence

Scope: user-tested Native Lab Build58-R2 source graph
342e1eb4b6b62918d8803bb69ee2503bcabcdf2fc7ae2c7819566daf285e7617
(344 Swift leaves). Reconstructed exactly from the pinned 344-source health
candidate using the reversible two-owner overlay; output digest and individual
prior owner digests matched. Also audited exact selected 345-source
Health/Send graph 223a4d1c1421b2d2d364107b771a05109b218584e204c502b1a42e49881e7ce7.
Neither audit claims the latter is an installed or linked app. Both have the
same verified reference sets below.

Original Web source is exact authenticated main commit
b85e1a80e923d65c195a1f2a09f2c33dfbbdc5f6. Full JS imports run from a private
git archive of this commit, with exact Worker / origins / Bridge / RoutePeer /
CityMatch / LAN Git blobs in the audit receipt. No new dependency on the
production service.

## Concrete missing owners

- RelaySocketTransport is referenced only by NativeEncryptedRelay;
  NativeEncryptedRelay occurs only in its own file. Those leaves are included,
  but **no app or City controller constructs an encrypted peer runtime**.
- NativeCityWirePose is consumed only by NativeCityRemoteSeat. The remote
  seat and NativeRoomProbes each have no external source reference. Therefore
  no remote renderer binding, authoritative room seat, peer clock, or game
  packet dispatcher is installed by the selected graph.
- The actual outer mode owner exposes only City, Expanded City, Canyon and
  Tidal. NativeSoloLaunchCatalog, NativeSoloLaunchGate, and the actual
  publication owner reject Online: 64 independent menu generations, 640
  unknown online IDs, 10,048 real unavailable catalogue choices, and 64 accepted
  standalone Expanded City leases. This is a true positive control and does not
  pretend to load UIKit or spawn a network connection.
- Original Web lan.js, online.js and CityMatch own room/party admission,
  seat provenance, start/ready/rejoin, weather, contact and rendezvous dispatch.
  Native decrypted text is not wired to those gameplay semantics. The original
  Bridge drive, hide/show, visit and presence/room population controls are
  not exposed as native runtime ownership either. The native codec alone is not
  a WebRTC/relay fallback, a room, a player admission, or a score authority.
- Exact current main Worker checks allowedGameOrigin; its source admits
  Pages and exact Capacitor local origin but not the dedicated Native Lab
  highway-native://localhost header. Merely adding the origin is insufficient
  to add gameplay, and current deployed Worker state was not queried.

## Actual independent loopback evidence

Run with Node 24, Python websockets 16 and Swift compiler against the selected
exact graph, passing a local checkout that contains the committed Web main
source. No endpoint, tunnel, proxy to external host or fake socket:

    SWIFTC=swiftc bash check.sh --host GRAPH OWNER_CHECKOUT

Actual Worker code runs with only the local Cloudflare platform shell
(DurableObject storage/SocketPair API shape and upgrade handler). Real TCP
WebSockets bind 127.0.0.1 and actual original web Bridge/Channel code runs on
Node's real WebSocket and WebCrypto APIs. The web test substitutes the fixed
production URL with a localhost-only URL in a disposable copy, sets the
original page Origin header, and never modifies the Worker gate.

Observed two actual encrypted bidirectional messages: real room discovery,
ECDH/HKDF/AES-GCM, encrypted payloads routed by the actual Worker, plaintext
fixture token absent from relay frames, remote Bye received; all three
admitted sockets cleaned. Actual HTTP upgrade statuses: Pages 101 (twice),
Native Lab 403, existing Capacitor 101. This proves an exact source policy
blocker, not a live-service result. No production service contacted.

A separate actual Linux FoundationNetworking attempt uses exactly the native
transport and FIFO with only a test-local fixed address substituted.
The real HTTP request arrives with invalid Connection: keep-alive and the
real server refuses upgrade. Native emits socketFailure; zero admitted/directory
events. The FoundationNetworking/Linux result is **not** an Apple result
or a positive Web↔Native interoperability claim. No synthetic connection is
treated as a real socket. That observation is specifically Swift 6.1.2 on the earlier local machine,
not every Linux runtime. A newer runtime gaining native socket support still
requires a new receipt; no WebSocket admission may be relabeled as a negative.

## Next actual Apple gate (not run)

    bash check.sh --apple-native GRAPH OWNER_CHECKOUT

This requires a Mac with native CryptoKit and actual URLSessionWebSocketTask,
Node 24, and local Python WebSocket server dependency. The test reconstructs
the exact main Worker in a disposable temporary archive and admits the Native
Origin **only** when that replica's URL hostname is exactly localhost IP
127.0.0.1. Production Worker source, CORS, native client endpoint and direct
port are unchanged. The private Swift owner uses actual NativeEncryptedRelay /
CryptoKit and real native socket; actual original web Bridge responds over the
same local Worker. Require real directory, encrypted peer, decrypted payload,
real remote Bye, clean socket retirement and stale send rejection. This fixture
was lexically checked, not Apple typechecked or executed; no passing Apple
evidence claimed.

The next product step would require an explicit single lobby owner tied to
the existing native mode lease and foreground/user-stop lifecycle, plus a
reviewed WS-only Native Origin admission, then a constrained room handshake
with real seat/version/world identity, host/guest validated City pose/clock
publication and renderer read-only peer binding. Until each actual gate
qualifies, leave Online unavailable. Do not mix Tidal's new layout, native
324-owner experiments, or fake room identity with Web City authority. Never
treat socket ready or ECDH success as an installed/authorized driving mode.
No workflow trigger, push, backend deployment, signing, IPA or gameplay
activation in this proof.

## Separate GitHub Actions qualification

Workflow highway-ashley-native-online-loopback.yml is restricted to Ashley
source-lane changes or manual dispatch in Ashley. It uses read-only repository
and artifact access. First, one Linux job checks out pinned recipe 3093a3f and
retrieves three previously successful source/resource fixtures from the proven
run IDs (artifact metadata verified present/unexpired, see ci-source-pins.json).
It reconstructs exact Build58-R2 using the original no-link source plan and
publishes only the authenticated 344 Swift leaves and canonical receipt.
The host and Apple jobs consume that same graph artifact, independently reject
any changed receipt or leaf, and independently check out exact Web main b85e1a8.
Only temporary localhost source projections and actual loopback sockets run.
No full product link, IPA, deployment, origin change, remote credentials,
or gameplay activation. Tool versions are recorded. The R2 Linux gate rejects
any successful native WebSocket or gameplay-admission state and captures the
actual observed transport stage, rather than expecting a historical error
string on a different FoundationNetworking/toolchain version.

The CI shell preserves synthetic socket/peer logs and actual test exit code
before retiring its temporary copy on success or failure. An actual repeated
Linux run passed with evidence preservation. A separate intentionally blocked
native compilation (exit97, not a feature result) after real successful Web
loopback proved the red job still retains actual Worker receipts and fails
without false success. Every job uploads evidence even when a test fails.
The original workflow and graph/receipt validator were validated locally.
First hosted run 53184444472 reconstructed the exact graph and the Linux
actual source/menu/original WebCrypto/origin rejection proofs passed. The
Linux job then failed the specific historical header assertion. Independently
downloaded raw artifact 18418873912, exact ZIP SHA256 04663a...d7770, contains
Swift 6.4.3, actual native socketFailure, ready=0 rooms=0, and a zero-byte
probe.log. There is NO server handshake or TCP-accept evidence in that artifact.
It would be wrong to infer that CI emitted the keep-alive header.

R2 uses two real Node WebSocket controls, one before and one after the native
attempts, on the same localhost TCP listener. Both must open, read real
ready and rooms, exchange heartbeat, and close. The real server now records
TCP accept/retirement, parsed HTTP request headers, actual HTTP response and
WebSocket open separately. The original socket transport owner is compiled
and run exactly as before; a second audit-only copy adds two guarded
NSError domain/code prints at its actual receive/write catches. No control
flow, admission or production owner changes. Both native attempts must retain
zero ready/rooms and actual socketFailure, no accepted native WebSocket, no
native HTTP101, and any accepted TCP socket must retire. The receipt classifies
only observed stages (NO_TCP_ACCEPT_OBSERVED, TCP_ACCEPT_OBSERVED_NO_PARSED_HTTP,
HTTP_REQUEST_OBSERVED_NO_RESPONSE, HTTP_UPGRADE_REFUSAL_OBSERVED).

The R2 actual local Swift 6.1.2 run passed both real controls. Both exact and
diagnostic native attempts reached the real server, with actual Connection:
keep-alive and Upgrade: websocket, HTTP426, closed TCP and no WS open.
The separate diagnostic receipt observed receive NSURLErrorDomain code -1.
This is explicitly not the prior hosted Swift6.4.3 result. Ten verifier
negatives rejected missing control, accepted native WS/HTTP101, emitted ready,
missing diagnostic, wrong origin, duplicated/retained TCP. A constructed
no-TCP branch fixture tests classification only; it is not a network receipt.
The existing Apple path and prior source/Web gates remain unchanged.
R2 hosted rerun and Apple actual interop are pending; nothing triggered
or published in this preparation.
