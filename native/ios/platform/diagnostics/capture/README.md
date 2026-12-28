# Native Lab opt-in local capture / export (inactive candidate)

Base `03d760f54bcc41e117e3231567f941aecc50fcfb`. This wraps the existing
qualified `NativeFrameDiagnostics` and `NativeDeviceReadings`; it does not
replace their cadence/CPU/GPU/resource rules. No app, controller, renderer,
project, workflow, existing diagnostic source, game, graphics, network or
performance policy was changed. Do not link or turn on capture until its
own native gates and intended lab integration qualify.

## Why a screenshot marker, not screenshot capture

A screenshot-related hitch was reported in browser play, while placing the
same game in an app improved behavior. That is not a diagnosis of native
screenshot freezes, thermal pressure, memory leaks, GPU failure, or Safari.
This component permits an explicitly enabled, **local** diagnostic run on
the actual iPhone to correlate measured host callback gaps, submitted work,
terminal GPU receipts and observed resource/thermal ranges with lifecycle
and screenshot notification receipt times.

Apple's public `UIApplication.userDidTakeScreenshotNotification` is posted
**after** a screenshot. The marker is the app's notification delivery time,
not the screenshot's start/end, contents, size, source window, or causal
attribution. It may be a process-wide notification rather than evidence of
this particular scene. The adapter only records a fixed marker kind,
relative time, and diagnostic active/awaiting-refresh booleans. It does not
start screen recording, inspect the screen, read Photos, store/attach a
screenshot, read notification userInfo, infer why a frame stalled, sample
memory on the notification callback, reset cadence, or change quality.
`memoryWarningNotification` is similarly only an event marker, not a
measurement or proof of a fault. Thermal/memory values come from the usual
bounded sampler, never from assumed temperatures or device identity.

## Integration contract (future owner-reviewed patch)

All capture owner methods require the actual main thread; invalid owner
thread calls are inert. Off-main Metal completion uses only its standalone
weak receipt. Use **one host monotonic time domain** throughout, e.g.
`CACurrentMediaTime()` in the actual renderer, controller, and UIKit
notification adapter. Times exported are milliseconds *relative* to this
capture; no absolute monotonic origin/date, scene identifier, user ID,
process ID, device serial/model, IP, path, input or screenshot content.

1. On explicit local opt-in, create `NativeLabDiagnosticCapture()`, then
   `start(at: now, activity: actualActivity)`. Constructor does nothing.
   `NativeLabActivity` holds actual process foreground/active, scene active,
   stage visibility and real drawing evidence. A failed/repeated start
   returns nil. Retain the returned ephemeral `NativeLabCaptureLease` only
   alongside this capture. Existing rendering works identically with no
   adapter/lease. Capture is never enabled by default.
2. With the actual stage `UIWindowScene`, explicitly call
   `attachNotificationMarkers(to: scene, lease: lease, at: now)` once on
   main. This installs only public process lifecycle/screenshot/memory
   notification observers and exact scene lifecycle observers. Process
   and scene receipt markers use their actual main delivery time. The
   report declares `.notObserved`/null observation start when not attached;
   zero screenshot notifications is not proof nobody took a screenshot.
   Synthetic host fixture coverage is declared separately and compiled
   out of iOS. Observers automatically retire on Stop/deinit; stale
   queued callbacks retain their original lease and cannot enter a newer
   capture. No observation begins before the user's opt-in.
3. Controller sends `updateActivity(actualActivity, lease: lease, at: now)`
   on actual lifecycle/visibility/drawing changes and after the OS returns
   focus. It must reflect real rendering, never merely a requested setting.
   Notification loss also closes the **diagnostic** active segment before
   a late draw can manufacture a huge foreground gap; notification gains
   do not reopen it without fresh actual owner evidence. If actual owner
   update arrived before the gain notification, refresh the real activity
   after both. This affects the collector only, never actual pause/Resume,
   fixed-clock advancement, render admission, FPS or quality. Background,
   intentional pause, stage disappearance and resumed segments stay distinct
   from screenshot markers. Duplicate activity status does not add more
   marker rows; actual notification occurrences have their own counts.
4. In the actual draw callback after its existing should-render guard but
   *before* existing nonblocking semaphore/admission, call
   `beginCallback(lease: authenticCapturedLease, at: now)` and retain its
   optional value locally. Report each real admitted skip with
   `recordSkip(callback, reason: actualReason, at: now)`. After encoding,
   immediately before committing the actual command, register
   `recordSubmission(callback, at: now)`; it returns an optional small
   completion receipt. In the command's **existing** asynchronous terminal
   closure, independent of semaphore release and other real rendering
   work, call `completion?.completeMetal(command, at: CACurrentMediaTime())`.
   This only accepts `.completed` or `.error`, reads GPU timing only on
   successful terminal, and never waits on the GPU. Use the original
   receipt; never fetch the current capture lease in an async completion.
   A stale/invalid/untracked receipt is ignored without throttling the
   renderer. CPU preparation is host **wall-clock** duration before submit,
   not utilization/commit time, and GPU execution is optional valid
   duration, not displayed-frame time or end-to-end latency.
