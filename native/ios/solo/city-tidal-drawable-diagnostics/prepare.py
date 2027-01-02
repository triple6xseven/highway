#!/usr/bin/env python3
"""Exact Build65-only minimal drawable-contract and refusal evidence overlay."""
from pathlib import Path
import hashlib,json,sys
assert __debug__
base,out=map(lambda p:Path(p).resolve(),sys.argv[1:]);assert not out.exists()
here=Path(__file__).resolve().parent
H=lambda b:hashlib.sha256(b).hexdigest(); C=lambda o:(json.dumps(o,sort_keys=True,separators=(',',':'))+'\n').encode()
files={p.name:H(p.read_bytes()) for p in base.glob('*.swift')};assert len(files)==len(list(base.iterdir()))==443 and H(C(files))=='2f8fdc2845c85de4d01c641d1b1312dfd40b0a13c600dd7b84027303738e4a8a'
def exact(s,a,b,count=1):
 assert s.count(a)==count,(a,s.count(a),count);return s.replace(a,b)
new={}
f='CityTrafficComposedMetal.swift';s=(base/f).read_text()
s=exact(s,'c.usage.contains(.renderTarget),z.usage.contains(.renderTarget),','CityDrawableAttachmentPolicy.color(c),z.usage.contains(.renderTarget),')
new[f]=s
f='CityAsterionProductController.swift';s=(base/f).read_text()
s=exact(s,'    private var budget=CityFrameBudgetWitness(),lastPresentedTick:Int?','''    private var budget=CityFrameBudgetWitness(),lastPresentedTick:Int?
    private var renderFailure=CityRenderFailureEvidence(),renderPhase=CityRenderFailureEvidence.Phase.baseline
    private func renderFailed(_ error:Error,first:Bool){
        let reason:CityRenderFailureEvidence.Reason
        if let e=error as? CityHeliosFacadeError{reason=e == .view ? .facadeView:.facadeOther}
        else if let e=error as? CitySkylineError{reason=e == .invalidQuery ? .skylineQuery:.skylineOther}
        else if let e=error as? CityAdvancedSkyError{reason=e == .invalidSource ? .skySource:.skyOther}
        else if let e=error as? CityTrafficComposedError{switch e{case .incompatible:reason = .trafficIncompatible;case .stale:reason = .trafficStale;case .allocation:reason = .trafficAllocation}}
        else if error is CityDrawableContractFailure{reason = .drawableContract}
        else if let e=error as? CityHeliosRenderFailureX43{switch e{
        case .stale:reason = .stale;case .scope:reason = .scope;case .sourceDiscontinuity:reason = .sourceDiscontinuity
        case .typedMaterialUnavailable:reason = .materialUnavailable;case .productBlocked:reason = .productBlocked
        case .invalidSharedReceipt:reason = .invalidReceipt;case .drawableUnavailable:reason = .drawableUnavailable;case .encoderUnavailable:reason = .encoderUnavailable}}
        else{reason = .other}
        renderFailure.failed(phase:renderPhase,reason:reason,tick:session?.readout.snapshot.ticks ?? 0,
            width:configuredExtent?.width ?? 0,height:configuredExtent?.height ?? 0,firstFrame:first)
    }''')
