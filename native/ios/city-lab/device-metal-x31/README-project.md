# X31 · iPhoneOS City Metal Proof project

Separate unsigned diagnostic target for the **offscreen** real-device Metal
proof. Not the installed City Dev or the bundled/web app, not the Practice
release, not full playable City and not a performance benchmark. This
project changes no prior targets, code, shaders, aliases or CI.

* Target, shared scheme and product: `HighwayCityMetalProof` /
  `HighwayCityMetalProof.app`, iPhoneOS arm64, iOS 18.0+, display name
  `City Metal Proof`, bundle identifier
  `io.github.triple6xseven.highway.city-metal-proof`.
* Only Debug configuration, `-Onone`, whole-module compilation. No
  simulator target, app signing, provisioning profile, installation,
  archive scheme action, non-Metal app permission, or release dependency.
  Unsigned construction is intentional; a separately authorized signing
  workflow is required to actually install the finished product.
* Exact static source graph: same 79 source files from the actual corrected
  X30 Apple SDK qualification, minus the sole unrelated
  `PerspectiveSceneChecks.swift` QA entry point. The 78 retained files'
  SHA-256s are pinned in `TargetInputs.json` against public base
  `5d41369275626990abbf399d1ba007d9dbe117d7`, tree
  `88faaf8dede27e13b230ab3d91099f5150956c21`. Add seven explicit
  fixture/runner/SwiftUI sources, exactly one app `@main`. Retain the
  X30 host-isolated source condition flags, not the live City stage Metal
  activation flag. Do not glob sources or include any other test main.
* Resource graph: one original diagnostic icon asset catalog, one explicit
  **folder reference** `Generated` preserving all 32 sealed fixture leaves
  as `Bundle.resourceURL/Generated`, and exactly three individual
  `GeneratedLibraries/{Terrain,Traffic,Street}.metallib` file references
  copied individually at bundle root. No default.metallib or MSL compiler
  source in the app target; compile the three original X30 source MSL
  libraries separately with the actual iPhoneOS SDK before building.
  The fixture-owned generator/validator authenticates the real payloads
  and embedded notices. This project validator also checks their exact
  root resource routing and forbids extra library files.

The icon is a new road/sunset and optical M badge rendered at 1024², opaque
RGB; no external artwork or font used. It is not a checkmark or GPU pass
claim. `make_icon.py` reproduces the reviewed PNG using Pillow 13.0.0 on
the cloud host, and `project.py` pins the resulting SHA-256. A native asset
catalog build still needs the actual Apple tool.

## Verify and build

From this directory, with actual Foundation `plutil` (Apple or Swift
Linux), Python 3 and the exact X30 sources:

```sh
python3 project.py
python3 verify-project-controls.py
# Once the independent fixture/proof/app owners are integrated:
python3 project.py --verify-sources
# After actual canonical Generated staging + three real device metallibs:
python3 project.py --verify-staged
# Apple host only, actual iPhoneOS SDK required:
xcodebuild -project HighwayCityMetalProof.xcodeproj \
  -scheme HighwayCityMetalProof -configuration Debug -sdk iphoneos \
  -destination 'generic/platform=iOS' -derivedDataPath "$derivedData" build
```

`project.py --write` only regenerates the static PBX and shared scheme; no
staging or downloading. Its independent Foundation OpenStep parser must
reproduce every generated object and reference. The structural negative
suite parses twelve actual deliberately modified PBX graphs and rejects
all mismatches. The Linux proof checks actual project syntax/graph,
Info.plist and icon, not Xcode linking, an IPA, GPU output or handset
execution. Apple's build, asset catalog, package and genuine iPhone
offscreen readback remain separate gates.
