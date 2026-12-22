# Testing Highway

Use Node 24, as in the release workflow. Run `npm ci`, then `npm test` for the simulation, input and networking checks. Run `npm run build` and `node tests/release.mjs` to check the packaged game and service worker in Chromium. A browser run on a desktop cannot establish the sustained frame rate or haptic support of an iPhone.

For cloud development, start from the published `main` and use separate checkouts for independent changes. Run the focused check for each change before combining them, then check the exact combined build and verify that Pages serves the same build ID. Use the iPhone's opt-in ride logs to judge frame pacing; desktop and cloud tests catch functional regressions but do not replace device measurements.

## City network queues

Run `node tests/global-directory.mjs` for a light, two-profile Global directory check with no WebGL. It verifies vacant, advertised, withdrawn, and advertised-again rooms through the local Worker.

Run `node tests/city-queue-connected.mjs` with Chromium installed (or set `CHROMIUM_EXECUTABLE`). Three fresh profiles create and join one Global 3D City party through the local Worker fixture. A test-only probe makes the host see a soft queue backlog on one guest link, leaving the other link and the actual packet path alone. The check compares host send cadence with validated guest sequence numbers, applies a shared weather preset while poses are being skipped, then releases the backlog after the host drives away and verifies the recovered guest gets a fresh position. It does not measure internet latency or native Hotspot/iPhone performance.

Run `node tests/room-rejoin.mjs --city-rejoin-soak` for two Open City drivers through a 14-second receive gap, manual Pause, leave/rejoin and a further 18 seconds driving together. The report includes accepted poses, ticks, warps, send counts and rolling frame-time samples. The checks assert continued simulation, seat reuse and pose delivery, not a particular FPS on a shared software GPU.

For a match-loop microbenchmark, run `node tests/bench-city-remote-pose.mjs /path/to/previous/checkout`. It checks equal remote-pose math and compares repeated three-seat updates, not full browser frames.

For a cold large-livery comparison, run `node tests/vinyl-cold-peer.mjs /path/to/previous/checkout`. It reloads two isolated Canvas2D fixtures, checks identical transfer chunks and local art, and counts image readbacks. Small and uncached designs still use the existing transfer path.

## Split Screen and Wi-Fi LAN handoff

With dependencies and Chromium installed, run `node tests/split-lan-handoff.mjs` (or set `CHROMIUM_EXECUTABLE` to an installed Chromium). It builds a test bundle and uses two isolated profiles and a local Worker. Arm the second local driver, start a Wi-Fi Free Roam, join from the second profile and check that both moving local cars reach the guest. The guest leaves and rejoins without resetting the host's two cars or ride clock. After closing the first ride and removing P2 through the menu, a replacement ride admits the guest without a stale third car.

The Wi-Fi mode uses its production bridged fallback in this fixture. It does not check direct WebRTC, public discovery, or real network latency and frame pacing.

## Offline asset and update consistency

After building, `node scripts/offline.mjs --check` rechecks the exact directory the Pages workflow uploads without rewriting it. The generated list hashes every emitted file, including lazy chunks below `assets/`; extra, changed or absent assets fail the check. This validates the contents of the built output, not whether a separate host has finished serving them.

The Pages publish run builds the archive in one job and runs City driving, device, landscape, and mobile map checks in parallel. Every check still gates publishing; only the deploy job on main can write to Pages. To verify a release, check the build ID in the JavaScript actually served by Pages, not just the Actions badge.

Run `node tests/offline-update.mjs` with Chromium installed. It exercises two real service workers on loopback. A mixed initial deployment cannot become a waiting update. If a lazy asset goes missing after install, the working release stays in charge until the waiting worker can verify and replace that asset. Another game tab opened during the repair blocks early takeover. The fixture then loads the repaired release and imports its lazy chunk offline. It edits only a throwaway browser cache; never clear a player's saves to update.

## Foxfire Steps vertical slice

Use **Downhill → Foxfire Steps** in Solo. The stage uses Foxfire-only sky, roadside masks and a timing card with the previous personal time as its finish reference. The driving line, physics and records format are unchanged. Motion reduction also disables the slide-driven lens widening.

Run `node tests/foxfire-slice.mjs` after installing the project's dependencies and Chromium. It exercises the real menu, touch-sized layout, Chase and Driver views and a full offline finish with input-only steering. It accelerates the game clock for repeatability. It is not a frame-rate benchmark; verify sustained performance separately on the iPhone XS Max.

## Landscape Chase on descents

With the phone horizontal, enter **Downhill → Foxfire Steps** and select **Chase**. On a flowing bend the camera should aim further into the road, not swing with the full car yaw. Compare corner entry and countersteer at the same speeds, with both a low car and a tall wing. The car should not block the approaching lane, and the camera should ease toward the next turn without making the horizon seesaw. Check 667×375 and 844×390 layouts with the touch HUD visible. For a route linked to the City, enable **Settings → View → Downhill camera**, choose the Summit, and repeat in Chase; the normal City camera resumes in town.

Controls, lap times and camera optics in Driver, rear view, free look, split, and Low motion are not changed by the new predicted Chase aim. Run `node --test tests/landscape-chase-camera.test.js` for the framing, mode guards and 30/60/120 Hz damping checks. Complete the comfort check on a physical phone.

## Engine listening: bench and iPhone

With Chromium installed, run `node tests/engine-listening.mjs --cars Veloce,Kaido,Riot`. Add `--baseline /path/to/previous/checkout` for a before/after comparison. Play the raw WAVs at the same gain, without normalization. The bench uses seeded noise and identical inputs, without music: listen for Veloce’s smooth V12 climb, Kaido’s twin-turbo six releasing boost on lift, and Riot’s uneven V8 pulses at low revs. The printed output directory also contains peak and cruise-spectrum measurements. These compare signals, not listener preference or iPhone playback.

On the physical iPhone, note the build ID in a detailed ride log. Leave **Effects** on. Use the speaker first, then headphones if available. Choose a comfortable device level for each output and keep it and the in-game mixer fixed between cars.

