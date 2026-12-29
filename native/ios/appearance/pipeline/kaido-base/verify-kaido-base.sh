#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(cd "$here/../../../../.." && pwd)"
mode="${1:?--source or --apple or --host}"
out="${2:?qualification output path}"
case "$mode" in
--source)
  cd "$root"
  node "$here/verify-kaido-base.mjs" "$out"
  ;;
--apple|--host)
  # Reuse the exact source-generated streams; no geometry re-export here.
  # Caller retains all four files in its qualified artifact plus existing
  # pinned Kaido.json from this checkout.
  test -f "$out/Kaido.base.manifest.json"
  base="$root/native/ios/renderer/assets/Kaido.json"
  appearance="$root/native/ios/appearance"
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  if [[ "$mode" == --host ]]; then
    # Explicit Linux qualification only; producer checks exact SHA and native
    # ABI/plan/pose. The Apple product cannot take the host hashing path.
    test "$(uname -s)" = Linux
    "${SWIFTC:-swiftc}" -D KAIDO_HOST_PROOF -module-cache-path "$tmp/module-cache" \
      "$appearance/BodyKitSelection.swift" "$here/KaidoBaseResource.swift" "$here/KaidoBaseChecks.swift" \
      -o "$tmp/kaido-host"
    "$tmp/kaido-host" "$base" "$out"
  else
    test "$(uname -s)" = Darwin
    ios_sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
    xcrun --sdk iphoneos swiftc -target arm64-apple-ios16.0 -sdk "$ios_sdk" -typecheck \
      "$appearance/BodyKitSelection.swift" "$here/KaidoBaseResource.swift"
    echo KAIDO_NATIVE_IPHONEOS_SDK_PASS
    xcrun --sdk macosx swiftc "$appearance/BodyKitSelection.swift" "$here/KaidoBaseResource.swift" "$here/KaidoBaseChecks.swift" -o "$tmp/kaido-host"
    "$tmp/kaido-host" "$base" "$out"
    xcrun --sdk macosx swiftc "$appearance/BodyKitSelection.swift" "$here/KaidoBaseResource.swift" "$here/KaidoBaseMetalChecks.swift" -o "$tmp/kaido-metal"
    "$tmp/kaido-metal" "$base" "$out"
  fi
  ;;
*) echo "Unknown verification mode: $mode" >&2; exit 2 ;;
esac
