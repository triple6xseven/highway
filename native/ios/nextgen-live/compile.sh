#!/usr/bin/env bash
set -euo pipefail
# Usage: SWIFTC=<Swift 6 compiler> ./compile.sh REPO BUILD51_GRAPH [optional output directory]
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "${1:?repo}" && pwd)"; graph="$(cd "${2:?Build51 source graph}" && pwd)"; out="${3:-$(mktemp -d "$here/build.XXXXXX")}"
base="$repo/native/ios"; sport="$base/nextgen-sport"; ng="$base/nextgen"
python3 -B "$sport/project-source.py" "$graph" "$out/source"
# In the iOS checkout prefer .swift.txt, like adjacent host tests, so a naïve
# packaging pass cannot accidentally include a second @main in the app.
testsrc="$here/RouteChecks.swift.txt"; [[ -f "$testsrc" ]] || testsrc="$here/RouteChecks.swift"
cp "$testsrc" "$out/RouteChecks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library "$out/source/"*.swift "$ng/world-topology/WorldTopology.swift" "$ng/world-topology/TidalSwitchyard.swift" "$ng/road-surface/AfterglowRoadSurface.swift" "$ng/road-surface/AfterglowRoadMeshPatch.swift" "$ng/biomes/TidalBiomeField.swift" "$ng/district/TidalDistrictMesh.swift" "$base/nextgen-contact/TidalWorldSurface.swift" "$base/nextgen-contact/TidalObstacleField.swift" "$sport/TidalSportSession.swift" "$sport/TidalGroundedImpact.swift" "$out/RouteChecks.swift" -o "$out/checks"
printf '%s\n' "$out/checks"
