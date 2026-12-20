# Highway Afterglow: architecture and release review

Baseline: `0065a06d53d7bf81a3df7ee92a8a39b87efe0652`. This was a structural review of the entire tracked repository, with focused source and runtime checks where the release changes behavior. It is not a line-by-line correctness proof, a review of bundled third-party source, or a physical-device performance certification.

## Code map

At baseline there were 636 tracked files, including 316 source UI/assets under `src/`, 226 test-related files, and binary art/audio/model assets under `public/` and `docs/`. The dependency scan covered all 273 authored JavaScript modules in `src/` (51,650 lines; 835 relative import edges). The production bundle is generated and was inspected separately.

| Surface | Main owners and contracts |
| --- | --- |
| App, menu, lifecycle | `index.html`, `src/main.js`, `src/navigation.js`, `src/ride-stages.js`. Main owns session transitions, resume, renderer orchestration and HUD. |
| City, travel, public identity | `src/city/atlas.js`, `climbs.js`, `drive.js`, `session.js`, `map.js`, `exploration.js`, `relics.js`. Gate identity, entrance, shared pose, discovery, records and render signage must agree. |
| Vehicle and modes | `src/physics/`, `src/race.js`, `src/drift.js`, `src/arcade.js`, `src/touge-*.js`. Fixed-step physics and route rules have explicit version contracts. |
| Geometry and draw | `src/world.js`, `src/city/view.js`, `blocks-view.js`, `paving.js`, `src/frame-budget.js`. Tile windows, instancing and adaptive quality are distinct from the simulation. |
| Inputs, camera and sound | `src/input.js`, `analog.js`, `gamepad.js`, `touch-layout.js`, `drive-camera.js`, `audio.js`, `radio-worker.js`. Touch and controller controls share the ride state; Web Audio playback is browser-gated. |
| Saved runs and ghosts | `src/checkpoint.js`, `src/replay/`, `src/pass-*.js`, `src/world-ghost.js`. Checkpoints, local tapes, competitive scores and downloadable recordings are different formats. |
| Multiplayer | `src/lan*.js`, `src/peer.js`, `src/link/`, `bridge/`. Peer play, relay signaling, and the world records service need separate checks. |
| Diagnostics and offline release | `src/ride-log.js`, `ride-trace.js`, `diagnostics/`, `scripts/ride-summary.mjs`, `scripts/offline.mjs`, `scripts/worker.js`, `.github/workflows/pages.yml`. Client upload is opt-in. Pages and Workers deploy separately. |
| Build inputs | `package-lock.json`, `vite.config.js`, `scripts/road.rs`, `scripts/radio/`, `scripts/islands.py`. Do not hand-edit generated binaries or use packaged assets as evidence about original source. |

## Findings checked against the baseline

| Boundary | What the baseline actually did | Acceptance requirement |
|---|---|---|
| City entrances | `touge-track.js:7–32` defines 11 courses, but `city/climbs.js:5–12` defines 8 street mouths; discovery derives its allowed IDs from those mouths. | Enter each missing pass from a real street; discover it, reload, and return using the same City map flow as the original eight. Don't unlock it merely by displaying its name. |
| Roadside art | `city/ridge-art.js:7–25,136` draws 64-pixel rows into a 512-pixel texture and uses material kind 24 + route index. `city/blocks-view.js:264–268` reserves 32 for a different surface and samples eight texture rows. | Do not just append coordinates. Verify plates for routes 9–11 and verify that the unrelated material survives. |
| City replay and shared rides | `replay/tape.js:44–58` assigns codes 9–11 to **hangar vehicles**. `city/session.js:14–16,44–50` validates ridges against the peer's own City map and uses an explicit compatibility token. | Distinguish all three new ridges from aircraft in replay and prevent old clients from misreading new City poses. |
| Legacy shared services | `bridge/leaderboard.js:11–20` allows published pass IDs 0–7; `world-ghost.js:68` validates the same range; the bundled practice packs are indexed eight ways in `pass-ghosts.js:12–29`. | City content and remote compatibility are independent. Do not send unsupported IDs to a deployed service, reuse another pass's board, or present a nonexistent reference ghost. |
| Collectible progress | `city/relics.js:26,35–43,60–62` maps list order to IDs, then discards an entire old bitset unless its length exactly matches today's list. | Preserve the key and old bit positions, default *new* bits to unfound, load an old mixed/complete save, collect a new item, save and reload. |
| Ride attribution | `ride-trace.js:312–315` outputs one of Other/iOS/Android; `diagnostics/format.js:19–20` and `scripts/ride-summary.mjs:115` define and display the codes. A USB/Bluetooth controller does not identify a console. | Keep historical codes readable, append coarse families, and explicitly report unknown cases. Verify the sent payload and reader, not just a local badge. No extra collection, automatic sends or device model string required. |
| Debug report identity | `main.js:2307` labels every standalone course Midnight Touge in `highwayReport().world`, although `main.js:2314` separately knows the true course name. Extended logs already use the correct `rideArea()` at 2046–2048. | Compare the summary and detailed course identity on a non-default standalone route. Do not infer this corrupted old uploads. |

