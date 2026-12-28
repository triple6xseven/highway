#!/usr/bin/env python3
"""Portable source/SDK-shape contract only; never an Apple or display test."""
from pathlib import Path
import os
import re
import subprocess
import tempfile

lab = Path(__file__).resolve().parents[2]
stage = (lab / 'stage/CityPracticeStage.swift').read_text()
evidence = (lab / 'dev-app/CityDevRuntimeEvidence.swift').read_text()
ui = (lab / 'dev-app/tests/ui/HighwayCityDevUITests.swift').read_text()
start = stage.index('    private func commitMetal(')
end = stage.index('    /// One actual private pair per pose owner.', start)
commit = stage[start:end]
cap_start = stage.index('    static var observationAvailableOnCurrentBuild:Bool {')
cap_end = stage.index('    let identity:CityStageCommandIdentity', cap_start)
capability = stage[cap_start:cap_end]
TARGET = '#if !targetEnvironment(simulator)'
CAP = '#if canImport(Metal) && HIGHWAY_CITY_STAGE_METAL && !targetEnvironment(simulator)'
CALLBACK = '''            if let presented {
                let expected=ObjectIdentifier(drawable)
                drawable.addPresentedHandler{actual in
                    // Actual display time only; command completion does not
                    // prove presentation, and no caller sees this drawable.
                    let time=actual.presentedTime
                    guard ObjectIdentifier(actual)==expected,time.isFinite,time>0 else{return}
                    presented(.init(identity:identity,presentedTime:time))
                }
            }
'''

def check_source(text, cap=capability):
    assert text.count(TARGET) == 1 and cap.count(CAP) == 1
    assert 'return true' in cap.split('#else')[0] and 'return false' in cap.split('#else')[1]
    before, guarded = text.split('            '+TARGET+'\n')
    available, remainder = guarded.split('            #else\n', 1)
    unavailable, after = remainder.split('            #endif\n', 1)
    assert available == CALLBACK, 'exact existing device callback preserved'
    assert re.sub(r'//[^\n]*', '', unavailable).strip() == '_ = presented', 'Simulator explicitly unavailable, no synthetic receipt'
    assert 'flight.attachCompletion(completion)\n        pendingMetal=flight\n        if let drawable {' in before
    assert after.startswith('            command.present(drawable)\n') and '        command.commit()\n' in after
    assert text.count('command.present(drawable)') == 1 and text.count('command.commit()') == 1
    assert text.count('addPresentedHandler') == 1 and text.count('presented(.init(') == 1
    assert not re.search(r'presented\s*\??\s*\(', re.sub(r'//[^\n]*', '', before+unavailable+after)), 'no callback outside exact real SDK observer'

check_source(commit)
# Existing actual black-box gate must still require the exact first three
# submitted ordinals plus positive real time and terminal completion.
assert 'completed == true && (presentedTime.map { $0.isFinite && $0 > 0 } ?? false)' in evidence
assert 'first.count == 3 && first.enumerated().allSatisfy' in evidence
assert 'frame.ordinal == i && frame.genuinelyShown' in evidence
assert 'unavailable Simulator is a FAILURE' in ui and '$0.run == initial.run + 1 && $0.coldPrefixShown' in ui
assert 'f[1].presentedTime! >= f[0].presentedTime!' in ui
# Deliberate source negative controls, never built into the app.
for mutant in [
    commit.replace(TARGET, '#if os(iOS)'),
    commit.replace('            _ = presented', '            presented?(.init(identity:identity,presentedTime:1))'),
    commit.replace('guard ObjectIdentifier(actual)==expected,time.isFinite,time>0 else{return}', 'guard true else{return}'),
    commit.replace('            command.present(drawable)\n', ''),
    commit.replace(CALLBACK, ''),
]:
    try:
        check_source(mutant)
    except (AssertionError, ValueError):
        continue
    raise AssertionError('unsafe source mutation passed')

