#!/usr/bin/env bash
set -euo pipefail
d="$(cd "$(dirname "$0")"&&pwd)"
mode="${1:?--host | --apple-native}"; graph="$(cd "${2:?exact Build58-R2 or selected Health/Send graph}"&&pwd)"; owner="$(cd "${3:?git checkout containing original main commit}"&&pwd)"
w="$(mktemp -d)"; server=""; web=""; evidence="${ONLINE_CI_EVIDENCE_DIR:-}"
if [[ -n "$evidence" ]]; then
  [[ -d "$evidence" && ! -L "$evidence" ]]
  evidence="$(cd "$evidence" && pwd)"
  [[ "$evidence" != "$w" && "$evidence" != "$w/"* ]]
fi
cleanup() {
  local result="$?" file
  # The test replica and all its sockets retire even on a failed assertion.
  # Preserve only synthetic test receipts before removing private temp files.
  if [[ -n "$server" ]]; then kill "$server" 2>/dev/null || true; wait "$server" 2>/dev/null || true; fi
  if [[ -n "$web" ]]; then kill "$web" 2>/dev/null || true; wait "$web" 2>/dev/null || true; fi
  if [[ -n "$evidence" ]]; then
    for file in strict.log probe.log native.log web.log; do
      if [[ -f "$w/$file" && ! -L "$w/$file" ]]; then cp "$w/$file" "$evidence/$file"; fi
    done
    printf 'mode=%s\nexit=%s\nnoProductionChange=true\nnoProductActivation=true\n' "$mode" "$result" >"$evidence/TEST-RESULT.txt"
  fi
  rm -rf -- "$w"
  return "$result"
}
trap cleanup EXIT
mkdir "$w/main" "$w/projection"
git -C "$owner" archive b85e1a80e923d65c195a1f2a09f2c33dfbbdc5f6 bridge src | tar -xf - -C "$w/main"
printf '{"type":"module"}\n' >"$w/main/package.json"
python3 -B "$d/audit.py" "$graph" "$w/main"
waitfile() { for _ in $(seq 1 200); do [[ -s "$1" ]] && return; sleep .05; done; return 1; }
input=("RelaySendWindow.swift" "RelaySocketTransport.swift")
cp "$d/OnlineMenuNegative.swift.txt" "$w/Menu.swift"
if [[ "$mode" == --host ]];then
 "${SWIFTC:-swiftc}" -O -parse-as-library -swift-version 5 -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_TIDAL_LIVE_CANDIDATE \
 "$graph/NativeModeSwitchOwner.swift" "$graph/NativeSoloEditionMenuPublication.swift" "$graph/NativeSoloLaunchCatalog.swift" "$graph/NativeSoloLaunchGate.swift" "$graph/NativeSoloLaunchSource.generated.swift" "$graph/SliceAsset.swift" "$w/Menu.swift" -o "$w/menu"
 "$w/menu"
 python3 -B "$d/strict-server.py" "$d/worker-owner.mjs" "$w/main" "$w/port" >"$w/strict.log" 2>&1 & server=$!
 waitfile "$w/port"
 python3 -B "$d/project-local.py" "$graph" "$w/main" "$w/projection" "$(cat "$w/port")" strict
 node "$d/web-real.mjs" "$(cat "$w/port")" "$w/projection/web"
 sleep .2; cat "$w/strict.log"
 grep -q '^WORKER_HTTP_STATUS highway-native://localhost 403$' "$w/strict.log"
 grep -q '^WORKER_HTTP_STATUS capacitor://localhost 101$' "$w/strict.log"
 grep -q '"closed": 3, "frames": 6, "encryptedFrames": 2' "$w/strict.log"
 if [[ "$(uname -s)" == Linux ]];then
  kill "$server";wait "$server"||true;server=""
  python3 -B "$d/server-probe.py" "$w/probe-port" >"$w/probe.log" 2>&1 & server=$!
  waitfile "$w/probe-port"
  mkdir "$w/probe-source"
  python3 -B "$d/project-local.py" "$graph" "$w/main" "$w/probe-source" "$(cat "$w/probe-port")" strict
  cp "$d/TransportProbe.swift.txt" "$w/Transport.swift"
  "${SWIFTC:-swiftc}" -O -parse-as-library -swift-version 5 "$w/probe-source/RelayProtocol.swift" "$graph/RelaySendWindow.swift" "$graph/RelaySocketTransport.swift" "$w/Transport.swift" -o "$w/native"
  "$w/native"|tee "$w/native.log";sleep .2;cat "$w/probe.log"
  # This is the observed Linux FoundationNetworking failure, not a required
  # property of future Linux distributions. A positive native socket result
  # requires a new receipt; do not silently relabel it as this negative.
  grep -q 'ready=0 rooms=0.*socketFailure' "$w/native.log"
  grep -q 'invalid Connection header: keep-alive' "$w/probe.log"
 fi
elif [[ "$mode" == --apple-native ]];then
 [[ "$(uname -s)" == Darwin ]]
 # Only this disposable main archive gets a localhost-qualified Worker
 # WebSocket Origin seam. No CORS change, production edit or live service.
 port="$(python3 - <<'PY'
import socket
with socket.socket() as s:
 s.bind(('127.0.0.1',0));print(s.getsockname()[1])
PY
)"
 python3 -B "$d/project-local.py" "$graph" "$w/main" "$w/projection" "$port" apple-local-only
 python3 -B "$d/strict-server.py" "$d/worker-owner.mjs" "$w/main" "$w/port" "$port" >"$w/strict.log" 2>&1 & server=$!
 waitfile "$w/port";[[ "$(cat "$w/port")" == "$port" ]]
 cp "$d/AppleNativePeer.swift.txt" "$w/Apple.swift"
 xcrun --sdk macosx swiftc -O -parse-as-library -swift-version 5 "$w/projection/RelayProtocol.swift" \
 "$graph/RelaySendWindow.swift" "$graph/RelaySocketTransport.swift" "$graph/RelayCryptoAdmission.swift" "$graph/RelayCryptoChannel.swift" "$graph/NativeEncryptedRelay.swift" "$w/Apple.swift" -o "$w/native"
 node "$d/web-native-peer.mjs" "$w/projection/web" "$w/web-ready" >"$w/web.log" 2>&1 & web=$!
 waitfile "$w/web-ready"
 "$w/native"
 wait "$web";web="";cat "$w/web.log"
 sleep .25;cat "$w/strict.log"
 grep -q '^WORKER_HTTP_STATUS highway-native://localhost 101$' "$w/strict.log"
 grep -q 'WEB_REAL_NATIVE_PEER_PASS' "$w/web.log"
 grep -q '"closed": 2, "frames": 6, "encryptedFrames": 2' "$w/strict.log"
else exit 2
fi
