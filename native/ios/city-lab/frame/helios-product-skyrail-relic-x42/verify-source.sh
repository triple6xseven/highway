#!/usr/bin/env bash
# Independent native CPU comparison with exact original X41 source camera rows.
set -euo pipefail
q=$(cd "$(dirname "$0")"&&pwd);city=$(cd "$q/../.."&&pwd);world="$city/world";physics="$city/../core/physics"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT;ulimit -c 0 || true
python3 - "$q" "$tmp/source.json" <<'PY'
from pathlib import Path
from hashlib import sha256
import gzip,json,sys
q=Path(sys.argv[1]);out=Path(sys.argv[2])
raw=gzip.decompress((q/'SourceInstances.v1.json.gz').read_bytes())
assert sha256(raw).hexdigest()=='403b4ca1dd58f8cfd98d7737e473201c95d5abbadf9962380169e87722109e45'
a=(q/'AssetPack.v1.json').read_bytes()
assert sha256(a).hexdigest()=='8bf8d5d95443f509e657b69e3e29808e7b5a78bd062ba394a8ab8c9a96e01de3'
m=json.loads(a)
for fname,metal,key in [('SkyRailVertex.glsl','rail','vertexSHA'),('SkyRailFragment.glsl','rail','fragmentSHA'),('RelicVertex.glsl','relic','vertexSHA'),('RelicFragment.glsl','relic','fragmentSHA')]:
    assert sha256(gzip.decompress((q/(fname+'.gz')).read_bytes())).hexdigest()==m['shaders'][metal][key],fname
out.write_bytes(raw)
controls=gzip.decompress((q/'ControlSelection.v1.json.gz').read_bytes())
assert sha256(controls).hexdigest()=='86c97c7e9f0adf9eaf06de2bb3bdac55228d2b773797a6008797ee4e47ef9451'
(out.parent/'controls.json').write_bytes(controls)
PY
"${SWIFTC:-swiftc}" -Onone -D X42_SKYRAIL_STANDALONE_TEST -module-cache-path "$tmp/modules" -parse-as-library \
 "$world/CityTileArchive.swift" "$physics/math/PassReferenceTrig.swift" "$q/CityHeliosRailRelic.swift" "$q/SkyRailSourceChecks.swift" -o "$tmp/check"
"$tmp/check" "$q/AssetPack.v1.json" "$tmp/source.json" "$tmp/controls.json"
