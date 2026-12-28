#!/usr/bin/env bash
# Build the explicitly flagged restricted practice candidate. Never alter the Capacitor app or sign
# with the owner's credentials. Only the explicit output directory is used.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:?pass an output directory}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
python3 "$root/tools/generate_project.py" --check --restricted-practice
xcodebuild -version
xcodebuild -project "$root/HighwayNativePractice.xcodeproj" -target HighwayNative \
  -configuration Release -sdk iphoneos ARCHS=arm64 ONLY_ACTIVE_ARCH=NO \
  CODE_SIGNING_ALLOWED=NO CONFIGURATION_BUILD_DIR="$out/device" build
app="$out/device/HighwayNative.app"
test -f "$app/HighwayNative"
test -f "$app/default.metallib"
test -f "$app/Slice.json"
test -f "$app/Kaido.json"
cmp "$root/core/Fixtures/Slice.json" "$app/Slice.json"
cmp "$root/renderer/assets/Kaido.json" "$app/Kaido.json"
cmp "$root/core/Fixtures/ZxcSlice.json" "$app/ZxcSlice.json"
cmp "$root/renderer/assets/ZxcMobile.json" "$app/ZxcMobile.json"
cmp "$root/renderer/assets/materials/ZxcMobile.materials.json" "$app/ZxcMobile.materials.json"
cmp "$root/renderer/scenery/CanyonScenery.json" "$app/CanyonScenery.json"
cmp "$root/renderer/scenery/CanyonScenery.bin" "$app/CanyonScenery.bin"
cmp "$root/renderer/scenery/full/CanyonFullScenery.json" "$app/CanyonFullScenery.json"
cmp "$root/renderer/scenery/full/CanyonFullScenery.bin" "$app/CanyonFullScenery.bin"

# Validate the actual executable before calling it a device app.
test "$(lipo -archs "$app/HighwayNative")" = arm64
/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist" | grep -Fx io.github.triple6xseven.highway.nativeprototype
mkdir -p "$out/ipa/Payload"
ditto "$app" "$out/ipa/Payload/HighwayNative.app"
(cd "$out/ipa" && ditto -c -k --keepParent Payload "$out/Highway-Native-Practice-unsigned.ipa")
python3 - "$out/Highway-Native-Practice-unsigned.ipa" <<'PYZIP'
import plistlib, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    names = set(z.namelist())
    root = "Payload/HighwayNative.app/"
    for name in ("HighwayNative", "Info.plist", "default.metallib", "Slice.json", "Kaido.json", "ZxcSlice.json", "ZxcMobile.json", "ZxcMobile.materials.json", "CanyonScenery.json", "CanyonScenery.bin", "CanyonFullScenery.json", "CanyonFullScenery.bin"):
        assert root + name in names, name
    assert not any(n.endswith(".html") or "capacitor" in n.lower() for n in names)
    p = plistlib.loads(z.read(root + "Info.plist"))
    assert p["CFBundleIdentifier"] == "io.github.triple6xseven.highway.nativeprototype"
    assert p["MinimumOSVersion"] == "16.0"
    assert p["UISupportedInterfaceOrientations"] == ["UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"]
    print("Restricted practice IPA structure, platform, full resources and landscape verified")
PYZIP
(cd "$out" && shasum -a 256 Highway-Native-Practice-unsigned.ipa > SHA256.txt)
git -C "$root" rev-parse HEAD > "$out/source-revision.txt"