File and line references in the table are to the pinned baseline. Two local sessions loaded before either found anything could save independently and lose the first session's find on reload; this affected both relics and observations of passes. Merging previously persisted finds on write addresses sequential stale-tab saves. Local browser storage is still not synchronized across devices or a transactional multi-writer database.

## Fixed in this release

- Connected the remaining standalone downhill routes to Chertogi Goroda. Preserve the discovery/bookkeeping identities of the original eight; distinguish local results for the extra routes from the legacy Global record service.
- Keep the original 50 Reflex R locations and found bits. Expand to 70 without replacing the old key, merge found IDs before a write, and retain an unknown suffix for forward compatibility. A stock 50-bit save is a regression fixture.
- Report coarse device family in optional ride diagnostics. Keep wire width, manual send and consent unchanged. Older unknown records are not relabeled as PC. Show the real standalone route name in the diagnostic snapshot.
- Show a manual, animated sunset update action only for a verified waiting service worker. Remove the main-menu age ticker. Keep the revision readable in `highwayReport().build` for support and test automation.
- Isolate browser preferences and their one-time input migration from app bootstrap without renaming save keys. Split the City geometry writer out of the parent renderer to remove the source cycle.

## Recommended next work

1. **Split the route contract from terrain and view code.** More content makes hand-maintained ID maps easy to desynchronize. A pure table should define stable route IDs, legacy board eligibility, session compatibility, map glyphs and pose/replay scalar mappings. Height sampling and geometry should consume that table, not own it. Require a matrix check covering menu, physical approach, saved discovery, round trip, replay and record ownership for each route.
2. **Measure phone frame pacing before moving the renderer.** City startup already limits construction across slices. That does not measure continuous camera/flight performance. Compare the same 30–60 s route and camera on the actual iPhone, once cold and twice warm, with p50/p95/p99, stalls over 50 ms, scene/tile state and selected FPS cap. A screenshot's instantaneous 46 or 57 FPS is useful for context, not a result.
3. **Reduce startup coupling instead of adding another menu controller.** At baseline `main.js` was 2,333 lines with 80 distinct internal JS imports. The game entry chunk was 1,346 kB minified / 538 kB gzip plus Three.js (665 kB / 168 kB gzip). Split at mode boundaries only after measuring menu boot, first drive, offline startup and transition cost; prewarm only the next selected mode. Do not split low-level frame helpers merely to create more files.
4. **Separate bridge data from the City height field.** The baseline relay bundle imports the client City atlas for identifiers and initializes a 518,400-element `Float32Array` (~2.0 MiB) even though its board/ghost codecs do not render City terrain. Move shared validation metadata to a small dependency-free module and test that the Worker no longer includes terrain generation. This is a local bundle finding, not a measured live latency win.
5. **Separate online room attempts from UI.** The 1,528-line `online.js` owns discovery, seat state, invites, stats and backend choice; `close` and `waitForPeer` both own timeout logic. Extract one cancellable room attempt first and test a stale callback after leaving, a surviving solo host, and reconnect with two local browser profiles. Static review alone does not demonstrate a production relay failure.
6. **Keep the acceptance matrix executable.** Use a normal browser for the built app, local fixtures for network and diagnostics, and at least one actual iPhone/PWA upgrade plus a two-device mixed-build refusal/current-build join test. Offline precaching, physical FPS, device identification and online compatibility are four separate claims.