1. With **Music** off in the Garage, hold Rev on Kaido, switch cars, then start a drive. Listen for a stray turbo burst, click or silent engine after the change.
2. Spend 5–10 minutes per output on Solo **Downhill → Foxfire Steps** (2.4 km). Use the same camera. Compare pulls, shifts and lifts; hold steady throttle where possible and note any whistle or hiss that becomes tiring with repetition.
3. Repeat a familiar section with **Music** on. Can you still hear the shift without turning up the engine? Report the car, output, phase and music setting for any issue, and whether it repeats. A short pass cannot establish all-day comfort or phone performance.

## RAMANCHIK playable taxi

Open **Garage → Collection → TAXI RAMANCHIK**. Inspect the boxy cab, mismatched panel, door checks and two-line TAXI RAMANCHIK sign using the turntable. The same saved car ID and mechanical setup are retained. The factory paint is Solar, the wheels are Graphite, and changing the paint does not replace the livery. Choose the taxi, reload once, and verify that normal touch gas and braking work in Open City and in a solo descent.

Run the fleet/body and ramp unit tests for the append-only variant ID, and exercise the real garage and a Solo City start in a touch-sized browser. Sport/Street spec figures are from the fixed-step dry-road bench, not a performance target for online events or a promise about phone frame rate.

For closed online Downhill/Tandem, run `node tests/room-rejoin.mjs --fleet-promotion`. Three local browser profiles change partners twice using the room UI. The older guest omits the fleet-size field. The taxi must remain available with a current partner and be blocked with the older partner; ordinary Free Roam must stay available.

## Nitro presentation and input parity

Use Solo City and Last Aurora in Sport. Compare a short tap and a full hold at the same speed using the same camera. The lens, sound and streaks should build and subside without snapping. On an empty tank the held button still gives full throttle; let go before checking recharge. Low motion suppresses the extra framing and streaks. Keep music volume fixed when checking whether boost masks the engine.

Run `node tests/nitro-envelope-qa.mjs --root=/path/to/baseline > baseline.json`, then repeat with `--baseline=baseline.json --expect-identical-physics`. The script compares the real per-tick simulation for matched boost and control inputs separately from the presentation. Browser and offline audio tests are not physical-phone frame timing or a listening-comfort guarantee.

## Nitro paint and trail cosmetics

In **Garage → Finish → Nitro look**, select a plume color and optionally Bubbles, Butterflies, Hearts or Stars. Editing must not play a burst, even immediately after **Rev engine**. **Preview nitro** is a separate, short audition using the current sound and motion settings. Selecting another look cancels it. Start a drive and hold Nitro to see the look on the selected car. A simple lift/shift pop, a dry tank, the Driver view, and Low motion must not emit the optional shapes. Switching to a car without a custom look gives the original effect. Reopen or reload: each car keeps its look; Reset Nitro must leave paint, plates, wheels and tuning alone. The extra looks are cosmetic and local, not part of performance, replays or multiplayer profiles. After building, run `node tests/garage-nitro-ui.mjs` to check the controls and `node tests/nitro-looks-mobile.mjs` to verify a real City boost with the selected appearance.

## Stronger nitro test drive

From the main menu open **Settings → Drive → City handling → Nitro test drive**. It starts a fresh Solo City session with the selected car, factory Sport handling and stronger nitro. Start on a dry street, compare a launch and a rolling burst, and hold the button until empty once: an empty tank must still give normal full throttle with no extra boost. This mode does not write route times, City challenge results, parking, or replay data. Ordinary City drives, Downhill rules and mixed online builds keep the stock boost model.

After building, `node tests/nitro-city-practice.mjs` verifies the separate entry, an actual boost from a touch button, the practice map guards and the return to ordinary City. The comparison bench measures game behavior rather than physical-phone frame timing.

## City street continuity

Run `node tests/city-road-conflict-audit.mjs > before.json` on a baseline, then repeat with `--baseline=before.json --expect-clear=basilica-ns-360,basilica-ns-600`. The report sweeps 5 offsets per street and replays 15 trips through the shipping City simulation. The regression test also drives both lanes and both directions along the two Basilica flanks. Validate from the real Open City menu as well: from the south approach at approximately (360, 665), drive north through the tower line and past the side arch; the center of the car must not enter the collision footprint.

The periodic street field currently controls surface paint and grip, not a fully routable road graph. A line marked by the material is not necessarily a through connection: Glassline stunt decks occupy parts of the perpendicular street grid, and the Basilica center's processional paving is shared with narrow cross aisles. Treat those as separate cases when planning links. Preserve both Glassline northbound launches, the Seven Bells course, and the wrapped seam. Do not remove collision while keeping the matching building, nor add extra momentum loss to hide a street placement error. A future graph should represent intentional one-way stunt entries, ordinary through streets and turn-only junctions separately so paint, signs and map links can share the same source.

For Glassline, `node tests/glassline-bypass-drive.mjs` drives all four turns in both directions with normal throttle, steering and braking. Use `--root=/path/to/other/checkout --baseline=/path/to/baseline.json` for a matched review. After building, `node tests/city-glassline-map.mjs` checks the same turn points and building gaps in the real City map at three phone viewport sizes, then takes the original Skyglass travel action.

## City surfaces and breakable scenery

Run `node scripts/city-collision-census.mjs` to sample the static and movable collision indices across all 324 City tiles. A scenery candidate is a lead, not a bug: foliage, thin decorations and drivable openings can intentionally lack hard collision. Confirm a suspicious surface with a real City drive and a nearby clear control; keep existing prop IDs, parking and discoveries.

For City pass entry, run `node --test tests/city-pass-street-guide.test.js tests/city-vista-contacts.test.js`. The road cue must wait until the car is at street height and within 6 m, not take a turn from the roof. Compare `node tests/bench-city-street-routing.mjs /path/to/baseline` for repeated planning; that benchmark does not measure drive FPS.

