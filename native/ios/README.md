# Highway Native Lab · iOS-only Metal vertical slice

This is an isolated native prototype, not a replacement for the shipping
Web/PWA or Capacitor IPA. It uses Swift, UIKit/SwiftUI and MetalKit; no
WKWebView or browser game loop is part of the target.

The source-referenced scene is Midnight Touge (Canyon, route 0, 2.4 km):
1,201 sampled road stations, actual stock Kaido exterior (13,734 vertices,
11,476 triangles), and 1,351 poses captured from 5,400 original Sport
physics ticks over 45 seconds. The route and vehicle come from source
`2bb35b1ea71b80acae63d5effbf8e616adc08274`. This is a recorded
unranked partial drive, not full native interactive vehicle physics.
Static albedo and geometry transfer do not imply shader, scenery or
image parity; see the asset receipts.

- [Core](core/Fixtures/README.md): bounded asset reader and reference playback.
- [Renderer](renderer/README.md): Metal rendering and resource ownership;
  [real Kaido asset](renderer/assets/README.md).
- [Network](network/README.md): offline wire/state contract. No live socket,
  crypto or multiplayer game-session integration yet.
- [Platform](platform/README.md): native landscape lifecycle and HUD.

## Build and verification

Requires macOS, Xcode with iOS SDK, Python 3 and Node 24, from the repo root:

```sh
npm ci
native/ios/tools/check_reference.sh
python3 native/ios/tools/generate_project.py --check
native/ios/tools/build_native.sh /tmp/highway-native-device
native/ios/tools/simulator_smoke.sh /tmp/highway-native-smoke
```

Open `HighwayNative.xcodeproj` and select the HighwayNative target for native
development. Regenerate the project after adding Swift/Metal source files
with `python3 native/ios/tools/generate_project.py`. The app uses separate
bundle ID `io.github.triple6xseven.highway.nativeprototype`, iOS 16 minimum,
landscape only; this deliberately cannot overwrite the existing Capacitor
IPA's installed data. The unsigned device artifact needs signing before
installation. Simulator acceptance requires one actual completed Metal
command buffer, not simply launch or a build.

No live score submissions or network connection originate from this target.
Physical iPhone frame timing, thermals, memory, controls and visual parity
are still separate acceptance gates. Continue from the
[iOS engineering plan](../../docs/ios/README.md).
