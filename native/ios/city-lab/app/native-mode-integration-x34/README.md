# X34/X35 native **same app** mode handoffs

Candidate only. Exact public X33 `60f19a3af4cd176c6677045c095b4a65c8c8aff2`.
Fresh publication `main` `c33cbf90101cc5722a88f1515840fb82e96a6df0` is
release workflow/docs, **not** the native application implementation. The
actual existing published Native Lab alias at downloads ledger
`ab2064378186649eb971eab2108f0a09ec764351` is 3ff52b7 Canyon Practice,
IPA SHA-256 `d114e15e59e4224e286e5a14e0f16a4100621d6ed9675a253878f0dba6a2e045`.
Original actual simulator and arm64 proof belongs to `3ff52b7e027bfcaa8657253a044dd66acfb0e848`,
not this candidate. This is a shallow source checkout: do not infer ancestry.
The current X33 `NativeStageModeCoordinator.swift` is byte-identical to that
published source; `HighwayNativeApp.swift` has 292 changed lines (including
later diagnostics, reverse/flight and scheduler-gap policy), so this new
combined source must requalify real Canyon behavior. Original Canyon
reference route/vehicle/scene asset bytes are unchanged in the compared
public sources. No direct WKWebView changes, new bundle ID, new installed
edition, project activation, release, IPA, Apple build or push in this patch.

## Why a mode owner outside the existing two correct owners

Canyon `StageController` already owns a working **Recorded ↔ ZXC Sport
Practice** state machine, `NativeStageModeCoordinator`. It retains one
private `ResourceSlot` and a process-wide Canyon allocation permit. Its
`close()` begins retirement and returns long before actual asynchronous
GPU completion; the private renderer's `drainRetirement()` and
`finishDrain()` independently observe preparation settled, scheduler and
callback detachment, inactive input binding/lease, all admitted submissions
terminal, and mode resource release. Existing `retirementFinished` applies
that actual receipt to the old coordinator. A mere controller removal,
`close()` return, expired timeout, paused display link, or command submission
is NOT release of the process permit.

City `CityDevController` currently belongs to a different standalone
UIApplicationDelegate, `CityDevApplication`. Its `CityPracticeStageAdapter`
has a real independent stage, input lease, CAMetalLayer, depth, Metal queue
and compiled libraries. Its `retire(release:)` already stops the one real
CADisplayLink, calls `beginRetire`, retains the adapter until matching actual
`CityStageDrainReceipt`, and calls the release only after
`adapter.resourcesDrained`. A nil retirement ID or invalid receipt is a
blocked cleanup, never permission to start Canyon. The X33 preview overlay
also retains composed archive, appearance and upload readiness state. The
additional generated predicate requires all those references, pending command,
run, layer device, layout and attachments released too. Driver/device
internal caches are **not** declared released by this proof.

Do **not** add City as a third case inside Canyon's physics/renderer reducer or
embed two permanent stage controllers behind tabs. Such designs allocate two
queues/session/geometry sets or force City into an incorrect Canyon binding.
Keep both existing inner owners and their actual receipts. The new
`NativeModeSwitchOwner.swift` is an outer application lease owner only. States:

```
menu (no owner)
  -> preparing(opaque whole-mode lease) -> active(same lease)
  -> retiring(exact new ticket) -> menu (only complete real drain)
  -> blocked(ticket, actual retry capability)
```

A return/close during preparation waits for actual preparation to settle;
late successful preparation is retired, not adopted or activated. A blocked
owner is retained; only a retry with a new ticket, and a lower owner that
actually supports retry, may continue. Old/stale/foreign or incomplete
receipts cannot unlock a mode. Scene disconnect does not abandon the lease.
A different scene waits on a lightweight static view while the original host
remains retained by the single UIApplicationDelegate. Recovery after
unverified City cleanup is explicit app close/reopen, not a second queue.
Nothing automatically resumes practice or tries to preserve raw touches
across owners. Existing Recorded playback may run on actual foreground as
before; Practice and City still require their own explicit Resume. Return
retires the current ride; reselect starts a fresh local mode, not a seamless
saved race and not a multiplayer transfer.

