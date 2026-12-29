#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
ios="$(cd "$here/../../.." && pwd)"
core="$ios/core/tuning"
owner="$ios/appearance/tuning"
sources=("$core/TuningSelection.swift" "$core/TuningSetup.swift" "$core/TuningStockData.generated.swift"
  "$owner/NativeGarageTuningStore.swift" "$owner/NativeGarageTuningEditSession.swift" "$owner/NativeGarageSetupHandoff.swift")
python3 - "$core" <<'PIN'
import hashlib,sys
from pathlib import Path
core=Path(sys.argv[1])
expected={
 'TuningSelection.swift':'834e3621a2008b2c618f437c783acdb616c996b3cacd9f443617194422debd35',
 'TuningSetup.swift':'5d1685ce2fed8113282d980eed98e044754ec99ed112e195949662a0c5fce5ae',
 'TuningStockData.generated.swift':'c9074e7fec863f824420ee3a73876bcfcac0a9dccfd7903d6c09fc15355ad818',
}
for name,digest in expected.items():
    path=core/name
    if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest()!=digest:
        sys.exit('UNQUALIFIED ORIGINAL TUNING SOURCE '+name)
PIN
if [[ "${1:-}" == '--ios-sdk' ]]; then
  sdk="$(xcrun --sdk iphoneos --show-sdk-path)"
  xcrun --sdk iphoneos swiftc -swift-version 5 -parse-as-library -typecheck -target arm64-apple-ios16.0 -sdk "$sdk" "${sources[@]}"
  echo 'NATIVE_MECHANICAL_GARAGE_IOS_SDK_PASS (value-only, no installed owner)'
else
  work="$(mktemp -d)"
  trap 'rm -rf "$work"' EXIT
  "${SWIFTC:-swiftc}" -swift-version 5 -module-cache-path "$work/cache" -o "$work/check" "${sources[@]}" "$here/NativeGarageTuningChecks.swift"
  "$work/check"
fi
