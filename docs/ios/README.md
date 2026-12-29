# Highway Afterglow on iOS

[Play in Safari](https://triple6xseven.github.io/highway/) to drive the eight-lane highway, explore Chertogi Goroda or practice Downhill. Use the [multiplayer guide](../MULTIPLAYER.md) to start a shared ride. No IPA is needed for the browser game.

| If you want… | Use | What was checked |
| --- | --- | --- |
| The browser game | [Play now](https://triple6xseven.github.io/highway/) | The [Pages release run](https://github.com/triple6xseven/highway/actions/runs/52465673696) exercised room rejoin, touch input and landscape mountain routes in Chromium before deployment. |
| The same game packaged for iOS | [Bundled WKWebView IPA and manifest](https://github.com/triple6xseven/highway/blob/ios-downloads/downloads/ios/bundled-latest.json) | Build 1.0 (8) packages web revision `15de3f1`. The [Apple build](https://github.com/triple6xseven/highway/actions/runs/52456643398) produced the arm64 package and exercised its landscape menu and diagnostics in Simulator. |
| The Swift/Metal driving preview | [Native Lab X35 package and checksum](https://github.com/triple6xseven/highway/tree/ios-downloads/downloads/ios/native-city-x35-eb200f1) | [Build 0.1.4 (35)](https://github.com/triple6xseven/highway/actions/runs/52447329909) includes Downhill and a bounded City scene, not the full browser game. |

Both IPAs require your own signing and install as separate apps. The maintainer reported driving on a physical iPhone and launching an earlier bundled build. That is hands-on experience, not a sustained frame-rate measurement or physical qualification of either build above. See [performance notes](../PERFORMANCE.md) and [native release gates](NATIVE-RELEASE.md).

## Read next

- [Architecture and module boundaries](ARCHITECTURE.md)
- [Milestones and acceptance](ROADMAP.md)
- [Development handoff / release ledger](HANDOFF.md)
- Existing contracts: [Physics](../PHYSICS.md), [Multiplayer](../MULTIPLAYER.md),
  [Vehicle profiles](../VEHICLE-PROFILES.md), [Performance](../PERFORMANCE.md),
  [Test guide](../TESTING.md), [Replay](../REPLAY-SYSTEM.md),
  [Device Lab](../REMOTE-DEVICE-LAB.md).

Do not change the app's bundle identity or WebView origin casually: existing
local IPA saves belong to that origin. Safari/PWA saves are separate.
No signing credentials, raw device logs, or personal account data belong here.
