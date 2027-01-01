"""Diagnostic-only overlay pinned to Build53 source graph. No physics changes."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
def digest(f):return hashlib.sha256((json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in f.items()},sort_keys=True,separators=(',',':'))+'\n').encode()).hexdigest()
def edit(s,a,b):
    if s.count(a)!=1:raise ValueError('route witness seam drift: '+a[:120])
    return s.replace(a,b,1)
a,b=map(Path,sys.argv[1:]);assert not b.exists()
f={p.name:p.read_bytes() for p in a.iterdir()};assert len(f)==341 and digest(f)=='864ecd2c872fe157ab8e2374daa177cb077856e0bdbc24535bbe6b07f5dcc133'
out=dict(f)
def patch(n,*ops):
    s=out[n].decode()
    for x,y in ops:s=edit(s,x,y)
    out[n]=s.encode()
patch('CityHeliosAdmission.swift',
('    /// Synchronous proposal; no receipt or speculative terrain escapes.', '''    /// Diagnostic-only projection using the exact same footprint helper.
    /// No new tile admission or disk sample. Unknown wrap/nonlocal halo
    /// stays explicitly unrepresentable, not an empty qualified result.
    static func routeStopFootprint(x:Double,z:Double,current:[Int],scope:Scope)->CityRouteStopEvidence.Footprint {
        guard let p=try? CityTileGrid.canonical(x,z) else{return .init(owner:nil,resident:current,required:[],missing:[],representable:false)}
        guard let need=try? footprint(p.x,p.z,9) else{return .init(owner:p.id,resident:current,required:[],missing:[],representable:false)}
        return .init(owner:p.id,resident:current,required:need,missing:need.filter{!scope.ids.contains($0)},representable:true)
    }

    /// Synchronous proposal; no receipt or speculative terrain escapes.'''),
('    func admit(request: Run, liveRun: Run?, lease: CityTileLease) throws -> CityTileWindow {','''    func routeStopFootprint()->CityRouteStopEvidence.Footprint {
        let p=session.snapshot.pose.body
        return CityHeliosAdmission.routeStopFootprint(x:p.x,z:p.z,current:session.tileIDs,scope:scope)
    }

    func admit(request: Run, liveRun: Run?, lease: CityTileLease) throws -> CityTileWindow {'''))
patch('CityPracticeStage.swift',
('    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?','''    private var heliosAdmission:CityHeliosSessionAdmission<CityStageRun>?
    private(set) var routeStopEvidence:CityRouteStopEvidence?
    private func recordRouteStop(stage:CityRouteStopEvidence.Stage,cause:String,next:CityStagePhase,due:Int,committed:Int) {
        let p=session.snapshot.pose.body
        routeStopEvidence = .init(stage:stage,cause:cause,phase:String(describing:next),committedTick:session.snapshot.ticks,due:due,committed:committed,discarded:due-committed,x:p.x,z:p.z,altitude:p.altitude,azimuth:p.azimuth,speed:p.v,footprint:heliosAdmission?.routeStopFootprint())
    }'''),
('        heliosAdmission=prepared;run=next;phase = .running','        heliosAdmission=prepared;run=next;phase = .running;routeStopEvidence=nil'),
('        session=fresh;vehiclePose=freshPose;clearEpoch();phase = .paused(.initial)','        session=fresh;vehiclePose=freshPose;clearEpoch();phase = .paused(.initial);routeStopEvidence=nil'),
('''        guard seconds.isFinite,seconds>=0,seconds<=Self.maxCallbackGap else {
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }''','''        guard seconds.isFinite,seconds>=0,seconds<=Self.maxCallbackGap else {
            recordRouteStop(stage:.clock,cause:"invalidCallbackInterval",next:.paused(.interruptedGap),due:0,committed:0)
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }'''),
('''        guard (0...Self.maxTicksPerCallback).contains(due) else{
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }''','''        guard (0...Self.maxTicksPerCallback).contains(due) else{
            recordRouteStop(stage:.clock,cause:"invalidDueBatch",next:.paused(.interruptedGap),due:0,committed:0)
            freeze(.paused(.interruptedGap));return .init(due:0,committed:0,discarded:0,readout:readout)
        }'''),
('            catch{acceptingFrame=false;freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}','            catch{acceptingFrame=false;recordRouteStop(stage:.input,cause:"inputSampleRefused",next:.paused(.invalidInput),due:due,committed:0);freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}'),
('            guard live(request),Self.validInput(sampled) else{freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}','            guard live(request),Self.validInput(sampled) else{recordRouteStop(stage:.input,cause:"invalidOrStaleInput",next:.paused(.invalidInput),due:due,committed:0);freeze(.paused(.invalidInput));return .init(due:due,committed:0,discarded:due,readout:readout)}'),

('''        for _ in 0..<due {
            do {
                // The exact source-qualified hysteresis''','''        for _ in 0..<due {
            var stopStage=CityRouteStopEvidence.Stage.admission
            do {
                // The exact source-qualified hysteresis'''),
('                let committed=try session.step(batch,lease:session.lease);done+=1','                stopStage = .physics\n                let committed=try session.step(batch,lease:session.lease);done+=1'),
('            }catch{freeze(.refused(refusal(error)));return .init(due:due,committed:done,discarded:due-done,readout:readout)}','''            }catch{
                let next=CityStagePhase.refused(refusal(error))
                recordRouteStop(stage:stopStage,cause:String(describing:type(of:error))+"."+String(describing:error),next:next,due:due,committed:done)
                freeze(next);return .init(due:due,committed:done,discarded:due-done,readout:readout)
            }'''),
('    var readout:CityStageReadout{stage.readout}','    var readout:CityStageReadout{stage.readout}\n    var routeStopEvidence:CityRouteStopEvidence?{stage.routeStopEvidence}'))
patch('CityHeliosProductBindingX44.swift',
('    var readout:CityStageReadout{session.readout}','    var readout:CityStageReadout{session.readout}\n    var routeStopEvidence:CityRouteStopEvidence?{session.routeStopEvidence}'))
patch('CityAsterionProductController.swift',
('''                guard let step=session.advance(at:d.timestamp,run:run),step.readout.phase == .running else{
                    budget.record(.interrupted);pause("Route limited · Restart or Modes");return
                }''','''                guard let step=session.advance(at:d.timestamp,run:run),step.readout.phase == .running else{
                    budget.record(.interrupted)
                    pause(session.routeStopEvidence?.notice ?? "City run interrupted · Copy log")
                    return
                }'''),
('            if let observedTick{report["cityLastPresentedTick"]=observedTick}',
'''            if let observedTick{report["cityLastPresentedTick"]=observedTick}
            if let stop=session?.routeStopEvidence,let bytes=try? JSONEncoder().encode(stop),let object=try? JSONSerialization.jsonObject(with:bytes){report["cityRouteStop"]=object}
            else if let phase=session?.readout.phase{report["cityLastPhase"]=String(describing:phase)}'''))
out['CityRouteStopEvidence.swift']=(HERE/'CityRouteStopEvidence.swift').read_bytes()
assert {n for n in f if f[n]!=out[n]}=={'CityHeliosAdmission.swift','CityPracticeStage.swift','CityHeliosProductBindingX44.swift','CityAsterionProductController.swift'}
b.mkdir()
for n,v in out.items():(b/n).write_bytes(v)
print('ASHLEY_CITY_ROUTE_STOP_GRAPH_PASS inputs='+str(len(out))+' graphSHA='+digest(out)+' originalBaseUnchanged=true physicsChanges=false')