`node --test tests/city-pass-apron-surface.test.js` covers both entry directions and the actual pavement height across the eleven physical City approaches. The standalone courses linked from the map are not physical City ramps. After building, `node tests/city-photo-colliders-live.mjs` drives through City at a landscape phone size, including the raised Dawn Dial paving and the Marble Arcade entrance. Check shelter contact, shared split state, rebuild and replay retention with `node --test tests/city-tape-beach-shelter-break.test.js tests/city-shelter-isolation.test.js`. This does not substitute for a physical iPhone test or verify production multiplayer latency.

## City off-road identity

Run `node --test tests/city-trail-sound.test.js tests/city-trail-exits.test.js tests/opal-inlay.test.js tests/siren-dune-art.test.js tests/city-cinder-cut.test.js tests/orchid-wash-art.test.js` for locality, geometry and budget guards. `node tests/city-trail-sound-render.mjs` listens to the existing tyre band through Chromium's native offline audio graph and verifies the trail profiles, saved Tyres volume, mute, and no paved-road roll. On a mobile-shaped viewport look for coarse cinders, damp gravel ruts and sand ripples before the first crests; the painted crossings must keep their paved finish and the existing challenge route.

## Downhill and floating Thumb

Use `node tests/downhill-acceptance.mjs > baseline.json` in the baseline checkout (copy over the test and its pilot if that revision predates them). Re-run with `--baseline=baseline.json` after a render-only change. The pilot uses real controls and fixed-step simulation for the eight legacy standalone and connected downhill routes; it compares the recorded trajectory and checks for extra warps or impacts.

For a real browser check of GPU transfer counts, use `node tests/downhill-native-profile.mjs --routes="Foxfire Steps" --modes=standalone --station=0 --metres=42 --out=/tmp/highway-downhill-a`. Repeat at the same camera, dimensions, and settings. The warm standalone road ribbon uploads only moving XYZ; its 3,374 vertices retain the same static UV data and triangles. That reduces ribbon update traffic from 67,480 to 40,488 bytes, not total frame time. Connected courses use different road buffers.

After building, `node tests/thumb-anywhere.mjs` exercises the **Controls → Touch → Thumb → Thumb & wheel options → Anywhere** option. Check that the pad is hidden until first contact, stays anchored on open driving glass (including the top), and clears on release, cancellation, or pause. The upper glass can still look around with a second finger. A fresh phone profile starts with arrow steering; selecting Thumb initially shows the fixed joystick. Select Anywhere explicitly to exercise the floating check. Existing profiles keep the selected control, Thumb style, sensitivity and HUD layout. Verify that changing the steering style survives reload.

## Scenic City vistas

After building, run `node tests/city-pockets-live.mjs --shots=.local/vistas` to open each vista through **City → Map → Explore** using real touch input, then confirm saved parking and discovery. Check Windglass both before and after orientation changes; the name must fit without overlapping other controls. Drive through the approaches past the change in ground and curb palette. Window lights, pedestrian clearance and painted road guidance should remain intact. Scenic art uses existing City tile batches and adds no collision volumes. These browser runs are not physical-phone performance measurements. Run `node tests/city-vista-map-live.mjs --expect-previews` to cover the selectable atlas badges, actual heading arrows, image assets, and City travel with touch and keyboard at compact portrait and landscape sizes.

## New standalone Downhill routes

Run `node --test tests/local-downhill-pass.test.js` for the six clean fixed-step drives and legacy board boundaries. After `npm run build`, run `node tests/local-downhill-live.mjs` to choose each route via the actual Downhill menu with a saved Global preference, drive with touch and open its local board. Walks and overlook furniture must stay beyond the barriers. The game must not create an online room or request a new course ID from the legacy records service. Run `node tests/touge-lookout-corridor.mjs` to check the baked architecture against the entire road corridor across translated lap seams and the opaque terrain budget.

## HUD layout and the station pill

After building, run `node tests/hud-layout-menu.mjs` for the View and Controls entry points, keyboard access and size steps. Run `node tests/mobile-hud-layout.mjs` for real touch moves, rotate/save/cancel, isolated layers and restored coordinates in an actual ride. Run `node tests/radio-catalog.mjs` for the single station widget, tuning and mute; do not pass `--live` for offline regression checks.

On a touch device, enter the layout editor from **Settings → View → HUD layout** or the existing **Controls** entry. Choose the active driving layer. The toolbar actions should move independently without joining the rest of the toolbar; the station pill is the only radio action on the HUD. Select a control and use −10% or +10%; taps step exactly ten percentage points (100%, 110%, 120%), and they must not move that control to a different layer. Save a move and switch between Solo, LAN and Global on the same road: the position should stay put and multiplayer-only controls should remain hidden in Solo. Select a different road and confirm it keeps its own positions. Existing Online layouts should open unchanged under the road name, with no Online suffix. Save a different position in the other orientation and verify each saved position is restored in its own orientation. A first visit can inherit an unobstructed old position until that orientation is edited. Cancel must discard pending moves and restore the menu without triggering any driving or network action.

With fresh preferences, the station pill shows the current station in the upper HUD away from the driving line on phones. Tap it for station selection and mute; swipe left for the next station or right for the previous one. The arrows indicate the motion, not separate tap targets. A vertical, cancelled, or hesitant move should not tune or open the receiver. Music and mute level retain their own settings. In **Sound**, turn off the station label to check the compact shortcut, then turn off the shortcut itself. Both explicit choices should survive reload. Test a new drive at narrow portrait and small landscape size; the pill should stay inside the usable screen and not block steering, pause or the minimap.

Run `node tests/mobile-city-control-docks.mjs` for a loopback Global City ride at compact landscape, wide landscape and portrait sizes. Recover should remain above the steering arrows, the connection chip in the upper HUD, and the station control reachable on the right. Check actual hit targets as well as visual overlap. The independent screenshots and WebKit pass on a physical iPhone remain useful when judging safe areas.

## Returning after a phone frame interruption

