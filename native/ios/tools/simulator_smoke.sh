#!/usr/bin/env bash
# Install and launch the actual simulator app, then require a completed GPU
# frame marker. No physical-device performance claim follows from this.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
out="${1:?pass an output directory}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
xcodebuild -project "$root/HighwayNative.xcodeproj" -target HighwayNative \
  -configuration Debug -sdk iphonesimulator ONLY_ACTIVE_ARCH=YES \
  CODE_SIGNING_ALLOWED=NO CONFIGURATION_BUILD_DIR="$out/sim" build
udid="$(xcrun simctl list devices available -j | python3 -c 'import json,sys; d=json.load(sys.stdin)["devices"]; print(next(x["udid"] for _,v in sorted(d.items(),reverse=True) for x in v if x.get("isAvailable") and x["name"].startswith("iPhone")))' )"
trap 'xcrun simctl shutdown "$udid" >/dev/null 2>&1 || true' EXIT
xcrun simctl boot "$udid" 2>/dev/null || true
xcrun simctl bootstatus "$udid" -b
xcrun simctl status_bar "$udid" override --time '9:41' --dataNetwork wifi --wifiMode active --wifiBars 3 --batteryState unplugged --batteryLevel 100 || true
xcrun simctl install "$udid" "$out/sim/HighwayNative.app"
xcrun simctl launch --terminate-running-process "$udid" io.github.triple6xseven.highway.nativeprototype | tee "$out/launch.txt"
marker='subsystem == "io.github.triple6xseven.highway.nativeprototype" AND (eventMessage CONTAINS "NATIVE_SLICE_FRAME_READY vehicle=31" OR eventMessage CONTAINS "NATIVE_HUD_LAYOUT_READY full_route=1 full_vehicle=1 touch_targets=44")'
ok=0
for attempt in $(seq 1 30); do
  xcrun simctl spawn "$udid" log show --style compact --last 3m --predicate "$marker" > "$out/frame-receipt.txt" 2>/dev/null || true
  if grep -Fq 'NATIVE_SLICE_FRAME_READY vehicle=31' "$out/frame-receipt.txt" &&
     grep -Fq 'NATIVE_HUD_LAYOUT_READY full_route=1 full_vehicle=1 touch_targets=44' "$out/frame-receipt.txt"; then
    ok=1; break
  fi
  sleep 2
done
xcrun simctl io "$udid" screenshot "$out/native-simulator.png"
test "$ok" = 1 || { echo "No verified Metal frame and full-size HUD receipt. Simulator smoke failed; see screenshot." >&2; exit 1; }
