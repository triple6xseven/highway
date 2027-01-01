#!/usr/bin/env bash
# Usage: SWIFTC=<Swift 6 compiler> run-qualification.sh BUILD51_GRAPH BUILD51_IPA PINNED_OWNER_REPO
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
graph="$(cd "${1:?Build51 source graph}" && pwd)"
ipa="$(realpath "${2:?Build51 IPA}")"; owner="$(cd "${3:?Pinned repository}" && pwd)"
work="$(mktemp -d "${TMPDIR:-/tmp}/city-orbital-refusals.XXXXXXXX")"
trap 'rm -rf -- "$work"' EXIT
testsrc="$root/RouteProbe.swift.txt"; [[ -f "$testsrc" ]] || testsrc="$root/RouteProbe.swift"
cp "$testsrc" "$work/RouteProbe.swift"
cp "$root/"{compile-original.sh,compile-patched.sh,wall-pool-portal.patch,replay.mjs,verify.py,manifest-assets.txt} "$work/"
(
cd "$work"
python3 - "$ipa" <<'PY'
import sys,zipfile,pathlib
z=zipfile.ZipFile(sys.argv[1])
for line in pathlib.Path('manifest-assets.txt').read_text().splitlines():
 p=pathlib.Path(line.split(maxsplit=1)[1]);p.parent.mkdir(parents=True,exist_ok=True)
 p.write_bytes(z.read('Payload/HighwayNative.app/'+str(pathlib.Path(*p.parts[1:]))))
PY
sha256sum -c manifest-assets.txt
[[ $(sha256sum "$graph/CityGroundedWallResponse.swift"|cut -d' ' -f1) == 1686303aa731e9ce0d7dd76508e49edabfc41bc7589bca52b8c66e6700102992 ]]
cp "$graph/CityGroundedWallResponse.swift" .
patch CityGroundedWallResponse.swift < wall-pool-portal.patch
[[ $(sha256sum CityGroundedWallResponse.swift|cut -d' ' -f1) == 72468241e0d170590c077c5ee2a01b036797bb6c1bedde0df4b38937c90790eb ]]
mkdir -p baseline-tape patched-tape negative-tape original-js
[[ $(git -C "$owner" rev-parse 9c9b6057e748332cb172de3b7a96a4158debb9c6:src) == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
git -C "$owner" archive 9c9b6057e748332cb172de3b7a96a4158debb9c6 src | tar -xf - -C original-js
printf '{"type":"module"}\n' > original-js/package.json
bash compile-original.sh "$graph"
./probe assets baseline-tape N W E S NE NW SE SW | tee baseline.log
bash compile-patched.sh "$graph"
./probe-patched assets patched-tape N W E S NE NW SW SE-reverse NE-slow | tee patched.log
REVERSE_STEER=-0.8 ./probe-patched assets negative-tape SE-reverse | tee negative.log
python3 verify.py baseline.log patched.log negative.log patched-tape
node replay.mjs patched-tape NE NW SE-reverse NE-slow
node replay.mjs negative-tape SE-reverse
)