# Compile the EXACT extracted commit function against two minimal synthetic
# SDK SHAPES. The only test-fixture replacement is the unavailable Apple
# target predicate (Linux has no iOS SDK). These classes do not render,
# present, claim a real timestamp or run in production.
stub = r'''
import Foundation
final class Trace: @unchecked Sendable {
    var calls=[String](), completions=0, callbacks=[MetalPresentation]()
}
struct CityStageCommandIdentity: Sendable { let id:UUID }
struct MetalCompletion: Sendable {}
struct MetalPresentation: Sendable { let identity:CityStageCommandIdentity; let presentedTime:Double
'''+capability.replace(CAP, '#if !HOST_SIMULATOR_SDK')+r'''
}
final class CAMetalDrawable: @unchecked Sendable {
    let trace:Trace
    init(_ trace:Trace){self.trace=trace}
    #if !HOST_SIMULATOR_SDK
    var presentedTime:Double=0
    private var observer:((CAMetalDrawable)->Void)?
    func addPresentedHandler(_ handler:@escaping (CAMetalDrawable)->Void){trace.calls.append("observer");observer=handler}
    func deliver(_ actual:CAMetalDrawable,time:Double){actual.presentedTime=time;observer?(actual)}
    #endif
}
final class MTLCommandBuffer {
    let trace:Trace
    var onTerminal:(@Sendable (MetalCompletion)->Void)?
    init(_ trace:Trace){self.trace=trace}
    func present(_ d:CAMetalDrawable){trace.calls.append("present request")}
    func commit(){trace.calls.append("commit")}
    func deliverTerminal(){onTerminal?(.init())}
}
struct VehicleMetalOwners {}
final class MetalFlight {
    let command:MTLCommandBuffer
    init(identity:CityStageCommandIdentity,command:MTLCommandBuffer,owners:VehicleMetalOwners){self.command=command;command.trace.calls.append("flight")}
    func attachCompletion(_ completion:@escaping @Sendable (MetalCompletion)->Void){command.trace.calls.append("attach terminal");command.onTerminal=completion}
}
final class StageShape {
    var pendingMetal:MetalFlight?
    var actualPresentationRequestsForTest=0
'''
finish = r'''
    func exercise(_ command:MTLCommandBuffer,_ identity:CityStageCommandIdentity,_ drawable:CAMetalDrawable?,_ trace:Trace){
        commitMetal(command,owner:.init(),identity:identity,drawable:drawable,completion:{_ in trace.completions+=1},presented:{trace.callbacks.append($0)})
    }
}
@main enum SDKShapeChecks {
    static func main(){
        let trace=Trace(),stage=StageShape(),command=MTLCommandBuffer(trace),drawable=CAMetalDrawable(trace),id=CityStageCommandIdentity(id:UUID())
        stage.exercise(command,id,drawable,trace)
        precondition(stage.pendingMetal != nil && stage.actualPresentationRequestsForTest==1)
        command.deliverTerminal()
        precondition(trace.completions==1 && trace.callbacks.isEmpty,"command completion is not presentation")
        #if HOST_SIMULATOR_SDK
        precondition(!MetalPresentation.observationAvailableOnCurrentBuild)
        precondition(trace.calls==["flight","attach terminal","present request","commit"] && trace.callbacks.isEmpty)
        #else
        precondition(MetalPresentation.observationAvailableOnCurrentBuild)
        precondition(trace.calls==["flight","attach terminal","observer","present request","commit"])
        let foreign=CAMetalDrawable(trace)
        drawable.deliver(foreign,time:1)
        for invalid in [0.0,-1.0,Double.nan,Double.infinity]{drawable.deliver(drawable,time:invalid)}
        precondition(trace.callbacks.isEmpty)
        drawable.deliver(drawable,time:1.75)
        precondition(trace.callbacks.count==1 && trace.callbacks[0].identity.id==id.id && trace.callbacks[0].presentedTime==1.75)
        #endif
        // Offscreen command terminal path remains independent.
        let off=Trace(),other=StageShape(),offCommand=MTLCommandBuffer(off)
        other.exercise(offCommand,id,nil,off);offCommand.deliverTerminal()
        precondition(off.calls==["flight","attach terminal","commit"] && off.completions==1 && off.callbacks.isEmpty && other.actualPresentationRequestsForTest==0)
        print("CITY_DEV_PRESENTATION_SDK_SHAPE_PASS no GPU or actual display claim")
    }
}
'''
swiftc = os.environ.get('SWIFTC', 'swiftc')
with tempfile.TemporaryDirectory(prefix='city-present-sdk-shape-') as tmp:
    tmp = Path(tmp)
    def build(src, name, simulator):
        file=tmp/(name+'.swift');file.write_text(stub+src+finish)
        exe=tmp/name
        args=[swiftc,'-swift-version','5','-parse-as-library','-module-cache-path',str(tmp/'modules'),'-D','HIGHWAY_CITY_STAGE_METAL_TEST','-D','HIGHWAY_CITY_CHASE_VIEW']
        if simulator: args+=['-D','HOST_SIMULATOR_SDK']
        return subprocess.run(args+[str(file),'-o',str(exe)],capture_output=True,text=True),exe
    # Original unguarded callback must be rejected against the SDK shape
    # that does not contain addPresentedHandler/presentedTime, as in CI.
    legacy=re.sub(r'            #if !targetEnvironment\(simulator\)\n(.*?)            #else\n.*?            #endif\n',r'\1',commit,flags=re.S)
    bad,_=build(legacy,'legacy',True)
    assert bad.returncode != 0 and 'has no member \'addPresentedHandler\'' in bad.stderr, bad.stderr
    for name,sim in [('simulator',True),('device',False)]:
        result,exe=build(commit.replace(TARGET,'#if !HOST_SIMULATOR_SDK'),name,sim)
        assert result.returncode==0,result.stderr
        subprocess.run([str(exe)],check=True)
print('CITY_DEV_PRESENTATION_SDK_CONTRACT_PASS staticNegatives=5 oldSimulatorShapeRejected=1 supportedShape=1 unavailableShape=1 strictActualUIGateUnchanged=1; Linux source/SDK-shape only, no Apple SDK or GPU')
