# Highway Afterglow · iOS engineering

This is the navigation point for two distinct targets. Neither replaces the
working browser release.

| Target | Status | Source / ownership |
| --- | --- | --- |
| Web / PWA | Existing production | `main`, `src/`, `bridge/`, GitHub Pages |
| Bundled iOS (Capacitor / WKWebView) | Fullscreen R2 packaged, integrity and real Simulator landscape menu verified; physical owner launch only confirmed for first wrapper | [R2 packaging source](https://github.com/triple6xseven/highway/tree/d64b2bb9a18bbbbaabd312b60bbf151cf4d92779/packaging/ios), pinned web source `9c9b6057` |
| Native iOS research | First restricted real-touch ZXC Sport practice qualified on same-source iPhone Simulator/Metal/arm64 CI | [Exact experimental source](https://github.com/triple6xseven/highway/tree/3ff52b7e027bfcaa8657253a044dd66acfb0e848/native/ios), separate app |

The first IPA contains web source `2bb35b1ea71b80acae63d5effbf8e616adc08274`,
wrapped by `70a6e96d2721ba3260edbbb11438ce9dd820987c`. Do not infer native
rendering, sustained FPS, thermals or multiplayer from a successful launch.
The owner reported running the PC profile without adaptive quality; this is
the existing compact mobile PC-effects path, not all desktop-only passes.

## Current downloads

Use the [versioned iOS download index](https://github.com/triple6xseven/highway/tree/ios-downloads/downloads/ios). Native Lab starts in Recorded mode; select Practice and Resume to drive offline. The qualified preview is limited to stock ZXC Mobile Sport and grounded Canyon/Midnight Touge; reverse/takeoff explicitly stop, no online or full city, no physical iPhone performance evidence. New formal releases must follow the [native publication gates](NATIVE-RELEASE.md), including crest/landing parity.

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
