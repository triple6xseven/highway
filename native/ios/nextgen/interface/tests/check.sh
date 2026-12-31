#!/usr/bin/env bash
set -eu
here="$(cd "$(dirname "$0")/.." && pwd)"
repo="${1:-$(git -C "$here" rev-parse --show-toplevel)}"
a="$repo/native/ios/appearance"
out="$(mktemp -d)"; trap 'rm -rf -- "$out"' EXIT
"${SWIFTC:-swiftc}" -O "$here/RouteFolio.swift" "$here/RouteFolioSpread.swift" \
    "$a/BodyKitSelection.swift" "$a/ui/ZxcBodyBoardCatalog.swift" "$a/ui/GarageBodyBoardModel.swift" \
    "$here/tests/main.swift" -o "$out/check"
"$out/check"
