# Highway Link

The game stays on GitHub Pages. This small, separately deployed Worker gives an isolated phone a way to join without opening router ports. There is no billing integration, user account database, stored packet log or TURN allocation.

## Routes

- `GET /health` checks deployment. A successful response identifies `highway-link` and protocol version 1.
- `wss://highway-link.triple6xseven.workers.dev/v1/{scope}/{endpoint}` upgrades WebSockets from the game's GitHub Pages origin. A scope is the first half of a SHA-256 digest. LAN Auto derives it from a network hint. Named LAN groups, named Global groups and the Global public room list use separate inputs. No raw address or group name appears in the path. Short names and many gateway addresses are guessable.
- Each scope has one **Lobby** Durable Object with hibernating WebSockets. The built-in auto-response handles idle keepalive. Room objects use socket attachments. Separate leaderboard objects use SQLite-backed key-value storage.
- The room owner holds authority over seats, rules and game events. The bridge only knows endpoint IDs, contacts, occupancy, rate counters and ciphertext lengths. It may still observe transport metadata, including source addresses and timing. A browser origin check limits casual embedding. It cannot authenticate a player or prevent custom clients.
- Public Global deliberately skips WebRTC. LAN races a direct channel against a delayed fallback. The first open channel wins before joining. A disconnected ride must be rejoined. If the bridge is offline, a direct LAN session can still work.
- Each link uses ephemeral P-256 ECDH, HKDF-SHA-256 with direction-specific information and a per-channel salt, then AES-GCM with increasing counters. The bridge does not receive session keys. The handshake has no authenticated identity, so use manual admission when the peer matters. Local results and nicknames are unverified.

## Downhill finish cards

`GET /records-v1/{start}/{forecast}/{division}/{pass}` returns the two top-50 lists in one read. Standalone Downhill uses `descent2` and `ascent2`. City passes use `ridgeDown2` and `ridgeUp2`. The client offers `descent1` and `ascent1` as the mixed legacy archive, without race or watch controls. The start key also selects the wire type in the recording header. One POST with a name, vehicle, handling, elapsed milliseconds and drift points updates both in a single transaction. A better personal time cannot overwrite the vehicle or points on a driver's best drift. The original passes 0–7 keep their exact URLs and storage. Current standalone passes 8–14 and native City passes 8–10 append the current layout: e.g. `/records-v1/descent2/clear/standard/14/layout2` and `/records-v1/ridgeUp2/rain/standard/9/layout2`. Unversioned extra, previous-layout and non-existent City starts are not ranked. Race room eligibility is a separate contract. Forecast is clear, cycle, rain, mist or mix. Division is standard or adrenaline. Only the public Global client sends finishes. For a rollout, publish the Worker first with its existing LOBBY binding unchanged, and verify GET on the new URL and an old board before releasing the client. A previous Worker version will stop serving the new groups but does not erase their stored results. Do not copy scores between layouts. These are bounded client reports on a casual board. No server replays the driving.

## Current leader recordings

The board still accepts a small JSON finish from every supported client. A client with a complete visual trace adds `?scope=all&capture=1`. Only a matching world number one with no recording gets a single-use, 90-second upload grant. Send the binary in a separate POST to the same board with `?ghost=put`, the grant in `X-Run` and an octet-stream body. The second transaction rechecks ownership, route, direction, versions, finish, model, handling and sample bounds. A blocked or interrupted upload does not undo a score. On layout-versioned routes the HWG1 header binds the public film to its current physical layout (byte 24 = 0x47, byte 25 = layout). Personal recordings marked 0x4c cannot satisfy a public upload; original unmarked films on routes 0–7 remain compatible.

Combined standings return a small `ghosts` index. Use GET with `?ghost=time&id=…`, `drift` or `value` on demand. The time and drift titles can refer to one shared blob. Replacing the last title referencing a clip deletes it in the scoring transaction, including when a legacy client wins. A superseded recording ID returns 404. The worker does not infer a player's inputs or simulate the drive. These checks protect consistency, not competitive integrity.

## Recent Global visits

The existing Global menu socket sends one optional visit frame after a compatible count response. The scope object keeps the latest 24 sealed nicknames, anonymous write-token digests and server timestamps for up to seven days. It only broadcasts a snapshot to participating count sockets when an entry changes. An alarm removes expired entries. LAN, gameplay, spectator pings and per-frame packets never write this list.

