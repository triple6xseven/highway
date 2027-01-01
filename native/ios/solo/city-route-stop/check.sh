#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
cp "$here/Checks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O -parse-as-library "$here/CityRouteStopEvidence.swift" "$tmp/Checks.swift" -o "$tmp/checks"
"$tmp/checks"
if [[ $# == 1 ]]; then
  python3 -B "$here/overlay.py" "$1" "$tmp/graph"
  "${SWIFTC:-swiftc}" -frontend -parse -DHIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE "$tmp/graph"/{CityHeliosAdmission,CityPracticeStage,CityHeliosProductBindingX44,CityAsterionProductController,CityRouteStopEvidence}.swift
fi