s=exact(s,'        do{\n            #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT\n            switch latePresentation.beforeAdvance','        renderPhase = .baseline\n        let firstAttempt = !proof.canDrive\n        do{\n            #if HIGHWAY_CITY_LATE_SINGLE_FLIGHT\n            switch latePresentation.beforeAdvance')
old='}catch{budget.failed();pause("City render: "+String(String(describing:error).prefix(240)));diagnostics.issue(.stageUnavailable)}'
assert s.count(old)==2
s=s.replace(old,'}catch{renderFailed(error,first:firstAttempt);budget.failed();pause("City render: "+String(String(describing:error).prefix(240)));diagnostics.issue(.stageUnavailable)}',1)
s=exact(s,old,'}catch{renderFailed(error,first:false);budget.failed();pause("City render: "+String(String(describing:error).prefix(240)));diagnostics.issue(.stageUnavailable)}')
s=exact(s,'    private func renderCurrent(run:CityStageRun,timestamp:Double,first:Bool)throws {','    private func renderCurrent(run:CityStageRun,timestamp:Double,first:Bool)throws {\n        renderPhase = .baseline')
s=exact(s,'            let started=CACurrentMediaTime()\n            guard let f=try session.prepareAsterionSource','            let started=CACurrentMediaTime()\n            renderPhase = .sourceFrame\n            guard let f=try session.prepareAsterionSource')
s=exact(s,'            guard let submitted=try session.withAsterionScene','            renderPhase = .scenePacket\n            guard let submitted=try session.withAsterionScene')
s=exact(s,'                let layer=surface.metalLayer','                renderPhase = .layerValidation\n                let layer=surface.metalLayer')
s=exact(s,'                let drawable=try CityHeliosTargetAttemptX43.acquire','                renderPhase = .drawableAcquire\n                let drawable=try CityHeliosTargetAttemptX43.acquire')
s=exact(s,'                let color=drawable.texture','                renderPhase = .drawableContract\n                let color=drawable.texture')
s=exact(s,'                guard let cmd=queue.makeCommandBuffer()else','                renderPhase = .commandCreate\n                guard let cmd=queue.makeCommandBuffer()else')
s=exact(s,'                _=try gpu.encode(p,authority','                renderPhase = .encode\n                _=try gpu.encode(p,authority')
s=exact(s,'                let identity=try session.drawableIdentity','                renderPhase = .identity\n                let identity=try session.drawableIdentity')
s=exact(s,'            let i=submitted.identity\n            guard proof.submit','            let i=submitted.identity\n            renderPhase = .submitReceipt\n            guard proof.submit')
s=exact(s,'        do{\n            switch decision {','        renderPhase = .baseline\n        do{\n            switch decision {')
s=exact(s,'            audioLease=audio?.begin(.city);notice="City · driving";refresh()','            renderFailure.acceptedFirstPresentation()\n            audioLease=audio?.begin(.city);notice="City · driving";refresh()')
s=exact(s,'            try session.restart()\n            clearStreetGuide()','            try session.restart()\n            renderFailure.restarted()\n            clearStreetGuide()')
s=exact(s,'            if let observedTick{report["cityLastPresentedTick"]=observedTick}','''            if let failure=renderFailure.last,let bytes=try? JSONEncoder().encode(failure),let obj=try? JSONSerialization.jsonObject(with:bytes){report["cityRenderFailure"]=obj}
            if let observedTick{report["cityLastPresentedTick"]=observedTick}''')
new[f]=s
new['CityRenderFailureEvidence.swift']=(here/'CityRenderFailureEvidence.swift').read_text()
f='TidalSportSession.swift';s=(base/f).read_text()
s=exact(s,'        let obstacles:[String]\n    }\n    private(set) var lastRefusalDetail','''        let obstacles:[String]
        let pose:[String:Double]
        let supportSection:String?
        let overlaps:[TidalObstacleField.Hit]
    }
    private(set) var lastRefusalDetail''')
s=exact(s,'speed:Double,obstacles:[String]=[]) {\n        lastRefusalDetail = .init(site:site,x:x,z:z,y:y,supportY:supportY,azimuth:azimuth,speed:speed,obstacles:Array(obstacles.prefix(8)))','''speed:Double,obstacles:[String]=[],pose:[String:Double]=[:],supportSection:String?=nil,overlaps:[TidalObstacleField.Hit]=[]) {
        lastRefusalDetail = .init(site:site,x:x,z:z,y:y,supportY:supportY,azimuth:azimuth,speed:speed,obstacles:Array(obstacles.prefix(8)),
            pose:pose,supportSection:supportSection,overlaps:Array(overlaps.prefix(8)))''')
needle='''                noteRefusal("airborneObstacleOverlap",x:x,z:z,y:y,supportY:selected.y,azimuth:moved.azimuth,speed:hypot(mx,mz),obstacles:hitBuffer.prefix(8).map{$0.id})'''
s=exact(s,needle,'''                // Capture only the rejected candidate; no event/allocation on good ticks.
                let q=nextTyres.suspension
                noteRefusal("airborneObstacleOverlap",x:x,z:z,y:y,supportY:selected.y,azimuth:moved.azimuth,speed:hypot(mx,mz),obstacles:hitBuffer.prefix(8).map{$0.id},
                    pose:["mx":mx,"mz":mz,"verticalVelocity":flight.velocity,"pitch":pitch,"bank":bank,"grade":grade,
                          "rigidRoll":q.tumbleRoll,"rigidPitch":q.tumblePitch,"yawRate":rate,"flightRate":q.flightRate,"bankRate":q.bankRate,
                          "suspensionRoll":q.roll,"suspensionPitch":q.pitch,"deflection":q.deflection],
                    supportSection:selected.section,overlaps:Array(hitBuffer.prefix(8)))''')
