#!/usr/bin/env python3
"""Only isolated host/source proof, no product activation or runtime travel."""
from pathlib import Path
import hashlib,json,sys,shutil
src,out,archive,coordinator=map(Path,sys.argv[1:])
def sha(b):return hashlib.sha256(b).hexdigest()
def graph(p):
 f={q.name:sha(q.read_bytes()) for q in p.iterdir()};assert len(f)==344
 return sha((json.dumps(f,sort_keys=True,separators=(',',':'))+'\n').encode())
assert not out.exists() and graph(src)=='acc3e3c66bf3db23678c0932147f6f75a8be4f698fea160fbfbca3e6d822b7aa'
assert sha(archive.read_bytes())=='230e462749eb84c54a60c22d27611e67713939daececd687f7237ceb1a41adf7'
a=json.loads(archive.read_bytes())
assert sha(coordinator.read_bytes())=='7e39983abe4a4eaf09ffbbe82a5d6d7514a1f4013ad61ef4728c282892e5c04f'
shutil.copytree(src,out)
def change(file,pairs):
 p=out/file;s=p.read_text()
 for old,new,count in pairs:
  assert s.count(old)==count,(file,old,s.count(old),count);s=s.replace(old,new)
 p.write_text(s)
def one(old,new):return old,new,1
rows={r['id']:r for r in a['streetRecords']}
defs=[]
for idx in [116,117]:
 tile=next(t for t in a['tiles'] if t['id']==idx);groups={}
 for i in tile['streetOwned']:groups.setdefault(rows[i]['kind'],[]).append(i)
 street=','.join(f'("{kind}",{ids},true)' for kind,ids in sorted(groups.items()))
 statics=[]
 for s in a['staticRecords']:
  if s['serial'] not in tile['staticOwned']:continue
  name='"reef-lock"' if s.get('districtFixture') else 'nil'
  statics.append(f'{s["serial"]}:.init(kind:"{s["kind"]}",area:1,heliosPost:nil,groundedFace:false,districtFixture:{name})')
 defs.append(f'    private static let shore{idx}=Owner(id:{idx},region:1,pool:nil,statics:[{",".join(statics)}],streets:streets([{street}]))')
change('CityTileArchive.swift',[
one('let tapeBeachShelter:Bool?','let tapeBeachShelter:Bool?\n    let districtFixture:String?'),
one('let kind:String,area:Int,heliosPost:Bool?,groundedFace:Bool','''let kind:String,area:Int,heliosPost:Bool?,groundedFace:Bool,districtFixture:String?
        init(kind:String,area:Int,heliosPost:Bool?,groundedFace:Bool,districtFixture:String?=nil){
            self.kind=kind;self.area=area;self.heliosPost=heliosPost;self.groundedFace=groundedFace;self.districtFixture=districtFixture
        }'''),
one('q.extensionMouth==nil && q.marketCounter==nil','q.districtFixture==districtFixture && q.extensionMouth==nil && q.marketCounter==nil'),
one('guard legacy || marble || ordinary || damage || additional?.acceptsStatic(self)==true,','guard (districtFixture==nil || additional?.acceptsStatic(self)==true),legacy || marble || ordinary || damage || additional?.acceptsStatic(self)==true,'),
one('    func region(_ id:Int)->Int?', '\n'.join(defs)+'''
    static let source116117Halo=Self(schema:116117,staticCount:219,streetCount:1896,bytes:1038166,
        leaf:"terrain-private-lastlight-halo116117.json",sha:"230e462749eb84c54a60c22d27611e67713939daececd687f7237ceb1a41adf7",checkpointZ:-360...360,checkpointXMax:360,owners:[north,east,south,wave137,wave155,wave173,wave191,wave206,wave208,wave209,halo152,halo153,shore116,shore117],refusesUnqualifiedStreetContacts:true)
    func region(_ id:Int)->Int?'''),
one('source152,source153Halo\n','source152,source153Halo,source116117Halo\n'),
one('case .source153Halo:return .source153Halo;default','case .source153Halo:return .source153Halo;case .source116117Halo:return .source116117Halo;default'),
one('    var damageFamily:Bool','''    var sourceLightHalo:Bool{self == .source153Halo || self == .source116117Halo}
    var haloOnlyIDs:Set<Int>{self == .source116117Halo ? [116,117,153] : self == .source153Halo ? [153] : []}
    var damageFamily:Bool'''),
one('if self == .source153Halo{return true}','''if self == .source153Halo{return true}
        #if HIGHWAY_CITY_LASTLIGHT116117_EVENT_QUALIFICATION
        if self == .source116117Halo{return true}
        #endif'''),
('.source153Halo:preconditionFailure','.source153Halo,.source116117Halo:preconditionFailure',4),
one('scope == .source153Halo && t.id==153','scope.sourceLightHalo && t.id==153'),
one('let w=CityTileGrid.wallHull+b.w*0.5+trim,d=CityTileGrid.wallHull+b.d*0.5+trim','''// Exact original region1 rock *broad phase* envelope only.
            // No rock top/curved contact solver or center authority.
            let rock=b.kind=="rock" && b.area==1 && [273,274,275].contains(b.serial)
            let w=CityTileGrid.wallHull+(rock ? b.w*0.66:b.w*0.5+trim),d=CityTileGrid.wallHull+(rock ? b.d*0.66:b.d*0.5+trim)''')])
