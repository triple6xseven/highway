# Local native Practice diagnostics

This opt-in stage capture is separate from the staged renderer collector at
`81915119` (which describes actual renderer submission and GPU completion).
No renderer draw, physics, frame admission, steering, graphics quality,
network protocol, score or Web/PWA code is changed.

## On the iPhone

1. In Highway Native Lab tap **Logs** (accessible identifier
   `native.diagnostics`, label “Diagnostics and logs”). Opening the menu
   explicitly pauses playback/practice; closing it never automatically resumes.
2. Select **Start diagnostics** and deliberately Resume to collect an actual
   practice run. The button marks recording with “Logs •” and the accessible
   recording state. Capture is **off by default on every app launch**.
3. Use **Logs → Stop diagnostics**, then **Logs → Export local logs**. The
   local JSON is offered through the iOS Files destination picker. Choose a
   location and Save, then open Files to share the saved JSON yourself. The
   app does not upload, contact Cloudflare,
   attach raw system logs, or select a service/recipient.

The diagnostics button is a fixed measured sibling HUD obstacle, not a
driving target. It is hidden if its safe landscape rectangle is not verified.
Capture start/stop, title changes and the Files picker do not move the
certified driving controls or re-enable a paused input owner.

## What the receipt actually contains

- **callbackGap** measures delivery intervals of the actual main-thread
  Practice CADisplayLink callback immediately before the binding call.
  Active segments reset at scheduler stop/start; background/suspended/paused
  time is not a foreground hitch. **ownerWork** measures host wall time of
  the call into the actual binding/frame owner, not whole-frame CPU usage.
  Neither is renderer submission, GPU cost, display presentation, or FPS.
  Frame-kind counts and scheduled/attempted/committed physics ticks are
  counted independently (including grid wait, discarded foreground gap,
  interruption and terminal receipts). No elapsed debt is simulated.
- Fixed histograms: exact sample count, max, counts strictly over 50/100/1024
  ms, p50/p95/p99 nearest-rank **upper bucket bounds** (1 ms to 64 ms, 4 ms
  to 256 ms, 16 ms to 1024 ms; open tail reports null). No per-frame arrays.
- **inputCounts** are aggregate binding callbacks, not total physical phone
  touches. A begin without an admitted receipt includes legitimate latch
  toggle-off, not only refusal. Stale/ineligible, cancellation, loss,
  layout invalidation and observed contact peaks are separate. No input
  coordinate, key name, control command, pressure, receipt, serial,
  gesture contents or physical identifier is persisted.
- Fixed event categories capture actual lifecycle/focus, phase, pause,
  resume/restart acceptance/refusal, layout, invalid clock and terminal
  reasons, admitted renderer failure (live/frozen), unavailable preparation,
  memory warnings and thermal notifications. No exception descriptions,
  arbitrary strings, paths, screenshot contents, UUIDs, IP/device/account
  identifiers, OS wall/boot times or network endpoint data.
- Physical-device samples every 5 s at most, from the existing HUD tick,
  not the draw loop: guarded TASK_VM_INFO physical footprint and resident
  bytes, Metal current allocated bytes, sampled thermal class. These memory
  measurements can overlap, must not be added, and do not diagnose a leak.
  Thermal is a state category, not degrees or causal evidence. Simulator
  and unavailable readings are explicit null. A memory warning is an event,
  not a memory value. Device sampling is adapted from 81915119's sampler.
- `sourceRevision` is the package's exact `HighwayNativeSourceRevision`
  Info.plist key if it is valid 40 lowercase hex; otherwise null. It is
  never substituted by `physicsReferenceRevision`, which is the historical
  pinned JS source oracle, not the current app build.

## Bounded local persistence

One explicit capture spans at most 24 h. Model maintains bounded relative
milliseconds, 96 recent event rows and 64 recent resource
rows plus aggregate counts/high-water values. No per-frame disk writes.
Every 10 s at the existing active HUD cadence, and on meaningful lifecycle,
stop or user export, enqueue a bounded immutable snapshot; a serial utility
queue retains only the writing snapshot and the latest pending snapshot.
Snapshots are written atomically to the app's private Application Support
diagnostic folder, excluded from backup. Only the most recent completed
checkpoint of this capture and the previous capture are retained. The next
explicit capture rotates the previous checkpoint; it does not touch user
save data or other application files. A process killed unexpectedly may
lose the newest interval or in-flight write, but the last completed
checkpoint is reopenable after launch. No automatic capture or upload
continues after termination. Export decodes and re-encodes only the typed
bounded report schema; malformed files are not attached.

Each persisted report has a 128 KiB hard ceiling; the archive of at most two
reports is capped at 257 KiB. File I/O is outside the frame callback.
Export creates one private temporary JSON file only after explicit user
action. The exact current Files picker Save or Cancel callback cleans up
that request’s private copy. A failed presentation keeps local checkpoints.
No personal data is requested.

## Verification

`bash native/ios/platform/stage/diagnostics/tests/verify-practice-diagnostics.sh`
compiles the actual optimized host model and tests cadence/active segments,
invalid input, typed provenance and unknown values, resource cadence,
bounded rings and all-capture counts, atomic checkpoint reopening with a
previous session, coalescing, and corrupt-file exclusion. Optional
`--ios-sdk` typechecks the actual iPhoneOS resource sampler on macOS/Xcode.
The existing binding test independently checks real diagnostic callbacks
and measured seven-control placement around the Logs obstacle.

The separate actual UIKit XCUITest
`testNativeDiagnosticsStartsStopsAndExports` checks landscape accessible
button, Start/Stop and two real Files picker cancellations, each requiring
the current document-picker delegate callback; no user destination is selected. Existing physical touch/mode-transition test is
unchanged. Host tests and source syntax are not a physical iPhone test;
actual SDK, Files picker presentation, resource availability and diagnostic overhead
must still be checked in native/device qualification.
