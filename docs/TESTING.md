# Testing Highway

Use Node 24, as in the release workflow. Run `npm ci`, then `npm test` for the simulation, input and networking checks. Run `npm run build` and `node tests/release.mjs` to check the packaged game and service worker in Chromium. A browser run on a desktop cannot establish the sustained frame rate or haptic support of an iPhone.

For cloud development, start from the published `main` and use separate checkouts for independent changes. Run the focused check for each change before combining them, then check the exact combined build and verify that Pages serves the same build ID. Use the iPhone's opt-in ride logs to judge frame pacing; desktop and cloud tests catch functional regressions but do not replace device measurements.

## Foxfire Steps vertical slice

Use **Downhill → Foxfire Steps** in Solo. The stage uses Foxfire-only sky, roadside masks and a timing card with the previous personal time as its finish reference. The driving line, physics and records format are unchanged. Motion reduction also disables the slide-driven lens widening.

Run `node tests/foxfire-slice.mjs` after installing the project's dependencies and Chromium. It exercises the real menu, touch-sized layout, Chase and Driver views and a full offline finish with input-only steering. It accelerates the game clock for repeatability. It is not a frame-rate benchmark; verify sustained performance separately on the iPhone XS Max.

## Phone performance release check

Run `node tests/city-pass-journey.mjs` after `npm run build` for a touch City Pass regression check. It holds the optional practice data during a real Summit start, verifies a warm same-route retry does not rebuild sections, and tests City reentry using the real offline worker. It does not assert FPS.

Use the Home Screen build on the phone and verify the build ID in the main menu. Hold camera, graphics preset, weather settings and FPS target constant within each recording. Do not combine passes under different build IDs. Log only the run you want to send, then stop it before leaving the game.

1. **Summit start:** from City, open Map > Passes and start Ember Circuit at the summit. Keep the first few seconds. Also try choosing Cloud Orchard and starting immediately, choosing it and waiting briefly, and switching to it from another pass before starting. Start should not block on optional work; map navigation and launch controls stay responsive.
2. **Steady pace:** ride Last Aurora on Ultra + Auto, using Chase, for at least 45 seconds. If comparing another target, start a separate ride and hold everything else fixed. A City entrance or a menu visit in the middle invalidates a single pooled FPS comparison.
3. **Interface and recovery:** on a second launch verify the mobile controls do not overlap, and repeat an actual start after closing and reopening the installed app. Do not remove the Home Screen icon or clear site data to update.

Report the first submitted frame separately from later cadence. Useful comparisons are render-size/profile windows, median and p95 drawn-frame interval, number of gaps above 50 ms, and intentional skips. Use the same route/direction/quality with comparable conditions. Browser callback and CPU submission times cannot establish actual display cadence or GPU time. A cold-load improvement only counts as a UI win if it does not introduce a comparable stall while choosing a route.
## Local split screen

Run `node --test tests/split.test.js` for dual input ownership, the shared clock, finish ordering, recovery, contact and regrouping. For a browser check, open Split screen with a desktop pointer. Select different cars and hold W and Up at the same time. Release just one, change view with C and verify the other driver keeps accelerating. Esc freezes both. Change cars, start a mountain race and return to the menu. Check `window.highwayReport().split` for the controller slots, physics tick count and each camera, speed and finish. The second viewport must be gone on exit.

## ReflexCore pace runs

`node scripts/pass-reference.mjs` runs the stock Sport Kaido from each city approach, up the connected pass, around the summit apron and down through the exit. It prints two finish cards per pass. The input driver looks 60 m ahead, adjusts speed for bend curvature and grip, and uses steering, throttle and brake at 120 Hz. The simulation runs faster than real time with its standard time step. There are no direct pose edits, scripted finish times or clock adjustments after leaving the starting spot.

The script requires both directions to finish without impacts or warps. It runs each input sequence again and compares the results. This is a local check and makes no network requests. The production board is a casual, unverified player board. Only publish actual completed gameplay runs under **ReflexCore**. Keep isolated network, menu and artificial timing fixtures off public boards.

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
