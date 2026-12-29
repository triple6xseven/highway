#!/usr/bin/env bash
# Existing source-locked traffic render authority + actual session and
# original data. Host CPU, or real Apple SDK typecheck, never an SDK shim.
set -euo pipefail
[[ $# == 2 || $# == 3 ]] || { echo 'verify.sh X38_ORACLE X41_TRAFFIC_ORACLE [apple-sdk|apple-gpu]' >&2;exit 2; }
q="$(cd "$(dirname "$0")"&&pwd)"; city="$(cd "$q/../.."&&pwd)"; world="$city/world";frame="$city/frame";phys="$city/../core/physics"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 - "$1" "$2" "$tmp" <<'PY'
from pathlib import Path
from hashlib import sha256
import sys
for p,name,want in [(sys.argv[1],'route','3a53dcd1daf1d713534bc53e7b0eb28459bb7ae9b89bb97093480ec74fbae957'),
                    (sys.argv[2],'traffic','dbc5ea2835d8706be9d09f1b8f1960428ad120acf3d41e6f236b837b65c022cd')]:
    raw=Path(p).read_bytes();assert sha256(raw).hexdigest()==want, 'X41 source fixture seal'
    (Path(sys.argv[3])/(name+'.json')).write_bytes(raw)
PY
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$city/app/helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$city/app/helios-driving-replay-x36/make-overlays.py" "$tmp"
python3 "$city/app/helios-angular-oracle-x37/make-relaxation-overlay.py" "$tmp/CityVehicleTyres.swift"
python3 "$q/make-session-probe.py" "$tmp/CityVehicleSession.swift"
python3 "$q/make-traffic-overlay.py" "$tmp/CityTrafficFullContextAuthority.swift"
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
if [[ ${3:-} == apple-sdk || ${3:-} == apple-gpu ]];then
 [[ "$(uname -s)" == Darwin ]] || { echo 'Apple SDK actually required';exit 2; }
 sdkName=iphoneos;[[ ${3:-} == apple-gpu ]] && sdkName=macosx
 sdk="$(xcrun --sdk "$sdkName" --show-sdk-path)"
 node "$traffic/make-composed-traffic-shader.mjs" "$tmp/TrafficComposed.metal"
 [[ $(shasum -a 256 "$tmp/TrafficComposed.metal"|cut -d' ' -f1) == 1c508ca9913bf63c6043780e229d6eab0f9ccd67434e535ec7c02bdfea699c76 ]]
 xcrun --sdk "$sdkName" metal -fno-fast-math -c "$tmp/TrafficComposed.metal" -o "$tmp/TrafficComposed.air"
 xcrun --sdk "$sdkName" metallib "$tmp/TrafficComposed.air" -o "$tmp/TrafficComposed.metallib"
 if [[ "$sdkName" == iphoneos ]];then
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -target arm64-apple-ios18.0 -sdk "$sdk" -typecheck "${src[@]}" "$traffic/CityTrafficComposedMetal.swift" "$q/AppleTrafficRasterChecks.swift"
  echo 'X41_TRAFFIC actual iPhoneOS SDK + MSL compile';exit 0
 fi
fi
compiler="${SWIFTC:-swiftc}"; flags=(-Onone -j4 -swift-version 5 -parse-as-library -module-cache-path "$tmp/modules")
args=("$tmp/traffic.json" "$oldAssets/traffic-registry.json" "$oldAssets/terrain-west.json" "$world/helios-expansion-data-x36/terrain-helios-13.json"
 "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" "$context/MovingTraffic/moving-mesh.bin" "$context/CityTerrainVisualContextV1" "$context/CityPracticeAssets")
if [[ ${3:-} == apple-gpu ]];then
 [[ $(shasum -a 256 "$q/OriginalTrafficRaster.v1.json"|cut -d' ' -f1) == e3d482ab441dc3d1ba48689e467d0ecbe7996ba6d1ee336ae6d5cdeb0496b5cc ]]
 [[ $(shasum -a 256 "$q/OriginalTrafficRaster.v1.rgba.gz"|cut -d' ' -f1) == 5055976ceec43b3127e35c44f5dbcfe63342dafbfb1a9700cf18eacf0656d354 ]]
 gzip -dc "$q/OriginalTrafficRaster.v1.rgba.gz" > "$tmp/reference.rgba"
 xcrun --sdk macosx swiftc "${flags[@]}" -sdk "$sdk" -D X41_APPLE_TRAFFIC_GPU "${src[@]}" "$traffic/CityTrafficComposedMetal.swift" "$q/AppleTrafficRasterChecks.swift" "$q/TrafficChecks.swift" -o "$tmp/apple"
 "$tmp/apple" "${args[@]}" "$tmp/TrafficComposed.metallib" "$q/OriginalTrafficRaster.v1.json" "$tmp/reference.rgba"
else
 "$compiler" "${flags[@]}" "${src[@]}" "$q/TrafficChecks.swift" -o "$tmp/host"
 "$tmp/host" "${args[@]}"
fi
