#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd); world=$(cd "$here/../.."&&pwd)
root=$(git -C "$here" rev-parse --show-toplevel)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
[[ $(git -C "$root" rev-parse "$pin:src") == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
git -C "$root" archive "$pin" src package.json | tar -xf - -C "$tmp"
node "$here/export-source.mjs" "$tmp" "$tmp/probes.json"
inputs=()
while read -r sha path; do
    [[ "$path" == */vehicle-session/tests/CityVehicleSessionChecks.swift ]] && continue
    inputs+=("$root/$path")
done < "$world/platform-qualification/swift-sha256.txt"
swiftc -module-cache-path "$tmp/swift-cache" -O -whole-module-optimization -swift-version 5 -parse-as-library "${inputs[@]}" "$here/../CityHeliosAdmission.swift" "$here/Checks.swift" -o "$tmp/test"
"$tmp/test" "$tmp/probes.json" "$world/fixtures/HeliosOrbitalTiles.json" "$@"
