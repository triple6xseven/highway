#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d);trap 'rm -rf "$work"' EXIT
src=("$here/NativeSoloLaunchSource.generated.swift" "$here/NativeSoloLaunchCatalog.swift" "$here/NativeSoloLaunchGate.swift" "$here/NativeSoloMenuController.swift")
node "$here/generate-launch.mjs" --check "$work/original.json"
if [[ ${1:---host} == --apple-sdk ]]; then
  test "$(uname -s)" = Darwin
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -whole-module-optimization -emit-object -target arm64-apple-ios16.0 -sdk "$sdk" -module-cache-path "$work/cache" "${src[@]}" -o "$work/solo.o"
  file "$work/solo.o" | grep -E 'Mach-O 64-bit object arm64'
  echo NATIVE_SOLO_MENU_UIKIT_IPHONEOS_OBJECT_PASS
elif [[ ${1:---host} == --host ]];then
  flags=();if [[ $(uname -s) == Linux ]];then flags+=(-use-ld=lld);fi
  "${SWIFTC:-swiftc}" -swift-version 5 -module-cache-path "$work/cache" "${flags[@]}" -parse-as-library "${src[@]}" "$here/tests/SoloLaunchChecks.swift" -o "$work/check"
  "$work/check" "$work/original.json"
  "${SWIFTC:-swiftc}" -frontend -parse -swift-version 5 "${src[@]}"
else echo 'verify.sh [--host | --apple-sdk]' >&2;exit 2;fi
