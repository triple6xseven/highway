"""Isolated source projection for a bounded original City pool drop.
Production files are never modified. Preserve default grounded behavior.
"""
from pathlib import Path
import sys,hashlib
graph=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
def patch(n,replacements):
 a=(graph/(n+'.swift')).read_text()
 for old,new in replacements:
  assert a.count(old)==1,(n,old[:120],a.count(old))
  a=a.replace(old,new,1)
 (out/(n+'.swift')).write_text(a)
def add(n,source):
 (out/(n+'.swift')).write_text(source)
patch('CityVehicleMotion',[
('func validate(_ p:CityMotionPose,_ command:PassAssistCommand,dt:Double)throws{','func validate(_ p:CityMotionPose,_ command:PassAssistCommand,dt:Double,poolFlight:Bool=false)throws{'),
('guard !p.body.airborne,!p.recovering,p.tumbleRoll==0,p.tumblePitch==0,p.bankRate==0,p.endRate==0 else','guard (poolFlight || (!p.body.airborne && p.tumbleRoll==0 && p.bankRate==0)),!p.recovering,p.tumblePitch==0,p.endRate==0 else'),
('dt:Double=1.0/120.0,usesSelectedPriorFloor:Bool=false)throws->CityMotionPrepared{','dt:Double=1.0/120.0,usesSelectedPriorFloor:Bool=false,poolFlight:Bool=false)throws->CityMotionPrepared{'),
('try validate(p,command,dt:dt)','try validate(p,command,dt:dt,poolFlight:poolFlight)'),
('selected:CitySelectedFloor?)throws->CityGroundedCommitCandidate{','selected:CitySelectedFloor?,poolFlight:Bool=false,airborne:Bool=false)throws->CityGroundedCommitCandidate{'),
('body.x=p.x;body.z=p.z;body.mx=p.mx;body.mz=p.mz;body.azimuth=p.azimuth','body.x=p.x;body.z=p.z;body.mx=p.mx;body.mz=p.mz;body.azimuth=p.azimuth\n        if poolFlight{body.airborne=airborne}'),
('expectedGround:settled.ground,selected:selected)','expectedGround:settled.ground,selected:selected,poolFlight:poolFlight)'),
])
with (out/'CityVehicleMotion.swift').open('a') as f:f.write(Path(__file__).with_name('BridgeExtension.swift.txt').read_text())
patch('CityVehicleSupport',[
('expectedGround:CityFloorSupport?=nil,selected:CitySelectedFloor?=nil)throws->CityWheelSupportPreparation{','expectedGround:CityFloorSupport?=nil,selected:CitySelectedFloor?=nil,poolFlight:Bool=false)throws->CityWheelSupportPreparation{'),
('guard !input.airborne,selected.floor.y==input.altitude,','guard (!input.airborne && selected.floor.y==input.altitude) || (poolFlight && input.airborne && input.altitude>=selected.floor.y && input.altitude-selected.floor.y<=0.4) else{throw CityVehicleSupportError.inconsistentGround}\n            guard'),
('    private func load(_ p:CitySupportVehicleBody','''    /// Exact clear-wall witness at the real altitude (not the floor).
    func provePoolFlightClear(_ selected:CitySelectedFloor,altitude:Double,azimuth:Double,lease:CityTileLease)throws{
        let w=try live(selected,lease:lease)
        for id in try w.wallCandidateIDs(x:selected.x,z:selected.z) {
            guard try contact.stockWallContact(serial:id,x:selected.x,z:selected.z,altitude:altitude,azimuth:azimuth,lease:lease)==nil
            else{throw CityPoolFlightError.wall(id)}
        }
    }
    private func load(_ p:CitySupportVehicleBody''')
])
patch('CityTrafficResponse',[
('private func check(_ input:CityTrafficVehicleBody,_ oldX:Double,_ oldZ:Double)throws{','private func check(_ input:CityTrafficVehicleBody,_ oldX:Double,_ oldZ:Double,poolFlight:Bool=false)throws{'),
('guard !p.airborne,p.loose==0 else','guard (!p.airborne || poolFlight),p.loose==0 else'),
('if relative<2.5{return}','if relative<2.5 || p.airborne{return}'),
('trafficGround:CityTrafficOnlyTerrain?=nil)throws->CityTrafficReceipt{','trafficGround:CityTrafficOnlyTerrain?=nil,poolFlight:Bool=false)throws->CityTrafficReceipt{'),
('try check(input,previousX,previousZ)','try check(input,previousX,previousZ,poolFlight:poolFlight)')
])
patch('CityStreetResponse',[
('private func check(_ input:CityStreetVehicleBody)throws{','private func check(_ input:CityStreetVehicleBody,poolFlight:Bool=false)throws{'),
('guard !b.airborne,b.loose==0,input.airY==0 else','guard ((!b.airborne && input.airY==0) || (poolFlight && b.airborne && input.airY>=0 && input.airY<=0.4)),b.loose==0 else'),
('window:CityTileWindow)throws->CityStreetReceipt{','window:CityTileWindow,poolFlight:Bool=false)throws->CityStreetReceipt{'),
('try check(input)','try check(input,poolFlight:poolFlight)'),
('try check(p)','try check(p,poolFlight:poolFlight)')
])
patch('CityVehicleSession',[
('    let checkpointHistory:CityCheckpointHistory?\n    init(ticks:Int','    let checkpointHistory:CityCheckpointHistory?\n    let poolFlight:CityPoolFlightState\n    init(ticks:Int'),
('checkpointHistory:CityCheckpointHistory?=nil,greenStartHistory:CityGreenStartHistory?=nil){','checkpointHistory:CityCheckpointHistory?=nil,greenStartHistory:CityGreenStartHistory?=nil,poolFlight:CityPoolFlightState = .init()){'),
('self.greenStartHistory=greenStartHistory;self.checkpointHistory=checkpointHistory\n    }','self.greenStartHistory=greenStartHistory;self.checkpointHistory=checkpointHistory;self.poolFlight=poolFlight\n    }'),
('private let tyres:CityVehicleTyres','''private let tyres:CityVehicleTyres
    private let poolFlightEnabled:Bool
    private let poolAirControls:TidalAirControls
    private let poolFlightTyres:TidalFlightTyres
    private let poolSuspension:PassSuspension'''),
('damageOrbitalWitness:Bool=false)throws{','damageOrbitalWitness:Bool=false,poolFlightEnabled:Bool=false)throws{'),
('self.trafficGround=trafficGround','''guard !poolFlightEnabled || (archive.scope == .qualifiedAsterionDamageX45 && damageOrbitalWitness && start == .orbital && referenceTrig == .node24LinuxX64) else{throw CityPoolFlightError.scope}
        self.poolFlightEnabled=poolFlightEnabled
        poolAirControls=try TidalAirControls(referenceTrig:referenceTrig)
        poolFlightTyres=try TidalFlightTyres(referenceTrig:referenceTrig)
        poolSuspension=try PassSuspension(vehicleID:31,mode:.init(handling:"sport",ruleset:StockPassMode.supportedRuleset,scope:"standalone-pass",stock:true))
        self.trafficGround=trafficGround'''),
('let prepared=try bridge.prepare(old.pose,prior:old.ground,command:command,lease:token,dt:dt,usesSelectedPriorFloor:wall != nil)','''let extended = poolFlightEnabled && (old.pose.body.airborne || old.pose.bankRate != 0 || old.pose.tumbleRoll != 0)
        let prepared=try bridge.prepare(old.pose,prior:old.ground,command:command,lease:token,dt:dt,usesSelectedPriorFloor:wall != nil,poolFlight:extended)'''),
('let control=try controls.candidate(state:old.controls,input:.init(prepared:prepared,axPrevious:old.ax,ayPrevious:old.ay,frontLoad:prior.frontLoad,rearLoad:prior.rearLoad),dt:dt)\n        let force=try tyres.candidate(state:old.tyres,input:.init(prepared:prepared,controls:control,axPrevious:old.ax,ayPrevious:old.ay,impact:history.impact),dt:dt)\n        let q=force.state.suspension','''let cInput=CityControlsInput(prepared:prepared,axPrevious:old.ax,ayPrevious:old.ay,frontLoad:prior.frontLoad,rearLoad:prior.rearLoad)
        let control:CityControlsReceipt
        if extended && old.pose.body.airborne{
            let o=cInput.observation
            control=try poolAirControls.candidate(state:old.controls,input:.init(observation:.init(body:o.body,axPrevious:o.axPrevious,ayPrevious:o.ayPrevious,frontLoad:o.frontLoad,rearLoad:o.rearLoad,airborne:true),command:cInput.command,road:cInput.road),dt:dt)
        }else{control=try controls.candidate(state:old.controls,input:cInput,dt:dt)}
        let tyreInput=CityTyreInput(prepared:prepared,controls:control,axPrevious:old.ax,ayPrevious:old.ay,impact:history.impact)
        let force:CityTyreReceipt
        if extended{
            let r=tyreInput.road
            let i=CityTyreInput(body:tyreInput.body,controls:tyreInput.controls,road:.init(free:r.free,citySport:r.citySport,streetClutch:r.streetClutch,reverse:r.reverse,practice:r.practice,airborne:old.pose.body.airborne,slope:r.slope,crossSlope:r.crossSlope,normalAccel:r.normalAccel,grip:r.grip),axPrevious:old.ax,ayPrevious:old.ay,impact:history.impact)
            force=try poolFlightTyres.candidate(state:old.tyres,input:i,airV:old.poolFlight.velocity,suspension:poolSuspension,dt:dt)
        }else{force=try tyres.candidate(state:old.tyres,input:tyreInput,dt:dt)}
        var q=force.state.suspension'''),
('let candidate:CityGroundedCommitCandidate,response:CityWallReceipt?\n        if let wall{\n            let (proposed,contact)=try bridge.prepareGroundedTowerCommit(prepared,after:force.motion,channels:channels,wall:wall,history:history,shelters:old.streetHistory.shelters)\n            candidate=proposed;response=contact','''var flight=old.poolFlight
        let candidate:CityGroundedCommitCandidate,response:CityWallReceipt?
        if extended {
            guard let result=try bridge.preparePoolFlightCommit(prepared,after:force.motion,suspension:poolSuspension,state:q,oldFlight:flight,shelters:old.streetHistory.shelters)else{throw CityPoolFlightError.scope}
            candidate=result.candidate;response=nil;q=result.suspension;flight=result.flight
        }else if let wall{
            do {
                let (proposed,contact)=try bridge.prepareGroundedTowerCommit(prepared,after:force.motion,channels:channels,wall:wall,history:history,shelters:old.streetHistory.shelters)
                candidate=proposed;response=contact
            }catch CityMotionError.unsupportedFlight{
                guard poolFlightEnabled,let result=try bridge.preparePoolFlightCommit(prepared,after:force.motion,suspension:poolSuspension,state:q,oldFlight:flight,shelters:old.streetHistory.shelters)else{throw CityMotionError.unsupportedFlight}
                candidate=result.candidate;response=nil;q=result.suspension;flight=result.flight
            }'''),
('trafficGround:trafficGround)}','trafficGround:trafficGround,poolFlight:flight.active)}'),
('guard receipt.history.clock==prepared.time else{throw CitySessionError.invalidCandidate}','''guard receipt.history.clock==prepared.time else{throw CitySessionError.invalidCandidate}
            if flight.active {
                guard receipt.body==input,receipt.history.destroyed==before.destroyed else{throw CityPoolFlightError.scope}
            }'''),
('time:prepared.time,dt:dt,window:activeWindow)','time:prepared.time,dt:dt,window:activeWindow,poolFlight:flight.active)'),
('guard receipt.history.time==prepared.time else{throw CitySessionError.invalidCandidate}','''guard receipt.history.time==prepared.time else{throw CitySessionError.invalidCandidate}
            if flight.active {
                guard receipt.body.support==afterTraffic,receipt.body.yawRate==trafficYaw,receipt.effects.isEmpty,receipt.history.total==postWallStreet.total else{throw CityPoolFlightError.scope}
            }'''),
('func recoveryPoint(lease token:CityTileLease)throws->CityRecoveryReceipt?{\n        try live(token);guard !paused else{throw CitySessionError.paused}','''func recoveryPoint(lease token:CityTileLease)throws->CityRecoveryReceipt?{
        try live(token);guard !paused else{throw CitySessionError.paused}
        guard !snapshot.poolFlight.active else{return nil}'''),
('active && !paused && token==lease && receipt.lease==lease && receipt.epoch==recoveryEpoch &&','active && !paused && !snapshot.poolFlight.active && token==lease && receipt.lease==lease && receipt.epoch==recoveryEpoch &&'),
('var nextTyres=force.state','var nextTyres=force.state;nextTyres.suspension=q'),
('landAt:old.pose.landAt,gear:control.state.drivetrain.gear','landAt:flight.lastLanding ?? old.pose.landAt,gear:control.state.drivetrain.gear'),
('guard w.ground==settled.ground,prepared.time>old.pose.time,settled.free.s>=old.pose.s,!body.airborne,\n              nextPose.tumbleRoll==0,nextPose.tumblePitch==0,nextPose.bankRate==0,nextPose.endRate==0 else','guard w.ground==settled.ground,prepared.time>old.pose.time,settled.free.s>=old.pose.s,body.airborne==flight.active,\n              (poolFlightEnabled || (!body.airborne && nextPose.tumbleRoll==0 && nextPose.bankRate==0)),nextPose.tumblePitch==0,nextPose.endRate==0 else'),
('closePasses:closePasses,recoveryWarp:old.recoveryWarp,checkpointHistory:checkpoint,greenStartHistory:green)','closePasses:closePasses,recoveryWarp:old.recoveryWarp,checkpointHistory:checkpoint,greenStartHistory:green,poolFlight:flight)')
])
