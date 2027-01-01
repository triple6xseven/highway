#!/usr/bin/env bash
# Usage: check.sh stagedGraph repo fullHeightDir packedCollisionDir fullStoreSwift [existing source witness]
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
g="${1:?graph}";repo="$2";height="$3";collision="$4";full="$5";oracle="${6:-}"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
if [ -z "$oracle" ];then oracle="$tmp/oracle.json";node "$here/Witness.mjs" "$repo" "$oracle";fi
python3 - "$g" "$full" "$tmp" <<'PY'
from pathlib import Path
import sys,hashlib
g,full,t=map(Path,sys.argv[1:])
pins={
 'CityGroundedWallResponse.swift':'1686303aa731e9ce0d7dd76508e49edabfc41bc7589bca52b8c66e6700102992',
 'PassSuspensionData.generated.swift':'d834b6961045dc7fb84fe689d857c49b51a945ff0a339a726cbb3a01acca9517',
 'PassSessionData.generated.swift':'70ffd9005dc7bb87a52c8e05c8702c1f8521de652ea9d2d905b807d571a727ea',
 'CityTileArchive.swift':'9434ef6eaff4f25ca22be2da615b5c6678c54388c929760c703451882226b4be',
 'CityContact.swift':'26981ea2102fc6b8bb7420eb5cb845cad90dc6d7783cd3010d2b631b32cee5d5',
 'CityFullHeightStore.swift':'5f246d6a7d7ef5ecaffc8d2105e885999eeb982f36bea4da544375f8ba92de78',
 'CityFullGroundSampler.swift':'9d8fa08e03e80389fddb0d1e48b45af10dde4008aff764319eb0277e93b67d95',
}
for n,sha in pins.items():assert hashlib.sha256((g/n).read_bytes()).hexdigest()==sha,n
assert hashlib.sha256(full.read_bytes()).hexdigest()=='9521612086b9d197c060188fb4cc80455ac820b48dc66af87643a895a3ef2812'
s=(g/'CityContact.swift').read_text();i=s.index('enum CitySupportKind:');j=s.index('/// Actual constants',i)
(t/'ContactTypes.swift').write_text('import Foundation\n'+s[i:j])
# Host-only projection of the actual existing response. Nothing after
# p.x=... is rewritten. Geometry prelude is supplied by the new typed
# face; actual source coefficients/setup are extracted from pinned profiles.
s=(g/'CityGroundedWallResponse.swift').read_text()
i=s.index('enum CityWallError:');j=s.index('struct CityWallReceipt:',i)
types=s[i:j]
i=s.index('    private func clamp(');j=s.index('    private func angle(',i);helpers=s[i:j]
i=s.index('    private func norm(');j=s.index('    private func valid(',i);helpers+=s[i:j]
i=s.index('        p.x=CityTileGrid.wrap(p.x+nx*depth)');j=s.index('\n}\n\n/// Standalone component test harness',i)
tail=s[i:j]
assert 'var p=state.body,h=state.history' in s and tail.count('p.x=CityTileGrid.wrap(p.x+nx*depth)')==1
frame=[x.strip() for x in (g/'PassSuspensionData.generated.swift').read_text().splitlines() if 'name: "ZXC mobile"' in x]
inertia=[x.strip() for x in (g/'PassSessionData.generated.swift').read_text().splitlines() if 'name: "ZXC mobile"' in x]
assert frame==['PassSuspensionProfile(name: "ZXC mobile", mass: 1345, wheelbase: 2.705, track: 1.75, cgHeight: 0.445, frontWeight: 0.465, stiffness: 10.45, damping: 0.73),']
assert inertia==['PassSessionProfile(name: "ZXC mobile", inertia: 1980),']
(t/'ResponseTail.swift').write_text('import Foundation\n'+types+'''
struct ExitResponseTail {
    private struct Setup {let mass=1345.0,wheelbase=2.705,track=1.75,cgHeight=0.445,frontWeight=0.465}
    private let setup=Setup(),inertia=1980.0
    private static let radius=0.135,length=2.38-radius,width=1.14-radius,g=9.81
'''+helpers+'''
    func apply(_ state:inout CityWallState,face:CityExitRectangleGeometry.Face)throws->CityWallStrike {
        var p=state.body,h=state.history
        let hit=face.hit,L=Self.length,W=Self.width,cg=setup.cgHeight,g=Self.g
        let nx=hit.nx,nz=hit.nz,depth=hit.depth,forward=face.forward,right=face.right,low=face.pressureLow,high=face.pressureHigh
'''+tail+'\n}\n')
print('ASHLEY_EXIT_NATIVE_RESPONSE_TAIL_PASS originalImpulseTailUnchanged=true exactStaticProfile=true')
PY
cp "$here/Checks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library \
 "$g/CityTileArchive.swift" "$g/CityFullHeightStore.swift" "$g/CityFullGroundSampler.swift" "$g/PassReferenceTrig.swift" \
 "$full" "$here/CityExitRectangleGeometry.swift" "$tmp/"*.swift -o "$tmp/probe"
"$tmp/probe" "$height" "$collision" "$oracle"
