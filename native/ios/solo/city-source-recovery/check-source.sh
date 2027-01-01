#!/usr/bin/env bash
# Original source and exact hardened41 graph only. No repository write/CI/IPA.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
owner=$(cd "${1:?Pinned OWNER repository}" && pwd)
graph=$(cd "${2:?Exact hardened41 graph}" && pwd)
modules=$(cd "${3:?Pinned npm node_modules}" && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/city-recovery-source.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
pin=9c9b6057e748332cb172de3b7a96a4158debb9c6
[[ $(git -C "$owner" rev-parse "$pin:src") == b6ee798ba74c022ec92094864d083bbe56fb7cd1 ]]
[[ $(git -C "$owner" rev-parse "$pin:package-lock.json") == ea006c1f6ec0842d75eb99599d9b1864d3e0a434 ]]
[[ $(node --version) == v24.24.0 ]]
mkdir "$work/original"
git -C "$owner" archive "$pin" src package.json package-lock.json | tar -xf - -C "$work/original"
ln -s "$modules" "$work/original/node_modules"
python3 - "$graph" "$work" "$modules" <<'PY'
import pathlib,hashlib,sys,json
G,W,M=map(pathlib.Path,sys.argv[1:]);sha=lambda d:hashlib.sha256(d).hexdigest();files={p.name:sha(p.read_bytes()) for p in G.iterdir()}
assert len(files)==344 and sha((json.dumps(files,sort_keys=True,separators=(',',':'))+'\n').encode())=='cd4517fc09c7e03d6f3e9ad4d3351af7ae9c759f97f448a06db8102b80e34b22'
assert json.loads((M/'three/package.json').read_text())['version']=='0.187.0'
assert files['PassReferenceTrig.swift']=='6dcb676db9cac21b497b3e5929494cf2660a8b9b4111bbe492fada37721ffd4a'
assert files['CityTileArchive.swift']=='9147f9134dfe1439ca908dbb6d011e34c76bb435abc0fa4766497296e808010a'
for n,h in [('drive','b08b25d4bff48f1cce9f7540828c484496f151a34b62f0e989ab242807dc43b7'),('atlas','8f1f2ca732f8d10d860c593c5cedc489fb054803e8ea195053c135ca5981ead2'),('ramp-walls','d97be7e63946d6874facf7d01da36e4387e79e0ec70fdf058643630183c7ef6b'),('blocks','555e8bb98b107ae8b3a3dbd708f800567c400983940f7ac34290f0794b37300c'),('grid','7a09c6a3b356edd5f78479f5f57216dbbaa451d8e4ad659297410563ee13b576')]:
 assert sha((W/'original/src/city'/f'{n}.js').read_bytes())==h,n
s=(G/'CityTileArchive.swift').read_text();i=s.index('    private static let asterionBendWords:');j=s.index('    static let world',i)
(W/'HairpinProjection.swift').write_text('import Foundation\nenum RecoveryHairpinProjection {\n    static let half=1080.0,cell=3.0\n    static func wrap(_ x:Double)->Double{CityRecoverySourceKernel.wrap(x)}\n'+s[i:j].replace('private static func hairpin','static func hairpin')+'}\n')
PY
node "$here/source-golden.mjs" "$work/original" "$work/golden.json"
cp "$here/scope-equivalence.py" "$work/"
python3 "$work/scope-equivalence.py" "$graph"
sourceSwift="$here/CityRecoverySourceKernel.swift"; [[ -f "$sourceSwift" ]] || sourceSwift="$sourceSwift.txt"
testSwift="$here/SourceChecks.swift"; [[ -f "$testSwift" ]] || testSwift="$testSwift.txt"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 "$sourceSwift" "$work/HairpinProjection.swift" "$graph/PassReferenceTrig.swift" "$testSwift" -o "$work/source-check"
"$work/source-check" "$work/golden.json"