## Baseline verification

`npm ci` with the tracked lockfile, `npm test`: 599 passed. `npm run build` succeeded and produced a 40-file offline manifest. Tests use synthetic saves and a local diagnostics receiver; they do not touch player data or upload to the live inbox.

## Architecture repair after the City release

Comparison base: `b86caec3478c017290543bd92e557ea82aca17a6`. The items in “Recommended next work” above describe the earlier audit, not a second list of open changes.

| Boundary now | Evidence for preserving behavior |
| --- | --- |
| The records Worker uses pure record and mountain contracts. The City atlas consumes record metadata; the Worker does not consume the atlas. | The locked relay build fell from 45,090 to 29,169 bytes (~35%). Its cold module initialization no longer allocates the City height and bend arrays (2,076,480 bytes). Baseline and candidate compiled Workers were compared with local platform/storage fixtures: 9,576 board URLs and 212 responses matched, including stored keys/values. This is build/local runtime evidence, not a measurement of live response time. |
| Stable mountain identifiers live in `src/mountain-contract.js`; the connected City height/road cache samples an explicit course rather than borrowing the actively selected route. | All 11 course identities, legacy shared board range, City pose meanings and replay slots stay unchanged. Exact comparison: 98,868 connected-road Float32 values and 1,067,000 standalone samples matched; a new test interleaves warm-up generators for different roads. |
| City, Hangar, Nitro practice and Last Light use one preparation owner for yielding between frames. The caller still owns each cancellation rule. Diagnostics only read records. | Tests check an immediate ready launch, yielding, invalidated sessions, inactive replacement attempts and read-only legacy score display. No new public mode or storage key. |
| The lobby owns one cancellable pending preparation instead of separate timers, frames and flags. Stale callbacks cannot complete a replaced attempt with the same wire ID. | Fake-clock checks and local data-channel fixtures cover cancellation, departure and re-admission. A real Chromium host also continued solo; a live two-profile rediscovery was not qualified. No change to room protocol, timeout budgets or public endpoints. |
| Browser input consistently distinguishes unavailable gamepads from an empty/disconnected pad list. | Touch and keyboard remain available when a browser embedding policy disallows gamepads; ordinary pad assignments and the window policy itself remain untouched. |
| The architecture tests are part of the default `npm test`; the Pages workflow also compiles the separate relay. | The AST dependency guard prevents an eager module cycle and prevents the relay from reaching browser terrain through either an eager import or a literal lazy import. The locked Pages and relay builds are separate artifacts. |

### Deliberately separate work

- **Production Worker rollout.** The relay refactor does not require a storage migration or a client change to public score formats. Publishing Pages does not deploy the Worker; the separate relay binary must go through its own release. Do not equate the local 35% artifact reduction with a live latency gain.
- **Physical iPhone and consoles.** Browser viewports and injected device identities are compatibility checks, not hardware FPS, haptics, Safari or console qualification. Use the same on-device route and build ID and compare cold/warm p95/p99 and stalls before moving or splitting renderer code.
- **Future startup optimization.** Extracting owners makes changes easier to test; it is not itself a smaller or faster browser boot. Keep a matched measured baseline and avoid shipping a lazy split if it trades a cold menu improvement for a worse first drive or offline transition.

To reproduce the relay comparison, run `npm run bridge` in the pinned baseline and current checkouts, then run `node tests/bridge-release-parity.mjs <baseline-worker.mjs> <candidate-worker.mjs>`. Run `node tests/gamepad-policy.mjs` with Chromium installed for the real browser permission check.

