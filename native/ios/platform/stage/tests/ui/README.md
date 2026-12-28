# Explicit restricted-practice UI gate

`HighwayNativePracticeUITests.swift` belongs only to a separate iOS XCTest UI-test bundle targeting the experimental app with `HIGHWAY_RESTRICTED_PRACTICE`. Do not add it to the app target or define the feature for the normal recorded target. No `@testable import`, launch environment, synthetic reducer or test-only input path is used. It must fail if practice is missing or invalid; never skip because of missing Metal, touch target or selector. Preconditions: actual booted Metal-capable iOS 16+ iPhone Simulator with landscape supported, one test process, no parallel simulators or app owners, fresh launch. Physical iPhone performance remains a separate requirement.

Select this single test in the dedicated flagged scheme:

```text
HighwayNativePracticeUITests/testRestrictedPracticeUsesRealTouchAndExplicitModeTransitions
```

Run `xcodebuild test` with `-parallel-testing-enabled NO -maximum-concurrent-test-simulator-destinations 1` and a dedicated result bundle. No test retry; allow enough job wall time for simulator boot and normal initial app/Metal setup, and the explicit bounded per-observation UI waits (10 s for mode transitions, 5 s for Resume/Pause, 4 s for throttle, 2 s for moving steering). If simulator startup/Metal fails, preserve that as a blocker rather than changing the thresholds or asserting no controls. Actual gestures last .18 s (stationary steering), .6 s (accelerator), and .28 s (moving steering). This is only a short grounded first session: unsupported reverse/takeoff/finish are not driven by this gate.

Assertions and evidence:

- Launch existing recorded stage, require positive recorded time, exact Midnight Touge/ZXC title, no practice controls; explicitly select Practice.
- Require fresh paused `0:00.0 · 0 km/h`, ZXC mobile · Sport, actual Resume/Restart and Recorded controls, all seven unique `native.drive.*` elements disabled on paused grid, logical targets at least 44 pt without overlap with observed HUD or each other. Gas Lock starts Off.
- Resume must enable actual gas/right targets. A physical steering hold with no gas leaves the starting grid and speed exactly zero for multiple HUD refreshes. This rejects replay masquerading as active practice or automatic movement.
- Send coordinate press-and-hold to the certified accelerator. Require meaningful committed HUD progress (0.2–8.0 seconds and at least 10 km/h), not a one-tick tap. Pinned-original ZXC Sport at 120 Hz gives about 30 km/h in 0.6 s of throttle; a one-tick tap followed by 5 s coasting is under 3 km/h. The UI gate does not require that exact speed or cadence, and refuses a late sample outside the short window instead of accepting arbitrary drift.
- Send a real right-arrow physical hold while moving; require subsequent positive speed and increasing committed time in live mode, then Pause and require unchanged HUD telemetry across two 0.6 s observations. The current public HUD does **not** expose lateral/yaw or control receipts, so this test establishes actual steering gesture dispatch and continuing practice, not exact direction/turn-angle or physics parity. Those have separate original-source/host frame gates. Pause telemetry is the actual latest displayed sample, not an unobservable claim that its every tick equals the internal pose.
- Explicit Restart while paused returns to fresh no-input grid. Explicit Recorded selection removes practice touch controls and restores recorded playback; a second user-selected Practice starts paused from zero, not hidden fallback or carried throttle.
- Actual HUD samples are preserved as XCTest attachments, AX tree/context on failure. No screenshots while driving (avoid changing the frame cadence and triggering screenshot markers). No network, authorization or application-file changes, frame injection, direct callback, user data or claim of FPS/thermal/visual fidelity.
