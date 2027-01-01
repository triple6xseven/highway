#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")"&&pwd);g=$1;tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
python3 "$here/controller-overlay.py" "$g" "$tmp/overlay"
# Force the same actual controller branch to be parsed even on Linux, only
# in this lexical probe. Frontend -parse does not resolve Apple modules;
# no SDK/typecheck/Metal/device claim is made by this syntax proof.
python3 - "$tmp/overlay/CityAsterionProductController.swift" "$tmp/ActiveController.swift" "$g" "$tmp/TimingTypes.swift" <<'PY'
from pathlib import Path
import sys,hashlib
src,out,graph,timing=map(Path,sys.argv[1:]);a=src.read_text();first='#if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW && canImport(UIKit) && canImport(Metal) && !targetEnvironment(simulator)';assert a.startswith(first+'\n');out.write_text(a.replace(first,'#if HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW',1))
b=(graph/'CityX33PreviewDiagnostics.swift').read_bytes();assert hashlib.sha256(b).hexdigest()=='e0aaf917e9a7a0702c32350f4476b504ba83ffcdf55bb482167e9109259feb61';s=b.decode();i=s.index('struct CityFrameTail:');j=s.index('\nimport Foundation',i);timing.write_text('import Foundation\n'+s[i:j])
PY
"${SWIFTC:-swiftc}" -frontend -parse -D HIGHWAY_CITY_ASTERION_PRODUCT_PREVIEW "$tmp/ActiveController.swift" "$tmp/overlay/CityCommandLatency.swift" "$tmp/overlay/CityTerminalReceiptMailbox.swift"
cat > "$tmp/TimingCheck.swift" <<'SWIFT'
import Foundation
@main struct TimingCheck {static func main()throws {
    var x=CityCommandLatency()
    x.mailboxConsumed(.callbackEntry);x.mailboxConsumed(.afterAdvance);x.mailboxConsumed(.completionTask);x.reclaimedEligibleDraw()
    x.matchedTerminal(commit:100,gpuStart:100.002,gpuEnd:100.019,handler:100.022,consumed:100.024,success:true)
    let r=x.export()
    precondition(r.mailboxAtCallbackEntry==1&&r.mailboxAfterAdvance==1&&r.mailboxCompletionTask==1&&r.reclaimedEligibleDraws==1)
    precondition(r.mainActorDeliveryLast60.count==1&&r.mainActorDeliveryLast60.maxMs==2)
    precondition(r.gpuEndToHandlerLast60.maxMs==3&&r.submitToGPUStartLast60.maxMs==2)
    let encoded=try JSONSerialization.jsonObject(with:JSONEncoder().encode(r)) as! [String:Any]
    precondition(encoded["mailboxAfterAdvance"] as? Int==1&&encoded["terminalAwaitingConsume"] as? Int==0)
    x.reset();precondition(x.export().mailboxAfterAdvance==0&&x.export().reclaimedEligibleDraws==0&&x.export().mainActorDeliveryLast60.count==0)
    print("BUILD55_TERMINAL_LATENCY_ADDITIVE_PASS actualSealedTypes=true timingDefinitionsUnchanged=true")
}}
SWIFT
"${SWIFTC:-swiftc}" -O -whole-module-optimization -parse-as-library -swift-version 5 "$tmp/overlay/CityCommandLatency.swift" "$tmp/TimingTypes.swift" "$tmp/TimingCheck.swift" -o "$tmp/check";"$tmp/check"
# Exact proof + renderer bytes are NOT patched by this overlay.
for n in CityAsterionPresentationProof.swift CityPracticeFrameEvents.swift CityAsterionSceneMetal.swift CityPracticeStage.swift CityVehicleSession.swift;do test ! -f "$tmp/overlay/$n";done
echo 'BUILD55_TERMINAL_MAILBOX_PLAN_PARSE_PASS actualAppleSDK=false Metal=false productActivation=false'
