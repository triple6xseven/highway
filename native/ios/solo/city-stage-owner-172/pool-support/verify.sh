#!/usr/bin/env bash
# This validates only actual selected floor support, not a flight/wall commit.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
graph=$1; owner=$2; prior=$3; full=$4; previous=$5
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
test "$(git -C "$owner" rev-parse "$pin:src")" = b6ee798ba74c022ec92094864d083bbe56fb7cd1
mkdir "$tmp/pin";git -C "$owner" archive "$pin" src | tar -xf - -C "$tmp/pin"
printf '{"type":"module"}\n' >"$tmp/pin/package.json"
node "$here/capture.mjs" "$tmp/pin" "$tmp/oracle.json"
echo 'c822fe13464048a969cf6b6dae392239fff3d6e61f0b6535fae6a7be5bac0cad  '"$tmp/oracle.json" | sha256sum -c -
python3 -B "$previous/export.py" "$full/collision-source.json" "$prior" "$full/height.bin" "$tmp/east172.json"
python3 -B "$here/../stage-overlay.py" "$graph" "$previous/overlay.py" "$tmp/overlay"
python3 -B - "$graph/CityFacadeDynamic.swift" "$tmp/HostFacade.swift" <<'PY'
import hashlib,sys,pathlib
a=pathlib.Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(a).hexdigest()=="b6555b079236e0f21edd4d6e9cbb862310fcddcb14b67cf30c645acbef9fb9c6"
a=a.decode()
e=a[a.index("enum CityFacadeDynamicError:"):a.index("struct CityFacadeMatrix")]
sh=a[a.index("    struct Shade {"):a.index("    struct Tag:Equatable")]
pathlib.Path(sys.argv[2]).write_text("import Foundation\n"+e+"enum CityFacadeDynamic {\n"+sh+"}\n")
PY
"${SWIFTC:-swiftc}" -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW -D HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE -D HIGHWAY_CITY_STAGE_HOST_ONLY -D HIGHWAY_CITY_STAGE_EAST172_TEST -Onone -whole-module-optimization -parse-as-library -swift-version 5 -use-ld=lld -module-cache-path "$tmp/modules" "$tmp/overlay/CityTileArchive.swift" "$graph/CityFullHeightStore.swift" "$graph/CityContact.swift" "$graph/CityShelterLedger.swift" "$tmp/HostFacade.swift" "$here/ActualPoolFloor.swift" -o "$tmp/test"
"$tmp/test" "$prior" "$tmp/east172.json" "$full" "$tmp/oracle.json"