After building, `node tests/solo-phone-pressure-live.mjs --capture-gap` injects one 1.8 s gap into otherwise real Chromium callbacks. A free local ride presents the road in the first returning frame, runs at most six 120 Hz physics ticks there, and immediately resumes normal stepping. Short and long interruptions in ranked, timed or networked rides retain their existing policy. This is not a measurement of screenshot capture, iOS recording, thermal limits or physical-device FPS.

## Phone rendering lifetime

After building, `node tests/mobile-memory-lifecycle-live.mjs` opens the packaged game with Chromium using an iPhone profile. It drives into an ordinary descent, delivers controlled visibility and page-transition events, and checks that the hidden game submits no graphics work and keeps only a 1×1 surface. It then checks a restorable page transition, unchanged rendering resolution on return, and exactly one WebGL context release on a permanent exit even if the notification is repeated. The probe verifies the game lifecycle contract, not iOS system memory, thermal performance, or device-wide lag. For those, reproduce on a physical iPhone with the installed or Safari build and record the actual build ID and whether the app was backgrounded or its tab was closed.

For late-session checks, `node --expose-gc tests/city-history-ride-soak.mjs` keeps one City, replay, and rewind owner for 32 simulated minutes. It reports retained history sizes across locations and weather changes, not GPU memory or phone temperature. The light-window A/B at `node tests/bench-city-light-window.mjs /path/to/old/checkout` compares exact ordered GPU index rows and CPU rebuild time. These checks complement the packaged browser run and do not replace a real device measurement.

The extended Help log is manual and lives in the tab until sent or closed. A system kill or restart can erase the unfinished recording. A missing upload therefore does not rule out a stall; do not keep a hot device running to preserve one.

For the Highway sea change, `node tests/highway-sea-live.mjs` compares full frames against the previous mesh and counts submitted triangles. `node tests/bench-city-traffic-window.mjs /path/to/old/checkout --soak` compares ordered City vehicle matrices through 32 simulated minutes, including route seams and preset changes. Neither command measures iPhone temperature or hardware FPS.

`node tests/static-menu-scenery-live.mjs` checks Orbital Descent → Pause → Resume → Home → Settings → same descent. Pause keeps the route; a long stay on the static panel retires abandoned terrain without new draws. For a comparison, set `MENU_SCENERY_DIST` to an older packaged dist and append `--baseline`. Both runs block external traffic and measure submitted WebGL buffer sizes, not device-wide memory.


## Installed iPhone screen coverage

Run `node tests/iphone-stage.mjs` after building to exercise the Home Screen layout with stale JS viewport metrics, phone rotation and nonzero safe insets. The canvas should cover the web view; the touch HUD should clear the notch and gesture area. An app cannot paint outside the viewport provided by iOS or remove the system Home indicator. On a physical phone, compare landscape directly after rotating from portrait and again after reopening from the Home Screen.

## Two-finger Downhill restart

In landscape, try both an ordinary Downhill and a native City pass. Hold **Gas** with one finger. With another, use the in-drive **Retry** or open Pause and press **Restart**. Do not lift and press Gas a second time. The initial physics step after a successful restart should use the current held input. Repeat after lifting Gas or cancelling the gesture while paused; the game must restart without that input. Also close Pause normally; that is not a restart and does not restore a saved pedal.

## Phone performance release check

Run `node tests/city-pass-journey.mjs` after `npm run build` for a touch City Pass regression check. For the three standalone passes, `node tests/downhill-native-profile.mjs --modes=standalone --routes="Saltglass Causeway,Kestrel Shelf,Vesper Relay"` samples buffer transfers and draw counts during actual touch drives. The connected probe accepts all eleven city entrances. Run `node tests/new-city-pass-discovery.mjs` after building to exercise the three new locked → discovery → map → summit paths on a saved 8/8 profile. Use `node tests/ride-diagnostics.mjs --route="Saltglass Causeway" --hitches` for named windows/spikes on a local mock receiver; no real inbox receives that run. It holds the optional practice data during a real Summit start, verifies a warm same-route retry does not rebuild sections, and tests City reentry using the real offline worker. It does not assert FPS.

Use the Home Screen build on the phone and verify the build ID from the detailed ride log (or `highwayReport().build` in developer tools). Hold camera, graphics preset, weather settings and FPS target constant within each recording. Do not combine passes under different build IDs. Log only the run you want to send, then stop it before leaving the game.

1. **Summit start:** from City, open Map > Passes and start Ember Circuit at the summit. Keep the first few seconds. Also try choosing Cloud Orchard and starting immediately, choosing it and waiting briefly, and switching to it from another pass before starting. Start should not block on optional work; map navigation and launch controls stay responsive.
2. **Steady pace:** ride Last Aurora on Ultra + Auto, using Chase, for at least 45 seconds. If comparing another target, start a separate ride and hold everything else fixed. A City entrance or a menu visit in the middle invalidates a single pooled FPS comparison.
3. **Interface and recovery:** on a second launch verify the mobile controls do not overlap, and repeat an actual start after closing and reopening the installed app. Do not remove the Home Screen icon or clear site data to update.

If frame rate drops only after a long ride, capture a stable section and the period after the drop without opening another route or changing graphics. Compare callbacks delivered by the browser against submitted draws and intentional skips; a sustained decline in callbacks is not proof of an internal frame cap. Report the first submitted frame separately from later cadence. Useful comparisons are render-size/profile windows, median and p95 drawn-frame interval, number of gaps above 50 ms, and intentional skips. Use the same route/direction/quality with comparable conditions. Browser callback and CPU submission times cannot establish actual display cadence or GPU time. A cold-load improvement only counts as a UI win if it does not introduce a comparable stall while choosing a route.

For a Cloud Orchard first-frame comparison, start two separate sessions with the car parked on an ordinary City street, not already on a ridge. In one, choose Cloud Orchard in Map > Passes and wait two or three seconds before tapping Summit; in the other, tap immediately. Keep settings identical and label the two recordings. Do not mix different start methods or use consecutive retries in the same session: a repeat can reuse resident scenery. `node --test tests/cloud-summit-paths.test.js` checks which routes queue geometry before entry, without asserting that WebGL has finished the upload.

## Clear City sky from the Hangar