## First-use City renderer and offline update hardening

Baseline `678bb6b`. The City map/simulation stay available when needed; the heavy City renderer is an explicit deferred module and is no longer prepared just because the user waits in the menu. A failed import settles visibly instead of retrying every animation frame, and the City simulation does not run ahead of an unavailable scene. A first City visit now pays its own load/warm-up; returning to the same mode reuses the loaded module.

In paired local Chromium visits, the menu/first Arcade page handled about **237 KB less decoded JavaScript** (2,031,802 → 1,795,197 B in the startup-only comparison). First City downloaded the deferred chunk on demand and reached the original overall payload within 3 KB. With the offline cache already installed, its first City entry requested that same chunk, got a service-worker response with zero transfer, and moved/steered normally. The complete offline package still includes that module. These are payload and route comparisons, not a physical-device latency or FPS claim. Repeat with `tests/next-startup-journey.mjs`.

City ridge rendering now receives its own route selection instead of mutating the standalone route selector we share between other app views. Compared before/after, 440 terrain/glow chunks and 66 City camera views produced identical geometry and render state. The local relay's real produce/consume path was also checked in two isolated Chromium profiles: leaving and rejoining a moving host preserves the ride, and cancelling pending preparation allows a fresh admission. It did not use the production relay.

An installed update may be waiting even if the browser evicts one asset before the driver taps Update. Before takeover, the service worker now checks completeness and integrity, repairs missing candidate files only if their published integrity matches, and refuses an incomplete activation rather than replacing the working release. The offline release artifact is independently checked in CI; the regression uses separate local builds with their own caches, not a player's stored data.

## City Records view lifetime

Starting from `66335fc`, one City Records selection owns the ranking response, Watch action and its loading state. Changing categories, leaving Records, closing the map or switching rides makes old results inert. The existing four-second read cache belongs to a ride, forecast, division and board. Requests retain their existing network timeouts; the change does not cancel submitted scores or change the records service. Reproduce late-response handling with `tests/city-record-view.test.js` and `tests/city-record-view-live.mjs`, which uses Chromium with intercepted responses.

Module import readiness and the lifecycle of the staged City shell/GPU warm-up are still distinct in `world.js`. Consolidating those states needs context-loss and cancellation tests with a partially built scene, not just another module split.

## City discovery follows the drive clock

The primary City ride owns an optional exploration tracker. It observes the completed 120 Hz physics pose (including real portal transfers); map/HUD code only consumes a one-time discovery receipt. A qualifying gate saves even when rendering is skipped. A friend rendezvous is not a physical entry. Split seats and replays are not attached, parked online drivers do not progress, and Solo Nitro Practice cannot attach. The active primary profile can still progress with a local companion. Existing district and mountain keys and the separately stored Orbit flag are unchanged. `tests/city-exploration-clock.test.js` drives the real physics without any DOM or renderer.

## Interrupted scene and UI work

- Orbit entry is owned by the initiating City drive. Pausing, hiding the page or losing WebGL invalidates the pending launch, even if the same City ride is back on screen before the import settles. The same eligibility rule applies before and after the import. The browser test holds the real release chunk, resumes the drive without entering Orbit, then enters intentionally and returns to the parked City.
- City ridge preparation borrows draw ranges only for the staging pass. Replacement, disposal and exceptions in either render path restore the source geometry; no route geometry or render-quality setting changes.
- The Lobby owns one refresh timer per visible dialog. Reopening before a native close event cannot retain an old timer or let it stop the new one. Radio gesture retries use the normal playback timeout and fallback instead of swallowing terminal station errors.
- Run the local Chromium checks `node tests/orbit-city-live.mjs --stale-launch`, `node tests/lobby-lifecycle.mjs`, and `node tests/radio-catalog.mjs`; the last defaults to fixtures, not a station provider check.

## Selection and transition ownership

