# Platform

The SwiftUI app hosts a UIKit-owned MTKView and a small native landscape-safe
HUD: route, vehicle, playback seconds/speed, pause and restart. Window safe
area and view layout determine control insets. The platform tracks scene,
process and view activity, explicit pause and teardown, freezing renderer
and telemetry in the background. The native screen identifies the preview
as an offline recorded run; no live driving, network, audio or browser
engine is present.

The prototype bundle ID is distinct from the existing Capacitor IPA. That
identity, iOS 16 minimum and both landscape orientations are configured in
the Xcode project and `Info.plist`. No personal signing credentials are
stored here. Host lifecycle tests do not establish device runtime behavior.
