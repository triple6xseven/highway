"""Generate exact X34 unified preview diagnostics extension in disposable files.
No source owner mutation, no install, no version alias update.
"""
import hashlib,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
LAB=HERE.parents[1]
APP=LAB/'app'
ORIGINAL=APP/'advanced-preview-diagnostics-x33/CityX33PreviewDiagnostics.swift'
PIN='230439c7f6f5af4fae09d8beebebe691f8575c1ef84834f9fb375355e13ab54a'
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def replace(s,a,b):
    if s.count(a)!=1:raise ValueError('exact X34 seam missing: '+a[:120])
    return s.replace(a,b,1)
def diagnostics():
    if sha(ORIGINAL)!=PIN:raise ValueError('original diagnostics drift')
    s=ORIGINAL.read_text()
    s=replace(s,"static let eventCap=60_000","static let eventCap=2_000_000")
    s=replace(s,'        fileprivate(set) var performance:CityX33PreviewMetrics.Summary?', '''        fileprivate(set) var performance:CityX33PreviewMetrics.Summary?
        fileprivate(set) var pacing:CityX35FramePacing.Summary?''')
    s=replace(s,'return events>=0 && events<=CityX33PreviewDiagnostics.eventCap', 'return (pacing?.valid ?? true) && events>=0 && events<=CityX33PreviewDiagnostics.eventCap')
    s=replace(s,'sourceRevision,version,build,performance,initialPhase','sourceRevision,version,build,performance,pacing,initialPhase')
    s=replace(s,'try c.encodeIfPresent(performance,forKey:.performance);','try c.encodeIfPresent(performance,forKey:.performance);try c.encodeIfPresent(pacing,forKey:.pacing);')
    s=replace(s,'private struct Pending {let key:CityDevFrameKey;var presentationEligible:Bool}', 'private struct Pending {let key:CityDevFrameKey;var presentationEligible:Bool;var cpuSeen=false}')
    s=replace(s,'    private var latestPhase:Phase = .loading','    private var pacing=CityX35FramePacing()\n    private var latestPhase:Phase = .loading')
    s=replace(s,'        recording=true\n','        pacing=CityX35FramePacing()\n        recording=true\n')
    s=replace(s,'        value?.performance=performance\n','        value?.performance=performance\n        value?.pacing=pacing.value\n')
    s=replace(s,'        pending?.presentationEligible=false;lastCallback=nil','        pending?.presentationEligible=false;lastCallback=nil;pacing.cut()')
    s=replace(s,'    mutating func submitted(_ key:CityDevFrameKey) {','''    mutating func pacingEnter(at t:Double,pending:CityX35FramePacing.Pending) {
        guard recording,!isAtLimit,latestPhase == .running else{return}
        pacing.enter(at:t,pending:pending)
    }
    mutating func pacingExit(at t:Double) {guard recording else{return};pacing.exit(at:t)}
    mutating func recordWorldCPU(_ key:CityDevFrameKey,milliseconds:Double) {
        guard recording,!isAtLimit,let p=pending,p.key==key,p.presentationEligible,!p.cpuSeen else{return}
        pending?.cpuSeen=true;pacing.acceptedCPU(milliseconds)
    }
    mutating func submitted(_ key:CityDevFrameKey) {''')
    s=replace(s,'    mutating func terminal(_ key:CityDevFrameKey,success:Bool) {','    mutating func terminal(_ key:CityDevFrameKey,success:Bool,gpuMilliseconds:Double?=nil) {')
    s=replace(s,'                awaiting.append(key);value?.counters.frameAwaitingPresentation+=1','                awaiting.append(key);value?.counters.frameAwaitingPresentation+=1\n                pacing.acceptedGPU(gpuMilliseconds)')
    s=replace(s,'        lastPresented=time;awaiting.remove(at:i);value?.counters.frameAwaitingPresentation-=1;value?.counters.framePresented+=1','        lastPresented=time;awaiting.remove(at:i);value?.counters.frameAwaitingPresentation-=1;value?.counters.framePresented+=1\n        pacing.acceptedPresentation(at:time)')
    s=replace(s,'return "X33 "+release+" "+number+" · "+sha','return "Native Lab "+release+" "+number+" · "+sha')
    return s
def controller(s):
    s=replace(s,'        diagnostics.callback(at:source.timestamp)\n        adapter.advance(at: source.timestamp, run: run)', '''        let capturePacing=diagnostics.recording
        if capturePacing {diagnostics.pacingEnter(at:CACurrentMediaTime(),pending:adapter.pacingPending)}
        defer {if capturePacing {diagnostics.pacingExit(at:CACurrentMediaTime())}}
        diagnostics.callback(at:source.timestamp)
        adapter.advance(at: source.timestamp, run: run)''')
    s=replace(s,'diagnostics.terminal(evidenceKey(terminal.identity),success:terminal.completed)','diagnostics.terminal(evidenceKey(terminal.identity),success:terminal.completed,gpuMilliseconds:terminal.gpuMilliseconds)')
    s=replace(s,'case .renderTiming(let identity,let ms):metrics.renderTiming(evidenceKey(identity),milliseconds:ms)','case .renderTiming(let identity,let ms):diagnostics.recordWorldCPU(evidenceKey(identity),milliseconds:ms);metrics.renderTiming(evidenceKey(identity),milliseconds:ms)')
    return s
def adapter(s):
    return replace(s,'    var activeRun:CityStageRun? {frames.run}', '''    var activeRun:CityStageRun? {frames.run}
    // Observe the actual existing command admission slot, never infer GPU
    // duration or presentation from a boolean. No input/renderer authority.
    var pacingPending:CityX35FramePacing.Pending {
        guard let command=frames.pending else{return .none}
        return command.presentationRequested ? .presentation:.upload
    }''')
def main():
    if len(sys.argv)!=4:raise ValueError('usage: fresh output, exact generated unified controller, exact generated unified adapter')
    out,ctl,ad=map(Path,sys.argv[1:])
    if sha(ctl)!='d8b6630fb9f8315388787df2e40bbff20cd53b1c14cf7cd0ebc6dd71352d2f28':raise ValueError('unified controller drift')
    # The unified X34 adapter includes the strict exact drain predicate plus
    # actual populated resources. SHA verified in the graph test.
    if sha(ad)!=ADAPTER_SHA:raise ValueError('unified adapter drift')
    out.mkdir()
    for name,value in [('CityX33PreviewDiagnostics.swift',diagnostics()),('CityModeStageController.swift',controller(ctl.read_text())),('CityPracticeStageAdapter.swift',adapter(ad.read_text()))]:
        p=out/name;p.write_text(value);print(name,sha(p))
ADAPTER_SHA='3754732a4f7de8399410d9c267258d8551515fe1e52c3a4381ab5a635cf255ea'
if __name__=='__main__':main()
