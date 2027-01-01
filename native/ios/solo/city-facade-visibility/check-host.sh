#!/usr/bin/env bash
# Usage: check-host.sh DONOR_IPA AUTHENTICATED_COMPACT_ROUTE
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
python3 -B - "$1" "$tmp" <<'PY'
import zipfile,hashlib,sys
from pathlib import Path
w=Path(sys.argv[2])
wanted=[
('CityPopulationAssetsV1/Buildings/BuildingTiles.native.bin','57bcfc3d861634d92d22080324ab3e38748063cead0b0936b7535b9422174585'),
('CityPopulationAssetsV1/Buildings/buildings.v1.json','a2adb8cf5c6592a2871bae2efbf7ed44f533993c33709362459ebfe52b7644a7'),
('CityAsterionFacadePrior/ExtraFacades.native.bin','7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7'),
('CityAsterionFacadePrior/SupplementReceipt.v1.json','9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226'),
('CityAsterionFacades/AsterionFacades.native.bin','28a3627018205db53aee52ae6a946fc26dcae7f4930d08bf8f7d5e64acd9d166'),
('CityAsterionFacades/AsterionFacadeReceipt.json','1f960c5123837cfc3d4b81702f0ac4e92642c0e5cb4ba0910ab4c5360648e76c')]
with zipfile.ZipFile(sys.argv[1]) as z:
 for n,sha in wanted:
  p='Payload/HighwayNative.app/'+n
  assert z.namelist().count(p)==1 and z.getinfo(p).file_size<5_000_000,p
  b=z.read(p);assert hashlib.sha256(b).hexdigest()==sha,p
  (w/Path(n).name).write_bytes(b)
PY
python3 -B "$here/preflight-radial.py" "$tmp" "$2" "$tmp/proxy-views.json"
cp "$here/HostChecks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 \
  "$here/CityFacadeVisibilityPlan.swift" "$tmp/Checks.swift" -o "$tmp/checks"
"$tmp/checks" "$tmp"
