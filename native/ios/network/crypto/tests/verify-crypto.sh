#!/usr/bin/env bash
# macOS: CryptoKit is provided by the system; no third-party package.
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../../.." && pwd)"
cd "$root"
base=native/ios/network
crypto="$base/crypto"
node "$crypto/tests/generate-vectors.mjs" --check
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# Ordinary source must typecheck with NO test key/counter hooks compiled.
swiftc -swift-version 5 -parse-as-library -typecheck "$base/RelayProtocol.swift" "$crypto/RelayCrypto.swift"
# The separate offline executable alone may initialize the fixed fixture keys.
swiftc -swift-version 5 -parse-as-library -D RELAY_CRYPTO_TESTS "$base/RelayProtocol.swift" \
  "$crypto/RelayCrypto.swift" "$crypto/tests/RelayCryptoTest.swift" -o "$tmp/relay-crypto-test"
"$tmp/relay-crypto-test" "$crypto/tests/Vectors.json"