Run `node tests/city-air-haze-render.mjs` to take off in Comet with touch controls, compare fixed before/after frames, and count pixels reaching the shader's clear-weather shortcut. Verify unchanged RGB and GL submission counts in clear air, on the ground, and with rain, wet pavement, snow, lightning and reef water. This demonstrates skipped shader work without visual changes; it is not a mobile GPU timing result.

## Compare iPhone recordings without sharing raw positions

Run this offline on already exported extended v8 logs. It accepts the three-line upload format or a saved authenticated D1 JSON result, not screenshots or the older clipboard telemetry. Keep raw files outside the checkout; the command neither queries nor uploads to the inbox.

```sh
node scripts/ride-summary.mjs before.ndjson after.json
```

Compare only matching route, direction, camera, weather, network selection and quality/buffer groups across the two recordings, with similar traffic conditions. The first sampled window, windows that change reported context or graphics adaptation, hidden intervals and reported mode transitions are listed separately as boundaries. Labels describe the end of each window, not every frame inside it. The reader also separates actual draw intervals from callback-only windows, single draws without a measured interval, periods with no callbacks, and windows containing hidden time. Null means no comparable measurement, not 0 FPS or a claim that the hardware hung. Use steady groups with `coverage: "draw-intervals"` for drawn FPS (total draw intervals divided by their total duration), callback Hz and the worst window's p95, which is not the p95 of the pooled ride. `paced30Ms` and `intentionalSkips` are context, not a diagnosis. `targetFps: 0` is the display target, not a measured zero.

Pass `--fresh-peer-build BUILD` for each exact recording build you have verified includes the player-RTT/Hub separation. Its `peerRttMs` provides the number of positive peer samples, missing samples and the observed min/max. It does not expose a server ping, an average across players or a throughput estimate. Without the flag, a positive historical value increments `legacyAmbiguous` but cannot set the RTT range. A recent peer position does not establish a legacy ping's source, and zero is not a measured RTT. There is no new field on the v8 wire.

Within each group, `transportByRecentPeers` splits windows by the number of remote drivers with a recent usable position at the **end** of the window. Zero such drivers does not mean an empty room. Each bucket reports the window count and duration, `transportSent` (all sends accepted by the local send path, not confirmed receipts), and `movementQueueSkips` (replaceable movement refused by the soft send-queue limit, not all send failures or packet loss). If any window lacks a valid reading for one of these totals, that total is null. A measured zero stays zero. These counters are device-wide, not per recipient, and are unrelated to deliberate render skips or WebGL queue probes. Compare like builds and online modes, matching host/guest role and seat count when independently known: neither is established by this bucket, nor does the selected online mode prove a particular transport path.

Check cold starts and large gaps separately. The spike lists measured game-callback work, simulation, submission, HUD and the still-unassigned remainder for the previous and current drawn callbacks. It also reports deliberate render skips and the measured outside-game wait. An unassigned remainder is not evidence that any single stage or the GPU caused the hitch. Pass `--outside-fixed-build BUILD` for each exact build known to include the capped-callback accounting fix. Then compare `outsidePerCallbackPeakMs` in the groups or `outsidePerCallbackMs` in the spikes; those fields stay null on unqualified builds. The raw `outsideGameReported*` values remain visible. The same v8 schema was used before the fix, and older capped rows could include work during skipped callbacks. These maxima need not occur together; do not add them up to explain a draw gap. They do not identify GPU time or display stalls. The summary emits no receipts, positions, headings or filenames.

**Which side of the gap was longer?** On a qualified build and only with zero reported intentional skips, `timingEvidence.previousWorkVsOutside` compares the measured duration of the **previous** drawn callback to the wait from its measured exit to the next measured entry. The current callback's submission happens after the interval endpoint. `nearEqual` allows 0.1 ms for separately rounded measurements. When callbacks were deliberately skipped, v8 has only the skip count and a maximum wait, not all intervening durations, so it makes no comparison. Wait time can include browser scheduling and work outside instrumentation; neither outcome identifies a CPU/GPU bottleneck. `sampleSpan` checks the measured gap against its own window start (with a 2 ms rounding guard); a gap marked `startsBeforeWindow` must not be assigned entirely to that window's phase/settings. Even `withinWindow` does not prove the end settings held throughout.

`retainedSpikeEvidence` counts those labels **before** the `--top` display limit. The recorder keeps only the worst gap above 33 ms per window and at most 256 of those per ride. Counts describe retained records, not all slow frames, freeze rates, or prevalence in other rides.

For a landscape comparison, `atEnd.layoutViewport` is the CSS layout viewport; `atEnd.width` and `atEnd.height` are the drawing buffer. A layout change splits groups even when the drawing buffer stays fixed. A spike's `windowContext` shows the previous sample and the window end, **not** the orientation at the spike; equal samples do not prove that the window contained no rotation. Keep the transition windows out of steady landscape/portrait comparisons. Spike `atMsFromStart` can be matched with `drawAtMs` in the same recording's local **Copy frame timing detail** report. Draw calls and triangles are submission counts, not GPU duration.

After an extended Help recording is stopped or sent, **Copy frame timing detail** copies up to eight largest draw gaps from that same recording. Send or paste it separately if useful; it is not included in the server upload. Orbital Descent uses the normal Downhill timing context, not a separate Orbit phase. `node tests/ride-diagnostics.mjs --stages` continues to check recorder and upload ownership with a local mock. The companion lists the previous drawn callback, the biggest intentionally skipped callback if there was one, the current draw, and the longest wait outside callbacks. Hangar rows additionally include the local test-ride ID and whether it was airborne at the end of the gap. If triggered outside the game loop, scheduled HUD reflows and viewport size changes are listed with count, elapsed total and largest call, across the entire draw gap. They are already inside the measured waits, not extra time to add. The server upload format is unchanged. It carries the build ID and, after upload, the displayed log serial. It has no route positions or receipt token and stays in the current tab.

