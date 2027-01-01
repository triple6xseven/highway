#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);g="$1";root="$2";d=$(mktemp -d "${TMPDIR:-/tmp}/wave48-flags.XXXXXX");trap 'rm -rf "$d"' EXIT
cp "$here/FlagCheck.swift" "$d/"
python3 - "$g" "$d" <<'PY'
from pathlib import Path
import sys
g,d=map(Path,sys.argv[1:]);s=(g/'CityHeliosProductBindingX44.swift').read_text();a=s.index('enum CityExpandedWorldDomain:');b=s.index('/// One private X41 owner',a);(d/'ProductLoader.swift').write_text('import Foundation\n'+s[a:b]);s=(g/'CityPracticeStage.swift').read_text();a=s.index('struct CityHeliosProductAssets {');b=s.index('/// The actual existing input reducer',a);(d/'ProductAssets.swift').write_text('import Foundation\n'+s[a:b])
PY
SW="${SWIFTC:-swiftc}";src=("$g/CityTileArchive.swift" "$g/CityFullHeightStore.swift" "$g/CityTrafficOnlyTerrain.swift" "$d"/*.swift)
a=-DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE;b=-DHIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE;c=-DHIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE;n=-DHIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE;q=-DHIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION
run(){ local expected=$1 explicit=$2;shift 2; "$SW" -Onone -whole-module-optimization -parse-as-library -swift-version 5 "$@" "${src[@]}" -o "$d/check"; "$d/check" "$root" "$expected-owner" "$explicit"; }
run 48 true "$a" "$b" "$c" "$n"
run 41 false "$a" "$b" "$c"
run 39 false "$a" "$b" "$n"
run 38 false "$a" "$c" "$n"
run 36 false "$b" "$c" "$n"
run 41 true "$a" "$b" "$c" "$q"