- An explicit local ride preparation owns its queued frame and its temporary UI. Opening the standalone Downhill picker, navigating away, hiding the page or losing WebGL cancels that launch before returning its button. A late City import may populate a cache but cannot launch over the player's newer choice.
- An Online invitation deadline belongs to the current room lookup. Leaving the room UI or changing pairing methods cancels it. Mountain standings likewise bind a pending Watch to the current selection; sharing the decoded tape cache does not share the intent to play it.
- A gamepad action initially owned by the UI stays out of driving input until its buttons are released. A waiting PWA candidate and each activation click own their own feedback and menu lock. If initial world assets fail, the unreturned renderer releases its WebGL context instead of leaving a detached split-screen canvas alive.
- The release tests exercise menu cancellation, native City renderer failure and recovery, update-candidate replacement and input handoff. These protect known boundaries, not all room state combinations. Physical Safari and an actual paired online session are still separate acceptance work.

## Online movement and Hotspot deadlines

- City keeps admission/retry policy for replaceable position snapshots in one sender. A partial broadcast can already have reached healthy drivers even if another driver's queue rejects it; pace attempts as well as successes. Reliable street events and passenger handling keep their existing paths. In a deterministic ten-second, three-guest run with one blocked link, sends to each healthy guest fell from 185,569 to 32,162 bytes. All-healthy traffic and the last half-second of the recovering link were unchanged.
- Hotspot signaling and ICE recovery own separate deadlines. Recovering a connection cancels just the outage timer, and repeated state-change events do not prolong one outage. Timeout regressions use an explicit clock; they do not depend on timing a real Wi-Fi interruption.
- The Pages gate exercises two independent Chromium profiles using the local Worker relay: moving before anyone joins, bidirectional positions before and after a guest rejoins, and clean admission after abandoning a pending room. This exercises the shipped client and Worker handlers locally, not the production relay, physical hotspot recovery, or iPhone latency.

## Global discovery and offline network accounting

- Global discovery now creates timed connection attempts only for slots advertised by the relay directory. A missing slot is retried when it is advertised again, not every eight seconds while vacant. On the local Worker, two Chromium profiles measured connection-attempt counts **12/12/12/12 → 0/1/0/1** through empty directory, host arrival, departure with refresh, and host return. The Worker forwarded eight frames in both cases. This reduces client work, not relay traffic. Wi-Fi still scans its direct slots.
- The offline v8 reader separates locally accepted sends and soft movement queue refusals from frame pacing and WebGL fences. It keeps missing counters unknown, and partitions by recent usable remote poses rather than treating that count as a roster. Compare exact build, drive phase, online mode and host/guest role where known. This changes neither collected fields nor upload behavior, and measures neither delivery nor packet loss.
- The three-profile City regression adds pressure only to one guest's outgoing queue as observed by the host. The unpatched host emitted parked attempts 9.6 ms apart; the repaired host kept the configured bounds, its healthy guest accepted every sampled pose, the shared weather action reached all three drivers, and the recovered guest got a fresh position instead of the held sequence. This is a local deterministic pressure fixture running the real game and relay protocol, not a bandwidth result on a public server.
- Rolling two-player City uses the same pacing when its passenger link is only listening. The sender decides from the actual outgoing companion payload; local split companion and street retries are preserved. In the 120 Hz regression with a backed-up single link, the empty-companion sender now attempts 20 instead of 120 snapshots per second. It sends the newest pose once the queue clears.

## Repeated interaction and resume regressions

