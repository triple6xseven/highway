#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
case "${1:-}" in
  --source)
    test "$#" -eq 2
    node "$here/capture-source.mjs" "$2"
    python3 "$here/execute-source-gles.py" "$2"
    ;;
  --apple|--host)
    test "$#" -eq 3
    source="$2";fleet="$3";test -f "$source/oracle.json" && test -f "$fleet/fleet.json"
    tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
    common="$here/../../appearance/pipeline/fleet"
    files=("$common/FleetStockResources.swift" "$common/FleetStockMetal.swift" "$here/LegacyFleetParameters.swift" "$here/LegacyFleetMetal.swift")
    if [[ "$1" == --apple ]]; then
      test "$(uname -s)" = Darwin
      sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
      xcrun --sdk iphoneos swiftc -sdk "$sdk" -target arm64-apple-ios16.0 -typecheck "${files[@]}"
      xcrun --sdk iphoneos metal -c "$here/LegacyFleetStock.metal" -o "$tmp/fleet.air"
      xcrun --sdk iphoneos metallib "$tmp/fleet.air" -o "$tmp/fleet.metallib"
      echo LEGACY_FLEET_IPHONEOS_SDK_PASS
      xcrun --sdk macosx swiftc -O "${files[@]}" "$here/LegacyFleetChecks.swift" -o "$tmp/check"
      "$tmp/check" "$source" "$fleet" "$here/LegacyFleetStock.metal"
    else
      test "$(uname -s)" = Linux
      swiftc -module-cache-path "$tmp/cache" -use-ld=lld "${files[@]}" "$here/LegacyFleetChecks.swift" -o "$tmp/check"
      "$tmp/check" "$source" "$fleet"
    fi
    ;;
  *) echo 'Usage: verify.sh --source new-source-dir | --host|--apple source-dir generated-fleet-dir' >&2;exit 2;;
esac