The key comes from the other half of the same group digest. Anyone with the group name can read visits and the public room list is public. Visits show recent menu connections, not continuous play, verified identity or a friendship. A random installation secret derives a separate write capability per group. Disabling **Show my visits** removes that installation's entry from the current group at the next successful menu connection. Offline entries and entries in other groups expire on their own.

## Global city records

The HTTPS route `/records-v1/{category}/{weather}/{physics}` returns class standings in `rows`. Add `?scope=all` for the overall top 50 in `overall` in the same response. Both GET and POST support this option. It also works for the mountain routes. Daily sprints append the UTC day. Each board keeps up to 50 entries and the best result per nickname. Only new attempts made in Global mode are submitted. Each valid attempt can include the handling preset and a model name from the vehicle registry. Historical rows without these fields stay readable. Scores are client reported and nicknames are unauthenticated.

One SQLite-backed Lobby object per category and optional spot, UTC day or pass owns the ten class tables and the overall ranking. A first read imports the previous objects once through a read-only RPC. The import commits only after every source answered. Previous objects remain intact as history. Both old and new clients write the class and overall index in one transaction. Replacing server code with a pre-import release would leave newer scores in the new objects, so fix forward or migrate those writes before rolling back. The overall index compares each nickname's best entry per metric. It has no preferred names.

The relay builds from the shared City record format, model identities and mountain wire constants. It does not import the City terrain, browser storage or rendering. Spot categories live in `src/city/record-format.js`; City activity metadata and the Worker use the same mapping. Changes to a location or caption do not require new IDs. Treat an existing category, pass index, version or scoring limit as a persistent protocol change, not map art.

Run `npm run bridge` to build `.local/worker.mjs` with Rolldown before uploading it using the existing Workers API workflow. Keep `cloudflare:workers` external. The existing `LOBBY` binding and deployed migration stay in place. Verify the records route and the relay health endpoint before publishing the game client.

## Capacity

An instant ride admits one guest. Manual Highway and 3D City rooms hold up to four people. Each group can list up to twelve Global or three LAN rooms. A scope accepts at most 96 sockets, including presence and discovery. Each socket has a bounded contact list, message size and per-second envelope and byte limits. Sockets are not a driver count.

A host batches forwarded poses from several seats into one uplink frame about every 49 ms. Pings and handshakes bypass the wait. In a short four-browser Global city drive, observed uplink rates ranged from 17.4 to 19.2 frames/s per device. A moving pair approached 21 each. A parked city car settled near 4.5. These are sample counts, not a throughput guarantee.

[Durable Objects Free pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) gives 100,000 compute requests and 13,000 GB-s per account per UTC day. Each socket setup consumes a request. Twenty inbound WebSocket messages count as one request for compute billing. Outgoing frames are free. [Workers Free limits](https://developers.cloudflare.com/workers/platform/limits/) also apply to upgrades. For a rough estimate, budget 20 inbound frames per moving player per second. Before signalling and other usage, that gives about 28 player-hours per day shared across the account. Two drivers could use about 13–14 hours, four about 6–7, or fewer with concurrent groups. Direct WebRTC game data bypasses that quota. Quota exhaustion can interrupt the bridge until the next reset at 00:00 UTC.

## Deploy and reproduce

Use the Cloudflare Workers API for the `highway-link` module `worker.js`. Bind `LOBBY` to the same script's `Lobby` class with a durable_object_namespace binding. On the first deployment only, use a `v1` migration with `new_sqlite_classes: ["Lobby"]`. Compatibility date is `2026-12-08`. For a version-only update, declare the existing `Lobby` export as a SQLite Durable Object and inherit the existing `LOBBY` namespace; do not create or migrate a new namespace. Use a deferred Durable Object update to let active rides hibernate. Keep the existing workers.dev route enabled and preview URLs off. Do not embed account credentials in the client or source. A production rollout can interrupt open sockets.

The game only enables the production endpoint on its GitHub Pages origin. For local work, serve a separate copy of the module with `site` changed to your exact development origin using Miniflare with a SQLite-backed Lobby. Set `VITE_HIGHWAY_BRIDGE` to its WebSocket base including the trailing `/v1/`. Use **two distinct browser profiles**, select Global and open Online. Verify presence, then host Chertogi Goroda while browsing from the other profile. Join, drive, inspect the latency badge, leave and rejoin. For LAN, use the same flow with host ICE candidates suppressed at the signalling fixture. Check `highwayReport().networkPath` for `bridge`. Repeat with candidates restored and check for `local` or `routed`.

No standalone server needs to run on a player's device. See the [player guide](../docs/MULTIPLAYER.md) for QR and direct pairing.
