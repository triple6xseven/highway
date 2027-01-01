#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
# Owner source root and actual authenticated current native rough bytes.
owner=$1; rough=$2
work=$(mktemp -d "${TMPDIR:-/tmp}/hwy-facade-relief-host.XXXXXX");trap 'rm -rf "$work"' EXIT
node "$here/bake.mjs" "$owner/src/asphalt.js" "$rough" "$work/map.rgba8"
python3 - "$work/map.rgba8" <<'PYCODE'
import pathlib,hashlib,sys
m=pathlib.Path(sys.argv[1]).read_bytes()
assert len(m)==65536 and hashlib.sha256(m).hexdigest()=="92336220bf67a170a850f6de2d0e5834f8cabaa650668808e650883c3642b8e8"
PYCODE
cp "$work/map.rgba8" "$work/tampered-map.rgba8"
printf '\001' | dd of="$work/tampered-map.rgba8" conv=notrunc status=none
if cmp -s "$work/map.rgba8" "$work/tampered-map.rgba8";then echo 'bad tamper fixture';exit 1;fi
cp "$rough" "$work/tampered.bin";printf '\000' | dd of="$work/tampered.bin" bs=1 seek=1 conv=notrunc status=none
# Flip a guaranteed known byte instead if it happened to be zero.
if cmp -s "$rough" "$work/tampered.bin";then printf '\377' | dd of="$work/tampered.bin" bs=1 seek=1 conv=notrunc status=none;fi
if node "$here/bake.mjs" "$owner/src/asphalt.js" "$work/tampered.bin" "$work/forbidden.rgba8" >"$work/refusal.log" 2>&1;then echo 'tampered rough accepted';exit 1;fi
[[ ! -e "$work/forbidden.rgba8" ]]
"${SWIFTC:-swiftc}" -O "$here/FacadeReliefReference.swift" "$here/HostChecks.swift" -o "$work/check"
"$work/check" "$rough" "$work/map.rgba8"
echo 'FACADE_RELIEF_SOURCE_TAMPER_REFUSED exactFreshBake=true noGPU=true'
