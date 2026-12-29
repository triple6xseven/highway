#!/usr/bin/env bash
# Independent actual original component qualification. No app or effect activation.
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd);world=$(cd "$q/.."&&pwd);city=$(cd "$world/.."&&pwd);phys="$city/../core/physics"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
node "$q/export.mjs" --check
node "$q/capture-queries.mjs" "$tmp/terrain.json"
node "$q/generate-wall.mjs" "$tmp/wall.json"
node "$q/generate-street.mjs" "$tmp/street.json"
python3 "$world/helios-archive-loader-x36/make-helios-archive-overlay.py" "$tmp/CityTileArchiveX36.swift"
python3 "$q/make-overlays.py" "$tmp"
python3 - "$q" "$world" "$tmp/Checks.swift" <<'PYTHON'
from hashlib import sha256
from pathlib import Path
import sys
q,w,out=map(Path,sys.argv[1:])
def component(name,source,sha,main,anchor):
    raw=(w/source).read_bytes()
    assert sha256(raw).hexdigest()==sha
    s=raw.decode().split(anchor)[0].replace('import Foundation\n','',1).replace('private func require','private static func require',1)
    return 'private enum '+name+' {\n'+s+(q/main).read_text()+'\n}\n'
wall=component('WallParity','vehicle-wall-response/tests/CityGroundedWallResponseChecks.swift','14183961ab3053a9d2a0cfd2513636dbfcde6183150a8d66c8f7efe3254fbc7f','WallMain.swift.txt','@main struct CityGroundedWallResponseChecks')
street=component('StreetParity','vehicle-street-response/tests/CityStreetResponseChecks.swift','56c68f127e9359487aabff4c180b877cba4ada8fc1da696e13ee87c0e41b1b2d','StreetMain.swift.txt','@main struct CityStreetResponseChecks')
out.write_text((q/'GeometryChecks.swift.txt').read_text()+'\n'+wall+street)
PYTHON
src=("$tmp/CityTileArchive.swift" "$tmp/CityGroundedWallResponse.swift" "$tmp/Checks.swift"
 "$world/contact/CityContact.swift" "$world/vehicle-support/CityVehicleSupport.swift" "$world/vehicle-street-response/CityStreetResponse.swift")
for f in math/PassReferenceTrig integration/{PassMotion,PassMotionData.generated} assists/{PassAssists,PassAssistData.generated} PassDrivetrain StockPassData.generated TickClock tires/{PassTires,StockPassTireData.generated} suspension/{PassSuspension,PassSuspensionData.generated} session/{GroundedPassSession,PassSessionData.generated} route/{CanyonPassRoute,CanyonRouteData.generated} rail/{CanyonRailContact,StockRailData.generated}; do
  src+=("$phys/$f.swift")
done
"${SWIFTC:-swiftc}" -Onone -module-cache-path "$tmp/modules" -parse-as-library -swift-version 5 "${src[@]}" -o "$tmp/check"
"$tmp/check" "$q/terrain-helios-14.json" "$world/helios-expansion-data-x36/terrain-helios-13.json" "$tmp/terrain.json" "$world/helios-contact-product-x41/marble132.source.json" "$tmp/wall.json" "$tmp/street.json"
