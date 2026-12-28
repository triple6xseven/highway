# Highway Native Lab · iOS-only Metal vertical slice

This is an isolated native prototype, not a replacement for the shipping
Web/PWA or Capacitor IPA. It uses Swift, UIKit/SwiftUI and MetalKit; no
WKWebView or browser game loop is part of the target.

The source-referenced scene is Midnight Touge (Canyon, route 0, 2.4 km):
1,201 sampled road stations, actual stock **ZXC mobile (ID 31)** as the
primary native vehicle, and 1,351 poses captured from 5,400 original Sport
physics ticks over 45 seconds. The original Kaido ID 1 fixture remains an
immutable control/reference; there is no silent fallback to it if ZXC
fails. Both recordings are from source
`2bb35b1ea71b80acae63d5effbf8e616adc08274`. These are recorded unranked
partial drives, not full native interactive vehicle physics.
The authored-scene candidate uses the original bounded Canyon sections,
ridge layers and ZXC material/optical groups. It removes the preview
roadside strips only for ZXC; Kaido remains the old comparison scene.
The original wet/PC/post shader stack, halos, dynamic reflections and
animated braking are not yet represented. A compiled scene still does
not prove complete image parity or physical-device performance.

A separate [drivetrain/TickClock parity candidate](core/physics/README.md)
ports the original stock pass subsystem across all 33 vehicles with
20,790 reference step witnesses, but is host-tested only and is not
linked into the replay application. Complete tyre forces, suspension,
vehicle integrator and road/contact rules remain subsequent gates.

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
