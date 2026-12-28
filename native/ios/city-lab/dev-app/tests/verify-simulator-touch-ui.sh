#!/bin/bash
# Separate developer-only actual Simulator native input/lifecycle smoke.
# No presentation/readback/physical handset/release claim, no boot/retry.
set -euo pipefail
if [[ "$(uname -s)" != Darwin ]]; then echo "Requires real Xcode/Simulator runtime; unavailable, no smoke test performed." >&2; exit 69; fi
if [[ $# != 2 ]]; then echo "Usage: $0 booted-iPhone-Simulator-UDID new-absolute.xcresult" >&2; exit 64; fi
[[ "$1" =~ ^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$ ]]
[[ "$2" = /*.xcresult && ! -e "$2" ]]
d=$(cd "$(dirname "$0")/.." && pwd)
xcrun --sdk iphonesimulator --show-sdk-version
# This exact source/SDK-shape gate explicitly proves the Simulator branch
# has no callback admission; it is not actual GPU execution or presentation.
python3 "$d/tests/verify-presentation-sdk-contract.py"
python3 "$d/tests/verify-target.py" --assets "$d/Generated/CityPracticeAssets" \
  --advanced-assets "$d/Generated/CityPracticeAdvancedAssetsV1"
derived=$(mktemp -d)
trap 'rm -rf "$derived"' EXIT
# The enclosing CI owner must provide a genuinely booted synthetic iPhone.
# Do not create/boot/shutdown/erase another device or select an alternate UDID.
xcrun simctl list devices available -j > "$derived/devices.json"
python3 - "$derived/devices.json" "$1" <<'PYDEVICE'
import json,re,sys
with open(sys.argv[1]) as f: devices=json.load(f)["devices"]
assert isinstance(devices,dict),"No real available Simulator device list"
matches=[]
for runtime,rows in devices.items():
    if not re.fullmatch(r"com\.apple\.CoreSimulator\.SimRuntime\.iOS-\d+(?:-\d+){0,2}",runtime): continue
    for row in rows:
        if row.get("udid")==sys.argv[2]: matches.append((runtime,row))
assert len(matches)==1,"Exact selected iPhone Simulator identity missing/ambiguous"
runtime,row=matches[0]
assert row.get("isAvailable") is True and row.get("state")=="Booted" and row.get("name","").startswith("iPhone"),"Not an actual available booted iPhone Simulator"
print("CITY_DEV_SIMULATOR_TOUCH_DESTINATION_VERIFIED",runtime,row["udid"])
PYDEVICE
xcodebuild -project "$d/HighwayCityDev.xcodeproj" -scheme HighwayCityDevUITests -configuration Release \
  -destination "platform=iOS Simulator,id=$1" -sdk iphonesimulator -derivedDataPath "$derived/build" \
  -resultBundlePath "$2" -parallel-testing-enabled NO -maximum-concurrent-test-simulator-destinations 1 -test-iterations 1 \
  -only-testing:HighwayCityDevUITests/HighwayCityDevUITests/testSimulatorLaunchAndNativeTouchWithoutDisplayClaim \
  CODE_SIGNING_ALLOWED=NO test
# Exactly one real selected passing test, no skip or expected failure.
xcrun xcresulttool get test-results summary --path "$2" > "$derived/summary.json"
python3 - "$derived/summary.json" <<'PYRESULT'
import json,sys
with open(sys.argv[1]) as f: m=json.load(f)
for key,wanted in {"totalTestCount":1,"passedTests":1,"failedTests":0,"skippedTests":0}.items():
    if type(m.get(key)) is not int or m[key]!=wanted:
        raise SystemExit("Unqualified actual Simulator touch result: "+key+"="+repr(m.get(key)))
if m.get("expectedFailures",0):
    raise SystemExit("Unqualified runtime expected failure")
print("CITY_DEV_SIMULATOR_TOUCH_UI_PASS 1 actual test, 0 skips; native launch/touch/focus/command terminal qualified; presentation observation UNAVAILABLE, no display/pixel/handset/release claim")
PYRESULT