- Paint, vinyl and downhill standings give cleanup to the native dialog session that owned the controls. Closing and reopening in the same frame can deliver the old `close` notification after the new session starts; it no longer clears the replacement draft or table selection. `tests/dialog-ownership.mjs` exercises the three native dialogs (including committing paint and vinyl) without WebGL or remote requests.
- Driver input releases the pointer that owns the interrupted gesture. A final legacy touch event drains observed touch contacts without treating mouse or pen pointer IDs as touch. A wheel or thumb drag ending cannot clear another finger's camera orbit. Gas Lock, committed lane swaps and the hot-restart accelerator contract are unchanged. The Pages check uses trusted mixed mouse/touch inputs as a separate regression.
- A Home Screen return can reuse the same page and service worker registration. The menu now asks for an update once on return, with a cooldown, and only exposes a verified waiting candidate. There is no polling or update check during a drive; takeover still needs a tap. The packaged browser fixture confirms discovery without reloading and an offline upgrade that retains saves. Physical Safari and actual iPhone input timing remain unqualified.
- The peer watchdog distinguishes an open free roam from a timed/shared competition. A short silence can raise a connection warning without parking an open-road or open-City street driver; timed modes, explicit/focus pause and the existing hard timeout keep their old rules. Returning traffic grants the existing contact grace without resuming an intentionally paused player. `node tests/room-rejoin.mjs --receive-gap` keeps the local relay alive while withholding one guest's application receives for 14 seconds, then requires actual local movement, new remote positions, and manual Pause preservation. The stock Pages rejoin gate still runs without injected silence.

## Scenic map, driving controls and online follow-through

- Explore's three scenic markers use the terrain and named-district contours and load only the selected in-engine photograph (three source WebPs total 27,180 bytes). Selecting a pin does not move the car; the existing Go now uses the real road entry. Other tabs and active Last Light do not show those pins. Hidden Downhill entrances and collectible state do not change.
- Rear-view cancel and capture loss retire only the touch owner. A still-held keyboard or controller input survives; releasing that input turns the mirror off. The regression uses actual keyboard and trusted touch through Chromium, with a simulated standard pad. A separate local Worker regression verifies a 14 s one-way receive gap in open City: the driver can move, fresh poses and collision grace return, and manual Pause is not dismissed.
- The Glassline sign at the last open Roof Runner turn is baked into the existing tile. It marks a bypass, not a change to the roof wall or collisions. The PWA update control keeps an eligible long-background return if the earlier version check has not settled, without polling, reloading or checking during a drive.

## Drive continuity follow-through

- A City Summit tap finishes the route integration/profile already being built by the chooser, instead of allocating and repeating it. Multiple sliced consumers can share one job; canceling the final preview drops its partial table. Route positions and geometry remain identical; a completely cold or already warm entry does not gain the partial-preparation savings.
- Underwater garden beds now use conservative bounds before checking individual plants. The reference traversals preserve the exact visible IDs, order and uploaded matrices. Street props merge changes that have not reached a draw yet, so a second camera update cannot lose an earlier row's transform, color or opacity.
- Orchid Garden and Lantern Terrace exhibit objects are set back in their own forecourts. Twenty matched City physics runs across five offsets in both directions changed from nine obstacle impacts to zero, with existing object IDs and meeting check-in keys retained. The change is placement, not a change to collision behavior or a guarantee of steering with full throttle.
- The tyre tread interpolant carries a continuous local phase across the former 512 m seam. Radio HUD gestures no longer outlive pause, orientation or visibility changes. Online room compatibility follows the promoted driver's own fleet/protocol capabilities; existing mixed-version restrictions and Free Roam rules are intact.

## Landscape frame delivery

The game now has an explicit diagnostics distinction between callbacks delivered by the browser, frames submitted by Highway and callbacks it intentionally skipped. The offline v8 reader separates emergency 30 FPS windows from other windows at the same target. It reports a pacing share only when the counters agree, and does not infer a rate across hidden or transition windows. It uses existing fields; capture consent, wire format and upload behavior are unchanged.

Use `node scripts/ride-summary.mjs <local-ride-export>` and compare the same installed build context, route, direction, view, weather and actual buffer size before interpreting a change. Low delivered cadence with no intentional skips is different from pacing below the available callbacks. A long gap outside the game callback is not, on its own, evidence of a particular GPU, browser or thermal bottleneck. Route-level browser fixtures qualify rendering and input; physical iOS testing is needed to claim a phone FPS gain.
