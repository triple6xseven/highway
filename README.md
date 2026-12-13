# Highway · Afterglow

[**Play in your browser**](https://triple6xseven.github.io/highway/) · [Open the iPhone QR code](docs/iphone.png)

Cruise the eight lanes of Arcade together, race a friend, weave through traffic with three rivals or drift on Switchback.

![Highway at sunset](docs/highway.webp)

## Online · Drive with a friend

Open [Highway](https://triple6xseven.github.io/highway/) on both devices and tap **Online**. Pick nicknames, badges and a car in **Garage**. Your paint, rims and stripes travel with you.

### Wi-Fi LAN · Automatic discovery

1. Join the same router’s Wi-Fi and keep both games open. **Online** opens on **Wi-Fi LAN** when internet is available.
2. One player chooses the rules, then taps **Create LAN**. The other player stays in the room list. It refreshes automatically every eight seconds. Tap the circular arrow to refresh immediately.
3. The guest taps **Join** beside the host’s name. The host checks the guest’s nickname and taps **Accept** or **Decline**. Only accept someone you expect.
4. Once paired, the guest taps **Ready** and the host taps **Start ride** for Arcade or **Start duel** for a race. Changing the rules resets readiness. Either player can pause both cars. Choose **Lobby** to change the rules or play again.

![Two rooms discovered over Wi-Fi](docs/lan.webp)

Discovery uses internet during setup. It can show up to three rooms, each for two drivers. Searches and unpaired rooms expire after three minutes. Tap refresh or create the room again to resume. Only hosts advertise a driver profile and rules. Joining sends your profile to the selected host for approval.

### Arcade · Free ride for two

Select **Arcade** in the room. You start side by side at a standstill, with a pair of launch ramps 115 m ahead. There is no finish line, timer or limit on hits. Take the hills at your own pace. Both players can collect the same prisms and build their own chains.

- **Traffic** controls the other cars on the road. They steer around parked drivers.
- **Collisions** controls contact between the two players. It starts off. Turn it on to trade bumps, lose speed and break a chain. A short recovery window prevents repeated hits while the cars overlap. With collisions on, Auto also looks for a way around your friend.
- **To wait**, slide down on the thumb pad until you stop, then release it. Braking also cancels Auto. Your friend can keep driving. The driver list shows **Parked**, **Rolling** or **Hit** and the gap in metres. Tap the list to hide it.
- **Pause** stops both drivers. Use **Lobby** to finish the ride together. Your solo save stays intact.

Arcade works with all three pairing methods. Update both games before joining.

![Two drivers on the eight-lane Arcade grid at sunset](docs/free-ride.webp)

### Short code

Select **Short code** on both devices. Enter a code like **ZXC** or leave the field blank for a random five-character code, then tap **Create room**. The guest enters the same code and taps **Join room**. Codes accept 3–8 English letters or digits, ignoring case. Short codes need internet. The first guest can join, so use a fresh code and check the other driver’s name.

### Hotspot QR · Pair without a room service

Connect the devices to the same Wi-Fi or personal hotspot. Cache the game ahead of time if the network has no internet. Select **Hotspot QR** on both devices. It opens by default if the browser reports that it is offline.

1. The host taps **Create room**. The guest taps **Join room → Scan QR** and scans the host’s screen.
2. The host taps **Read reply → Scan QR** and scans the guest’s reply. Continue with **Ready** and either **Start ride** or **Start duel**.

**Photo** reads a screenshot. To enter a long code, tap **Copy**, paste it on the other device and tap **Use code**. The reader handles line breaks, doubled tildes and escaped separators. Camera frames stay on your phone. Only share codes with your opponent.

![A two-player duel with three lives](docs/duel.webp)

| Format | Objective |
| --- | --- |
| **Arcade** | Free ride on eight lanes for as long as you like. |
| **1 km** or **3 km** | Cross the line first. If you both crash out, distance decides. |
| **Last car** | Outdistance the other driver in traffic. |
| **Drift** | Earn the most points in one lap of Switchback. |

The host chooses the starting world and one or three lives for highway races. Traffic is optional in distance races. With three lives, a hit costs speed and a heart. Your car flashes for two seconds of protection. In competitive modes, players pass through each other.

### If the phones cannot connect

Keep both games open. Try Safari on iPhone and Chrome on Android. Allow local network access if prompted. If the hotspot isolates devices, switch to another Wi-Fi network and create a fresh room.

GitHub Pages serves the files. Wi-Fi LAN and short codes use [PeerJS Cloud](https://peerjs.com/client/getting-started) for signalling. When online, Google STUN helps discover addresses. LAN discovery derives a temporary room prefix from a hash of the shared public IPv4 address or IPv6 network prefix. No network identifier is saved by the game. A shared address does not establish identity. VPNs, separate gateways, network isolation and browser privacy settings can prevent discovery. Try **Short code** to bypass network matching or **Hotspot QR** to bypass the room service.

The LAN list shows rooms only after a direct WebRTC connection using host candidates succeeds. No Wi-Fi name, router login or port scan is needed. The signalling connection closes once paired. All three methods send game data directly over WebRTC. There is no TURN relay.

## Solo driving

Tap the world name to cycle through **Sunset Isles**, **Neon Deep** and the sunken spires of **Moonfall**. In **Garage**, pick balanced Veloce, nimble Kaido or high-speed Riot. Each car remembers its finish.

![Moonfall's submerged Gothic skyline](docs/moon.webp)

**Arcade** starts at rest. Hold gas to climb the hills, brake to a complete stop or coast between jumps. Your car gets light on the crests. Brake into a turn to step the rear out, then ease off and steer back to straighten up. A hit costs speed and breaks your chain. You can keep driving after any number of hits.

- Link passes, close calls, jumps and gold prisms within five seconds to build a multiplier up to 5×.
- Follow the slalom across adjacent lanes. Collect all three prisms in a set for a 450-point sweep before multipliers. The first two refill 12% nitro each and the third refills 40%.
- Tap **Auto** once to let the car pick gaps and pace traffic. Steer to override its line. Brake to take over completely. Auto can still crash.

![The eight-lane Arcade route](docs/arcade.webp)

**Race** pits you against three bots. Cruise is automatic. Pass again within nine seconds to build **Flow**. Passes restore 6% nitro, or 22% for a close call. Hit a ramp or a moving carrier to clear traffic. The longest distance wins. Outlast all rivals and keep chasing your personal best.

**Drift** takes you to the 1.68 km Switchback course. Steer into the first right-hander, tap the handbrake, then add gas to hold the slide. Countersteer to catch the rear. Link opposite turns within 1.55 seconds to build up to a 5× multiplier. A wall hit breaks the chain and costs speed. Keep driving.

![A slide on Switchback](docs/drift.webp)

## Controls

**Thumb** is the default. Drag diagonally to steer and work the pedals together. Lift to settle into the nearest lane in Race. Arcade and Drift use direct steering. Adjust **Thumb size** from 90% to 160% in settings to resize the pad and the Nitro or E-brake button.

Tap the **drivers icon** or a standings row to hide the list. Tap the icon again to reopen it. The list sorts by live progress and keeps the final distance of a crashed driver. A temporary hit and a permanent crash have different indicators.

![Live distances and driver status in Race](docs/standings.webp)

| Action | Thumb | Keyboard |
| --- | --- | --- |
| Steer | Drag left or right | A / D or ← / → |
| Add gas | Slide up | W or ↑ |
| Brake | Slide down gently | S or ↓, also Space on the highway |
| Auto in Arcade, gas lock in Race and Drift | Tap **Auto** or **Gas lock** once. Brake to cancel. | F |
| Highway nitro | Slide farther up or hold **Nitro** | Shift or N |
| Drift handbrake | Slide farther down or hold **E-brake** | Space, Shift or N |
| Switch Chase / Cockpit | Tap the camera | C |
| Pause or resume | Tap pause or **Resume** | Esc |
| Browse cars | Swipe or use the garage arrows | ← / → |
| Start, retry or return to an online lobby | Tap the action button | Enter |

Tap **Steering** for **Motion**. Allow sensor access and hold steady to set neutral. If you have enabled Motion, the next launch restores it when you tap to play. Pause for sensitivity and **Recenter**. **Settings → Steering** also offers **Arrows** with separate pedals. Esc closes settings or the garage and backs out of pairing or the lobby.

![Cockpit view with an animated wheel and gauges](docs/cockpit.webp)

## Progress and sound

Solo runs save on pause and every eight seconds. Choose **Save & exit** and then **Continue** in the main menu. One run is stored per browser profile. Starting a fresh solo run or restarting replaces it. Online sessions do not overwrite it. Driving assists start off after loading a save. Settings, garage choices, roster visibility and records stay on the device. Clearing site data removes them.

Choose **Settings → Audio → Classic** for the original 100 BPM soundtrack or **Afterglow** for the newer 126 BPM mix. Both play through the same audio graph.

## iPhone and graphics

In Safari, choose **Share → Add to Home Screen**. Launch online once and let the game cache. Both orientations work. Landscape gives a wider view. For updates, open online, let the new version download, close every Highway tab and the standalone app, then reopen. Reconnect if iOS clears site storage. Records and preferences stay local.

The game suppresses page double-tap and pinch gestures where the browser allows it. Device accessibility controls are independent.

Graphics **Auto** targets 60 FPS. **Eco** reduces resolution and scenery distance. **High** and **Ultra** add bloom and up to 4× MSAA over FXAA. Ultra can render at 2688 × 1242 on a full-screen iPhone XS Max. All presets reuse one scene and renderer. Rapid changes trigger a single delayed resize. All modes temporarily reduce rendering load after sustained frame drops. The game restores detail in stages after stable performance returns. It uses frame timing and does not read device temperature. Paused scenes redraw on changes. Settings include **FPS** and **Low motion**.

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
node tests/arcade-smoke.mjs
node tests/online.mjs
node tests/online.mjs --short
node tests/online.mjs --lan
node tests/arcade-online.mjs
```

The LAN and short-code tests use the public signalling service. Tests cover physics, road continuity, input, save restoration, 132 graphics switches, offline restart and Chromium WebGL recovery. Two desktop Chromium processes test online play, including LAN discovery, parking and catching up in traffic, passing through a parked player and bumping them with collisions enabled. Windows Playwright WebKit lacks WebRTC. Physical iPhone and Android pairing, sensor feel, sustained frame rates and heat still need device tests. Inspect `window.highwayReport()` for live diagnostics.

- [Race](src/race.js), [Arcade](src/arcade.js) and [Drift](src/drift.js) run at 120 Hz independently of rendering. To port the handling, feed the same steering axis and gas, brake and nitro flags to `step(dt, input)`. Read the road-relative pose, slip and suspension state after each tick. Distances are in metres, angles in radians and time in seconds. The tests exercise the simulations without a browser. An Unreal port would need a native implementation and coordinate conversion.
- Both peers share the course seed, simulate locally and exchange car states. The host resolves competitive results. In Arcade the host also resolves [player contact](src/ride-contact.js) and sends each impact once. A shared clock keeps the traffic moving even when one driver stops. Network delay can cause brief differences in how traffic steers around a driver.
- Three.js and WebGL 2 draw the world. Canvas 2D handles the wheel and gauges. Web Audio synthesizes the music and driving sounds.
- [Rust](scripts/road.rs) generates the highway ribbon in fixed WebAssembly memory. The compiled [module](public/road.wasm) is included. Rebuild with `rustup target add wasm32-unknown-unknown` and `npm run road`.
- Rebuild the palm and manta meshes with `blender --background --factory-startup --python scripts/islands.py` using Blender 5.3. The [ZXC sprite](public/zxc.webp) depicts a 27-year-old driver created with OpenAI ImageGen using [this prompt](scripts/driver.txt).
- GitHub Actions tests and builds `main` and publishes `dist` to GitHub Pages. The service worker verifies each release before replacing the cached version.

## License

The [Personal Play and Source Viewing License](LICENSE) permits personal, noncommercial play and source inspection. Modification, redistribution, sale and commercial use of covered material require written permission. GitHub’s [public repository terms](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users) and third-party rights still apply.

Third-party notices cover [Three.js](public/three-license.txt), [Space Grotesk](public/space-grotesk-license.txt), [Mr Dafoe](public/mr-dafoe-license.txt), [qrcode, dijkstrajs and jsQR](public/qr-licenses.txt) and [PeerJS and its dependencies](public/peer-licenses.txt).
