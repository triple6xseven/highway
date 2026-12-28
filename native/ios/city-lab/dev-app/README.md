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

First prepare the separate advanced physical-source package on **actual Linux
x86_64 with exact Node v24.24.0 / V8 13.6.233.17-node.66** using the separately
published producer checkout `11a30ad0df598f514f76ef9c88a600dd213f9d55` (or consume
its already verified canonical bytes). That checkout contains the exact
historical streaming/source-oracle helpers; the scoped app composition is
a portable consumer and deliberately does not import those generator owners.
Run the next preparation command from the producer checkout, not from an
Apple runner or this narrower build target. See
[advanced-v1 package](../package/advanced-v1/README.md).

```sh
mkdir -p /tmp/city-advanced-export
python3 native/ios/city-lab/package/advanced-v1/prepare_advanced_city_assets.py prepare /tmp/city-advanced-export/CityPracticeAdvancedAssetsV1
```

Transfer that unchanged two-file folder into the Mac checkout at
`native/ios/city-lab/dev-app/Generated/CityPracticeAdvancedAssetsV1`. The
Mac build only **verifies** these original physical-source bytes, never
regenerates them using Apple V8. Then run the existing visual preparation
and the developer app gate:

```sh
lab=native/ios/city-lab/dev-app
mkdir -p "$lab/Generated"
python3 native/ios/city-lab/package/prepare_city_assets.py prepare "$lab/Generated/CityPracticeAssets"
python3 native/ios/city-lab/package/advanced-v1/prepare_advanced_city_assets.py verify "$lab/Generated/CityPracticeAdvancedAssetsV1"
python3 "$lab/tests/verify-target.py" --assets "$lab/Generated/CityPracticeAssets" \
  --advanced-assets "$lab/Generated/CityPracticeAdvancedAssetsV1"
bash "$lab/tests/verify-hud.sh"
bash "$lab/tests/verify-apple-build.sh" iphoneos
bash "$lab/tests/verify-apple-build.sh" iphonesimulator
```

Preparation only accepts a **new** destination. If that directory already exists, use
`verify` instead of `prepare`; a corrupt/stale package must not be used. No network
requests at game launch. Xcode keeps user-script sandboxing enabled and declares the exact package root,
all five nested directories, and all 14 pinned files as read inputs (plus the
manifest and verifier). It verifies all 14 files before copying the folder intact,
including the relative Palm binary. A **second independent sandboxed read-only
phase** has five exact declared inputs: advanced verifier, manifest, separate
folder and two pinned files. The two directories never replace or flatten one
another. The extra 194,584-byte physical package is build-only preparation;
it does not enable its named lane. The original model, material sidecar and icon are
referenced from existing native resources. The three original Metal sources are compiled
into the candidate's default library; terrain and Palm require per-file
`-fno-fast-math`. All 69 app Swift files (including six imported world owners and the new sealed loader), two UI-test Swift files, three Metal files/flags and five resource
references are enumerated in `TargetInputs.json`. The unmodified production shader
entry points are selected by each existing owner. `project.py` checks (or, with
`--write`, regenerates) the static project; XcodeGen, CocoaPods and a new engine are
not needed. The SDK gate validates the actual app bundle and executable, compiled
metallib and icon, both sealed car files, all 14 original visual resource paths/hashes and both separate physical source paths/hashes. It does not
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
the shared stage's `.platform`, legacy four-tile physics default is untouched.
The separate six-tile physical archive and traffic/Recover owners are linked
and packaged for later explicit developer integration only. Neither
`openQualifiedLocalRecovery` nor the advanced loader is called by the app;
no advanced session or west visuals are activated. The four-tile visual
world and all original renderer assets remain unchanged. No release until the outstanding first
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
