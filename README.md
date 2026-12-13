# Highway · Afterglow

[**Play in your browser**](https://triple6xseven.github.io/highway/)

A four-lane road floats above the ocean. Slip past traffic, carry your momentum under the neon arches, and watch the rays glide through the sunset. Three computer drivers are chasing the same distance record.

![The start screen at sunset](docs/highway.webp)

## Play on iPhone

[Scan the QR code to open the game](docs/iphone.png)

Open [Highway](https://triple6xseven.github.io/highway/) in Safari. For a full-screen window, choose **Share → Add to Home Screen**. Launch the icon online once and let the game finish loading before going offline. The game caches its own files. If iOS clears site storage, reconnect for another launch.

Tap **Steering** on the title screen to enable **Motion**. Allow sensor access, hold the phone comfortably, then tap **Start race**. The first reading centers the wheel. Tilt gently and return to neutral to straighten the car. Both portrait and landscape work. Landscape gives a wider view of nearby lanes.

| Action | Touch | Keyboard |
| --- | --- | --- |
| Steer | Hold either arrow or tilt with Motion enabled | A / D or ← / → |
| Extra throttle | Hold Gas | W or ↑ |
| Slow down | Hold Brake | S, ↓ or Space |
| Switch view | Camera button | C |
| Pause or resume | Pause button, then Resume | Esc |

Cruise is automatic. Touch steering stays available with Motion enabled. Pause to change tilt sensitivity, recenter the phone, reduce camera motion, switch audio channels or display FPS. Returning from the background pauses the run.

![First-person wheel and instruments](docs/cockpit.webp)

## Win a run

- The road bends on its own. Steer between lanes to dodge slower traffic. A roughly half-second press at cruising speed moves about one lane.
- Clear traffic to build **Flow**. Pass again within nine seconds to keep the chain going. Light trails, the music and flying rays respond to the chain.
- A guardrail hit, traffic collision or direct rear-end hit on a slower rival ends your run. A rival clipping your blind spot cannot knock you out.
- The longest distance wins. The remaining bots finish in a fast simulation after a crash. If the others go out first, keep driving for a personal best. Records and preferences are local to the browser.

## Graphics

**Auto** targets 60 FPS and changes the internal resolution in response to sustained frame times. **Eco** reduces pixel count and scenery distance. **High** raises the rendering budget for a sharper image. One renderer and one scene stay alive across all three settings. Rapid changes are coalesced before resizing the same canvas. The cockpit has its own bounded resolution.

The game targets iPhone XS Max. Automated checks run in desktop Chromium and WebKit at mobile viewport sizes. Real A12 frame rates, thermal throttling, audio interruptions and sensor feel still need device testing.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run dev
```

For browser checks, install Playwright's Chromium and WebKit builds and serve a production build.

```sh
npx playwright install chromium webkit
npm run build
npm run preview -- --port 5183
```

Run these in another terminal.

```sh
npm run smoke
npm run smoke -- http://127.0.0.1:5183/ webkit
```

The tests cover race physics, long runs, motion projection, road continuity, browser input, graphics switching, offline reload and Chromium WebGL context recovery. Inspect `window.highwayReport()` in the browser console for render counts and run state.

- `src/race.js` runs a seeded, road-relative simulation at 120 Hz. Drivers and input commands are independent of rendering. All rivals run locally. This release has no server or online multiplayer.
- `scripts/road.rs` computes a moving strip of road into fixed WebAssembly memory. The compiled `public/road.wasm` is checked in. Rebuild with `rustup target add wasm32-unknown-unknown` and `npm run road`.
- `src/world.js` connects Three.js and WebGL 2 to the road, pooled vehicles, shader effects and instanced scenery. `src/cockpit.js` draws the layered Canvas 2D wheel and live gauges. `src/audio.js` synthesizes the score, engine and pass sounds in Web Audio.
- `scripts/islands.py` generates the palm and manta meshes. Rebuild with `blender --background --factory-startup --python scripts/islands.py` using Blender 5.3. The original sunset panorama was generated with OpenAI ImageGen using [this prompt](scripts/panorama.txt).
- GitHub Actions tests and builds pushes to `main` and deploys `dist` to GitHub Pages. The service worker caches a complete, integrity-checked version and retires earlier versions once their tabs close.

Third-party notices cover [Three.js](public/three-license.txt), [Space Grotesk](public/space-grotesk-license.txt) and [Mr Dafoe](public/mr-dafoe-license.txt).
