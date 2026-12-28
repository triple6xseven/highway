#!/bin/bash
# Exact x13 test with the canonical original Linux x64 input only. Native
# Apple host and actual iPhoneOS SDK are distinct qualification operations.
set -euo pipefail
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
root=$(CDPATH= cd -- "$here/../../../../.." && pwd)
world="$root/native/ios/city-lab/world"
physics="$root/native/ios/core/physics"
[[ $# == 2 && ( "$1" == --host-only || "$1" == --require-apple ) ]] || { echo >&2 "Usage: verify-consumer.sh --host-only|--require-apple BUNDLE"; exit 2; }
mode=$1
bundle=$(CDPATH= cd -- "$2" && pwd)
python3 "$here/reference_bundle.py" verify "$bundle"
# Exact original source list from the unchanged x13 gate, with its own
# Swift test appended only for the host executable (not the iPhone SDK).
sources=(
  "$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift"
  "$world/vehicle-motion/CityVehicleMotion.swift" "$world/vehicle-controls/CityVehicleControls.swift" "$world/vehicle-tyres/CityVehicleTyres.swift"
  "$physics/math/PassReferenceTrig.swift" "$physics/integration/PassMotion.swift" "$physics/integration/PassMotionData.generated.swift"
  "$physics/assists/PassAssists.swift" "$physics/assists/PassAssistData.generated.swift" "$physics/PassDrivetrain.swift" "$physics/StockPassData.generated.swift" "$physics/TickClock.swift"
  "$physics/tires/PassTires.swift" "$physics/tires/StockPassTireData.generated.swift" "$physics/suspension/PassSuspension.swift" "$physics/suspension/PassSuspensionData.generated.swift"
  "$physics/session/GroundedPassSession.swift" "$physics/session/PassSessionData.generated.swift" "$physics/route/CanyonPassRoute.swift" "$physics/route/CanyonRouteData.generated.swift"
  "$physics/rail/CanyonRailContact.swift" "$physics/rail/StockRailData.generated.swift" "$world/vehicle-session/CityVehicleSession.swift"
)
# Fail rather than accidentally drop a source as the test wrapper is edited.
python3 - "$world/vehicle-session/tests/verify-city-vehicle-session.sh" "${sources[@]}" <<'PY'
import re,sys
from pathlib import Path
original=Path(sys.argv[1]).read_text()
here=Path(sys.argv[1]).parent.resolve()
world=here.parent.parent
physics=world.parent.parent/'core/physics'
expected=[str(Path(s.replace('$world',str(world)).replace('$physics',str(physics)).replace('$here',str(here))).resolve())
          for s in re.findall(r'"([^"\n]*\.swift)"',original)]
assert expected[:-1] == sys.argv[2:], 'wrapper altered x13 source compile list'
assert expected[-1] == str(here/'CityVehicleSessionChecks.swift'), 'wrong original host check'
print('NATIVE_CITY_SESSION_SOURCE_LIST_EXACT',len(expected)-1)
PY
if [[ "$mode" == --require-apple ]]; then
  [[ $(uname -s) == Darwin && $(uname -m) == arm64 ]] || { echo >&2 'Actual Apple arm64 runner required'; exit 1; }
  xcodebuild -version
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  [[ -d "$sdk" ]] || { echo >&2 'Actual iPhoneOS SDK unavailable'; exit 1; }
  xcrun --sdk iphoneos --show-sdk-version
  xcrun --sdk iphoneos swiftc --version
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "${sources[@]}"
  echo 'NATIVE_CITY_SESSION_ACTUAL_IPHONEOS_SDK_TYPECHECK_PASS target=arm64-apple-ios16.0 (not binary build or device run)'
else
  echo 'Local host only; no Apple SDK claim'
fi
swiftc --version
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT HUP INT TERM
swiftc -O -module-cache-path "$tmp/modules" -swift-version 5 -parse-as-library "${sources[@]}" "$world/vehicle-session/tests/CityVehicleSessionChecks.swift" -o "$tmp/checks"
"$tmp/checks" "$world/fixtures/HeliosOrbitalTiles.json" "$bundle/oracle.json" | tee "$tmp/host.log"
grep -F '2437 independent native feedback ticks; 5 authentic source boundaries refused twice without body/clock/patch mutation; 235031 original source comparisons' "$tmp/host.log"
grep -F 'Exact actual street-footprint probes 10497: 3850 contacts, 6647 clear, 15 first-contact kinds' "$tmp/host.log"
echo "NATIVE_CITY_SESSION_CANONICAL_CLOSED_LOOP_PASS mode=$mode profile=node24LinuxX64 strict_original_gate=unchanged no_JS_intermediates=true"
