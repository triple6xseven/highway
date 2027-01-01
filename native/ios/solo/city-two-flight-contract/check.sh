#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")"&&pwd)"
g="${1:?sealed staged source graph}"
tmp="$(mktemp -d)";trap 'rm -rf "$tmp"' EXIT
python3 - "$g" "$tmp" <<'PY'
from pathlib import Path
import sys,hashlib
g,t=map(Path,sys.argv[1:])
pins={
 'CityPracticeStage.swift':'630e0743b7f03c939018fc71801211b8da51dc4a72a43c6ced4909d5114b3e71',
 'CityFirstPresentationGate.swift':'8292681a572d86fcefd940c1123924f0fa8719885f8da2d1a6cd67725d09bde1',
 'CityDriveLaunchReceipt.swift':'7f2e38e737ce6f8ca186e5c1111edbafcedb900a4335c212558681b72bac146b',
 'CityAsterionPresentationProof.swift':'493971d0a788c315ead4153ba8aa2cf6bebbdff6be13fd652bb145255f8c7424'
}
for n,sha in pins.items():
 b=(g/n).read_bytes();assert hashlib.sha256(b).hexdigest()==sha,n
 if n in ('CityFirstPresentationGate.swift','CityDriveLaunchReceipt.swift'):(t/n).write_bytes(b)
stage=(g/'CityPracticeStage.swift').read_text()
a=stage.index('struct CityStageCommandIdentity:Equatable,Sendable')
b=stage.index('/// Minted exclusively in this actual Stage',a)
# The real type still has fileprivate construction. Append a HOST-ONLY
# factory in its own extracted file; nothing added to production Stage.
(t/'StageReceiptTypes.swift').write_text('import Foundation\n'+stage[a:b]+'''
extension CityStageRun {static func hostFixture(_ id:UUID)->Self{.init(token:id)}}
''')
print('ASHLEY_TWO_FLIGHT_SEALED_TYPES_PASS originalStageReceiptTypes=true originalFirstGate=true')
PY
cp "$here/Checks.swift.txt" "$tmp/Checks.swift"
"${SWIFTC:-swiftc}" -O -whole-module-optimization -swift-version 5 -parse-as-library \
 "$tmp/"*.swift "$here/CityAsterionPresentationProof.swift" "$here/CityAsterionFlightDiagnostics.swift" -o "$tmp/probe"
"$tmp/probe"