If a Downhill draw constructs a missing scenery section or advances its
background generator within that draw, local frame detail breaks that work
out as `downhillSectionBuild` or `downhillSectionWarm`. The time is subtracted
from `renderSubmit`, not added to the callback total. These are elapsed
JavaScript brackets, not GPU completions; a section warmed outside a draw is
not relabeled as draw work.

The named stages measure elapsed wall time between checkpoints. They can separate the recorder, WebGL queue probes, graphics adaptation, cabin preparation, simulation, submission or overlays, but cannot distinguish code time from pre-emption or a driver stall inside a stage. To check the timing attribution without sending real data, build the game and run `node tests/ride-diagnostics.mjs --stages` against its local mock receiver. Use `--outside-ui` separately to resize the viewport during a recorded ride and check the clipboard-only counters.

For a fixed-render-budget regression check on Violet Fang, run `node scripts/ride-summary.mjs --compare-violet before.ndjson after.ndjson`. It accepts exactly two already-exported v8 records. It compares only observed installed-iOS landscape City downhill windows without recent peers, at matching viewport, render surface, weather bands, pacing and vehicle settings, using internal 150 m / 20 km/h buckets. It never outputs the bucket positions. At least eight matched seconds on each side and three shared buckets are required for a descriptive delta. Compare callback Hz and deliberate skips alongside submitted frames; callback work is elapsed wall time and a sampled GPU timer or fence is not compositor timing. For the adaptive-policy comparison, run the same landscape descent on both builds with FPS Auto and identical quality controls, then use `--compare-violet-policy` instead. This mode compares steady maximum-pressure windows only, holding the other recorded visual settings and draw distances fixed. It reports measured time at each actual surface and pacing level even when the ordinary reserve label is unchanged. Windows spanning a change or an uncovered gap are excluded, so these exposure totals are not the duration of a complete run. The report does not infer a particular scaling branch, thermal state, or device-wide speedup.

To replay the Last Aurora approach locally, run `node tests/aurora-return-profile.mjs --start=179 --view=chase --cases=native,adapt,outside --out=/tmp/highway-return-check` on the same release revision. The fixture uses a parked road pose, ordinary touch throttle, and a matched low rendering budget. It distinguishes the renderer handoff near 58 m from the actual return to City. The artificial in-callback and outside-callback delays validate attribution, not an iPhone hitch cause. The trace stays local.

## Compare development turnaround

Use the same full commit, lockfile, Node and npm versions on both machines. Run `npm ci` once, then run `npm test` and `npm run build` separately from idle terminals. Time the entire commands (for example, `time -p` in Bash or `Measure-Command` in PowerShell); also record the Vite-only figure from build output. Discard one warm-up, then take five sequential samples of each and report median and range, with test count and SHA. Keep browser/GPU jobs and other builds off each machine during the timed trials. Do not mix a Vite-only duration with a full build, tests or upload. These timings measure development turnaround, not performance of the game on a phone.

## City street lights

After building, run `node tests/city-street-glow-render.mjs` to compare indexed culling against the original point submission in live City views, including the wrap seams and damage. Compare exact RGB and WebGL status; changes in submitted points are not a frame-time prediction. The street-light unit tests verify that potentially visible points are preserved in order and that breaking or regrowing one light changes only its own buffer row.

## Desktop visual depth checks

Compare the same car, camera, time of day, anti-aliasing and buffer size on both builds. Check the tires and lower body at a stop and on a slope, the pavement next to a tall facade, and the same scene in wet conditions. Check whether detail is still readable while moving, not just in a close crop. On a constrained phone profile, repeat the same route and check that heavier desktop effects stay off. Record draw calls and triangles, and reserve frame-time claims for matched tests on the hardware people actually use.

## Local split screen

Run `node --test tests/split.test.js` for dual input ownership, the shared clock, finish ordering, recovery, contact and regrouping. For a browser check, open Split screen with a desktop pointer. Select different cars and hold W and Up at the same time. Release just one, change view with C and verify the other driver keeps accelerating. Esc freezes both. Change cars, start a mountain race and return to the menu. Check `window.highwayReport().split` for the controller slots, physics tick count and each camera, speed and finish. The second viewport must be gone on exit.

## ReflexCore pace runs

`node scripts/pass-reference.mjs` runs the stock Sport Kaido from each city approach, up the connected pass, around the summit apron and down through the exit. It prints two finish cards per pass. The input driver looks 60 m ahead, adjusts speed for bend curvature and grip, and uses steering, throttle and brake at 120 Hz. The simulation runs faster than real time with its standard time step. There are no direct pose edits, scripted finish times or clock adjustments after leaving the starting spot.

The script requires both directions to finish without impacts or warps. It runs each input sequence again and compares the results. This is a local check and makes no network requests. The production board is a casual, unverified player board. Only publish actual completed gameplay runs under **ReflexCore**. Keep isolated network, menu and artificial timing fixtures off public boards.

`node scripts/downhill-reference.mjs --local-extra` rebuilds the unranked standalone pace and drift traces for routes 9–15. All 28 drives start from rest in stock Sport cars (Kaido, plus Orbit for the Saltglass time lines); each is completed without contact, then replayed from the exact per-tick steering and pedal commands. Only sampled poses go into the practice asset. It never writes scores or opens a network connection. `node --test tests/orbital-reference-physics.test.js tests/standalone-extra-practice-pack.test.js` checks the banked route proofs and validates the local asset.

The first reference set used Cycle weather, seed 1 and the connected city physics at commit 82cc2d1. This is a separate vehicle solver from standalone Downhill. Each row represents one complete round trip. Zero drift points do not create an entry in the drift ranking.

| Pass | Uphill | Downhill |
| --- | ---: | ---: |
| Midnight Touge | 1:52.435 | 1:50.910 |
| Saffron Ridge | 1:41.192 | 1:39.906 |
| Foxfire Steps | 1:51.035 | 1:49.870 |
| Pearl Viaduct | 1:37.758 | 1:36.352 |
| Violet Fang | 1:49.397 | 1:48.060 |
| Cloud Orchard | 1:38.816 | 1:37.926 |
| Ember Circuit | 1:46.792 | 1:44.353 |
| Last Aurora | 1:45.642 | 1:46.303 |