new[f]=s
f='TidalLiveController.swift';s=(base/f).read_text()
s=exact(s,'                let candidate=detail.map{["x":$0.x,"z":$0.z,"y":$0.y,"supportY":$0.supportY,"azimuth":$0.azimuth,"speed":$0.speed]} ?? [:]','''                let candidate:[String:Double]=detail.map{["x":$0.x,"z":$0.z,"y":$0.y,"supportY":$0.supportY,"azimuth":$0.azimuth,"speed":$0.speed].merging($0.pose){old,_ in old}} ?? [:]
                let q=prior.tyres.suspension
                let priorPose:[String:Double]=["x":prior.x,"z":prior.z,"y":prior.y,"azimuth":prior.azimuth,"speed":prior.speed,"verticalVelocity":prior.flight.velocity,
                    "mx":prior.mx,"mz":prior.mz,"pitch":prior.pitch,"bank":prior.bank,"grade":prior.grade,"rigidRoll":q.tumbleRoll,"rigidPitch":q.tumblePitch,
                    "yawRate":prior.yawRate,"flightRate":q.flightRate,"bankRate":q.bankRate,"suspensionRoll":q.roll,"suspensionPitch":q.pitch,"deflection":q.deflection]
                let hits=(detail?.overlaps ?? []).map{h in TidalLiveDiagnostics.ProxyOverlap(id:h.id,depth:h.depth,normalX:h.normal.x,normalZ:h.normal.y,bottom:h.bottom,top:h.top)}''')
s=exact(s,'                    prior:["x":prior.x,"z":prior.z,"y":prior.y,"azimuth":prior.azimuth,"speed":prior.speed,"verticalVelocity":prior.flight.velocity],\n                    command:input,candidate:candidate,obstacles:detail?.obstacles ?? [])','                    prior:priorPose,command:input,candidate:candidate,obstacles:detail?.obstacles ?? [],candidateSupport:detail?.supportSection,proxyOverlaps:hits)')
new[f]=s
f='TidalLiveDiagnostics.swift';s=(base/f).read_text()
s=exact(s,'    mutating func recordPhysicsRefusal(cause:String','    struct ProxyOverlap {let id:String;let depth,normalX,normalZ,bottom,top:Double}\n    mutating func recordPhysicsRefusal(cause:String')
s=exact(s,'        candidate:[String:Double],obstacles:[String]) {','        candidate:[String:Double],obstacles:[String],candidateSupport:String?=nil,proxyOverlaps:[ProxyOverlap]=[]) {')
s=exact(s,'        let receipt:[String:Any]=[','        var receipt:[String:Any]=[')
s=exact(s,'        refusals.append(receipt)','''        if let s=candidateSupport{receipt["candidateSupport"]=Self.text(s)}
        if !proxyOverlaps.isEmpty{receipt["uprightProxyOverlaps"]=proxyOverlaps.prefix(8).map{h ->[String:Any] in
            ["id":Self.text(h.id),"geometry":Self.finite(["depth":h.depth,"normalX":h.normalX,"normalZ":h.normalZ,"bottom":h.bottom,"top":h.top])]}
        }
        refusals.append(receipt)''')
new[f]=s
assert len(new)==6
out.mkdir()
for p in base.glob('*.swift'):(out/p.name).write_bytes(new[p.name].encode() if p.name in new else p.read_bytes())
(out/'CityRenderFailureEvidence.swift').write_text(new['CityRenderFailureEvidence.swift'])
roster={p.name:H(p.read_bytes())for p in out.glob('*.swift')};assert len(roster)==444 and {n for n in roster if roster[n]!=files.get(n)}==set(new)
print(json.dumps({'base':H(C(files)),'candidate':H(C(roster)),'changed':{n:roster[n] for n in new}},sort_keys=True))
