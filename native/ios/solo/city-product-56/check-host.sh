#!/usr/bin/env bash
# Exact selected product loader+archive+map; no fabricated display/input grant.
# check-host.sh GRAPH BUNDLE_RESOURCE_ROOT
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
g="$1";root="$2"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
python3 -B - "$g" "$tmp" <<'PY'
from pathlib import Path
import sys
g,d=map(Path,sys.argv[1:])
s=(g/'CityHeliosProductBindingX44.swift').read_text()
a=s.index('enum CityExpandedWorldDomain:');b=s.index('/// One private X41 owner',a)
(d/'ProductLoader.swift').write_text('import Foundation\n'+s[a:b])
s=(g/'CityPracticeStage.swift').read_text()
a=s.index('struct CityHeliosProductAssets {');b=s.index('/// The actual existing input reducer',a)
(d/'ProductAssets.swift').write_text('import Foundation\n'+s[a:b])
PY
cp "$here/HostProductChecks.swift.txt" "$tmp/Checks.swift"
src=("$g/CityTileArchive.swift" "$g/CityFullHeightStore.swift" "$g/CityTrafficOnlyTerrain.swift" "$g/NativeCityMap.swift" "$g/NativeCityMapSource.generated.swift" "$tmp"/*.swift)
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 -DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION "${src[@]}" -o "$tmp/selected"
"$tmp/selected" "$root"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 -DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE "${src[@]}" -o "$tmp/prior"
"$tmp/prior" "$root"
