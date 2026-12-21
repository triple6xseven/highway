# LAN capacity: retain four, gate any eight-seat rollout

**Current limit:** Up to four drivers, including the host, in manually admitted **Free Roam** and **3D City** rooms. Title-screen open rides, Short code, Hotspot QR, Downhill duels, Tandem, and other head-to-head formats stay at two. Do not equate the number of discovered rooms or nearby players with seats in a room.

## What must change before eight

| Area | Four-seat assumption | Required migration |
| --- | --- | --- |
| Discovery and admission | `src/party.js` allocates seats 1–3; `src/lan.js` advertises capacity and parses assigned seats under `party: 1`. Its three LAN discovery slots are three **hosts**, not three guests. Pending joins, open rides and lobby-to-drive transitions have separate limits. | Negotiate an additive capacity capability before admission. Default older peers to four; never assign an unsupported seat or send a crew message an admitted client cannot read. Keep open rides and pair modes at two. Handle concurrent knocks, full rooms, same-seat reuse and primary promotion. |
| Crew and UI | `src/crew.js` parses at most three guest rows and spawns cars in four lateral positions. `src/online.js` hardcodes preview counts and only registers vinyl seats 1–3. `src/roster.js` preallocates three opponent rows; `src/city/map.js` has three peer buttons. | Use the negotiated capacity for roster, map, preview and vinyl UI. Provide safe multi-row start positions, not four more lanes. Check all Ready counts and match acknowledgements, small-screen layout, park/meet formations, map selection, and catch-up to every admitted seat. |
| Seat-keyed gameplay | `src/online-pause.js` and `src/vinyl-wire.js` accept only seats 0–3. `src/city/sprint.js` limits street-duel seats; `src/city/last-light.js`, `light-heat.js`, and `light-wire.js` use a four-bit human mask and bots start at ID 4. `src/replay/tape.js` stores four cars and three remote pause bits. | Expand every seat-dependent flow together or explicitly exclude it in the new mode. Separate Last Light bot IDs from human slots and version its wire layout before enabling it in eight-seat city rooms. Keep old replay decode behavior and budget memory for the new layout. Test contact: four cars have six pairs; eight have 28. |
| Transport load | Native LAN uses a WebRTC star. The host relays accepted guest snapshots to the other guests and adds its own; optionally it carries the same traffic through Highway Link. At the 48 ms moving cadence in `src/duel.js` and `src/city/session.js`, fully connected eight-driver host egress is approximately `(7 × 6 + 7) / .048 = 1,021` snapshot envelopes per second before control traffic. At four it is about 188. `bridge/worker.js` allows 380 envelopes per client per second. Combining them into one WebSocket frame does not change this count. | First prove eight in manually admitted, native-only LAN Free Roam, explicitly refusing an over-capacity relay rather than silently falling back. Leave Global and routed fallback at four. Before enabling eight through the bridge, replace unbounded fan-out pressure with a measured schedule for latest movement state and retain budget for control and results. Keep channel-derived sender identity and existing message validation. Do not just raise the Worker ceilings. |

## Rollout gates

1. **Compatibility:** Four-seat rooms continue to work with cached, unchanged clients and use the same pairing flow. Extended LAN Free Roam requires capability confirmation; incompatible clients receive a clear message. Two-driver formats stay two, with no inherited larger roster.
2. **Real local transport:** Run eight separate browser profiles with local signalling and native WebRTC. Confirm all eight roster entries and start positions on each client, reject a ninth, exchange moving poses across all seats, exercise simultaneous pauses, remove and re-admit a driver, promote the primary guest, reset Ready on rules changes, and leave the room without stranding a peer. Mocks are useful for wire tests, not evidence that eight can play.
3. **Budget and devices:** Sustain moving/parking/contact transitions for at least 10 minutes. Record per-seat message rates, bytes, send skips, queue depth, update age, input latency, CPU frame percentiles and replay memory. Confirm no hard-cap disconnects on required paths. Run on actual Wi-Fi and mixed mobile hardware (including iOS Safari), not just several Chromium windows on one PC.
4. **Expansion:** Add City only once map, street duels, Last Light, vehicle cosmetics and replay handle all seats. Verify any bridged path separately against a **local** Worker with its real quota before considering a rollout. No production service is needed for either automated gate.

## Current reproducible baseline

Start with `node --test tests/party.test.js tests/lan.test.js` for authorization, seat reuse and legacy compatibility. Run the four-seat relay check separately from a busy build:

```sh
npm ci
npx playwright install chromium
node tests/crew.mjs --local-bridge
```

The relay check builds its own loopback client and runs the real Worker handlers with four isolated Chromium profiles. It covers admission and Ready, independent pauses and resume, lobby departure, and one guest's interrupted position stream while the other seats continue to receive motion. An instrumented test build withholds only the selected guest's movement before the host forwards it; control packets and gameplay clocks are left alone. Its output under `.local/` is for testing only, not for publication.

The full scenario passed twice on the `6417a07` game build. A later run on `5c72f6c` admitted all four and started the match, but eventually hit the 30-second receive-silence timeout before reaching the pause and recovery checks. It did not establish the cause. Treat this as a manual diagnostic, not an automatically green release gate.

The direct `--local` fixture still uses native WebRTC data channels and a local PeerJS directory. An earlier four-profile attempt reached catch-up but could not confirm independent pause. Where Chromium cannot supply host ICE candidates, the local Worker check is useful, but it does not certify native LAN, WAN latency, Safari, or eight seats. Keep the four-seat limit until the direct and device checks pass.

Distinguish a missing stream of **movement** from a closed **seat**. When only one admitted driver stops delivering positions, check that the other clocks and fresh positions continue, and that the delayed seat resumes from current state rather than a backlog. A local ghost pause is a status change for that seat, not a room pause. A closed link in a manually admitted match still returns the survivors to the lobby by design. Continuing that same match with a changing roster would need its own compatible protocol and race-state rules; do not infer support from the loss-of-poses test.
