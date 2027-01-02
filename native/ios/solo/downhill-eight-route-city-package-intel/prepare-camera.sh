#!/usr/bin/env bash
set -euo pipefail
lane=native/ios/solo/downhill-eight-route-city-package-intel
# Immutable code-only owner snapshot; actual proof revision(s) separately admitted via exact artifacts.
owner=54286e94a0b86967e4133722b6d6b81a66fb575c
root="$RUNNER_TEMP/city-owner"
git fetch --no-tags --depth=1 origin "$owner"
mkdir "$root"
git archive "$owner" native/ios/solo/city-camera-close-source native/ios/solo/city-camera-close-metal native/ios/solo/city-camera-hud-shortcut | tar -xf - -C "$root"
src="$root/native/ios/solo/city-camera-close-source";metal="$root/native/ios/solo/city-camera-close-metal";hud="$root/native/ios/solo/city-camera-hud-shortcut"
python3 -B - "$src" "$metal" "$hud" <<'PY'
import sys,pathlib,hashlib
src,metal,hud=map(pathlib.Path,sys.argv[1:]);pins={src/'materialize.py':'1b9402f1f240c93eeddc51374182acadbf591b34f1a2b9060cba28c157590ca3',src/'materialize-product.py':'99b7cc41d3f006e6e096b8a4073e79a8f2e3d9ed76aea4fe2ac965d512096e39',src/'GRAPH.json':'164f9d87130ab577c4a79e8bacf43eeeb1799023d73f09fa31438158916a0289',metal/'prepare.py':'e2a54526ab7ab63a6ba1b6686d5fc083ab457f696e899a11bb78b85d36bb2571',metal/'GRAPH.json':'05b29556c38798b4efcfe9d038110d5e12b2f3936742e9f69ccb1015f830587c',hud/'materialize.py':'71f80327a19ae03bbdd667b5e9e0abaa69a9fc0953a87c76658d2cfdffa839bf',hud/'compose.py':'cc081ae6eac5e931a363b80c4e7b88e3a938c43f285a13a1f4b84b757b44c6b7',hud/'GRAPH.json':'5e6af986faf64b3d4dde6e7f956c6347820c872b2249f29cb03df95887594a9b'}
for p,h in pins.items():assert hashlib.sha256(p.read_bytes()).hexdigest()==h,p.name
PY
python3 -B "$src/materialize.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/city-close-source"
python3 -B "$src/materialize-product.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/city-close-source" "$RUNNER_TEMP/city-close-integrated" > "$RUNNER_TEMP/city-close-graph.json"
cmp "$RUNNER_TEMP/city-close-graph.json" "$src/GRAPH.json"
python3 -B "$metal/prepare.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/city-close-integrated" "$RUNNER_TEMP/city-close-selected"
python3 -B "$hud/materialize.py" "$RUNNER_TEMP/city-close-selected" "$RUNNER_TEMP/city-shortcut-overlays" > "$RUNNER_TEMP/city-shortcut-overlay-graph.json"
cmp "$RUNNER_TEMP/city-shortcut-overlay-graph.json" "$hud/GRAPH.json"
python3 -B "$hud/compose.py" "$RUNNER_TEMP/city-close-selected" "$RUNNER_TEMP/city-shortcut-overlays" "$RUNNER_TEMP/city-shortcut-selected"
python3 -B "$lane/compose-union.py" "$RUNNER_TEMP/orchard-selected" "$RUNNER_TEMP/eight-route-selected" "$RUNNER_TEMP/city-shortcut-selected" "$RUNNER_TEMP/city-eight-route-selected"
