#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);g="$1";root="$2";d=$(mktemp -d);trap 'rm -rf "$d"' EXIT
cp "$here/flag-test/FlagCheck.swift" "$d/"
python3 - "$g" "$d" <<'PY'
from pathlib import Path
import sys
g,d=map(Path,sys.argv[1:]);s=(g/'CityHeliosProductBindingX44.swift').read_text();a=s.index('enum CityExpandedWorldDomain:');b=s.index('/// One private X41 owner',a);(d/'ProductLoader.swift').write_text('import Foundation\n'+s[a:b]);s=(g/'CityPracticeStage.swift').read_text();a=s.index('struct CityHeliosProductAssets {');b=s.index('/// The actual existing input reducer',a);(d/'ProductAssets.swift').write_text('import Foundation\n'+s[a:b])
PY
SW="${SWIFTC:-swiftc}";src=("$g/CityTileArchive.swift" "$g/CityFullHeightStore.swift" "$g/CityTrafficOnlyTerrain.swift" "$d"/*.swift)
"$SW" -O -whole-module-optimization -parse-as-library -swift-version 5 -DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE "${src[@]}" -o "$d/prior"
"$d/prior" "$root"
"$SW" -O -whole-module-optimization -parse-as-library -swift-version 5 -DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE -DHIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION "${src[@]}" -o "$d/missing41"
"$d/missing41" "$root"