## Source-only candidate UI/production adapter seams

`make-mode-overlays.py` writes disposable new source files, exact owner input
bytes compared with public X33 before each operation. It never writes any
tracked existing controller or Stage. The generated `CanyonModeStageController`
removes the old SwiftUI entry/representable only for explicit unified target,
retains actual Canyon internal mode logic, and adds a narrow completion from
`retirementFinished` after actual `coordinator.isRetired`, nil slot, static
allocation permit, scheduling and callback evidence. A genuine no-current-
resource case is separately observed before close and checked again afterward.
The old City diagnostics overlay and X33 adapter generation are reused, not
forked; `CityModeStageController` adds the outer retirement completion and
explicit blocked status. It preserves actual City adapter drain receipt;
`CityPracticeStageAdapter.resourcesDrained` additionally checks no retained
preview asset owner, Metal layer device, run, pending command, depth/queue,
layout or attachments. Existing Stage/renderer never receives a competing
simulation clock or generic direct reset from the outer host.

`UnifiedNativeModeApplication.swift` is a single *candidate* UIKit entry
point and one process owner. It swaps actual window roots (no foreign game
canvas wrapper). Menu has **Downhill · Canyon** and **City · Preview**;
static menu owns no Metal session. The real Canyon UI keeps its original
Practice/Recorded selector and explicit Resume. City keeps its original
Resume/Restart. Both include obvious **Modes** return and **Copy log**;
new Canyon controls are actual measured HUD siblings included in its touch
exclusion/layout certificate, and the City control is in its existing
measured HUD stack. Compact Canyon layouts fall back to explicit Copy log
and Return to modes choices in the existing safe Logs menu if the new row
cannot fit. The normal controls must still pass their real 44pt layout gates;
there is no invisible blanket recognizer or capture outside these buttons.
Physical notch/safe-area fit and actual touch interactions have not been
verified on Apple hardware. Do not remove the existing layout gate or claim
this alternative HUD is certified just because its source parses.

The native icon and bundle ID stay `io.github.triple6xseven.highway.nativeprototype`;
this is the same app identity, not a third installed iOS app. The separate
bundled game ID `io.github.triple6xseven.highway` and its data namespace are
unchanged. No migration/uninstall/save deletion. A single future
`Info.plist` must stamp **both** `HighwayNativeSourceRevision` (current
Canyon code) and `HighwaySourceRevision` (current City code) to the same
exact built Git SHA, with real `CFBundleShortVersionString` and
`CFBundleVersion`. `NativeEditionBuild` validates both, displays a compact
version/build/7-char source stamp in the menu and Canyon badge; City keeps
its existing HUD/version/FPS/CPU/GPU label. Invalid/missing/conflicting
provenance disables menu choices. Keep same personal signing identity for
an actual installed update; native app sandbox/previous Canyon logs remain.

Canyon Copy log pauses the actual existing owner; if a capture is active,
uses original `finishDiagnostics` and the bounded typed local store export
(≤2 × 128 KiB + small envelope). The temporary file is unique and removed;
clipboard only on explicit action and `localOnly:true`. The copy includes
current export version/build/full source SHA and original prior/current
reports with their own original source revisions, not a falsely restamped
older capture. Original Share/Export stays intact. A no-report condition is
reported; no fabricated FPS history. City keeps its existing separate,
explicit local Copy log path; active captures are currently memory-local.
Returning with an uncopied City capture shows a Stay/Return-without-copying
choice, rather than silently copying to the clipboard. Background process
kill can still lose an unexported City capture. Unifying persistence of City
logs across app restarts is a separate task, not implied by this mode seam.

## Exact source/build join required next

`SourceJoinManifest.json` inventories the **actual tracked Canyon Practice
project**, 48 Swift/3 Metal/10 resource file paths with exact SHA-256 and sizes.
The existing X33 Apple candidate's default library is **only**
`ZxcMaterialShaders.metal`; Canyon cannot start without original
`NativeShaders.metal` and `CanyonScenery.metal` entry points too. The next
integrator must compile all three original `.metal` objects into one
`default.metallib`, retaining existing X33 separate Terrain/Traffic/Street/
Player/Sky libraries and their actual flags. No substituted shader.
Apple typecheck, actual Metal-library link/inspection, and device link are
mandatory; source-level function inventory is not compilation.

