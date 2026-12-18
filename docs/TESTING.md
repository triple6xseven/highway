# Testing Highway

Use Node 24, as in the release workflow. Run `npm ci`, then `npm test` for the simulation, input and networking checks. Run `npm run build` and `node tests/release.mjs` to check the packaged game and service worker in Chromium. A browser run on a desktop cannot establish the sustained frame rate or haptic support of an iPhone.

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
