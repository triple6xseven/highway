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
requests at game launch. Xcode verifies all 14 files before copying the folder intact,
including the relative Palm binary. The original model, material sidecar and icon are
referenced from existing native resources. The three original Metal sources are compiled
into the candidate's default library; terrain and Palm require per-file
`-fno-fast-math`. All 61 Swift files, three Metal files/flags and four resource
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
