# Highway Afterglow iOS device IPA (isolated packaging)
This branch builds the complete unchanged web game from `9c9b6057e748332cb172de3b7a96a4158debb9c6` (exact game tree `815ef06854eda7bf56ba400b804e19a02ec5a24c`). It is the same bundled local WebKit/Capacitor application as the earlier physically played IPA, not a redirect to Pages and not the separate experimental Metal lab. The original `main` and Pages are not modified by this packaging branch.

The native shell keeps bundle ID `io.github.triple6xseven.highway`, the original title and icon, no extra native plugins, native status bar hidden, portrait/either landscape support, and minimum iOS 16. The exact local Capacitor default origin `capacitor://localhost` is preserved, including the main game's native-online origin fix. This keeps the original app's storage namespace; reinstallation with a changed signing identity or uninstalling the original app may lose local data. Existing Safari/PWA saves are separately stored and are not automatically migrated.

The Actions artifact is a **standard unsigned ARM64 physical-device IPA** with SHA-256, exact game revision/tree, wrapper revision, SwiftPM dependency revision, full web asset manifest and bundle audit. Personal signing is a separate step (no Apple credentials/provisioning profile are used on CI). The previous wrapper's exact Capacitor/npm 8.7.2 lockfiles are reused. The official `ionic-team/capacitor-swift-pm` repository is pinned at `569aa206ea1f05715ee02dadd70301c969b3fe38`; its manifest pins the release XCFramework SHA-256 digests and the final device bundle checks all seven embedded framework resource hashes against those official bytes. The final ZIP also verifies all game assets byte-for-byte, only the expected three device Mach-O files, no unexpected native resources/library paths, no extra plugins/remote WebView start URL and no active external HTML script or embedded frame. Online multiplayer and radio are intentional game features and still use their original service endpoints.

These on-build structural/provenance checks are **not an antivirus scan or a Chrome Safe Browsing/Windows Defender clearance**. A prior browser download warning cannot be dismissed based on a matching hash or an unsigned app alone. Do not ignore or disable security warnings; if a download is blocked, inspect the precise endpoint detection reason and validate with that security provider. Physical iPhone acceptance for signing, controls, audio, multiplayer, storage and sustained performance remains separate from the build. No App Store or public release publication is performed by this branch.

## Wrapper fullscreen and simulator readiness

Capacitor 8.7.2 automatically registers its built-in `SystemBars` plugin;
its default `hidden: false` overrides the bridge's initial `UIStatusBarHidden`
plist setting. The wrapper now configures only that existing plugin with
`hidden: true` and `animation: NONE`. The verifier rejects missing/changed
configuration or any extra plugin. No change to the packaged web files,
origin, view dimensions or the physical app's supported orientations is made.
Native display cutouts remain hardware cutouts; this is not a claim that
CSS safe-area insets work identically across all iPhones.

The simulator is a separate DEBUG-only test bundle, restricted to landscape
**only in that built test bundle's Info.plist**. A fixed local-origin diagnostic
controller (excluded from Release/physical iPhone compilation) witnesses
real menu draw counters/build identity, enabled launch cards, decoding of four
local WebP images, local GLB/WASM reads, errors, native status-bar and safe-area
state, CSS insets and actual header rectangles. It uses no remote URLs or
real user account, makes no game/save/steering changes, and writes one bounded
local JSON file. A GPU capability probe is only performed if the real game
explicitly reports startup failure; it is not an extra live rendering context.
The workflow polls for readiness for at most 120 seconds after launch and
retains the last measurements plus actual screenshot on success or failure.
A browser shell/PID or unavailable simulator WebGL is not marked as a rendered
playable game. This diagnostic is not physical-device performance evidence.

The LandscapeRight-only DEBUG fixture may produce a `simctl` PNG encoded as
its physical portrait framebuffer, with the landscape UI rotated clockwise.
That is a capture-encoding distinction, not a second portrait UI. The smoke
verifier first requires the unmodified game-readiness/asset/status/safe-area
checks. It then verifies complete PNG chunk CRCs and the immutable raw SHA-256,
computes exact expected physical pixels from matching native/CSS landscape
point dimensions × DPR at scale 1, and accepts a transposed physical
framebuffer only when the explicit LandscapeRight fixture is selected and
both fully ready pre/post capture witnesses have identical dimensions and
ordered sample times. The receipt includes raw pixels, expected/normalized
landscape pixels and the lossless 90° counterclockwise viewing transform.
It never rotates or overwrites the original PNG. Genuine portrait state,
wrong viewport/DPR, incompatible raw dimensions, absent/inconsistent witnesses,
unready game state, and corrupted PNGs fail. A rotated viewing copy is a
separate derivative, not a new screenshot or physical-device qualification.

## Installed-app local diagnostics

The full-game IPA now includes anonymous, bounded local technical diagnostics
in the native wrapper (not in the game bundle, Pages, or experimental Metal
lab). This captures failures that the web-only ride recorder cannot see; the
original Settings → Ride telemetry remains available for a detailed drive.
The same bundle identifier and `capacitor://localhost` local storage remain.
Keep the same signing identity and install as an update; do not remove the
installed game or its saves just to install a new IPA.

In the running game, hold four fingers still on the screen for about 1.2
seconds to open the native system share sheet. Choose Save to Files or your
preferred destination for `Highway-iOS-Diagnostics.json`; nothing is sent
until you explicitly choose a destination. The gesture does not cancel game
touches; use it while parked or paused. It can open even when the web process
is stuck, as long as the native app can still handle input. A native-app crash
or operating-system kill may lose the last unsaved events; reopen the app and
share to get the previous persisted run. The file stays in the application
sandbox, is excluded from backup, and retains at most 256 records per run and
one preceding run (maximum 256 KiB combined, usual steady capture about eight
minutes per run). Old records are removed automatically.

