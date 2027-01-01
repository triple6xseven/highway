#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);graph=$(realpath "$1");out=$(mktemp -d);trap 'rm -rf "$out"' EXIT
python3 -B "$here/overlay.py" "$graph" "$out/graph" > "$out/graph.json"
cmp "$out/graph.json" "$here/graph.json"
cp "$here/Checks.swift.txt" "$out/Checks.swift"
"${SWIFTC:-swiftc}" -O -parse-as-library -swift-version 5 "$out/graph/CityRouteStopEvidence.swift" "$out/Checks.swift" -o "$out/check"
"$out/check"
"${SWIFTC:-swiftc}" -frontend -parse -swift-version 5 "$out/graph/CityAsterionProductController.swift" "$out/graph/CityRouteStopEvidence.swift"
