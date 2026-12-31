"""Diagnostic-only Build50 product graph. Two-flight proof is NOT activated."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='15e42e866bd0108982f1ab2d7f685a5675296fb58a6df45f2223b6ad770b09de'
def digest(files):
 return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
 if s.count(a)!=1:raise ValueError('frame-budget seam drift: '+a[:120])
 return s.replace(a,b,1)
def transform(files):
 assert len(files)==314 and digest(files)==BASE
 out=dict(files)
 def patch(n,*ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 n='CityX33PreviewDiagnostics.swift'
 patch(n,('    private var running=false,pending:CityDevFrameKey?', '''    struct Tail:Encodable,Equatable {
        let presentedInterval,sourceEncode,gpuCommand:CityFrameTail
    }
    func exportTail()->Tail {
        .init(presentedInterval:.sample(intervals,scale:1000),sourceEncode:.sample(cpu),gpuCommand:.sample(gpu))
    }
    private var running=false,pending:CityDevFrameKey?'''))
 out[n]=(HERE/'CityFrameBudgetWitness.swift').read_bytes()+b'\n'+out[n]
 patch('CityAsterionProductController.swift',
 ('    private var resourceTrace=CityResourceTrace()', '    private var budget=CityFrameBudgetWitness(),lastPresentedTick:Int?\n    private var drawableWait=CityDrawableWaitSamples()\n    private var resourceTrace=CityResourceTrace()'),
 ('drawCadence.reset();metrics.phase(running:true);','drawCadence.reset();budget = .init();drawableWait.reset();lastPresentedTick=nil;metrics.phase(running:true);'),
 ('        diagnostics.callback(at:d.timestamp)','''        diagnostics.callback(at:d.timestamp)
        let capturePacing=diagnostics.recording
        if capturePacing {
            diagnostics.pacingEnter(at:CACurrentMediaTime(),pending:uploadPending ? .upload : proof.pending != nil ? .presentation : .none)
        }
        defer {if capturePacing {diagnostics.pacingExit(at:CACurrentMediaTime())}}'''),
 ('                case .wait:return','                case .wait:budget.record(.waitingFirst);return'),
 ('                case .uploadTimeout,.displayTimeout,.invalidClock:pause','                case .uploadTimeout,.displayTimeout,.invalidClock:budget.record(.interrupted);pause'),
 ('                guard let baseline=session.initialDrawableInterval','                budget.record(.attemptedFirst)\n                guard let baseline=session.initialDrawableInterval'),
 ('                    pause("Route limited · Restart or Modes");return','                    budget.record(.interrupted);pause("Route limited · Restart or Modes");return'),
 ('                if proof.pending != nil || !drawCadence.permit(at:d.timestamp){','''                let busy=proof.pending != nil
                let permitted = !busy && drawCadence.permit(at:d.timestamp)
                if !permitted {
                    budget.record(busy ? .gpuBusy : .rateLimited)'''),
 ('            }\n            let started=CACurrentMediaTime()', '                budget.record(.attemptedDriving)\n            }\n            let started=CACurrentMediaTime()'),
 ('                let drawable=try CityHeliosTargetAttemptX43.acquire(current:current,next:{layer.nextDrawable()})','                let drawable=try CityHeliosTargetAttemptX43.acquire(current:current,next:{\n                    let started=CACurrentMediaTime()\n                    defer {self.drawableWait.record(seconds:CACurrentMediaTime()-started)}\n                    return layer.nextDrawable()\n                })'),
 ('            notice="Waiting for City drawable";', '            budget.drawableUnavailable();notice="Waiting for City drawable";'),
 ('        }catch{pause("City render: ', '        }catch{budget.failed();pause("City render: '),
 ('        pause("Paused · Copy log")','''        let startupNotice=notice,shown=lastPresentedTick != nil,observedTick=lastPresentedTick,committedTick=session?.readout.snapshot.ticks ?? 0
        let actualBudget=budget,tail=metrics.exportTail(),wait=drawableWait.export()
        pause("Paused · Copy log")'''),
 ('"ticks":session?.readout.snapshot.ticks ?? 0,"cityStartup":["status":notice,"firstFrameDisplayed":proof.canDrive,"committedTick":session?.readout.snapshot.ticks ?? 0]', '"ticks":committedTick,"cityStartup":["status":startupNotice,"firstFrameDisplayed":shown,"committedTick":committedTick]'),
 ('        if let shown=result.shown{','        if let shown=result.shown{\n            lastPresentedTick=shown.identity.tick'),
 ('gpu=nil;upload=nil;gpuID=UUID();notice=', 'gpu=nil;upload=nil;gpuID=UUID();lastPresentedTick=nil;notice='),
 ('            if let e=configuredExtent','''            if let observedTick{report["cityLastPresentedTick"]=observedTick}
            if actualBudget.valid,let bytes=try? JSONEncoder().encode(actualBudget),let obj=try? JSONSerialization.jsonObject(with:bytes){report["frameBudgetLastRun"]=obj}
            if let bytes=try? JSONEncoder().encode(wait),let obj=try? JSONSerialization.jsonObject(with:bytes){report["drawableAcquireLast60"]=obj}
            if let bytes=try? JSONEncoder().encode(tail),let obj=try? JSONSerialization.jsonObject(with:bytes){report["frameTailLast60"]=obj}
            if let e=configuredExtent'''))
 patch('CityPracticeStageAdapter.swift',
 ('    private var drawCadence=NativeDrawCadence(.automatic)','    private(set) var frameBudget=CityFrameBudgetWitness()\n    private var drawCadence=NativeDrawCadence(.automatic)'),
 ('previousTimestamp=nil;drawCadence.reset();lastIssue=nil;', 'previousTimestamp=nil;drawCadence.reset();frameBudget = .init();lastIssue=nil;'),
 ('            if frames.pending != nil {\n                switch launch.poll','            if frames.pending != nil {\n                frameBudget.record(.waitingFirst)\n                switch launch.poll'),
 ('            case .wait:startStatus("Waiting for first City frame");return','            case .wait:frameBudget.record(.waitingFirst);startStatus("Waiting for first City frame");return'),
 ('                startStatus("Drawing first City frame")','                frameBudget.record(.attemptedFirst);startStatus("Drawing first City frame")'),
 ('        if frames.pending != nil || !drawCadence.permit(at:timestamp) {','''        let busy=frames.pending != nil
        let permitted = !busy && drawCadence.permit(at:timestamp)
        if !permitted {
            frameBudget.record(busy ? .gpuBusy : .rateLimited)'''),
 ('        let sourceStart=CACurrentMediaTime()', '        frameBudget.record(.attemptedDriving)\n        let sourceStart=CACurrentMediaTime()'))
 patch('CityModeStageController.swift',
 ('        let observedTick=lastPresentedTick\n        pauseForDiagnostics()', '        let observedTick=lastPresentedTick\n        let budget=adapter?.frameBudget,tail=metrics.exportTail()\n        pauseForDiagnostics()'),
 ('                augmented["cityStartup"]=startup','''                augmented["cityStartup"]=startup
                if let budget,budget.valid,let bytes=try? JSONEncoder().encode(budget),let obj=try? JSONSerialization.jsonObject(with:bytes){augmented["frameBudgetLastRun"]=obj}
                if let bytes=try? JSONEncoder().encode(tail),let obj=try? JSONSerialization.jsonObject(with:bytes){augmented["frameTailLast60"]=obj}'''))
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);assert not b.exists()
 out=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in out.items():(b/n).write_bytes(v)
 print('ASHLEY_CITY_FRAME_BUDGET_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' twoFlightRuntime=false noIPA=true')
