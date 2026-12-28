# Platform

Reserved for the Swift/MetalKit application shell, device/resume lifecycle,
landscape safe-area UI, touch/gamepad input and opt-in instrumentation.
Platform owns view and app lifecycle, not driving or network authority.
Do not replace the current Capacitor bundle ID or save origin by accident.
The first target builds with macOS CI; physical-device profiling and signed
installation remain separate from simulator/build success.
