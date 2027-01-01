#!/usr/bin/env bash
set -euo pipefail
d="$(cd "$(dirname "$0")"&&pwd)"
mode="${1:?--host | --apple-native}";graph="$(cd "${2:?exact Build58-R2 graph}"&&pwd)";owner="$(cd "${3:?git owner checkout}"&&pwd)";boundary="$(cd "${4:?pinned prior online boundary lane}"&&pwd)"
w="$(mktemp -d)"; server=""; host=""; evidence="${ONLINE_FOREGROUND_EVIDENCE_DIR:-}"
if [[ -n "$evidence" ]];then [[ -d "$evidence" && ! -L "$evidence" ]]; evidence="$(cd "$evidence"&&pwd)";fi
cleanup(){
 local result="$?" file
 if [[ -n "$host" ]];then kill "$host" 2>/dev/null||true;wait "$host" 2>/dev/null||true;fi
 if [[ -n "$server" ]];then kill "$server" 2>/dev/null||true;wait "$server" 2>/dev/null||true;fi
 if [[ -n "$evidence" ]];then
  for file in strict.log web-host.log native.log web-control.log;do if [[ -f "$w/$file" ]];then cp "$w/$file" "$evidence/$file";fi;done
  printf 'mode=%s\nexit=%s\nnoProductActivation=true\ncleanCloseClaim=false\n' "$mode" "$result" >"$evidence/TEST-RESULT.txt"
 fi
 rm -rf -- "$w";return "$result"
}
trap cleanup EXIT
mkdir "$w/main" "$w/projection"
git -C "$owner" archive b85e1a80e923d65c195a1f2a09f2c33dfbbdc5f6 bridge src | tar -xf - -C "$w/main"
printf '{"type":"module"}\n' >"$w/main/package.json"
# Pin the actual previously qualified local transport fixture; no changed
# production server or loose arbitrary redirect accepted.
python3 -B "$d/pin-boundary.py" "$boundary"
python3 -B "$boundary/audit.py" "$graph" "$w/main"
node "$d/web-contract.mjs" "$w/main" --print
waitfile() { for _ in $(seq 1 200); do [[ -s "$1" ]] && return; sleep .05; done; return 1; }
if [[ "$mode" == --host ]];then
 cp "$d/Checks.swift.txt" "$w/Checks.swift"
 "${SWIFTC:-swiftc}" -O -parse-as-library -swift-version 5 "$graph/RelayProtocol.swift" "$graph/RelaySendWindow.swift" "$graph/RelaySocketTransport.swift" "$graph/RelayCryptoAdmission.swift" "$d/NativeOnlineLobbyWire.swift" "$d/NativeOnlineForegroundOwner.swift" "$w/Checks.swift" -o "$w/check"
 "$w/check"
 # Exact strict Worker and actual real localhost Web controls only on Linux.
 python3 -B "$boundary/strict-server.py" "$boundary/worker-owner.mjs" "$w/main" "$w/port" >"$w/strict.log" 2>&1 & server=$!
 waitfile "$w/port"
 python3 -B "$boundary/project-local.py" "$graph" "$w/main" "$w/projection" "$(cat "$w/port")" strict
 cp "$w/projection/web/src/link/bridge.js" "$w/main/src/link/bridge.js"
 node "$d/web-foreground-host.mjs" "$w/main" "$w/web-ready" "$w/done" >"$w/web-host.log" 2>&1 & host=$!
 waitfile "$w/web-ready"
 node "$d/web-client-control.mjs" "$w/main" "$w/done" | tee "$w/web-control.log"
 wait "$host";host="";cat "$w/web-host.log";sleep .25;cat "$w/strict.log"
 grep -q '^ORIGINAL_LANLINK_HOST_GUEST_BOUNDARY_PASS ' "$w/web-host.log"
 grep -q '^ORIGINAL_REAL_WEB_CONTROL_PASS ' "$w/web-control.log"
elif [[ "$mode" == --apple-native ]];then
 [[ "$(uname -s)" == Darwin ]]
 # Same previously qualified isolated replica, localhost Native Origin only.
 port="$(python3 - <<'PY'
import socket
with socket.socket() as s:
 s.bind(('127.0.0.1',0));print(s.getsockname()[1])
PY
)"
 python3 -B "$boundary/project-local.py" "$graph" "$w/main" "$w/projection" "$port" apple-local-only
 cp "$w/projection/web/src/link/bridge.js" "$w/main/src/link/bridge.js"
 python3 -B "$boundary/strict-server.py" "$boundary/worker-owner.mjs" "$w/main" "$w/port" "$port" >"$w/strict.log" 2>&1 & server=$!
 waitfile "$w/port";[[ "$(cat "$w/port")" == "$port" ]]
 cp "$d/AppleForegroundGuest.swift.txt" "$w/Guest.swift"
 xcrun --sdk macosx swiftc -O -parse-as-library -swift-version 5 "$w/projection/RelayProtocol.swift" \
 "$graph/RelaySendWindow.swift" "$graph/RelaySocketTransport.swift" "$graph/RelayCryptoAdmission.swift" "$graph/RelayCryptoChannel.swift" "$graph/NativeEncryptedRelay.swift" \
 "$d/NativeOnlineLobbyWire.swift" "$d/NativeOnlineForegroundOwner.swift" "$d/NativeForegroundRelayAdapter.swift" "$w/Guest.swift" -o "$w/native"
 node "$d/web-foreground-host.mjs" "$w/main" "$w/web-ready" "$w/done" >"$w/web-host.log" 2>&1 & host=$!
 waitfile "$w/web-ready"
 "$w/native" "$w/done" | tee "$w/native.log"
 wait "$host";host="";cat "$w/web-host.log";sleep .25;cat "$w/strict.log"
 grep -q '^APPLE_FOREGROUND_REAL_LOBBY_PASS ' "$w/native.log"
 grep -q '^ORIGINAL_LANLINK_HOST_GUEST_BOUNDARY_PASS ' "$w/web-host.log"
 [[ "$(grep -c '^WORKER_HTTP_STATUS highway-native://localhost 101$' "$w/strict.log")" == 2 ]]
else exit 2
fi
