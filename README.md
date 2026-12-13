# Highway · Afterglow

[**Play in your browser**](https://triple6xseven.github.io/highway/) · [Open the iPhone QR code](docs/iphone.png)

Race a friend over a hotspot, dodge traffic with three rivals, or practice drifting on Switchback.

![Highway at sunset](docs/highway.webp)

## Online · Two phones, two scans

1. Connect the second phone to the first phone’s hotspot or join the same Wi-Fi. Open [Highway](https://triple6xseven.github.io/highway/) on both and tap **Online**.
2. Pick nicknames and hero badges. **Garage** lets you change cars, paint, rims and stripes. Both players see the choices.
3. The host picks the rules and taps **Create room**. The guest taps **Join room → Scan QR** and scans the host’s screen.
4. The guest shows the reply QR. The host taps **Read reply → Scan QR** and scans the guest’s screen.
5. The guest taps **Ready**. The host taps **Start duel**. Changing the rules resets readiness. Either player can pause both cars. Choose **Lobby** for a rematch.

At either step, **Photo** reads a screenshot. For text pairing, tap **Copy**, paste the code on the other phone and tap **Use code**. Camera frames stay on your phone. Only share codes with your opponent.

![A two-player duel with three lives](docs/duel.webp)

| Format | How to win |
| --- | --- |
| **1 km** or **3 km** | Cross the line first. If you both crash out, distance decides. |
| **Last car** | Outdistance the other driver in traffic. |
| **Drift** | Earn the most points in one lap of Switchback. |

The host chooses the starting world and one or three lives for highway races. Traffic is optional in distance races. With three lives, a hit costs speed and a heart. Your car flashes for two seconds of protection. Players can pass through each other.

### If the phones cannot connect

Keep both games open. Try Safari on iPhone and Chrome on Android. Allow local network access if prompted. If the hotspot isolates devices, switch to another Wi-Fi network and create a fresh room.

GitHub Pages serves the files. Game data flows directly over WebRTC. When online, Google STUN helps discover addresses. There is no TURN relay. With the game cached on both phones, pairing can work without internet access if the browsers can connect locally.

## Solo driving

Tap the world name to cycle through **Sunset Isles**, **Neon Deep** and the sunken spires of **Moonfall**. In **Garage**, pick balanced Veloce, nimble Kaido or high-speed Riot. Each car remembers its finish.

![Moonfall's submerged Gothic skyline](docs/moon.webp)

**Start race** pits you against three bots. Cruise is automatic. Pass again within nine seconds to build **Flow**. Passes restore 6% nitro, or 22% for a close call. Hit a ramp or a moving carrier to clear traffic. The longest distance wins. Outlast all rivals and keep chasing your personal best.

**Drift** takes you to the 1.68 km Switchback course. Steer into the first right-hander, tap the handbrake, then add gas to hold the slide. Countersteer to catch the rear. Link opposite turns within 1.55 seconds to build up to a 5× multiplier. A wall hit breaks the chain and costs speed. Keep driving.

![A slide on Switchback](docs/drift.webp)

## Controls

**Thumb** is the default. Drag diagonally to steer and work the pedals together. Lift to settle into the nearest highway lane. Drift uses direct steering.

| Action | Thumb | Keyboard |
| --- | --- | --- |
| Steer | Drag left or right | A / D or ← / → |
| Add gas | Slide up | W or ↑ |
| Brake | Slide down gently | S or ↓, also Space on the highway |
| Highway nitro | Slide farther up or hold **Nitro** | Shift or N |
| Drift handbrake | Slide farther down or hold **E-brake** | Space, Shift or N |
| Switch Chase / Cockpit | Tap the camera | C |
| Pause or resume | Tap pause or **Resume** | Esc |
| Browse cars | Swipe or use the garage arrows | ← / → |
| Start, retry or return to an online lobby | Tap the action button | Enter |

Tap **Steering** for **Motion**. Allow sensor access and hold steady to set neutral. Pause for sensitivity and **Recenter**. **Settings → Steering** also offers **Arrows** with separate pedals. Esc closes settings or the garage and backs out of pairing or the lobby.

![Cockpit view with an animated wheel and gauges](docs/cockpit.webp)

## iPhone and graphics

In Safari, choose **Share → Add to Home Screen**. Launch online once and let the game cache. Both orientations work. Landscape gives a wider view. For updates, open online, let the new version download, close every Highway tab and the standalone app, then reopen. Reconnect if iOS clears site storage. Records and preferences stay local.

**Auto** adjusts resolution toward 60 FPS. **Eco** reduces resolution and scenery distance. **High** and **Ultra** add bloom and up to 4× MSAA over FXAA. Ultra can render at 2688 × 1242 on a full-screen iPhone XS Max. All presets reuse one scene and renderer. Rapid changes trigger a single delayed resize. Settings include **FPS** and **Low motion**.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm test
npm run dev
```

For browser checks, serve a production build.

```sh
npx playwright install chromium webkit
npm run build
npm run preview -- --port 5183
```

In another terminal, run the solo and two-player checks.

```sh
npm run smoke
npm run smoke -- http://127.0.0.1:5183/ webkit
node tests/online.mjs
```

Tests cover physics, road continuity, input, 132 graphics switches, offline restart and Chromium WebGL recovery. Two desktop Chromium processes test online play. Windows Playwright WebKit lacks WebRTC. Physical iPhone and Android pairing, sensor feel, sustained frame rates and heat still need device tests. Inspect `window.highwayReport()` for live diagnostics.

- The race and drift simulations run at 120 Hz. Both peers share the course seed, simulate locally and exchange car states. The host resolves the result.
- Three.js and WebGL 2 draw the world. Canvas 2D handles the wheel and gauges. Web Audio synthesizes the music and driving sounds.
- [Rust](scripts/road.rs) generates the highway ribbon in fixed WebAssembly memory. The compiled [module](public/road.wasm) is included. Rebuild with `rustup target add wasm32-unknown-unknown` and `npm run road`.
- Rebuild the palm and manta meshes with `blender --background --factory-startup --python scripts/islands.py` using Blender 5.3. The [ZXC sprite](public/zxc.webp) depicts a 27-year-old driver created with OpenAI ImageGen using [this prompt](scripts/driver.txt).
- GitHub Actions tests and builds `main` and publishes `dist` to GitHub Pages. The service worker verifies each release before replacing the cached version.

Third-party notices cover [Three.js](public/three-license.txt), [Space Grotesk](public/space-grotesk-license.txt), [Mr Dafoe](public/mr-dafoe-license.txt) and [qrcode, dijkstrajs and jsQR](public/qr-licenses.txt).