Use the already verified X33 generated source list (its advanced Stage,
player, Ashley, resource, event and diagnostics owners remain real). Add the
48 exact Canyon project Swift paths **except** `platform/HighwayNativeApp.swift`,
deduplicate *canonical path*, not arbitrary filename. The original City
target inventory shares 26 exact paths with Canyon; compiling duplicates is
incorrect. Replace original/generated City app/controller/adapter/events
with the new generated sources; omit `CityDevApplication.swift` and the old
SwiftUI app entry. Add `NativeModeSwitchOwner.swift` and
`UnifiedNativeModeApplication.swift`. Existing flags plus
`HIGHWAY_NATIVE_UNIFIED_X34` and `HIGHWAY_RESTRICTED_PRACTICE`, one target,
one native bundle ID and one actual scene delegate
`HighwayNative.UnifiedNativeModeScene`. Existing generated UI/preview
compilation uses `!targetEnvironment(simulator)`: this candidate **does not
launch a simulator** and has no Apple-SDK/link/launch proof. Do not interpret
Linux lexical parse as active UIKit typecheck.

Package original Canyon required files at the original names (the current
actual Canyon readers require `Slice.json`, `ZxcSlice.json`, `Kaido.json`,
`ZxcMobile.json`, `ZxcMobile.materials.json`, `CanyonScenery.{json,bin}`,
`CanyonFullScenery.{json,bin}`, and V8 notice; 16,713,080 B in this exact
inventory) alongside the sealed advanced City resource folders and same icon.
The two Canyon ZXC geometry/material files are byte-identical to existing
nested City Ashley stock originals, but current Canyon loader names and City
catalog path identities intentionally differ. Preserve original readers in
first merged qualification; this temporarily duplicates those 5,925,924 B
uncompressed. A separately reviewed shared resource-path seam could avoid
that duplication later, after proving unchanged resource admission. Do not
silently route a lesser asset, flatten the City catalog, copy the same shader
library twice, or alter existing checks. X33 root notices are already added
at package time; respect the existing exact preview asset verifier and then
verify the final combined inventory, license and archive. No project or
package modifications are made by this source-only candidate.

## Qualification

```sh
q=native/ios/city-lab/app/native-mode-integration-x34
bash "$q/verify-mode-integration.sh"
python3 "$q/make-mode-overlays.py" /tmp/fresh-unified-mode-source
```

Actual Linux Swift6.4.4 optimized outer-owner host tests execute 10,000
alternating exclusive handoffs, real existing Canyon Recorded/Practice
coordinator transition and close, five distinct incomplete drain evidence
negative controls per mode, duplicate/stale/foreign/retry attempts, cancel
while preparation outstanding, explicit never-constructed proof, source-
version dual-key mismatch/placeholder controls. The exact overlay generator
runs twice (byte-identical), existing project inputs and actual source
retirement/UI seams are checked by independent Python test, and Swift
lexical parse checks no syntax error. Neither an Apple SDK nor a physical
iPhone is attached to this environment. The outer model does not manufacture
GPU receipts as runtime proof.

**Before any promotion**: current combined exact head needs actual Apple
compile/link/ARM64 package, source/notice/Metal/one-BID verification, actual
landscape root menu with visible build/Copy/Modes controls, real Downhill
Practice→Resume gas/steer/Pause/Restart and Recorded round trip, City actual
Resume/drive/return to menu/reselect Downhill with both owners' actual GPU
completion proven, background/restart with no automatic practice resume,
real old command in flight during a switch, and stale failure/blocked retry
negative. Existing Canyon production qualification on its published alias
remains valid for that **old immutable package only**; maintain it until the
combined build genuinely preserves it. Device FPS/thermal and physical touch
must be measured from the real updated iPhone, not Linux counters.