change('CityHeliosAdmission.swift',[
one('fileprivate let haloOnly153:Bool','fileprivate let haloOnlyIDs:Set<Int>'),
one('haloOnly153=false','haloOnlyIDs=[]'),
one('haloOnly153=archive.scope == .source153Halo','haloOnlyIDs=archive.scope.haloOnlyIDs'),
one('!(scope.haloOnly153 && p.id==153)','!scope.haloOnlyIDs.contains(p.id)')])
change('CityContact.swift',[
('archive.scope == .source153Halo','archive.scope.sourceLightHalo',2),
one('guard tile.floorRamps.isEmpty else','guard !archive.scope.haloOnlyIDs.contains(id),tile.floorRamps.isEmpty else')])
change('CityCheckpoint.swift',[
one('private let haloOnly153:Bool','private let haloOnlyIDs:Set<Int>'),
one('haloOnly153=archive.scope == .source153Halo','haloOnlyIDs=archive.scope.haloOnlyIDs'),
('archive.scope == .source153Halo','archive.scope.sourceLightHalo',2),
one('(haloOnly153 && id==153)','(haloOnlyIDs.contains(153) && id==153)'),
one('if haloOnly153,try CityTileGrid.owner(x,z)==153','if try haloOnlyIDs.contains(CityTileGrid.owner(x,z))')])
change('CityGroundedWallResponse.swift',[
one('archive.scope == .source153Halo','archive.scope.sourceLightHalo'),
one('var next=old,strike:CityWallStrike?,ledger=shelters','guard !archive.scope.haloOnlyIDs.contains(tile) else{throw CityWallError.unsupportedScope}\n        var next=old,strike:CityWallStrike?,ledger=shelters')])
change('CityStreetResponse.swift',[
one('archive.scope == .source153Halo','archive.scope.sourceLightHalo'),
one('let x=p.support.x,z=p.support.z,ids=try window.streetCandidateIDs(x:x,z:z)','''let x=p.support.x,z=p.support.z
        guard try !archive.scope.haloOnlyIDs.contains(CityTileGrid.owner(x,z)) else{throw CityStreetResponseError.unsupportedScope}
        let ids=try window.streetCandidateIDs(x:x,z:z)''')])
