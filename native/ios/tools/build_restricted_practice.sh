#!/usr/bin/env bash
# Build the explicitly flagged restricted practice candidate. Never alter the Capacitor app or sign
# with the owner's credentials. Only the explicit output directory is used.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:?pass an output directory}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
source="$(git -C "$root" rev-parse HEAD)"
[[ "$source" =~ ^[0-9a-f]{40}$ ]]
git -C "$root" diff --quiet HEAD --
python3 "$root/tools/generate_project.py" --check --restricted-practice
xcodebuild -version
xcodebuild -project "$root/HighwayNativePractice.xcodeproj" -target HighwayNative \
  -configuration Release -sdk iphoneos ARCHS=arm64 ONLY_ACTIVE_ARCH=NO \
  CODE_SIGNING_ALLOWED=NO CONFIGURATION_BUILD_DIR="$out/device" build
app="$out/device/HighwayNative.app"
test -f "$app/HighwayNative"
python3 "$root/tools/verify_native_icon_bundle.py" "$app"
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
cmp "$root/core/physics/math/V8-LICENSE.txt" "$app/V8-LICENSE.txt"

# Validate the actual executable before calling it a device app.
test "$(lipo -archs "$app/HighwayNative")" = arm64
/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist" | grep -Fx io.github.triple6xseven.highway.nativeprototype
# Never merge stale contents into an apparently fresh stamped archive.
# CI always supplies a new output directory; ask local invocations to do likewise.
for artifact in "$out/ipa" "$out/Highway-Native-Practice-unsigned.ipa"; do
  if [[ -e "$artifact" || -L "$artifact" ]]; then
    echo "Refusing to reuse prior staging output: $artifact" >&2
    exit 1
  fi
done
mkdir -p "$out/ipa/Payload"
ditto "$app" "$out/ipa/Payload/HighwayNative.app"
# Stamp the staged unsigned bundle only, never modify the original built product.
# A stale or dirty source cannot acquire another build's provenance.
test "$(git -C "$root" rev-parse HEAD)" = "$source"
git -C "$root" diff --quiet HEAD --
python3 "$root/tools/stamp_native_source.py" "$out/ipa/Payload/HighwayNative.app/Info.plist" "$source"
(cd "$out/ipa" && ditto -c -k --keepParent Payload "$out/Highway-Native-Practice-unsigned.ipa")
python3 - "$out/Highway-Native-Practice-unsigned.ipa" "$source" "$root/core/physics/math/V8-LICENSE.txt" <<'PYZIP'
import pathlib, plistlib, sys, zipfile
with zipfile.ZipFile(sys.argv[1]) as z:
    names = set(z.namelist())
    root = "Payload/HighwayNative.app/"
    for name in ("HighwayNative", "Info.plist", "Assets.car", "default.metallib", "Slice.json", "Kaido.json", "ZxcSlice.json", "ZxcMobile.json", "ZxcMobile.materials.json", "CanyonScenery.json", "CanyonScenery.bin", "CanyonFullScenery.json", "CanyonFullScenery.bin", "V8-LICENSE.txt"):
        assert root + name in names, name
    assert z.read(root + "V8-LICENSE.txt") == pathlib.Path(sys.argv[3]).read_bytes()
    assert not any(n.endswith(".html") or "capacitor" in n.lower() for n in names)
    p = plistlib.loads(z.read(root + "Info.plist"))
    assert p["CFBundleIdentifier"] == "io.github.triple6xseven.highway.nativeprototype"
    assert p["HighwayNativeSourceRevision"] == sys.argv[2]
    assert p["CFBundleIcons"]["CFBundlePrimaryIcon"]["CFBundleIconName"] == "AppIcon"
    assert z.getinfo(root + "Assets.car").file_size > 64
    assert p["MinimumOSVersion"] == "16.0"
    assert p["UISupportedInterfaceOrientations"] == ["UIInterfaceOrientationLandscapeLeft", "UIInterfaceOrientationLandscapeRight"]
    print("Restricted practice IPA structure, platform, full resources and landscape verified")
PYZIP
(cd "$out" && shasum -a 256 Highway-Native-Practice-unsigned.ipa > SHA256.txt)
printf '%s\n' "$source" > "$out/source-revision.txt"
