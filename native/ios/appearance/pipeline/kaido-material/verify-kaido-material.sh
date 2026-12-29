#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../../../../.." && pwd)"
mode="${1:?--source or --host or --apple}"
baseDir="${2:?existing qualified kaido-base artifact directory}"
out="${3:?material oracle artifact directory}"
appearance="$root/native/ios/appearance"
base="$root/native/ios/renderer/assets/Kaido.json"
case "$mode" in
--source)
  test "$(uname -s)" = Linux
  mkdir "$out"
  cd "$root"
  node "$here/make-kaido-material-probes.mjs" "$baseDir" "$out/probes.json"
  MESA_SHADER_CACHE_DISABLE=true python3 "$here/execute-source-gles.py" "$out/probes.json" "$out/oracle.json"
  (cd "$out"; sha256sum probes.json oracle.json > SHA256SUMS)
  ;;
--host|--apple)
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  if [[ "$mode" == --host ]];then
    test "$(uname -s)" = Linux
    (cd "$out"; sha256sum -c SHA256SUMS)
    "${SWIFTC:-swiftc}" -D KAIDO_HOST_PROOF -module-cache-path "$tmp/cache" \
      "$appearance/BodyKitSelection.swift" "$here/../kaido-base/KaidoBaseResource.swift" \
      "$here/KaidoLegacyDryParameters.swift" "$here/KaidoLegacyDryHostChecks.swift" -o "$tmp/host"
    "$tmp/host" "$base" "$baseDir" "$out/oracle.json"
  else
    test "$(uname -s)" = Darwin
    (cd "$out"; shasum -a 256 -c SHA256SUMS)
    ios_sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
    xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$ios_sdk" -typecheck \
      "$appearance/BodyKitSelection.swift" "$here/../kaido-base/KaidoBaseResource.swift" \
      "$here/KaidoLegacyDryParameters.swift" "$here/KaidoLegacyMetal.swift"
    xcrun --sdk iphoneos metal -c "$here/KaidoLegacyDry.metal" -o "$tmp/kaido.air"
    xcrun --sdk iphoneos metallib "$tmp/kaido.air" -o "$tmp/kaido.metallib"
    echo KAIDO_DRY_IPHONEOS_SDK_PASS
    xcrun --sdk macosx swiftc "$appearance/BodyKitSelection.swift" "$here/../kaido-base/KaidoBaseResource.swift" \
      "$here/KaidoLegacyDryParameters.swift" "$here/KaidoLegacyDryHostChecks.swift" -o "$tmp/host"
    "$tmp/host" "$base" "$baseDir" "$out/oracle.json"
    xcrun --sdk macosx swiftc "$appearance/BodyKitSelection.swift" "$here/../kaido-base/KaidoBaseResource.swift" \
      "$here/KaidoLegacyDryParameters.swift" "$here/KaidoLegacyMetal.swift" "$here/KaidoLegacyMetalChecks.swift" -o "$tmp/metal"
    "$tmp/metal" "$base" "$baseDir" "$out/oracle.json" "$here/KaidoLegacyDry.metal"
  fi
  ;;
*) echo "Unknown verification mode: $mode" >&2; exit 2 ;;
esac
