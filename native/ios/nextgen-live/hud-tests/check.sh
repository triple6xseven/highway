#!/usr/bin/env bash
set -eu
here="$(cd "$(dirname "$0")/.." && pwd)"
repo="${1:-$(git -C "$here" rev-parse --show-toplevel)}"
a="$repo/native/ios/platform/input"
b="$repo/native/ios/core/physics/assists"
s="$repo/native/ios/solo/settings"
out="$(mktemp -d)"; trap 'rm -rf -- "$out"' EXIT
cp "$here/hud-tests/main.swift.txt" "$out/main.swift"
"${SWIFTC:-swiftc}" -O "$a/LandscapeArrowInput.swift" "$a/LandscapeArrowData.generated.swift" "$b/PassAssists.swift" "$b/PassAssistData.generated.swift" "$s/NativeSoloSettings.swift" "$s/NativeSoloCameraCatalogue.generated.swift" "$here/TidalHUDInput.swift" "$out/main.swift" -o "$out/check"
"$out/check"
