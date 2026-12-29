#!/usr/bin/env bash
# Existing source-locked traffic render authority + actual session and
# original data. Host CPU, or real Apple SDK typecheck, never an SDK shim.
set -euo pipefail
[[ $# == 1 || $# == 2 ]] || { echo 'verify.sh EXACT_X42_ORACLE [apple-sdk|apple-gpu]' >&2;exit 2; }
q="$(cd "$(dirname "$0")"&&pwd)"; city="$(cd "$q/../.."&&pwd)"; world="$city/world";frame="$city/frame";phys="$city/../core/physics"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 - "$1" "$tmp" <<'PY_SEAL'
from pathlib import Path
from hashlib import sha256
import sys
raw=Path(sys.argv[1]).read_bytes()
assert sha256(raw).hexdigest()=="a21eeb6021133744383a21280198fd72e1bad912f61233ef6abfe8a7f1a26bea"
(Path(sys.argv[2])/"oracle.json").write_bytes(raw)
PY_SEAL
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$city/app/helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$city/app/helios-driving-replay-x36/make-overlays.py" "$tmp"
python3 "$city/app/helios-angular-oracle-x37/make-relaxation-overlay.py" "$tmp/CityVehicleTyres.swift"
python3 "$frame/helios-product-traffic-x41/make-session-probe.py" "$tmp/CityVehicleSession.swift"
python3 "$frame/helios-product-traffic-x41/make-traffic-overlay.py" "$tmp/CityTrafficFullContextAuthority.swift"
tar -xzf "$city/package/advanced-preview-x33/Highway-X33-PreviewAssets.tar.gz" -C "$tmp"
oldAssets="$tmp/CityPracticeAdvancedAssetsV1"; context="$tmp/CityComposedVisualAssetsV1"
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift"
 "$tmp/CityVehicleTyres.swift" "$city/app/helios-angular-oracle-x37/Node24RelaxationExp.swift"
 "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$world/helios-admission-x36/CityHeliosAdmission.swift")
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-support/CityVehicleSupport vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do src+=("$world/$f.swift"); done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do src+=("$phys/$f.swift"); done
terrain="$frame/terrain"
traffic="$world/vehicle-traffic-composed-metal"
src+=("$terrain/visual-context-selection/CityTerrainVisualSelection.swift" "$terrain/visual-context-resource/CityTerrainVisualResource.swift" "$terrain/CityTerrainPack.swift"
 "$terrain/metal/CityStockTerrainContract.swift" "$terrain/visual-context-draw/CityTerrainContextDrawPlan.swift"
 "$world/vehicle-traffic-visual-qualification/CityTrafficVisualAuthority.swift" "$world/vehicle-traffic-mesh-qualification/CityTrafficMeshArchive.swift"
 "$world/vehicle-traffic-material-metal/CityTrafficMaterial.swift" "$tmp/CityTrafficFullContextAuthority.swift" "$traffic/CityTrafficComposedPlan.swift")
src+=("$q/CityTrafficDebrisX42.swift")
compiler="${SWIFTC:-swiftc}"; flags=(-Onone -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
args=("$tmp/oracle.json" "$q/Debris.native.bin" "$oldAssets/traffic-registry.json" "$oldAssets/terrain-west.json" "$world/traffic-only-terrain-x36/traffic-only-elevation.bin")
mode=${2:-host}
if [[ "$mode" == apple-sdk || "$mode" == apple-gpu ]];then
 [[ "$(uname -s)" == Darwin ]] || { echo 'Actual Apple SDK/GPU required';exit 2; }
 sdkName=iphoneos;[[ "$mode" == apple-gpu ]] && sdkName=macosx
 sdk="$(xcrun --sdk "$sdkName" --show-sdk-path)"
 [[ $(shasum -a 256 "$q/TrafficDebris.metal"|cut -d' ' -f1) == 3d5dbe68a5eb8f22c57c16e2b467d893c6a52ea1fda3c49f3a0d4ef6ef52cf24 ]]
 xcrun --sdk "$sdkName" metal -fno-fast-math -c "$q/TrafficDebris.metal" -o "$tmp/debris.air"
 xcrun --sdk "$sdkName" metallib "$tmp/debris.air" -o "$tmp/debris.metallib"
 metal=("$q/CityTrafficDebrisMetalX42.swift" "$q/AppleDebrisChecks.swift")
 if [[ "$mode" == apple-sdk ]];then
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -target arm64-apple-ios18.0 -sdk "$sdk" -typecheck "${src[@]}" "${metal[@]}"
  echo 'X42_DEBRIS actual iPhoneOS SDK + MSL compile';exit 0
 fi
 [[ $(shasum -a 256 "$q/OriginalDebrisRaster.v1.json"|cut -d' ' -f1) == b87ec87a40d28819b801f3ec97a16627c109e82949a04811d3bbfd60ca6560cd ]]
 [[ $(shasum -a 256 "$q/OriginalDebrisRaster.v1.rgba.gz"|cut -d' ' -f1) == b09631721199dea327c67a480b506e7a4d5b028382eb61e859fc683c5c68aefa ]]
 gzip -dc "$q/OriginalDebrisRaster.v1.rgba.gz" > "$tmp/reference.rgba"
 xcrun --sdk macosx swiftc "${flags[@]}" -sdk "$sdk" -D X42_APPLE_DEBRIS_GPU "${src[@]}" "${metal[@]}" "$q/DebrisChecks.swift" -o "$tmp/apple"
 "$tmp/apple" "${args[@]}" "$tmp/debris.metallib" "$q/OriginalDebrisRaster.v1.json" "$tmp/reference.rgba"
elif [[ "$mode" == host ]];then
 "$compiler" "${flags[@]}" "${src[@]}" "$q/DebrisChecks.swift" -o "$tmp/host"
 "$tmp/host" "${args[@]}"
 if [[ ${X42_DEBRIS_MUTANT:-0} == 1 ]];then
   # Delaying the visual expiry to the physical ledger lifetime is a
   # plausible regression. Compile it and require the precise real red.
   python3 - "$q/CityTrafficDebrisX42.swift" "$tmp/late.swift" <<'PY_MUTANT'
from pathlib import Path
import sys
s=Path(sys.argv[1]).read_text();a='if age<0 || age>1.25{continue}'
assert s.count(a)==1
Path(sys.argv[2]).write_text(s.replace(a,'if age<0 || age>1.30{continue}'))
PY_MUTANT
   mutant=("${src[@]:0:${#src[@]}-1}" "$tmp/late.swift")
   "$compiler" "${flags[@]}" "${mutant[@]}" "$q/DebrisChecks.swift" -o "$tmp/mutant"
   if "$tmp/mutant" "${args[@]}" >"$tmp/mutant.log" 2>&1;then echo 'late debris mutant unexpectedly passed' >&2;exit 1;fi
   grep -F 'actual truck209/436 original debris count' "$tmp/mutant.log"
   echo 'X42_DEBRIS compiled late-lifetime mutant rejected'
 fi
else
 echo 'unknown qualification mode' >&2;exit 2
fi