5. From the existing low-frequency foreground HUD tick, call
   `sampleDeviceIfDue(lease: lease, at: now, device: metalView.device)`.
   Existing model allows at most one sample attempt per 2 s and reads
   outside its lock. Unsupported/unavailable readings are explicit JSON
   null; simulator memory/thermals cannot represent iPhone. Physical
   footprint, resident bytes and Metal allocated resources may overlap,
   never add them. Thermal is a sampled state class, not degrees or time
   at temperature. Do not sample device resources in draw/completion or a
   screenshot notification, or add another timer for these measurements.
6. Explicit local Snapshot (`snapshot`) or Stop (`stop`) creates an immutable
   `NativeLabDiagnosticReport`; Stop invalidates the collector before
   clearing observer/capture ownership. `NativeLabDiagnosticCapture.localJSON(report)`
   provides sorted-key bounded JSON `Data` for an explicitly chosen local
   save/share/export flow. Nothing writes files or retains an export by
   default; no URL, server, background uploader, image, report attachment,
   cloud connection or automatic logging. Prefer export after Stop/real
   pause outside rendering callback paths. This file does not create UI
   or alter the existing user Help log path.

## Bounded representation / meaning

- Underlying collector: 512 recent frame rows, 128 recent low-frequency
  device readings, 8 tracked command receipts, fixed six histograms,
  all-capture counts/high-water values and max 24 h. Existing model guards
  remain unchanged; wrapper admits finite monotonic seconds in `[0, 1e9]`.
  Stop may cap elapsed time at 24 h, while out-of-range new observations
  return nil/false; invalid/stale generations never modify a replacement.
- 128 preallocated marker rows; exact fixed-kind saturating per-kind and
  total counters plus evicted count, chronological recent relative marker
  receipts. No arbitrary marker text or per-frame marker allocations.
  Marker start/end, notification coverage/source, latest owner activity
  and diagnostic active/awaiting state accompany the original frame report.
- Capture start/stop and generation are separate. A pending Metal closure
  retains only its exact weak collector receipt; if Stop or restart happens
  while a resource read/completion is pending, the new capture remains
  untouched. Completion time may differ from timestamp ordering across
  threads; the qualified collector's ignored-cadence counters keep that
  distinction rather than forcing the data to look ordered.
- `localJSON` encodes only actual bounded reports, with a 512 KiB hard
  payload ceiling. Unknown notification observation start, GPU timing,
  device coverage and temperature class remain unknown explicitly. No
  assumption of displayed FPS or cause from command buffer completions.

## Tests

From the assembled repository root on macOS:

```sh
sh native/ios/platform/diagnostics/capture/tests/verify-native-lab-diagnostics.sh --ios-sdk
```

This compiles the existing actual collector and the new capture adapter,
then runs six deterministic host scenario groups: opt-in / separate host
preparation and GPU terminal/unknown/failure counts; screenshot correlation
without cadence reset, lifecycle loss/gain and foreground inactivity;
resource rate/Stop-race + old/new generation; pending saturation and
actual non-main completion/main-owner rejection; 4,096 callbacks and
1,366 screenshot marker receipts exercising both bounded rings and stable
explicit local JSON; invalid/foreign clocks and 24h capture bound. The
optional SDK gate typechecks simulator and device iOS 16 paths (NOT a
physical device run). Run the existing independent diagnostics checks too.
Swift/Xcode is unavailable in this Linux development environment; shell
syntax, static source and patch checks are not a native execution.

Actual foreground simulator and physical-iPhone testing is still required:
controlled same-scene/quality comparison with diagnostics off/on, cold vs
warm 60 s and long play, user-generated screenshot while opt-in is active,
background/resume and screen return. Compare callback/submit/terminal
cadence separately, memory high-water and unknown coverage, and real
thermal states. Do not assert physical performance, fix/causation, or
browser/native equivalence from host fixture or SDK typecheck results.

Public Apple APIs:
[screenshot notification](https://developer.apple.com/documentation/uikit/uiapplication/userdidtakescreenshotnotification),
[scene lifecycle](https://developer.apple.com/documentation/uikit/uiscene),
[app background notification](https://developer.apple.com/documentation/uikit/uiapplication/didenterbackgroundnotification),
[Metal completion handlers](https://developer.apple.com/documentation/metal/mtlcommandbuffer/addcompletedhandler%28_%3A%29),
[GPU start time](https://developer.apple.com/documentation/metal/mtlcommandbuffer/gpustarttime).
