#!/usr/bin/env bash
# Pure offline source oracle + native host contract; no network or app target.
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../../.." && pwd)"
cd "$root"
base=native/ios/network/multiplayer
node "$base/tests/generate-room-vectors.mjs" --check
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
sources=("$base/RoomPacket.swift" "$base/RoomQueue.swift" "$base/RoomReceive.swift")
swiftc -swift-version 5 -parse-as-library -typecheck "${sources[@]}"
swiftc -swift-version 5 -parse-as-library "${sources[@]}" "$base/tests/RoomContractTest.swift" -o "$tmp/room-contract-test"
"$tmp/room-contract-test" "$base/tests/RoomVectors.json"