### Drift lines

`node scripts/pass-reference.mjs cycle --slides` repeats the four legs without a drift result on the first run. A 220 ms handbrake tap and steering pulse initiate a slide on turn-in. The driver corrects back towards the road with the normal steering controller. Both legs must pass the same contact and input replay checks. The time and drift tables rank separate attempts.

| Pass | Direction | Run time | Drift |
| --- | --- | --- | --- |
| Pearl Viaduct | Uphill | 1:39.128 | 1,242 |
| Pearl Viaduct | Downhill | 1:37.322 | 840 |
| Violet Fang | Uphill | 1:52.469 | 1,182 |
| Cloud Orchard | Uphill | 1:40.224 | 1,164 |

### City references

Run `node scripts/city-reference.mjs 2026-12-18` to reproduce the first city set on the physics from f676413. Omit the date for the current UTC daily. The stock Kaido starts at rest at each map pin in Sport with Cycle conditions and normal traffic. The driver steers a smooth path through the timed gates, uses the handbrake ahead of the three Temple gates, and uses late nitro on straight roads. The script replays the inputs on a fresh city and accepts only identical scores from the real challenge callbacks, without impacts or mid-run warps. It never writes to the server.

These are computer-driven pace targets. The public label **ReflexCore** identifies the same driver as the mountain runs. A personal best can appear on both the event and category boards. The server keeps the better score per nickname.

| Drive | Result |
| --- | ---: |
| Signal slalom | 12.478 s |
| Pulse Run | 12.839 s |
| Temple drift | 1,321 pts |
| Street line | 1,260 pts |
| Sunset flight / Sunrise jump | 178.9 / 111.3 m |
| Orbital / Midnight / Dawn | 199.7 / 198.0 / 210.5 km/h |
| Solstice / Little Giant / Orrery | 174.1 / 182.8 / 183.2 km/h |
| Reef Relay · Dec 18 UTC | 5.755 s |

## Orbital Descent

After `npm run build`, run `node tests/orbital-descent-live.mjs --offline` with Chromium. This uses the production service worker, checks that the legacy link highlights the same normal ride without entering by itself, and drives with real touch input; the retired platform dialog and phase must never appear. Use `--portrait` for a narrow mobile window. Run `node tests/city-orbit-discovery.mjs --map` to prove the direct City shortcut, the independent street teleport, physical ring discovery and preservation of the parked City drive. Release automation covers both launch paths as well as ridge14 in the standalone landscape matrix. Existing City phase and launch-switch checks still test interrupted ordinary handoffs.

## All Downhill routes in landscape

`node --test tests/downhill-art-clearance.test.js` checks the six newest courses for road-room clearance and an opaque mesh budget. `node tests/black-sun-visual.mjs` samples the production sky and surface shaders in Chromium to distinguish the eclipse, planet, moon and fresh pavement colors from unlit gray. Neither test measures physical phone FPS.

Build the production bundle, then run `node tests/landscape-downhill-matrix.mjs` to cover the 15 ordinary Downhill entries and the 11 native City → Passes → Summit entrances. This opens a fresh local profile at 544×252 CSS pixels, DPR 1, Eco, Chase, a fixed 60 FPS target and no adaptive changes. City discovery is seeded, but the native menus and touch throttle are real. Each case must register throttle in physics and drive at least 12 m past the timed entry or solo launch, staying on the same named route without new collisions, recovery, loss of graphics or external writes. Use `--routes=0,3,10`, `--modes=standalone` or `--build=<short SHA>` for focused checks. The JSON lines report real framebuffer size and submitted geometry, not iPhone FPS or a claim that the full course was driven in Chromium. The Pages workflow runs one shard per mode in parallel and deploys only after both pass with receipts stamped with the release revision. The City shard also drives Violet Fang and Vesper Relay in rain at 896×414 CSS pixels with full weather effects enabled. A short browser smoke, full fixed-tick physics and sustained landscape coverage answer different questions; do not substitute one for another.

For a wider rain-and-dusk check on production assets, run `node tests/landscape-downhill-matrix.mjs --modes=city --routes=4,10 --width=896 --height=414 --dpr=2 --weather=rain --effects=full --metres=32`. This uses the Violet Fang and Vesper Relay downhill entrances and the actual touch throttle; it verifies the viewport, drawing buffer and wet conditions in the moving frame receipts. The compact all-route release defaults are unchanged.

For a longer matched City sector, run:

```sh
node tests/landscape-sector-matrix.mjs --modes=city --routes=4 --sectors=late --station=1845 --metres=65 --pulls=2 --weather=clear,rain --width=960 --height=444 --dpr=1.25 --quality=high --resolution=80 --effects=full --aa=none --buffer=960x444
```

This localhost-only test opens Violet Fang through its actual City menu, seeds the same stationary Twin Needles pose, then uses a trusted Gas press for each pull. It builds once and uses one Chromium browser with sequential fresh weather contexts. First sector visit and same-tab repeat are reported separately. A first sector visit is not a cold WebGL process: the menu, City, and summit have already drawn. Receipts verify actual framebuffer dimensions, starting position, forecast, input and motion without collisions or extra recovery. They do not measure iPhone FPS or cover the intervening sections of the course.

To inspect streaming while the car is already moving, run
`node tests/landscape-sector-matrix.mjs --sustained-stream`. It holds one
native Gas contact for at least 220 m of mid-descent Violet Fang, crosses two
120 m section boundaries and checks route continuity and bounded residency. The
local fixture separates completed-section draws, upload-only draws and draws
with neither kind of work; it records CPU wall time and gaps between draw starts.
Use identical options and comparable host load for before/after runs. A gap
reported next to an upload is not proof of GPU work or the cause of the gap.
The recorder exists only in this test build and sends nothing. Compare first
versus repeated visits separately, and do not infer physical-phone FPS.

For finish qualification run `node tests/downhill-acceptance.mjs` on a fixed revision and compare a candidate with `--baseline=<saved JSON>`. It drives the full 22 routes in the fixed-step simulation. Neither test claims WebKit hardware equivalence.

