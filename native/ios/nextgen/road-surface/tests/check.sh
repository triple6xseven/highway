#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
compiler=${SWIFTC:-swiftc}
set --
if [ "$(uname -s)" = Linux ]; then set -- -Xlinker -lm; fi
for test in tests/RoadSurfaceChecks.swift tests/RoadMeshChecks.swift; do
    "$compiler" -O -swift-version 6 -warnings-as-errors AfterglowRoadSurface.swift AfterglowRoadPilot.swift AfterglowRoadMeshPatch.swift "$test" "$@" -o "$build/tests"
    "$build/tests"
done
