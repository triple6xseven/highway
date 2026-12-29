#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
case "${1:-}" in
  --source)
    test "$#" -eq 2
    node "$here/capture-source.mjs" "$2"
    ;;
  --apple|--host)
    test "$#" -eq 3
    fleet="$2";oracle="$3";test -f "$fleet/fleet.json" && test -f "$oracle"
    tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
    sources=("$here/../FleetStockResources.swift" "$here/../FleetStockMetal.swift" "$here/FleetLampParameters.swift" "$here/FleetStockLampMetal.swift")
    if [[ "$1" == --apple ]]; then
      test "$(uname -s)" = Darwin
      sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
      xcrun --sdk iphoneos swiftc -sdk "$sdk" -target arm64-apple-ios16.0 -typecheck "${sources[@]}"
      xcrun --sdk iphoneos metal -c "$here/FleetStockLamp.metal" -o "$tmp/lamp.air"
      xcrun --sdk iphoneos metallib "$tmp/lamp.air" -o "$tmp/lamp.metallib"
      echo FLEET_HALO_IPHONEOS_SDK_PASS
      xcrun --sdk macosx swiftc -O "${sources[@]}" "$here/FleetLampChecks.swift" -o "$tmp/check"
      "$tmp/check" "$fleet" "$oracle" "$here/FleetStockLamp.metal"
    else
      test "$(uname -s)" = Linux
      swiftc -module-cache-path "$tmp/cache" -use-ld=lld "${sources[@]}" "$here/FleetLampChecks.swift" -o "$tmp/check"
      "$tmp/check" "$fleet" "$oracle"
    fi
    ;;
  *) echo 'Usage: verify-halo.sh --source new-oracle.json | --host|--apple fleet-dir source-oracle.json' >&2;exit 2;;
esac