### Tyre trail update cost

The skid renderer caches the orientation of stored tyre marks until their ring entries are overwritten and precomputes the fixed plume phases. The live tyre, shaders, quality and fade remain unchanged. A matched City and standalone Node fixture checked 1,680 moving, coasting, impact and wrap frames; all 6,954,720 bytes of visible geometry attributes matched. Two warm alternating runs of 10,080 updates per batch measured medians of 100.3 → 74.5 ms and 142.7 → 105.9 ms in City, and 106.9 → 97.6 ms and 95.9 → 81.6 ms standalone. This measures a small CPU stage, not total frame time or iPhone FPS. Reproduce with `node tests/bench-skid-orientation.mjs <baseline-checkout>`.

## Phone pacing recovery and City buffers

The unit tests pair the real phone pacer with the frame budget. An automatic
30 FPS cap must retry the display cadence when sustained callback arrivals
have recovered, even if its own deadline is discarding many of them. The
retry keeps the current framebuffer size, retains the existing backoff and
does not override a manual FPS target. A low callback rate with no game frame
skips is a different symptom; the pace fix cannot provide callbacks that the
browser never issues.

After building, run `node tests/city-mode-residency-live.mjs` to check the
stock City → Home → City, City → Arcade and City → connected Foxfire paths
on emulated landscape touch. Set `HIGHWAY_TEST_BASE` to an already built
baseline checkout for the explicit before/after comparison. The check keeps
the immutable CPU tiles, verifies the quick Home return and counts actual
hidden City tile buffers and spare bytes after each transition. It does not
measure Safari heap, driver memory, or physical-device FPS.

## Gameplay touch ownership

`node tests/drive-viewport-live.mjs` distinguishes gameplay pinch ownership
from browser zoom and scrolling in menus, pauses, and settings. It also checks
the uncovered game surface, Split Screen driving, and Orbit driving. Do not
disable document-level magnification to make this test pass.

After building, `node tests/downhill-two-touch.mjs` presses a steering arrow
with one trusted touch, presses and releases Retry/Recover with a second
touch, and checks that the original contact still drives the car. Use
`--mode=city --cases=retry:left,recover:right` for the connected pass. Release
the original contact and steering must stop; an accidental tap or cancel
does not count as a reset. Chromium emulation validates app ownership and
the browser event sequence; it does not replace physical iOS/WebKit testing.

## Logged first-run journey

Run `npm run build` then `node tests/fresh-profile-journey.mjs > journey.jsonl`.
For a portrait repeat, pass `--viewport=390x844`; use `--seconds=15` for
longer steady samples. Each run logs the build and separate transition
and steady windows for Home, Garage, City, Downhill and Pause. It reports
browser callbacks, draws, drawn-frame gaps, main-thread CPU time, V8 heap
and counted scene resources. Compare matching sizes and conditions.
This is a local test profile with external requests blocked; no report is
sent to the game inbox. Software-rendered Chromium data is not iPhone
FPS, GPU timing, process memory, or a temperature measurement.

## Highway recovery, stunt hold and coast reflectors

Run `node --test tests/free-road-recovery.test.js tests/highway-spin-clutch.test.js tests/landing-direction.test.js tests/burnout-control.test.js tests/recovery-wings.test.js tests/highway-scenery-uploads.test.js`.
Check that a stopped sideways Sport car can regain forward travel, that a manual reset preserves the ride clock and longitudinal position, and that airborne or blocked-lane resets do not grant a warp. Compare both ordinary and banked touchdown against an archived solver: the new landing keeps the impact loss on both horizontal components instead of skewing the velocity sideways.

After building, `node tests/highway-touch-recovery-live.mjs` exercises the real Highway HUD. Use `--thumb` or `--portrait` for alternative layouts. The second finger must not steal steering from the first; no public endpoint is needed. `node tests/recovery-wings-live.mjs` checks the cue's motion, audio and retirement in Chromium.

For the CPU-only scenery comparison, run `node tests/bench-coast-reflectors.mjs /path/to/old/checkout` with dependencies installed in both checkouts. It compares all coastline instance transforms and fades, then times just the coastline update. It does not report frame rate, physical iPhone thermals or GPU time.

## Garage tuning and cold pass entry

After `npm run build`, run `node tests/garage-tuning-fit-live.mjs`,
`node tests/garage-workshop-ui.mjs`, and `node tests/zxc-raw-ui.mjs`.
The fit check uses a clean touch profile, including compact landscape and
portrait, and verifies that the page switcher stays accessible when a
lower control is focused. The full flows cover tuning, saved builds and
reloading into a real drive. `node tests/garage-library-actions.mjs`
covers two-tab storage conflicts and confirm/cancel without a WebGL scene.

For lossless cold-entry comparisons, run
`node tests/bench-pass-prop-bake.mjs /path/to/old/checkout` and
`node tests/bench-pass-hud-local-replays.mjs /path/to/old/checkout`.
Both check the exact output as well as time on CPU, not the whole rendered
frame or physical iPhone FPS. The HUD fixture covers one film shared by
both medals and different films attached to Time and Drift separately.

## Continuous driving with the radio

After `npm run build`, run `RADIO_SOAK_SECONDS=180 node tests/radio-driving-soak.mjs`
with local ffmpeg/libmp3lame and Playwright Chromium available. Set
`RADIO_SOAK_ROUTE=city` for the heavier City test. In each pair the engine
and SFX are enabled in both sessions; only the station is turned on in
the second. The production iOS audio path pulls a generated local MP3
through the real decoder worker and Web Audio. External requests, online
sockets and service workers are blocked.

Compare early, middle and late windows for queued audio, underruns, ended
sources, buffer and renderer residency, and callback tails. No forced GC
occurs during a drive. Wall time and game simulation time are separate;
software rendering and varying positions can prevent a meaningful
frame-time comparison. This is not a physical iPhone thermal or WebKit
test. Keep the muted transition soak as a separate regression check.
