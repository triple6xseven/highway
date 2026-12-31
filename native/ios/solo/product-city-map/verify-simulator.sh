#!/usr/bin/env bash
# Disposable UIKit component probe only; never produce another IPA or release.
set -euo pipefail
out="${1:?output directory}";mkdir -p "$out"
out="$(cd "$out" && pwd)"
lane=native/ios/solo/product-city-map
app="$out/CityMapProbe.app";mkdir "$app"
sdk="$(xcrun --sdk iphonesimulator --show-sdk-path)"
arch="$(uname -m)"
xcrun --sdk iphonesimulator swiftc -target "$arch-apple-ios16.0-simulator" -sdk "$sdk" -parse-as-library -swift-version 5 -module-cache-path "$out/modules"  "$lane/NativeCityMap.swift" "$lane/NativeCityMapSource.generated.swift" "$lane/NativeCityMapOverlay.swift" "$lane/MapSimulatorProbe.swift" -o "$app/CityMapProbe"
python3 - "$app/Info.plist" <<'PY'
import plistlib,sys
with open(sys.argv[1],'wb') as f:plistlib.dump(dict(CFBundleExecutable='CityMapProbe',CFBundleIdentifier='io.github.highway.test.citymap',
    CFBundleName='CityMapProbe',CFBundleVersion='1',CFBundleShortVersionString='1.0',CFBundlePackageType='APPL',
    MinimumOSVersion='16.0',UIDeviceFamily=[1,2],LSRequiresIPhoneOS=True,UISupportedInterfaceOrientations=['UIInterfaceOrientationLandscapeLeft','UIInterfaceOrientationLandscapeRight']),f)
PY
codesign --force --sign - "$app"
udid="$(xcrun simctl list devices available -j | python3 -c 'import json,sys; print(next(x["udid"] for _,v in sorted(json.load(sys.stdin)["devices"].items(),reverse=True) for x in v if x.get("isAvailable") and x["name"].startswith("iPhone")))' )"
trap 'xcrun simctl shutdown "$udid" >/dev/null 2>&1 || true' EXIT
xcrun simctl boot "$udid" 2>/dev/null || true
xcrun simctl bootstatus "$udid" -b
xcrun simctl install "$udid" "$app"
xcrun simctl launch "$udid" io.github.highway.test.citymap
data="$(xcrun simctl get_app_container "$udid" io.github.highway.test.citymap data)"
for attempt in $(seq 1 50);do
  if test -f "$data/Documents/MapProbe/receipt.txt";then break;fi
  sleep 2
done
mkdir -p "$out/evidence"
cp "$data/Documents/MapProbe/"* "$out/evidence/"
cat "$out/evidence/receipt.txt"
grep -Fx 'ASHLEY_CITY_MAP_UIKIT_PASS mapSizes=2 states=4 buttons=3 overlay=true landscapeComponent=true actualUIKit=true physicalDevice=false' "$out/evidence/receipt.txt"
for n in overview compact nearby biomes; do test -s "$out/evidence/$n.png"; done
