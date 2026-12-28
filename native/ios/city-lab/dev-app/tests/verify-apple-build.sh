#!/bin/bash
# Actual SDK product validation only. Never boot, install, sign, publish, or
# substitute a host build. Runtime/input/presentation/device remain separate.
set -euo pipefail
if [[ "$(uname -s)" != Darwin ]]; then echo "Requires macOS, Xcode and Metal toolchain; no SDK verification performed." >&2; exit 69; fi
case "${1:-}" in
  iphoneos) destination='generic/platform=iOS';;
  iphonesimulator) destination='generic/platform=iOS Simulator';;
  *) echo "Usage: $0 iphoneos|iphonesimulator" >&2; exit 64;;
esac
d=$(cd "$(dirname "$0")/.." && pwd)
sdk=$1
xcrun --sdk "$sdk" --show-sdk-version
xcrun --sdk "$sdk" --find metal >/dev/null
python3 "$d/tests/verify-target.py" --assets "$d/Generated/CityPracticeAssets" \
  --advanced-assets "$d/Generated/CityPracticeAdvancedAssetsV1"
derived=$(mktemp -d)
trap 'rm -rf "$derived"' EXIT
xcodebuild -project "$d/HighwayCityDev.xcodeproj" -scheme HighwayCityDev -configuration Debug \
  -sdk "$sdk" -destination "$destination" -derivedDataPath "$derived" CODE_SIGNING_ALLOWED=NO build
app="$derived/Build/Products/Debug-$sdk/HighwayCityDev.app"
python3 "$d/tests/verify-target.py" --built-app "$app"
echo "CITY_DEV_ACTUAL_PRODUCT_PASS $sdk; no runtime, frame parity, handset, release or IPA claim"
