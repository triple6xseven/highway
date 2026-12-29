#!/usr/bin/env bash
# Test only the garage-to-qualification boundary, not a physical drive or live install.
set -euo pipefail
[[ $# == 1 || ( $# == 2 && $2 == --apple-sdk ) ]] || { echo "verify-mechanical.sh EXACT_X44_CHECKOUT [--apple-sdk]" >&2; exit 2; }
x=$(cd "$1" && pwd); here=$(cd "$(dirname "$0")" && pwd); a=$(cd "$here/../.." && pwd)
[[ $(git -C "$x" rev-parse HEAD) == c2400efa5cdf94075fe21b2c36635b503bda8bf2 && -z $(git -C "$x" status --porcelain --untracked-files=normal) ]] || { echo 'unreviewed or modified X44' >&2; exit 2; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
world="$x/native/ios/city-lab/world"; p="$x/native/ios/core/physics"; t="$a/../core/tuning"
src=("$world/CityTileArchive.swift" "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift")
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do src+=("$p/$f.swift"); done
src+=("$t/TuningSelection.swift" "$t/TuningSetup.swift" "$t/TuningStockData.generated.swift"
  "$world/helios-product-tuning-x44/CityMechanicalConfigurationX44.swift" "$a/tuning/NativeGarageTuningStore.swift"
  "$a/tuning/NativeGarageSetupHandoff.swift" "$here/NativeGarageMechanicalBridgeX44.swift")
flags=(-swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
if [[ ${2:-} == --apple-sdk ]]; then
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc "${flags[@]}" -target arm64-apple-ios16.0 -sdk "$sdk" -typecheck "${src[@]}"
  echo 'ASHLEY_X44_MECHANICAL_BRIDGE_IPHONEOS_PASS runtime=false'
else
  cp "$here/MechanicalBridgeChecks.swift.test" "$tmp/Checks.swift"
  link=(); [[ $(uname -s) != Linux ]] || link+=(-use-ld=lld)
  "${SWIFTC:-swiftc}" "${flags[@]}" "${link[@]}" "${src[@]}" "$tmp/Checks.swift" -o "$tmp/check"; "$tmp/check"
fi
