# Highway City Dev Lab (not a release)
Separate, developer-only iPhone landscape target: **HighwayCityDev**. Its bundle ID is
`io.github.triple6xseven.highway.city-dev-lab`; its Home Screen label is **City Dev Lab**.
It uses the original native icon instead of an empty placeholder. No existing app,
workflow, release link, signing team or bundle identifier is changed. The development
scheme does not archive; this is not the latest public IPA.

## Build from the repository root

Use a source checkout with the resource manifest's pinned commit (`9c9b6057e7`) available
in local Git history, locked JS dependencies (`npm ci --ignore-scripts`), Node 24,
Python 3, Swift, and on Mac an Xcode installation with the iOS SDK and Metal toolchain:

```sh
lab=native/ios/city-lab/dev-app
mkdir -p "$lab/Generated"
python3 native/ios/city-lab/package/prepare_city_assets.py prepare "$lab/Generated/CityPracticeAssets"
python3 "$lab/tests/verify-target.py" --assets "$lab/Generated/CityPracticeAssets"
bash "$lab/tests/verify-hud.sh"
bash "$lab/tests/verify-apple-build.sh" iphoneos
bash "$lab/tests/verify-apple-build.sh" iphonesimulator
```

Preparation only accepts a **new** destination. If that directory already exists, use
`verify` instead of `prepare`; a corrupt/stale package must not be used. No network
requests at game launch. Xcode keeps user-script sandboxing enabled and declares the exact package root,
all five nested directories, and all 14 pinned files as read inputs (plus the
manifest and verifier). It verifies all 14 files before copying the folder intact,
including the relative Palm binary. The original model, material sidecar and icon are
referenced from existing native resources. The three original Metal sources are compiled
into the candidate's default library; terrain and Palm require per-file
`-fno-fast-math`. All 62 app Swift files, two UI-test Swift files, three Metal files/flags and four resource
references are enumerated in `TargetInputs.json`. The unmodified production shader
entry points are selected by each existing owner. `project.py` checks (or, with
`--write`, regenerates) the static project; XcodeGen, CocoaPods and a new engine are
not needed. The SDK gate validates the actual app bundle and executable, compiled
metallib and icon, both sealed car files and all 14 resource paths/hashes. It does not
install anything, request signing or claim a rendered frame.

## Runtime test still required

Open `HighwayCityDev.xcodeproj`, select **HighwayCityDev** and a landscape-capable
iPhone simulator or development-signed iPhone. The app opens **paused**; only Resume
starts one real display link with an immutable run token. Test a held/released Gas
button and steering; confirm tick and **shown** progress independently, and inspect
the actual car motion. "Shown" requires the adapter's matched terminal **and** actual
drawable presentation, not merely a submitted command or a changing tick. Test Pause,
switch away/back, rotate and explicit Resume; no hidden catch-up or implicit restart.
Once the qualified scope refuses, only explicit stock Restart is possible. Disconnect
while a command is in flight: a replacement scene must wait for the matching actual
GPU drain and detached resources. A missing/mismatched drain blocks replacement.

This is the restricted four-tile, stock ZXC / Sport / clear / grounded, reduced Chase
developer lane at the real orbital start, not an unrestricted City game. The adapter
constructor explicitly forwards `.canonicalFourTileChase` into `CityPracticeStage.open`;
the shared stage's legacy default is untouched. No release until the outstanding first
full cold-frame readback discrepancy is understood and the real full-composite GPU,
simulator input/layout/presentation/drain and physical handset gates pass.


## Strict black-box runtime smoke (separate UI-test target)

On a Mac with a real iPhone Simulator destination (not a synthetic host),
after the product build checks and resource preparation above:

    bash "$lab/tests/verify-evidence.sh"              # host/schema only
    xcrun simctl list devices available
    bash "$lab/tests/verify-runtime-ui.sh" '<iPhone Simulator UDID>' '/absolute/new-path/CityRuntime.xcresult'

The **HighwayCityDevUITests** scheme is isolated from shipping, archives,
and the app-only SDK gate. It runs one black-box test, without launch
arguments, privileged APIs, synthetic dt, input injection, skipped tests or
retries. xcresulttool must report exactly one passing test/zero failures
and skips; inspect the retained JSON attachments.

The observed paused renderer receipt comes from the actual installed owner,
real layout and matching depth/drawable extent. It proves preparation, not
presentation. The app records the actual first *submitted* ordinals 0–2,
not the first three successful/warmed frames: command, stage, epoch, owner,
view/material IDs, tick, immutable committed pose, terminal outcome and
positive real presentedTime. Missing completion/presentation at any ordinal
fails even if later frames succeed. An unsupported simulator's absent
presentation time is unavailable/fail, never a fake timestamp or skip.
The Simulator SDK used by the product build does not expose
`CAMetalDrawable.addPresentedHandler`. `CityStageDrawablePresentation.observationAvailableOnCurrentBuild`
is explicitly false there; the actual `command.present(drawable)` and
GPU terminal/drain sequence still run, but no shown receipt is emitted.
Device and macOS builds retain the actual drawable observer and positive
`presentedTime` check. The strict UI gate above is unchanged; SDK/command
completion alone is not a displayed frame. The portable SDK-shape source
contract can be checked with `python3 "$lab/tests/verify-presentation-sdk-contract.py"`
(no Apple SDK or GPU execution in this host test).

The test compares exact matching neutral ticks across fresh process A,
stock Restart (replacement GPU owner on the retained layer), and fresh
process B (new layer/owner); later differing ticks are not retimed.
Two physical coordinate presses, Gas then Right, must affect the real
native fixed-tick boost/motion and steering. The sampled tick is the first
observed committed batch endpoint, not necessarily the exact first tick
inside that batch. Simultaneous disjoint two-finger holds are **not** claimed
by this public XCUITest test. Home/activate must leave the stage frozen
until explicit Resume with a new run and independent actual receipts.

IDs prove which camera/view receipt the stage submitted but do not expose
or establish camera matrix or pixel equality. The actual cold full-GPU
readback parity gate remains mandatory and separate. No runtime test has
been executed on Linux, and no new IPA/release is produced by these gates.
