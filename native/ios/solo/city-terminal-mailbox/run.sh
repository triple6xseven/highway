#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);g=$1;tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
python3 - "$g" "$tmp" <<'PY'
import hashlib,sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:]);pins={
 'CityPracticeStage.swift':'759723146409b80b1869098076b5bd20486fe9f643646b3464767595906ae8c1',
 'CityPracticeFrameEvents.swift':'b37bcff21f5b25c6de4bc5d5170d4f026150f8c48b0a1eb651346d21472f2e29',
 'CityAsterionPresentationProof.swift':'493971d0a788c315ead4153ba8aa2cf6bebbdff6be13fd652bb145255f8c7424',
 'CityFirstPresentationGate.swift':'8292681a572d86fcefd940c1123924f0fa8719885f8da2d1a6cd67725d09bde1',
 'CityDriveLaunchReceipt.swift':'7f2e38e737ce6f8ca186e5c1111edbafcedb900a4335c212558681b72bac146b'}
for n,h in pins.items():
 b=(src/n).read_bytes();assert hashlib.sha256(b).hexdigest()==h,n
 if n!='CityPracticeStage.swift':(dst/n).write_bytes(b)
s=(src/'CityPracticeStage.swift').read_text();i=s.index('struct CityStageCommandIdentity:Equatable,Sendable');j=s.index('/// Minted exclusively in this actual Stage',i)
(dst/'StageReceiptTypes.swift').write_text('import Foundation\n'+s[i:j]+'\nextension CityStageRun {static func hostFixture(_ id:UUID)->Self{.init(token:id)}}\n')
PY
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 "$tmp/"*.swift "$here/CityTerminalReceiptMailbox.swift" "$here/Checks.swift" -o "$tmp/check"
"$tmp/check"
