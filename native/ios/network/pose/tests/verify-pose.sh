#!/usr/bin/env bash
# Original source parity fixture + native host compile/run. No application link or network.
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../../.." && pwd)"
cd "$root"
base=native/ios/network/pose
room=native/ios/network/multiplayer
node "$base/tests/generate-pose-vectors.mjs" --check
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
sources=("$room/RoomPacket.swift" "$room/RoomQueue.swift" "$room/RoomReceive.swift" "$base/GeneratedRidgeContract.swift" "$base/RidgePoseGeometry.swift" "$base/PrimaryPose.swift")
swiftc -swift-version 5 -parse-as-library -typecheck "${sources[@]}"
swiftc -swift-version 5 -parse-as-library "${sources[@]}" "$base/tests/PrimaryPoseChecks.swift" -o "$tmp/primary-pose-checks"
"$tmp/primary-pose-checks" "$base/tests/PoseVectors.json" "$base/RidgeRows.f32"