The report embeds the exact public game and wrapper commit SHAs and relative
monotonic event times, lifecycle, memory warning and thermal state, navigation
policy callback/start/finish/fail, WebKit termination, coarse fixed error
categories/codes, and bounded sampled render statistics. Every 2 seconds in a
foreground active scene it reads the existing `highwayReport()` without
retaining its private fields, changing game state, enabling GPU timers, or
adding an animation callback. Parked or hidden views do not report stale drive
statistics. `frameP50`, `frameP95`, `frameP99`, `frameMax`, `simP95`, `submitP95`,
`gpuP95` and `reportCost` use hundredths of a millisecond; `fps100` and
`callbacks100` use hundredths of FPS. `timings` is the underlying rolling game
window count (≤180), not the number of frames in the entire exported run.
A sampled maximum is not a continuous freeze count or a causal diagnosis.
`nativeTimerGap` is a foreground timer interval over 3 s; `webEvalWaiting`
marks a single still-pending bridge evaluation (rather than stacking more);
`webEvalSlow` reports IPC/evaluation round trip ≥500 ms, not GPU duration.
Probe cost ≥8 ms or a slow round trip backs off sampling for 8 seconds.
Lifecycle changes invalidate stale document/foreground results, WebKit's
original recovery and navigation/auth policy remain in charge, and a single
coalescing background writer saves atomically every ten seconds and on notable
state changes. No exact device model, wall-clock timestamp, user/installation
ID, peer name/address, raw URL, token, radio data, save contents, or free-form
errors are written. No telemetry endpoint, background permission, or native
plugin has been added; the game's separate opt-in networked features do not
participate in these logs.

Run `bash packaging/ios/test_wrapper_diagnostics.sh` for the Swift/JS data
model, bounded retention, privacy negative controls and simulator journal
schema. The original smoke tests remain mandatory. In the actual simulator
smoke the controller also produces its real `Library/Application Support/
HighwayWrapperDiagnostics/current.json`; verify this using
`python3 packaging/ios/verify_wrapper_diagnostics.py <journal> <game SHA> <wrapper SHA>`.
A passing smoke requires a genuine rendered-menu sample and real navigation
policy callback, start and finish along with the exact source stamp. The
unsigned device IPA audit requires both expected revisions via
`verify_ipa.py --game-revision <game SHA> --wrapper-revision <wrapper SHA>`.
Simulator readiness and host tests do not establish iPhone heat, freezes,
actual share-sheet gesture behavior, or sustained performance on hardware.

### Simulator probe ownership and startup failure evidence

The installed wrapper and its DEBUG simulator witness share one native `WKWebView`
evaluation admission lane. Before a genuine rendered menu report exists, the
simulator uses only its original smoke probe cadence; the installed diagnostic
timer still records native scheduling/lifecycle but does not queue a competing
WebKit call. After the smoke reads actual positive menu draws and no graphics
loss, it requests the exact installed production projection on the same lane.
The ordinary smoke continues to provide its capture witnesses, and the same
independent journal gate still requires the actual installed sample. Release
uses its one normal periodic sampler and backs off to eight seconds while the
game report is still being initialized. Reload/background invalidation and
WebKit process termination reject stale evaluation results; no old completion
can release a successor's outstanding slot.

The disposable DEBUG simulator startup witness now also records fixed error
categories from the existing game's caught `console.error` calls (for example,
WebGL context creation, graphics setup, asset/model, WebAssembly, owner abort,
JavaScript error, or platform), a bounded ring of up to eight such events with
up to three exact local bundle module/line/column locations, and creation/loss
counts for the actual game canvas. It never writes raw error text, stack text,
URLs, credentials, or arbitrary error names. The original console call is
forwarded unchanged and the hook is removed at readiness or startup failure.
The independent post-failure GPU capability probe cannot overwrite this
startup evidence. This is diagnostic evidence, not an exception handler or
workaround that would turn a failed game into a passing smoke. A previously
failed simulator startup alone does not establish a graphics cause or prove
that overlapping probes caused it; qualification still requires a genuine
new successful run.

### Native-first simulator origin admission

A slow simulator boot can leave an initial `about:blank` or missing native
WebKit URL before Capacitor's local navigation completes. The smoke no longer
queues WebKit JS against that initial document or labels every blank document
as an external website. It first emits a bounded native-only waiting receipt
with fixed origin/target classes, native navigation phase, counters for
policy/start/local finish/blank finish/failure/termination, whether the actual
Capacitor loader was entered, bridge/WebView existence, whether the original
navigation proxy is installed, and WebKit's loading flag. It never writes the
actual URL or auth/query data. It requires the real installed observer and
completed *local* original navigation before a JS evaluation; the JS witness
then independently verifies the same exact local origin. A genuine external
origin, blank document after completed local navigation, inconsistent local
completion, or native navigation failure still fails. Initial blank or a
potential recovery remains pending only within the original CI deadline and
never constitutes readiness. No additional navigation, reload, runtime flag,
timeout increase or fallback origin has been added. Only actual evaluation
admissions count as `samples`; `nativePolls` separately counts observations
while loading. Successful smoke results and the ordinary device diagnostic
journal retain their original publication schema.
