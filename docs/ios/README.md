# Highway Afterglow · iOS engineering

This is the navigation point for two distinct targets. Neither replaces the
working browser release.

| Target | Status | Source / ownership |
| --- | --- | --- |
| Web / PWA | Existing production | `main`, `src/`, `bridge/`, GitHub Pages |
| Bundled iOS (Capacitor / WKWebView) | Physical owner reports first IPA launches; online, typography and landscape work pending | [Packaging branch](https://github.com/triple6xseven/highway/tree/dot/highway-ipa-20261228/packaging/ios), pinned web source |
| Native iOS research | Native recorded-pose MetalKit prototype; ZXC Mobile primary candidate, Kaido control; physical validation pending | [native/ios](../../native/ios/README.md), separate experimental build |

The first IPA contains web source `2bb35b1ea71b80acae63d5effbf8e616adc08274`,
wrapped by `70a6e96d2721ba3260edbbb11438ce9dd820987c`. Do not infer native
rendering, sustained FPS, thermals or multiplayer from a successful launch.
The owner reported running the PC profile without adaptive quality; this is
the existing compact mobile PC-effects path, not all desktop-only passes.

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
