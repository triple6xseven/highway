import Foundation

/// Explicit same-owner fictional City Recover. No network, app, replay,
/// arbitrary destination, ridge, prototype, event or fresh simulation.
enum CityRecoverError:Error,Equatable {case disabled,staleReceipt,unsupportedTarget,invalidState,missingTerrain}

/// Original local City.travel state reset plus recoverCity's explicit
/// two-second protection grant. Pure values: the current session alone
/// authorizes a previously selected point and commits physical support.
struct CityRecoverTransition {
    static func candidate(_ old:CitySessionSnapshot,target:CityRecoveryPoint,prepared:CityWheelRecoveryPreparation,
                          checkpoint:CityCheckpointHistory,warp:Int)throws->CitySessionSnapshot{
        guard let previousWarp=old.recoveryWarp,previousWarp<Int.max,warp==previousWarp+1,
              let traffic=old.trafficHistory,let green=old.greenStartHistory,old.checkpointHistory != nil,
              !old.pose.body.airborne,!old.pose.recovering,old.pose.tumbleRoll==0,old.pose.tumblePitch==0,
              old.pose.bankRate==0,old.pose.endRate==0,checkpoint.clock==old.pose.time else{throw CityRecoverError.invalidState}
        let x=prepared.x,z=prepared.z,a=target.azimuth,ground=prepared.ground
        guard x==target.x,z==target.z,a.isFinite,(-Double.pi...Double.pi).contains(a),ground.kind == .terrain,
              prepared.snapshot.time==old.patch.time,
              prepared.snapshot.patchMemory.words==old.patch.patchMemory.words,
              !prepared.snapshot.patchMemory.ready,prepared.snapshot.patchMemory.quiet==0 else{throw CityRecoverError.unsupportedTarget}
        // Actual source travel wraps target, sets position and ground,
        // zeroes velocity/rack/springs/tyres and keeps cumulative odometer.
        // On this unbanked terrain source grade/bank/airPitch are zero.
        let body=CitySupportVehicleBody(x:x,z:z,altitude:ground.y,mx:0,mz:0,v:0,vx:0,azimuth:a,
            airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,
            pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false)
        let pose=CityMotionPose(body:body,time:old.pose.time,s:old.pose.s,heading:a,yaw:a,slip:0,
            grade:0,bank:0,airPitch:0,landAt:-12,gear:1,recovering:false,rearWheel:0,frontWheel:0,
            longitudinal:0,lateral:0,yawRate:0,reverse:false,backTimer:0,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0)
        var controls=CityControlsState()
        // Source travel intentionally never refills or rearms tank/empty.
        controls.assists.tank=old.controls.assists.tank;controls.assists.empty=old.controls.assists.empty
        let tyres=CityTyreState()
        // The source zeroes every owned dynamics channel. Before any tick
        // the existing optional force witness remains absent; after a
        // successful travel at a running clock its source readout is zero.
        let zero=PassAxleForces(fx:0,fy:0,limit:0,slip:0,longSlip:0)
        let forces:PassTireForces?=old.ticks==0 ? nil:.init(front:zero,rear:zero,ax:0,ay:0,yawMoment:0)
        var wall=old.wallHistory
        wall.hits=wall.gameHits;wall.invulnerable=2 // recoverCity, after the source travel zero.
        wall.impact=0;wall.impactSpeed=0;wall.scrape=0;wall.bump = -1
        // Source stale hitArm/hitSide are NOT reset by City.travel.
        // Durable traffic/street/green state survives. Per-tick wall and
        // street effect receipts are not new contacts and are cleared.
        return .init(ticks:old.ticks,pose:pose,ground:ground,controls:controls,tyres:tyres,
            ax:0,ay:0,forces:forces,patch:prepared.snapshot,wallHistory:wall,wallStrike:nil,
            streetHistory:old.streetHistory,streetEffects:[],trafficHistory:traffic.resettingComboAfterRecover(),closePasses:0,
            recoveryWarp:warp,checkpointHistory:checkpoint,greenStartHistory:green)
    }
}