change('CityHeliosProductBindingX44.swift',[
one('source152,source153Halo\n','source152,source153Halo,source116117Halo\n'),
one('case .source153Halo:return .source153Halo}','case .source153Halo:return .source153Halo;case .source116117Halo:return .source116117Halo}'),
one('.source153Halo:return scope.extraEnabled','.source153Halo,.source116117Halo:return scope.extraEnabled'),
one('.source153Halo].filter','.source153Halo,.source116117Halo].filter')])
change('CityVehicleMotion.swift',[
one('let overdrive=0.0,extraSoloNitro=0.0','let overdrive:Double,extraSoloNitro=0.0'),
one('usesSelectedPriorFloor:Bool=false)throws->CityMotionPrepared','usesSelectedPriorFloor:Bool=false,sourceLightOverdrive:Double=0)throws->CityMotionPrepared'),
one('free:true,citySport:true,streetClutch:prior.kind == .terrain,practice:false,reverse:reverse)','free:true,citySport:true,streetClutch:prior.kind == .terrain,practice:false,reverse:reverse,overdrive:sourceLightOverdrive)')])
change('CityVehicleControls.swift',[
one('r.overdrive==0,r.extraSoloNitro==0','(r.overdrive==0 || r.overdrive==0.063),r.extraSoloNitro==0'),
one('d.axleTorque=d.torque*ratio*setup.finalDrive*setup.efficiency\n        if r.reverse{','if r.overdrive != 0 {d.torque*=1+r.overdrive}\n        d.axleTorque=d.torque*ratio*setup.finalDrive*setup.efficiency\n        if r.reverse{')])
change('CityVehicleSession.swift',[
('archive.scope == .source153Halo','archive.scope.sourceLightHalo',2),
one('private let trafficGround:CityTrafficOnlyTerrain?','''private let sourceLightAllowed:Bool
    private(set) var sourceAppliedLight:SourceAppliedLight?
    private let trafficGround:CityTrafficOnlyTerrain?'''),
one('self.trafficGround=trafficGround','sourceLightAllowed=lastLightSlotWitness\n        self.trafficGround=trafficGround'),
one('func step(_ command:PassAssistCommand,lease token:CityTileLease,dt:Double=1.0/120.0)throws','func step(_ command:PassAssistCommand,lease token:CityTileLease,dt:Double=1.0/120.0,sourceLightPlan:LightPreMotionPlan?=nil)throws'),
one('let old=snapshot\n        guard dt==1.0/120.0','''let old=snapshot
        var controlInput=old.controls
        let e=sourceLightPlan?.effects
        if let plan=sourceLightPlan,let e {
            // Fixed source-only no-bots, no-nitro full-throttle witness.
            guard sourceLightAllowed,plan.predecessorTick==old.ticks,plan.targetTick==old.ticks+1,
                  e.active,e.suppressFreeDriveNitroRule,!e.event.release,!e.event.retired,
                  (e.rank==1 && e.overdrive==0 && e.event.refill==0 || e.rank==2 && e.overdrive==0.063 && (e.event.refill==0 || e.event.refill==0.55)),
                  command.throttle==1,command.steer==0,command.brake==0,command.handbrake==0,!command.nitro else{throw CitySessionError.invalidCandidate}
            if e.event.refill != 0 {
                controlInput.assists.tank=min(1,controlInput.assists.tank+e.event.refill)
                controlInput.assists.empty=false
            }
        }
        guard dt==1.0/120.0'''),
one('usesSelectedPriorFloor:wall != nil)','usesSelectedPriorFloor:wall != nil,sourceLightOverdrive:e?.overdrive ?? 0)'),
one('controls.candidate(state:old.controls,input:','controls.candidate(state:controlInput,input:'),
one('if let greenStartKernel{\n            guard let before=old.greenStartHistory','''if e != nil { // Original active arena returns before GreenStart.tryAt.
            green=old.greenStartHistory
        }else if let greenStartKernel{
            guard let before=old.greenStartHistory'''),
one('snapshot=next\n        return next\n    }\n}', '''snapshot=next
        if let e {
            sourceAppliedLight = .init(tick:next.ticks,effects:e,tankBefore:old.controls.assists.tank,
                tankAfterRefill:controlInput.assists.tank,emptyAfterRefill:controlInput.assists.empty,
                actualTorque:next.controls.drivetrain.torque,actualAxleTorque:next.controls.drivetrain.axleTorque)
        }
        return next
    }
}''')])
# Exact previous independent coordinator plus host-only actual observation receipt.
p=out/'NativeLightRound.swift'
p.write_text(p.read_text()+'\n'+coordinator.read_text()+'''
struct SourceAppliedLight:Equatable {
    let tick:Int,effects:LightPreMotionEffects
    let tankBefore,tankAfterRefill:Double,emptyAfterRefill:Bool
    let actualTorque,actualAxleTorque:Double
}
struct SourceLightHostTrace:Equatable {
    var attempted=0,committed=0,refillCommits=0
    var last:SourceAppliedLight?
    var rejected:LightMotionRetirement?
    var rejectedAttempt:LightPreMotionEffects?
}
enum SourceLightHostError:Error {case unsupported,unmatched}
''')
change('CityPracticeStage.swift',[
one('helios.scope == .source153Halo && start == .lastLightSlot0','helios.scope.sourceLightHalo && start == .lastLightSlot0'),
one('recovery.archive.scope == .source153Halo && recovery.archive.scope.extraEnabled','recovery.archive.scope.sourceLightHalo && recovery.archive.scope.extraEnabled'),
one('private let stageID=UUID()','''private let stageID=UUID()
    // Isolated source oracle; original topology receipt is source-side
    // evidence, not native physical course admission or native travel.
    private var sourceLightOracle:NativeLightMotionCoordinator?
    private var sourceLightOwner:ObjectIdentifier?
    private var sourceLightStarted=false
    private(set) var sourceLightHostTrace=SourceLightHostTrace()
    private func sourceLightObservation(_ s:CitySessionSnapshot)throws->LightDriverObservation {
        guard let warp=s.recoveryWarp,s.ground.kind == .terrain,!s.pose.body.airborne,
              s.pose.body.x == -3,s.pose.body.altitude==s.ground.y,s.ground.y==0 else{throw SourceLightHostError.unsupported}
        return .init(point:.init(x:s.pose.body.x,z:s.pose.body.z),azimuth:s.pose.body.azimuth,
            altitude:s.pose.body.altitude,groundHeight:s.ground.y,warp:warp,ridge:false,prototype:false,away:false)
    }
    fileprivate func installSourceLightOracle(before:LightDriverObservation,entry:LightDriverObservation)throws{
        guard phase == .paused(.initial),session.snapshot.ticks==0,sourceLightOracle==nil,
              recoveryResources?.archive.scope.sourceLightHalo==true,entry.point == .init(x:-3,z:-104),
              before.point == .init(x:0,z:127),before.warp==0,entry.warp==1 else{throw SourceLightHostError.unsupported}
        let actual=try sourceLightObservation(session.snapshot)
        guard actual.point==entry.point,actual.azimuth==entry.azimuth,actual.altitude==entry.altitude,actual.groundHeight==entry.groundHeight,actual.warp==entry.warp else{throw SourceLightHostError.unsupported}
        let course=try NativeLightCourse(),oracle=NativeLightMotionCoordinator(owner:stageID,course:course)
        let ticket=try oracle.request(owner:stageID,bots:false,seed:123,current:before,ordinaryCity:true,practice:false,streetDuel:false)
        // The attached event oracle consumes the authenticated ORIGINAL
        // source graph/entry only. This never represents native course
        // terrain coverage; real native admission remains independent.
        try oracle.admit(owner:stageID,.init(ticket:ticket,tick:0,driver:actual,coveredNodes:Set(course.nodes.map(\\.id))))
        sourceLightOracle=oracle;sourceLightOwner=ObjectIdentifier(session)
    }
    private func sourceLightTick(_ actualStep:(LightPreMotionPlan?)throws->CitySessionSnapshot)throws->CitySessionSnapshot{
        guard let oracle=sourceLightOracle,sourceLightOwner==ObjectIdentifier(session) else{throw SourceLightHostError.unsupported}
        let prior=session.snapshot,appliedBefore=session.sourceAppliedLight
        let observation=try sourceLightObservation(prior)
        var actual:CitySessionSnapshot?,motionFailure:Error?
        sourceLightHostTrace.attempted+=1
        let outcome=try oracle.tick(owner:stageID,predecessorTick:prior.ticks,targetTick:prior.ticks+1,previous:observation,
            geometry:{_,_,_ in nil}) {plan in
            do{
                let next=try actualStep(plan)
                guard let applied=self.session.sourceAppliedLight,applied.tick==next.ticks,
                      next==self.session.snapshot,applied != appliedBefore else{throw SourceLightHostError.unmatched}
                actual=next
                return .init(plan:plan,actualOwner:self.stageID,actualPredecessorTick:prior.ticks,
                    actualCommittedTick:next.ticks,effectObservation:applied.effects,
                    actualPostMotion:try self.sourceLightObservation(next),disposition:.committedExact)
            }catch{
                motionFailure=error
                self.sourceLightHostTrace.rejectedAttempt=plan.effects
                let unchanged=self.session.snapshot==prior && self.session.sourceAppliedLight==appliedBefore
                return .init(plan:plan,actualOwner:self.stageID,actualPredecessorTick:prior.ticks,
                    actualCommittedTick:self.session.snapshot.ticks,effectObservation:nil,actualPostMotion:nil,
                    disposition:unchanged ? .refusedNoEffect:.uncertain)
            }
        }
        switch outcome{
        case .committed(let effects):
            guard let actual,let applied=session.sourceAppliedLight,applied.effects==effects else{throw SourceLightHostError.unmatched}
            sourceLightHostTrace.committed+=1
            if applied.effects.event.refill != 0{sourceLightHostTrace.refillCommits+=1}
            sourceLightHostTrace.last=applied
            return actual
        case .retired(let fault):
            sourceLightHostTrace.rejected=fault
            throw motionFailure ?? SourceLightHostError.unmatched
        }
    }'''),
one('private func freeze(_ next:CityStagePhase) {','''private func freeze(_ next:CityStagePhase) {
        if let sourceLightOracle{_=try? sourceLightOracle.stop(owner:stageID)}'''),
one('func resume()throws->CityStageRun {\n        guard !acceptingFrame','''func resume()throws->CityStageRun {
        if sourceLightOracle != nil && sourceLightStarted{throw SourceLightHostError.unsupported}
        guard !acceptingFrame'''),
one('heliosAdmission=prepared;run=next;phase = .running;routeStopEvidence=nil','heliosAdmission=prepared;run=next;phase = .running;routeStopEvidence=nil\n        if sourceLightOracle != nil{sourceLightStarted=true}'),
one('''                if let admission=heliosAdmission{
                    _=try admission.admit(request:request,liveRun:run,lease:session.lease)''','''                func actualStep(_ plan:LightPreMotionPlan?)throws->CitySessionSnapshot{
                if let admission=heliosAdmission{
                    _=try admission.admit(request:request,liveRun:run,lease:session.lease)'''),
one('let committed=try session.step(batch,lease:session.lease);done+=1','''return try session.step(batch,lease:session.lease,sourceLightPlan:plan)
                }
                let committed=try sourceLightOracle != nil ? sourceLightTick(actualStep):actualStep(nil);done+=1'''),
one('func recoveryPoint(run request:CityStageRun)throws->CityStageRecoveryReceipt? {','func recoveryPoint(run request:CityStageRun)throws->CityStageRecoveryReceipt? {\n        guard sourceLightOracle==nil else{throw SourceLightHostError.unsupported}'),
one('func restart()throws {\n','func restart()throws {\n        guard sourceLightOracle==nil else{throw SourceLightHostError.unsupported}\n'),
one('    static func qualificationForDamageHost(','''    #if HIGHWAY_CITY_LASTLIGHT116117_EVENT_QUALIFICATION
    static func qualificationForSourceEventHost(_ a:CityStageAssets,physical:CityHeliosProductAssets,before:LightDriverObservation,entry:LightDriverObservation,
          streamDigest:NativeAssetCatalog.StreamDigest,digest:@escaping(Data)throws->String)throws->CityHeliosProductSession {
        guard physical.scope.sourceLightHalo,physical.scope.extraEnabled else{throw Failure.invalidStage}
        let actual=try CityPracticeStage.openHeliosPhysicalHost(a,physical:physical,start:.lastLightSlot0,streamDigest:streamDigest,digest:digest)
        try actual.installSourceLightOracle(before:before,entry:entry)
        return try .init(stage:actual,gate:.physicalQualificationOnly,sourceID:152,fixtureHalo:true)
    }
    var sourceEventTraceForHost:SourceLightHostTrace{stage.sourceLightHostTrace}
    #endif
    static func qualificationForDamageHost(''')])
assert graph(out)=='063ef17fa361d49798c73097e9367044740fdeb7cbf68d35a49d0b80c4c9561d'
print('graph',graph(out))
