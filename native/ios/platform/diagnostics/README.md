# Native frame diagnostics — opt-in model, not enabled

This standalone application-module component is not yet wired to the native
replay, driving, or network code. It builds no capture automatically, has no
server, writes no files and exposes no player identifiers, raw input,
location, system boot time, device ID, or GPU timestamp. Caller creates
`NativeFrameDiagnostics` only after a deliberate local opt-in. Exporting a
JSON snapshot is a separate explicit local action. Never claim these tests
are a physical iPhone performance measurement.

## Measurement contract

Use one host monotonic clock, such as `CACurrentMediaTime()`. Times in the
report are milliseconds relative to capture start. `activeMs` removes
intentional pauses and lifecycle suspension. Cadence series reset at each
active segment, so a background gap does not look like a foreground hitch.

- **callbacks**: active renderer draw callback receipts. **submitted**:
  command buffers prepared and committed by the renderer. **completed**:
  successful terminal GPU command buffer receipts (not display presentation
  or measured FPS), **failed**: unsuccessful terminal receipts. **skipped**:
  backpressure, no drawable, no command buffer, no encoder, other.
  A callback without an outcome is explicitly unresolved, not a guessed skip.
- **cpuPreparation**: wall time from active draw callback entry through
  drawable acquisition and command encoding, to immediately before
  `command.commit()`. Neither CPU utilization nor commit duration.
  A skipped callback is excluded.
- **gpuExecution**: positive start and end timestamp pair from successful
  asynchronous Metal completion; a missing/invalid pair (including 0/0)
  is unknown, never treated as measured zero. A valid equal nonzero pair
  represents zero duration at timer resolution. No forced GPU wait.
- **completionGap** includes success and failure terminal handling cadence
  in one active segment, not display cadence. Cross-segment and
  out-of-order callback timestamps are counted as ignored for that series
  but never hide successful/failed receipts. Other gap series include only
  the corresponding events (callbacks, submissions, skips).
- High-water **physicalFootprintBytes** and **residentBytes** refer to
  the current process via `task_info(TASK_VM_INFO)`. The Metal device's
  **metalAllocatedBytes** is its resource-allocation total; memory counters
  can overlap and must never be added. If Mach fails or does not fill the
  necessary revision fields, leave them null.
- **thermal** is a system state class (nominal/fair/serious/critical), not
  degrees, not a temperature probe, and not a causal explanation for a
  stall. Unknown states are null. The iOS simulator returns null device
  readings and cannot stand in for physical-iPhone memory or thermals.

### Bounded representation

Counters cover one capture (max 24-hour time domain). At most 512 recent
callback rows, 128 recent low-frequency resource observations (minimum 2 s
between sample attempts), and 8 tracked command receipts are retained;
the current renderer admits at most three in flight. If a tracker overflows,
count the actual submission but mark its completion untracked; diagnostics
never throttle a real render. A tracked row may be evicted while in flight;
the terminal aggregate still counts once. Stop clears all outstanding
receipts; late callbacks cannot mutate a new capture.

Six fixed histograms preserve all-capture counts, exact maximum and
>50/100/1024 ms counts (strictly greater than each boundary).
Nearest-rank p50/p95/p99 are **upper bucket bounds**, not exact sample
quantiles: 1 ms buckets through 64 ms, 4 ms through 256 ms, then 16 ms
through 1024 ms. If the percentile lies in the >1024 ms open tail or the
series has no observations, report null. Recent rows carry exact raw
intervals. High-water memory, known-value coverage and per-class thermal sample counts
are retained even after resource-ring eviction. Thermal counts are sample
counts, not inferred time-at-temperature.
Optional measurements explicitly encode as JSON null.

No snapshots, percentile scans or OS sampling calls in draw/completion
paths. Only short locked counter/ring updates are concurrent; sample OS
resources outside the lock. Trigger local snapshot/encoding on a
deliberate UI action, preferably after pause or Stop.

## Proposed integration (later reviewed patch)

1. StageController owns an optional collector, off by default. Local
   opt-in creates it and starts with actual drawing state. Pause/resume,
   background and scene visibility update its active gate using the same
   clock as the renderer. Stop takes one final report and clears the owner.
2. NativeRenderer after the `clock.shouldRender` guard (before the
   non-blocking semaphore) calls `beginCallback`. Report each real
   admission skip with its exact reason. On successful encoding, register
   submission immediately before commit. Capture the collector weakly
   plus the tiny receipt in the existing command completion closure:
   call `recordCompletion` with `command.status == .completed` and
   `gpuStartTime` / `gpuEndTime` read there only. Keep semaphore release
   independent; never await diagnostics or GPU completion. Record the
   natural replay endpoint as inactive too.
3. StageController's existing foreground HUD tick checks
   `sampleResourcesIfDue` (maximum one actual sample per 2 s), passing
   `NativeDeviceReadings.sample(device: metalView.device)`. Not in
   `draw(in:)`, not in a second timer, no polling when invisible/paused.
4. Retain the final local report only by explicit owner action, with a
   schema/versioned release SHA provided externally. No network upload,
   logging by default, graph overlays, or automatic changes to graphics.
   Compare identical replay/scene and effective draw dimensions/sample
   count with diagnostics off/on before adopting the hook.
5. For proof on the real device compare cold/warm 60 s and long runs,
   rotations and repeat loads. Distinguish callback/submit/terminal
   cadence from actual displayed frames and report unknown fields honestly.

## Standalone deterministic checks

From the repository root on macOS with Swift installed:

```sh
swiftc -swift-version 5 -parse-as-library \
  native/ios/platform/diagnostics/NativeFrameDiagnostics.swift \
  native/ios/platform/diagnostics/NativeDeviceReadings.swift \
  native/ios/platform/diagnostics/tests/DiagnosticsChecks.swift \
  -o /tmp/highway-diagnostics-checks
/tmp/highway-diagnostics-checks
```

The portable model tests verify invalid and duplicate receipts, out-of-order
completion, stale Stop/restart completions, no background-gap inflation,
unknown GPU timings, skip causes, bounded 4,096 callbacks, evicted
pending completion, resource rate limit, late Stop/read race, explicit
nulls, and capture time bound. Add both model and sampler sources to the
app build (exclude tests) with the later integration; compile iOS-specific
Mach/Metal code against the device SDK. Linux cloud has no Swift/Xcode, so
these checks are not yet executed here.

Apple API references:
[Metal completion handlers](https://developer.apple.com/documentation/metal/mtlcommandbuffer/addcompletedhandler%28_%3A%29),
[GPU start time](https://developer.apple.com/documentation/metal/mtlcommandbuffer/gpustarttime),
[Metal allocation](https://developer.apple.com/documentation/metal/mtldevice/currentallocatedsize),
[task VM info](https://developer.apple.com/documentation/kernel/task_vm_info_data_t),
[thermal state](https://developer.apple.com/documentation/foundation/processinfo/thermalstate-swift.property).
