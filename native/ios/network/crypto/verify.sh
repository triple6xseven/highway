#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
node "$here/tests/oracle.mjs" "$tmp/oracle.json"
opts=(-swift-version 5);if [[ $(uname -s) == Linux ]];then opts+=(-use-ld=lld);fi
"${SWIFTC:-swiftc}" -module-cache-path "$tmp/cache" "${opts[@]}" -O "$here/../RelayProtocol.swift" "$here/RelayCryptoAdmission.swift" "$here/tests/AdmissionChecks.swift" -o "$tmp/adm"
"$tmp/adm"
if [[ ${1:-} == --host-crypto ]];then
  # Test-only official Apple Swift Crypto, exact pinned version. The
  # shipping iPhoneOS object never imports this dependency.
  pkg="$tmp/package";mkdir -p "$pkg/Sources/Probe" "$tmp/modules"
  cp "$here/../RelayProtocol.swift" "$here/../transport/RelaySendWindow.swift" "$here/../transport/RelaySocketTransport.swift" "$here/RelayCryptoAdmission.swift" "$here/RelayCryptoChannel.swift" "$here/NativeEncryptedRelay.swift" "$here/tests/CryptoChecks.swift" "$pkg/Sources/Probe/"
  cat > "$pkg/Package.swift" <<'SWIFT'
// swift-tools-version: 5.9
import PackageDescription
let package = Package(name:"RelayCryptoProbe", dependencies:[.package(url:"https://github.com/apple/swift-crypto.git",revision:"e8d6eba1fef23ae5b359c46b03f7d94be2f41fed")],targets:[.executableTarget(name:"Probe",dependencies:[.product(name:"Crypto",package:"swift-crypto")],swiftSettings:[.define("HIGHWAY_RELAY_CRYPTO_TEST")])])
SWIFT
  (cd "$pkg"; swift run -c release -j 4 --scratch-path "$tmp/build" -Xswiftc -module-cache-path -Xswiftc "$tmp/modules" Probe "$tmp/oracle.json")
fi
if [[ ${1:-} == --apple ]];then
  files=("$here/../RelayProtocol.swift" "$here/../transport/RelaySendWindow.swift" "$here/../transport/RelaySocketTransport.swift" "$here/RelayCryptoAdmission.swift" "$here/RelayCryptoChannel.swift" "$here/NativeEncryptedRelay.swift")
  xcrun --sdk macosx swiftc -swift-version 5 -O -module-cache-path "$tmp/mac" -D HIGHWAY_RELAY_CRYPTO_TEST "${files[@]}" "$here/tests/CryptoChecks.swift" -o "$tmp/crypto"
  "$tmp/crypto" "$tmp/oracle.json"
  sdk=$(xcrun --sdk iphoneos --show-sdk-path)
  xcrun --sdk iphoneos swiftc -swift-version 5 -O -whole-module-optimization -parse-as-library -emit-object -module-cache-path "$tmp/ios" -sdk "$sdk" -target arm64-apple-ios16.0 "${files[@]}" -o "$tmp/crypto.o"
  file "$tmp/crypto.o" |grep -E 'Mach-O 64-bit object arm64'
  echo NATIVE_RELAY_CRYPTO_IPHONEOS_OBJECT_PASS
fi
