# Live device lab (experimental)

The device lab is opt-in. It sends fixed test commands to a disposable game car, not to the OS, normal saved car or multiplayer session. It uses the existing trusted Highway Link WSS relay with encrypted peer packets in a fresh private scope, with a separate random invitation secret and mutual HMAC proof. No new server, database, saved invitation or log upload is needed.

1. On the controller, open Solo Home → Settings → Help; tap Help ten times, then open **Live device lab** and select **Create controller code**. Copy the one-time code to the test device through a private channel. Both clients must run the same game build.
2. On the test device, open the same developer panel from Solo Home, paste the code, select **Join test session**, then separately select **Allow test control**. Stay in the foreground. The controller cannot drive before this second permission.
3. Choose City or standalone Downhill, an authored route and a fixed station (220, 1500 or 2100 m). **Teleport** renders the stationary test car and reports its actual station. **Run benchmark** drives 220 m once to warm the scene, then repeats from the same seed, physics and pose and returns the measured run.
4. Either device can disconnect. The test device always has **STOP TEST**. Any local touch/pointer or keyboard input, backgrounding, page exit, graphics loss, viewport change, lost link or the five-minute expiry revokes authority. There is no automatic reconnection.

The lab renders the actual game's scene and uses the ordinary physics and graphics profile. It does not run the full production HUD, audio or online simulation. Reported FPS, p50/p95/p99 and long frames are measured submission intervals, not GPU execution times. Compare only matching build, scenario, device, orientation, settings and adaptation. An adaptation change, interruption, or incomplete run is evidence, not a clean matched benchmark.

The game does not record local PBs, ghosts, parking, exploration or public leaderboard results from this isolated run. The controller receives aggregate test results and selected graphics settings only, not screenshots, arbitrary game state, raw user input, credentials or other application data. Invitation secrets remain in memory, never in the URL or saved profile.

Local regression: `node --test tests/remote-lab.test.js`; build with `VITE_HIGHWAY_BRIDGE=ws://127.0.0.1:45841/v1/ npm run build` and run `VITE_HIGHWAY_BRIDGE=ws://127.0.0.1:45841/v1/ node tests/remote-lab-connected.mjs` to exercise real encrypted pairing and the actual relay handlers in a local fixture. No external traffic or physical-device performance is claimed by this test. Rebuild without the loopback setting for release.
