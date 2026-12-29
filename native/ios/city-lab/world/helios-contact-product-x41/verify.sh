#!/usr/bin/env bash
# Host-only: original trace plus real, unchanged bounded native owner.
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd);world=$(cd "$q/.."&&pwd);city=$(cd "$world/.."&&pwd);phys="$city/../core/physics"
x36="$city/app/helios-driving-replay-x36";angular="$city/app/helios-angular-oracle-x37"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
node "$q/capture-route.mjs" "$tmp/oracle.json" "$tmp/queries.json"
node "$q/capture-contact.mjs" --check
node "$world/vehicle-traffic-qualification/tests/generate-traffic-oracle.mjs" "$tmp/registry.json" "$tmp/components.json"
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchive.swift"
python3 "$world/helios-traffic-expansion-x36/make-response-probe.py" "$tmp/CityTrafficResponse.swift"
python3 "$city/app/helios-session-contract-x36/make-checkpoint-overlay.py" "$tmp/CityCheckpoint.swift"
python3 "$x36/make-overlays.py" "$tmp"
python3 "$angular/make-relaxation-overlay.py" "$tmp/CityVehicleTyres.swift"
python3 "$q/make-load-observer.py" "$tmp/CityVehicleSupport.swift"
python3 - "$world/vehicle-session/tests/CityVehicleSessionChecks.swift" "$q/OuterChecks.swift.txt" "$tmp/OuterChecks.swift" <<'PYTHON'
from hashlib import sha256
from pathlib import Path
import sys
a,b,c=map(Path,sys.argv[1:])
raw=a.read_bytes()
assert sha256(raw).hexdigest()=="f1afbbf10006d9f12a23004437c090a422e3268d566192f9702a5fd52912dc84"
prefix=raw.decode().split('@main struct CityVehicleSessionChecks')[0]
Path(c).write_text(prefix+b.read_text())
PYTHON
src=("$tmp/CityTileArchive.swift" "$tmp/CityTrafficResponse.swift" "$tmp/CityCheckpoint.swift" "$tmp/CityGreenStart.swift" "$tmp/CityVehicleSession.swift" "$tmp/OuterChecks.swift"
 "$world/traffic-only-terrain-x36/CityTrafficOnlyTerrain.swift" "$world/helios-admission-x36/CityHeliosAdmission.swift" "$world/helios-contact-halo-x38/CityHeliosContactHalo.swift"
 "$tmp/CityVehicleTyres.swift" "$tmp/CityVehicleSupport.swift" "$angular/Node24RelaxationExp.swift")
for f in contact/CityContact vehicle-traffic-qualification/CityTrafficRegistry vehicle-recover-transition/CityRecoverTransition vehicle-motion/CityVehicleMotion vehicle-controls/CityVehicleControls vehicle-wall-response/CityGroundedWallResponse vehicle-street-response/CityStreetResponse; do
  src+=("$world/$f.swift")
done
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do
  src+=("$phys/$f.swift")
done
"${SWIFTC:-swiftc}" -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 "${src[@]}" -o "$tmp/replay"
"$tmp/replay" "$world/helios-expansion-data-x36/terrain-helios-13.json" "$tmp/oracle.json" "$tmp/registry.json" "$world/traffic-only-terrain-x36/traffic-only-elevation.bin" "$tmp/queries.json" "$world/helios-contact-halo-x38/halo.bin" "$q/marble132.source.json"
