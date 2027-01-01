#!/usr/bin/env bash
# Existing source graph is READ ONLY. Stage remains unmodified.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
graph=$1; owner=$2; collision=$3; height=$4; prior=$5; fullStore=$6; report=$7
compiler=${SWIFTC:-swiftc}
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
node "$here/Witness.mjs" "$owner" "$temp/witness.json"
# These exact excerpts only avoid pulling unrelated renderer modules into
# the host executable. No contact/footprint or shelter math is mocked.
python3 - "$graph" "$temp" <<'PY'
from pathlib import Path
import sys
g,t=map(Path,sys.argv[1:])
s=(g/'CityFacadeDynamic.swift').read_text()
error=s[s.index('enum CityFacadeDynamicError'):s.index('struct CityFacadeMatrix')]
shade=s[s.index('    struct Shade {'):s.index('    struct Tag:')]
(t/'HostFacade.swift').write_text(error+'enum CityFacadeDynamic {\n'+shade+'}\n')
s=(g/'CityStreetResponse.swift').read_text()
i=s.index('private enum CityStreetFootprint');j=s.index('/// Immutable kernel',i)
(t/'HostStreet.swift').write_text('import Foundation\n'+s[i:j].replace('private enum CityStreetFootprint','enum CityStreetFootprint',1))
PY
src=("$graph/CityTileArchive.swift" "$graph/CityContact.swift" "$graph/CityShelterLedger.swift" "$temp/HostFacade.swift" "$graph/CityFullHeightStore.swift" "$fullStore" "$here/CityCollisionSourceProjection.swift")
"$compiler" -O "${src[@]}" "$graph/CityFullGroundSampler.swift" "$here/ProjectionChecks.swift" -o "$temp/check"
"$temp/check" "$collision" "$height" "$prior" "$temp/witness.json" "$report"
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$temp/pin"
git -C "$owner" archive "$pin" src | tar -xf - -C "$temp/pin"
printf '{"type":"module"}\n' >"$temp/pin/package.json"
node "$here/StreetWitness.mjs" "$temp/pin" "$temp/street.json"
"$compiler" -Onone "${src[@]}" "$temp/HostStreet.swift" "$here/StreetChecks.swift" -o "$temp/street"
"$temp/street" "$collision" "$temp/street.json"
