# Existing native edition: visible X33 telemetry and Copy log

Existing native bundle identity stays
`io.github.triple6xseven.highway.nativeprototype`. No fourth edition,
extra proof app, separate icon/target, project, release, shared layout
implementation, web/as-is edition or stable alias is modified here.

## Visible HUD, not a secret gesture

The existing measured HUD prefers 396×44 points and is constrained to
the safe-area width minus 6 points. All five arranged views remain inside
the single certified `occupiedHUD:[hud]` obstacle. Existing Resume/Pause
and Restart are retained; visible Record/Stop and Copy log buttons
are added. Native source version, build and the exact embedded public
revision short hash persist in line one; absent metadata is labelled
unknown, never guessed. Line two shows genuinely presented FPS and GPU
command milliseconds; line three shows CPU world preparation+encode
milliseconds and coarse state. Audio, notches, geometry and physical
device behavior still need real-device checks.

- **Record** explicitly pauses and begins an optional bounded local
  recording. Resume driving yourself. **Stop** pauses and freezes it.
- **Copy log** always remains directly tappable; explicitly pauses driving
  and copies a JSON report to the local-only iOS pasteboard. If recording,
  it stops it; if a stopped capture exists it copies that capture; otherwise
  it copies the current anonymous rolling HUD summary without inventing a
  longer recording. Visible **Copied** and VoiceOver acknowledgement
  confirm the local action. The button restores its Copy log title.
- Recapture with Record if a different diagnostic interval is needed.
  No implicit Resume, hidden gesture, cloud clipboard, analytics,
  temporary diagnostic file, automatic transport or extra app.

## What the actual numbers mean

No FPS is inferred from CADisplayLink, scheduled ticks, CPU completion or
successful command alone. The visible FPS is calculated from up to 60
strictly positive intervals between genuine adapter-admitted drawable
presentations, with independent exact submitted+terminal+presentation
identity matching. It is unavailable until two distinct presentation times
exist; more than 2 seconds without a current presentation is stale, and
a source/run cut resets the next window. Equal timestamps can record actual
matching presentations but do not fabricate positive time intervals.

The root adapter adds an exact identity-bearing `renderTiming` event
immediately after the successful driving `submitted` event. Its actual
monotonic timing starts before source camera/material preparation and
ends after shared command encoding/submission; **CPU world milliseconds**,
not GPU execution or end-to-end input latency. The existing actual command
completion supplies optional `gpuMilliseconds` from matching successful
Metal GPUStartTime/end. **GPU command milliseconds** are genuine driver
execution when available; missing/invalid values stay unavailable, never
substituted with CPU or display cadence. HUD averages up to 60 distinct
actual samples for each kind, independently. Display-link callback spacing
in a recorded report is explicitly a separate histogram, not FPS.

## Recording and export contract

Schema `highway-native-city-preview-diagnostics-v1`, fixed edition and scope.
Public Info.plist CFBundleShortVersionString and CFBundleVersion are
restricted to bounded numeric version text. `HighwaySourceRevision`
must be exactly 40 lowercase hex digits. It contains fixed status phases,
issue categories, bounded counters and cadence buckets. Optional performance
summary is the latest bounded HUD window at the explicit cut, not an
aggregate of all GPU samples through the whole recording. Immediate Copy
(without a capture) contains that summary with zero claimed recorded events.
The report serializes no exact timestamps, input positions, coordinates,
screenshots, device IDs, process IDs, account details, paths, URLs,
raw errors or arbitrary identifiers. Source/command keys are transient
internal inputs, not Codable report properties.

Initialization and driving submissions are separately counted during
opt-in. An actual matching terminal determines completion or failure, not
presentation. A matching accepted drawable receipt after a completed
command is independently required. A three-slot completed-but-not-shown
queue is bounded; expired/cut receipts are explicitly unshown. Pending/awaiting
at stop stay unresolved. Actual verified drain terminal is match-counted
once. Capturing stops at the 60,000-event prefix; no late evidence is added.
A short recent identity ring is only an additional observer safeguard,
not a replacement for the adapter's actual ownership. The report remains
in memory until the owner closes or deliberately starts a new recording;
no crash persistence. The old raw process/UUID/pose-bearing XCTest
evidence is not instantiated or serialized by this physical preview.

## Integration and validation

```sh
python3 native/ios/city-lab/app/advanced-preview-diagnostics-x33/make-diagnostics-overlay.py path/to/new/controller-overlay
bash native/ios/city-lab/app/advanced-preview-diagnostics-x33/verify-diagnostics.sh
```

Generate a fresh disposable controller and compile in place of its original;
include `CityX33PreviewDiagnostics.swift` and
`CityX33PreviewDiagnosticUI.swift`, retain `CityDevRuntimeEvidence.swift`
solely for the immutable key type. Existing flag
`HIGHWAY_CITY_STAGE_ADVANCED_X33_PREVIEW` / physical-only, same target.
Requires actual adapter `renderTiming(identity:cpuMilliseconds:)` and real
`CityStageCommandCompletion.gpuMilliseconds` (nil when unavailable), and
observable accepted initialization `submitted` event. No fake terminal,
GPU value or presentation is added.

Tests compile actual recorder/metrics and old immutable frame-key type.
Synthetic 60.0 presented FPS/3.2 CPU/2.4 GPU controls independently prove
metric isolation, absent/foreign/duplicate/cut/stale denial, exact source
build metadata, capped prefix, privacy whitelist and byte-frozen report.
The actual existing original 10 landscape geometry fixtures also compile
against generated 396×44 controller and unmodified input layout: 70 original
touch targets >=44pt, including 568×320 and asymmetric safe areas, no HUD
overlap. Source drift/overwrite are denied; active Apple Swift syntax parses.
These are **host** evidence, not actual UIKit/Apple SDK/physical device,
world scene performance or displayed frame certification. Actual iPhoneOS
SDK build and on-phone HUD/readability/touch/clipboard verification remain
separate requirements.
