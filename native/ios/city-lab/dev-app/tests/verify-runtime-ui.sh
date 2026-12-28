#!/bin/bash
# Actual installed application + XCTest on an explicit iPhone simulator.
# Never claims a host model or completion callback is a displayed drawable.
set -euo pipefail
if [[ "$(uname -s)" != Darwin ]]; then echo "Requires real Xcode/Simulator runtime; unavailable, no smoke test performed." >&2; exit 69; fi
if [[ $# != 2 ]]; then echo "Usage: $0 iPhone-Simulator-UDID new-absolute.xcresult" >&2; exit 64; fi
[[ "$2" = /*.xcresult && ! -e "$2" ]]
d=$(cd "$(dirname "$0")/.." && pwd)
xcrun --sdk iphonesimulator --show-sdk-version
python3 "$d/tests/verify-target.py" --assets "$d/Generated/CityPracticeAssets" \
  --advanced-assets "$d/Generated/CityPracticeAdvancedAssetsV1"
derived=$(mktemp -d)
trap 'rm -rf "$derived"' EXIT
xcodebuild -project "$d/HighwayCityDev.xcodeproj" -scheme HighwayCityDevUITests -configuration Debug \
  -destination "platform=iOS Simulator,id=$1" -sdk iphonesimulator -derivedDataPath "$derived" \
  -resultBundlePath "$2" -parallel-testing-enabled NO -test-iterations 1 \
  -only-testing:HighwayCityDevUITests/HighwayCityDevUITests/testColdPresentationTouchesAndLifecycle \
  CODE_SIGNING_ALLOWED=NO test
# Modern actual xcresulttool result schema; an unsupported tool/result
# also remains unqualified. xcodebuild exit zero alone is insufficient.
xcrun xcresulttool get test-results summary --path "$2" > "$derived/summary.json"
python3 - "$derived/summary.json" <<'PYRESULT'
import json,sys
m=json.load(open(sys.argv[1]))
for key,wanted in {"totalTestCount":1,"passedTests":1,"failedTests":0,"skippedTests":0}.items():
    if type(m.get(key)) is not int or m[key]!=wanted:
        raise SystemExit("Unqualified runtime result: "+key+"="+repr(m.get(key)))
if m.get("expectedFailures",0):
    raise SystemExit("Unqualified runtime expected failure")
print("CITY_DEV_RUNTIME_XCTEST_PASS 1 actual test, 0 skips; inspect xcresult ordinal JSON attachments; GPU pixel gate remains independent")
PYRESULT
