"""Schema 6 damage candidate, exact 38 original tiles. No activation."""
from pathlib import Path
import hashlib,json,sys
HERE=Path(__file__).resolve().parent
BASE='b6e99fc427be33ba5057bd9a54293e57ac8a87939ea439a3d7c9b042b0e95575'
def sha(b):return hashlib.sha256(b).hexdigest()
def digest(files):return sha((json.dumps({n:sha(b) for n,b in files.items()},sort_keys=True,separators=(',',':'))+'\n').encode())
def need(ok,msg):
 if not ok:raise ValueError(msg)
def edit(s,a,b):
 need(s.count(a)==1,'seam '+a);return s.replace(a,b,1)
def transform(out):
 need(len(out)==304 and digest(out)==BASE,'exact prior Orbital graph');out=dict(out)
 def patch(n,ops):
  s=out[n].decode()
  for a,b in ops:s=edit(s,a,b)
  out[n]=s.encode()
 patch('CityTileArchive.swift',[
 ('    static let asterionOwnerIDs =','    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()\n    static let damageStaticIDs = asterionStaticIDs+[370,371,419,420,673,675,678,680,682,1172,1173,1174,1175,1176,1177,1178,1179,1180]\n    static let asterionOwnerIDs ='),
 ('asterionOwnerIDs.contains(ownerID) && ownerID != 132','(asterionOwnerIDs.contains(ownerID) || [148,167].contains(ownerID)) && ownerID != 132'),
 ('    let rail:MouthRail?\n    var requiresMouthSolver','    let rail:MouthRail?\n    let tapeBeachShelter:Bool?\n    let shelterId:Int?\n    var requiresMouthSolver'),
 ('fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false) throws {\n        let f=CityTileGrid.finite\n        let legacy','fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false) throws {\n        let f=CityTileGrid.finite\n        let legacy'),
 ('        guard legacy || marble || ordinary,','''        let damage=allowDamage && area==3 && ["marble","column","sceneProp"].contains(kind) && CityTileGrid.damageStaticIDs.contains(serial) && rail==nil && extensionMouth==nil && heliosPost==nil && marketCounter==nil && meetGate==nil
        guard (tapeBeachShelter==nil && shelterId==nil) || (allowDamage && tapeBeachShelter==true && shelterId==3 && (1172...1180).contains(serial)) else{throw CityTileError.invalidGeometry}
        guard legacy || marble || ordinary || damage,'''),
 ('    let across:Bool?\n    fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false)','    let across:Bool?\n    let sibling:Int?\n    fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false)'),
 ('        guard kinds.contains(kind) || marbleShape || asterionShape,','''        let damage=allowDamage && (kind=="marbleGatePost" && [11308,11309].contains(id) || kind=="urn" && [9,31,2637,2641,2648,3043].contains(id) || kind=="timber" && [9788,9789].contains(id))
        guard sibling==nil || (allowDamage && kind=="marbleGatePost" && [11308,11309].contains(id) && sibling==22617-id) else{throw CityTileError.invalidGeometry}
        guard kinds.contains(kind) || marbleShape || asterionShape || damage,'''),
 ('case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44','case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45'),
 ('case .qualifiedAsterionX44:return CityTileGrid.qualifiedAsterionX44IDs}','case .qualifiedAsterionX44:return CityTileGrid.qualifiedAsterionX44IDs;case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs}'),
 ('case .qualifiedAsterionX44:return 5}','case .qualifiedAsterionX44:return 5;case .qualifiedAsterionDamageX45:return 6}'),
 ('case .qualifiedAsterionX44:return 142}','case .qualifiedAsterionX44:return 142;case .qualifiedAsterionDamageX45:return 160}'),
 ('case .qualifiedAsterionX44:return 1340}','case .qualifiedAsterionX44:return 1340;case .qualifiedAsterionDamageX45:return 1414}'),
 ('fileprivate var payloadLimit:Int {self == .qualifiedAsterionX44 ?','fileprivate var payloadLimit:Int {self == .qualifiedAsterionDamageX45 ? 760816:self == .qualifiedAsterionX44 ?'),
 ('        let wire:Wire\n        do {wire=try JSONDecoder().decode(Wire.self,from:data)}','''        if scope == .qualifiedAsterionDamageX45 {
            guard data.count==760816,CityArchiveDigest.hex(data)=="52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4" else{throw CityTileError.unsupportedSource}
        }
        let wire:Wire
        do {wire=try JSONDecoder().decode(Wire.self,from:data)}'''),
 ('for s in wire.staticRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44)}','for s in wire.staticRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45,allowDamage:scope == .qualifiedAsterionDamageX45)}'),
 ('for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44)}','for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45,allowDamage:scope == .qualifiedAsterionDamageX45)}'),
 ('t.region==(CityTileGrid.asterionOwnerIDs.contains(t.id) ? 3:4)','t.region==((CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4)'),
 ('if scope == .qualifiedAsterionX44 && CityTileGrid.asterionOwnerIDs.contains(t.id) {','if (scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45) && (CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) {'),
 ('CityTileGrid.asterionStaticIDs.contains($0.serial) && !$0.requiresMouthSolver','(scope == .qualifiedAsterionDamageX45 ? CityTileGrid.damageStaticIDs:CityTileGrid.asterionStaticIDs).contains($0.serial) && !$0.requiresMouthSolver'),
 ('scope == .qualifiedHelios132X42 || scope == .qualifiedAsterionX44) && !CityTileGrid.qualifiedWestIDs','scope == .qualifiedHelios132X42 || scope == .qualifiedAsterionX44 || scope == .qualifiedAsterionDamageX45) && !CityTileGrid.qualifiedWestIDs')])
 patch('CityStreetResponse.swift',[
 ('    fileprivate(set) var audio:CityStreetHit?','    fileprivate(set) var audio:CityStreetHit?\n    fileprivate(set) var shelterAudio:CityShelterLedger.Event?\n    fileprivate(set) var shelters=CityShelterLedger()'),
 ('    init(){} // Only the source kernel can advance this local history.','''    init(){} // Only the source kernel can advance this local history.
    func afterWall(_ receipt:CityWallReceipt)throws->Self {
        guard receipt.shelters.revision>=shelters.revision else{throw CityStreetResponseError.invalidHistory}
        var next=self;next.shelters=receipt.shelters
        if let event=receipt.shelterEvent{next.shelterAudio=event;next.audio=nil}
        return next
    }'''),
 ('guard site.id != 11308,site.id != 11309 else{throw CityStreetResponseError.unsupportedSite(site.id)}','''if [11308,11309].contains(site.id){
            guard archive.scope == .qualifiedAsterionDamageX45,let sibling=site.sibling,sibling==22617-site.id else{throw CityStreetResponseError.unsupportedSite(site.id)}
            if history.active.contains(where:{$0.id==sibling && live($0,t)}){return false}
        }'''),
 ('history.queue.append(hit);history.audio=hit','history.queue.append(hit);history.audio=hit;history.shelterAudio=nil'),
 ('            // No fractured static shelter in the fresh local Helios lane.','            if archive.scope == .qualifiedAsterionDamageX45 {try next.shelters.restore(time:time,x:p.support.x,z:p.support.z)}')])
 patch('CityGroundedWallResponse.swift',[
 ('    let originalCandidates:Int\n}','    let originalCandidates:Int\n    var shelters=CityShelterLedger()\n    var shelterEvent:CityShelterLedger.Event?=nil\n}'),
 ('selection:CitySelectedFloor,support:CityVehicleSupportOwner,lease token:CityTileLease)throws->CityWallReceipt{','selection:CitySelectedFloor,support:CityVehicleSupportOwner,lease token:CityTileLease,shelters:CityShelterLedger = .init(),time:Double=0)throws->CityWallReceipt{'),
 ('previousY:previousY,floor:selection.floor,window:w){id,p in','previousY:previousY,floor:selection.floor,window:w,shelters:shelters,time:time){id,p in'),
 ('query:(Int,CityWallBody)throws->CityStockWallContact?)throws->CityWallReceipt{','shelters:CityShelterLedger = .init(),time:Double=0,query:(Int,CityWallBody)throws->CityStockWallContact?)throws->CityWallReceipt{'),
 ('        var next=old,strike:CityWallStrike?','        var next=old,strike:CityWallStrike?,ledger=shelters\n        var event:CityShelterLedger.Event?\n        guard archive.scope == .qualifiedAsterionDamageX45 || ledger.brokenIDs.isEmpty else{throw CityWallError.unsupportedScope}'),
 ('            let p=next.body\n            guard let hit','            if ledger.hides(collider){continue}\n            let p=next.body\n            guard let hit'),
 ('guard (collider.kind=="tower" || marble || ordinary),collider.rail==nil','let damage=archive.scope == .qualifiedAsterionDamageX45 && CityTileGrid.damageStaticIDs.contains(id) && collider.area==3 && ["marble","column","sceneProp"].contains(collider.kind)\n            guard (collider.kind=="tower" || marble || ordinary || damage),collider.rail==nil'),
 ('            strike=try apply(&next,hit:hit,collider:collider)','''            strike=try apply(&next,hit:hit,collider:collider)
            if let strike,collider.tapeBeachShelter==true {
                event=try ledger.fracture(collider,time:time,normalSpeed:strike.speed,vx:p.mx,vz:p.mz)
            }'''),
 ('return .init(state:next,readout:readout(next.body),strike:strike,originalCandidates:ids.count)','return .init(state:next,readout:readout(next.body),strike:strike,originalCandidates:ids.count,shelters:ledger,shelterEvent:event)'),
 ('func candidate(_ old:CityWallState,previousY:Double,lease token:CityTileLease)throws->CityWallReceipt{','func candidate(_ old:CityWallState,previousY:Double,lease token:CityTileLease,shelters:CityShelterLedger = .init(),time:Double=0)throws->CityWallReceipt{'),
 ('let floor=try contact.floor(x:b.x,z:b.z,altitude:b.altitude,lease:token)','let floor=try contact.floor(x:b.x,z:b.z,altitude:b.altitude,lease:token,shelters:shelters)'),
 ('previousY:previousY,floor:floor,window:w){id,p in','previousY:previousY,floor:floor,window:w,shelters:shelters,time:time){id,p in')])
 patch('CityContact.swift',[
 ('func floor(x:Double,z:Double,altitude:Double,lease:CityTileLease)throws->CityFloorSupport{','func floor(x:Double,z:Double,altitude:Double,lease:CityTileLease,shelters:CityShelterLedger = .init())throws->CityFloorSupport{'),
 ('            if slab.rail != nil{','            if shelters.hides(slab){continue}\n            if slab.rail != nil{'),
 ('func insideSolid(x:Double,y:Double,z:Double,margin:Double=0,lease:CityTileLease)throws->Bool {','func insideSolid(x:Double,y:Double,z:Double,margin:Double=0,lease:CityTileLease,shelters:CityShelterLedger = .init())throws->Bool {'),
 ('            if y<=b.y || y>=b.top ||','            if shelters.hides(b){continue}\n            if y<=b.y || y>=b.top ||')])
 patch('CityVehicleSupport.swift',[
 ('func recoveryFloor(x:Double,z:Double,lease:CityTileLease)throws->CityFloorSupport{','func recoveryFloor(x:Double,z:Double,lease:CityTileLease,shelters:CityShelterLedger = .init())throws->CityFloorSupport{'),
 ('return try contact.floor(x:x,z:z,altitude:base,lease:lease)','return try contact.floor(x:x,z:z,altitude:base,lease:lease,shelters:shelters)'),
 ('func recoveryInsideSolid(x:Double,y:Double,z:Double,lease:CityTileLease)throws->Bool{','func recoveryInsideSolid(x:Double,y:Double,z:Double,lease:CityTileLease,shelters:CityShelterLedger = .init())throws->Bool{'),
 ('return try contact.insideSolid(x:x,y:y,z:z,margin:2.5,lease:lease)','return try contact.insideSolid(x:x,y:y,z:z,margin:2.5,lease:lease,shelters:shelters)'),
 ('func prepareRecovery(x:Double,z:Double,clock:Double,lease:CityTileLease)throws->CityWheelRecoveryPreparation{','func prepareRecovery(x:Double,z:Double,clock:Double,lease:CityTileLease,shelters:CityShelterLedger = .init())throws->CityWheelRecoveryPreparation{'),
 ('let floor=try recoveryFloor(x:x,z:z,lease:lease)','let floor=try recoveryFloor(x:x,z:z,lease:lease,shelters:shelters)'),
 ('try !recoveryInsideSolid(x:x,y:floor.y+0.7,z:z,lease:lease)','try !recoveryInsideSolid(x:x,y:floor.y+0.7,z:z,lease:lease,shelters:shelters)'),
 ('func groundLoad(_ p:CitySupportVehicleBody,lease:CityTileLease)throws->CityGroundLoadContext{','func groundLoad(_ p:CitySupportVehicleBody,lease:CityTileLease,shelters:CityShelterLedger = .init())throws->CityGroundLoadContext{'),
 ('let floor=try contact.floor(x:p.x,z:p.z,altitude:p.altitude,lease:lease)','let floor=try contact.floor(x:p.x,z:p.z,altitude:p.altitude,lease:lease,shelters:shelters)'),
 ('func selectGroundLoad(_ p:CitySupportVehicleBody,lease:CityTileLease)throws->(CityGroundLoadContext,CitySelectedFloor){','func selectGroundLoad(_ p:CitySupportVehicleBody,lease:CityTileLease,shelters:CityShelterLedger = .init())throws->(CityGroundLoadContext,CitySelectedFloor){'),
 ('let w=try live(lease),load=try groundLoad(p,lease:lease)','let w=try live(lease),load=try groundLoad(p,lease:lease,shelters:shelters)')])
 patch('CityVehicleMotion.swift',[
 ('func recoveryFloor(x:Double,z:Double,lease token:CityTileLease)throws->CityFloorSupport{','func recoveryFloor(x:Double,z:Double,lease token:CityTileLease,shelters:CityShelterLedger = .init())throws->CityFloorSupport{'),
 ('return try support.recoveryFloor(x:x,z:z,lease:token)','return try support.recoveryFloor(x:x,z:z,lease:token,shelters:shelters)'),
 ('func recoveryInsideSolid(x:Double,y:Double,z:Double,lease token:CityTileLease)throws->Bool{','func recoveryInsideSolid(x:Double,y:Double,z:Double,lease token:CityTileLease,shelters:CityShelterLedger = .init())throws->Bool{'),
 ('return try support.recoveryInsideSolid(x:x,y:y,z:z,lease:token)','return try support.recoveryInsideSolid(x:x,y:y,z:z,lease:token,shelters:shelters)'),
 ('func prepareRecovery(x:Double,z:Double,clock:Double,lease token:CityTileLease)throws->CityWheelRecoveryPreparation{','func prepareRecovery(x:Double,z:Double,clock:Double,lease token:CityTileLease,shelters:CityShelterLedger = .init())throws->CityWheelRecoveryPreparation{'),
 ('return try support.prepareRecovery(x:x,z:z,clock:clock,lease:token)','return try support.prepareRecovery(x:x,z:z,clock:clock,lease:token,shelters:shelters)'),
 ('after:PassMotionAfterForces,towerCandidate:Bool)throws->(CitySettledMotion,CitySelectedFloor?)','after:PassMotionAfterForces,towerCandidate:Bool,shelters:CityShelterLedger = .init())throws->(CitySettledMotion,CitySelectedFloor?)'),
 ('support.selectGroundLoad(probe,lease:prepared.lease)','support.selectGroundLoad(probe,lease:prepared.lease,shelters:shelters)'),
 ('history:CityWallHistory)throws->(CityGroundedCommitCandidate,CityWallReceipt){','history:CityWallHistory,shelters:CityShelterLedger = .init())throws->(CityGroundedCommitCandidate,CityWallReceipt){'),
 ('let (before,witness)=try selectGrounded(prepared,after:after,towerCandidate:true)','let (before,witness)=try selectGrounded(prepared,after:after,towerCandidate:true,shelters:shelters)'),
 ('selection:witness,support:support,lease:prepared.lease)','selection:witness,support:support,lease:prepared.lease,shelters:shelters,time:prepared.time)')])
 patch('CityVehicleSession.swift',[
 ('floor:{try bridge.recoveryFloor(x:$0,z:$1,lease:token)},\n                insideSolid:{try bridge.recoveryInsideSolid(x:$0,y:$1,z:$2,lease:token)})','floor:{try bridge.recoveryFloor(x:$0,z:$1,lease:token,shelters:snapshot.streetHistory.shelters)},\n                insideSolid:{try bridge.recoveryInsideSolid(x:$0,y:$1,z:$2,lease:token,shelters:snapshot.streetHistory.shelters)})'),
 ('bridge.prepareRecovery(x:target.x,z:target.z,clock:old.pose.time,lease:token)','bridge.prepareRecovery(x:target.x,z:target.z,clock:old.pose.time,lease:token,shelters:old.streetHistory.shelters)'),
 ('wall:wall,history:history)','wall:wall,history:history,shelters:old.streetHistory.shelters)'),
 ('        let wallNow=response?.state.history ?? history','        let wallNow=response?.state.history ?? history\n        let postWallStreet=try response.map{try old.streetHistory.afterWall($0)} ?? old.streetHistory'),
 ('clock:prepared.time,window:activeWindow,insideSolid:{try bridge.recoveryInsideSolid(x:$0,y:$1,z:$2,lease:token)})','clock:prepared.time,window:activeWindow,insideSolid:{try bridge.recoveryInsideSolid(x:$0,y:$1,z:$2,lease:token,shelters:postWallStreet.shelters)})'),
 ('history:old.streetHistory,time:prepared.time,dt:dt,window:activeWindow)','history:postWallStreet,time:prepared.time,dt:dt,window:activeWindow)'),
 ('streetHistory:local?.history ?? old.streetHistory,streetEffects:','streetHistory:local?.history ?? postWallStreet,streetEffects:')])
 patch('CityPracticeStage.swift',[
 ('CityAsterionPopulationOwner(assets:$0,session:session,registry:physical.registry,terrain:terrain)','CityAsterionPopulationOwner(assets:$0,session:session,registry:physical.registry,terrain:terrain,world:world)'),
 ('init(assets:CityAsterionPopulationAssets,session:CityVehicleSession,registry:CityTrafficRegistry,terrain:CityTerrainVisualResource)throws {','init(assets:CityAsterionPopulationAssets,session:CityVehicleSession,registry:CityTrafficRegistry,terrain:CityTerrainVisualResource,world:CityAdvancedChaseWorld)throws {'),
 ('decor=try assets.decoration.map{try CityAsterionDecorationOwner($0)}','decor=try assets.decoration.map{try CityAsterionDecorationOwner($0,facades:assets.facades,world:world)}')])
 patch('CityAsterionDecoration.swift',[
 ('    private let intact:[SIMD4<Float>]\n    init(_ a:CityAsterionDecorationAssets)throws {','''    private let intact:[SIMD4<Float>],facades:CityHeliosFacadeSupplement,world:CityAdvancedChaseWorld
    private var shadePieces:[[SIMD3<Double>]]?
    init(_ a:CityAsterionDecorationAssets,facades:CityHeliosFacadeSupplement,world:CityAdvancedChaseWorld)throws {
        self.facades=facades;self.world=world'''),
 ('        // No real shelter/arch damage authority in this physical scope. Fail\n        // closed rather than invent a hit, silently reset a shelter or omit\n        // visible intact authored geometry.\n        guard !s.streetHistory.active.contains(where:{[11308,11309].contains($0.id)}) else{throw CityFacadeDynamicError.history}','''        // The Stage's immutable committed StreetState is the only damage
        // source. No independent animation clock, raw external hit, or
        // fabricated event. The current playable scope still cannot enter
        // the additional physical tiles until their separate route gate.
        let arch=s.streetHistory.active.filter{[11308,11309].contains($0.id)}
        let ledger=s.streetHistory.shelters
        guard ledger.brokenIDs.allSatisfy({$0==3}) else{throw CityFacadeDynamicError.history}
        var matrices=intact
        if !arch.isEmpty || !ledger.brokenIDs.isEmpty {
            let time=s.pose.time
            let a=try CityFacadeDynamic.arch(arch.map{.init(id:$0.id,at:$0.at,vx:$0.vx,vz:$0.vz,z:nil)},time:time,reduced:true)
            var shelters=Array(repeating:Array(repeating:CityFacadeMatrix.identity,count:4),count:7)
            if let e=ledger.events[3]{
                let shade=CityFacadeDynamic.Shade.source[3]
                if shadePieces==nil{shadePieces=try CityFacadeDynamic.pieces(pack:facades,shade:shade)}
                guard let pieces=shadePieces else{throw CityFacadeDynamicError.geometry}
                shelters[3]=try CityFacadeDynamic.shelter(shade,pieces:pieces,event:.init(id:e.id,at:e.at,vx:e.vx,vz:e.vz,z:e.z),time:time,reduced:true,elevation:{try self.world.baseHeight(x:$0,z:$1)})
            }
            matrices=try CityFacadeDynamic.packet(arch:a,shelters:shelters)
        }'''),
 ('order:order,matrices:intact)','order:order,matrices:matrices)')])
 out['CityShelterLedger.swift']=(HERE/'CityShelterLedger.swift').read_bytes()
 return out
if __name__=='__main__':
 a,b=map(Path,sys.argv[1:]);need(not b.exists(),'fresh destination')
 result=transform({p.name:p.read_bytes() for p in a.iterdir()});b.mkdir()
 for n,v in result.items():(b/n).write_bytes(v)
 print('ASHLEY_DAMAGE_GRAPH_PASS inputs='+str(len(result))+' graphSHA='+digest(result)+' activation=false')
