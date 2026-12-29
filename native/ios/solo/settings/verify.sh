#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d);trap 'rm -rf "$work"' EXIT
node "$here/tests/original-settings.mjs" "$work/oracle.json"
src=("$here/NativeSoloSettings.swift" "$here/NativeSoloCameraCatalogue.generated.swift" "$here/NativeSoloSettingsStore.swift")
flags=();if [[ $(uname -s) == Linux ]];then flags+=(-use-ld=lld);fi
"${SWIFTC:-swiftc}" -swift-version 5 -parse-as-library -module-cache-path "$work/cache" "${flags[@]}" "${src[@]}" "$here/tests/SettingsChecks.swift" -o "$work/check"
"$work/check" "$work/oracle.json" "$work/store"
if [[ $(uname -s) == Darwin ]];then
 sdk=$(xcrun --sdk iphoneos --show-sdk-path)
 xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -target arm64-apple-ios16.0 -sdk "$sdk" -typecheck "${src[@]}" "$here/NativeSoloSettingsPanel.swift"
 echo NATIVE_SOLO_SETTINGS_UIKIT_IPHONEOS_PASS
fi
