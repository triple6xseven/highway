import Foundation

/// Fresh, developer-only stock local City starts. The actual Orbital
/// registry spawn is the default; others are explicit source-travel test
/// starts in the existing apron or explicitly source-locked western scope,
/// not a player checkpoint API.
enum CitySessionStart:String,Decodable,CaseIterable {
    case orbital,eastSeam,curbApproach,gradedCurb,streetBoundary,wallBoundary,ridgeBoundary,crestWitness
    case towerEast,towerNorth,towerWest,towerSouth,towerGraded
    case wallRounded,wallMultiple,wallTip,wallCollider
    case streetPalm,streetSignal,streetTable,streetRailing,streetFountain,streetWallBoard,streetWallLamp,streetMulti
    case westNorthCross,westSouthCross,westCrossroads,westNorthTower,westSouthTower
    case trafficWestTruck,trafficWestReverse,trafficOncomingPass,trafficSameDirectionPass,trafficParked,trafficCombined
    case signalNorth,signalAcross
    case checkpointTie,checkpointTieMirror,checkpointStreetEdge,checkpointUnsafeStop,checkpointEastOutside
    case recoverArmedAcross,recoverTower
    fileprivate func pose(_ archive:CityTileArchive)->(x:Double,z:Double,a:Double,speed:Double){
        switch self{
        case .orbital:return (archive.spawn.x,archive.spawn.z,archive.spawn.heading,0)
        case .eastSeam:return (-0.5,116,Double.pi/2,0)
        case .curbApproach:return (8,61,Double.pi/2,0)
        case .gradedCurb:return (-110,29,1.3,0)
        case .streetBoundary:return (-108,32,0.7,0)
        case .wallBoundary:return (-100,210,0.8,0)
        case .ridgeBoundary:return (60,224,0,0)
        // Actual source crest boundary probe, seeded only at initial state,
        // not an ordinary road launch or input/restore API.
        case .crestWitness:return (-100,20,Double.pi/4,136)
        case .towerEast:return (-12,156,-Double.pi/2,0)
        case .towerNorth:return (-32,138,Double.pi,0)
        case .towerWest:return (-55,156,Double.pi/2,0)
        case .towerSouth:return (-32,175,0,0)
        case .towerGraded:return (-108.76226019638125,69.32498697794239,Double.pi/2,0)
        case .wallRounded:return (-103.06726019638126,65.11538562866768,0,0)
        case .wallMultiple:return (51.65588470636867,199.41325886722444,Double.pi/2,0)
        case .wallTip:return (-65.98345210432603,85.2563337068563,-0.8,90)
        case .wallCollider:return (51.71588470636867,207.22375642076508,Double.pi/2,0)
        case .streetPalm:return (-74,22,0,0)
        case .streetSignal:return (16.42,112.68,0,0)
        case .streetTable:return (13.5,100,0,0)
        case .streetRailing:return (-86.23050416018813,110.9,0,0)
        case .streetFountain:return (-60,185,0,0)
        case .streetWallBoard:return (-103.54159052308648,215.2807544239331,0.39630345729829264,0)
        case .streetWallLamp:return (-108.01392756786197,210.46129950811155,1.029524546001184,0)
        case .streetMulti:return (-44.880400601634754,106.46069466259331,-Double.pi/2,0)
        // Exact fresh source-travel qualification starts, not checkpoints.
        case .westNorthCross:return (-85,120,-Double.pi/2,0)
        case .westSouthCross:return (-85,132,-Double.pi/2,0)
        case .westCrossroads:return (-85,120.5,-Double.pi/2,0)
        case .westNorthTower:return (-132.90557278110646,31.63562221173197,-Double.pi/2,0)
        case .westSouthTower:return (-134.08119738311507,151.56196394236758,-Double.pi/2,0)
        // Actual source fresh travel starts for the traffic qualification.
        case .trafficWestTruck:return (-85,105,-Double.pi/2,0)
        case .trafficWestReverse:return (-85,112,-Double.pi/2,0)
        case .trafficOncomingPass:return (-110.5,100,Double.pi,0)
        case .trafficSameDirectionPass:return (-110.5,150,0,0)
        case .trafficParked:return (-40,42,0,0)
        case .trafficCombined:return (-48.124472039297025,11.959459872832916,-3.0090679829596056,0)
        case .signalNorth:return (0,210,0,0)
        case .signalAcross:return (100,120,-Double.pi/2,0)
        // Actual source travel queries, not a public warp/restore API.
        case .checkpointTie:return (30,150,Double.pi/4,0)
        case .checkpointTieMirror:return (-30,150,-Double.pi/4,0)
        case .checkpointStreetEdge:return (8,138,0,0)
        case .checkpointUnsafeStop:return (-52,7,0,0)
        case .checkpointEastOutside:return (108,30,0,0)
        // Actual source travel witness starts, never arbitrary restores.
        case .recoverArmedAcross:return (96,120,-Double.pi/2,0)
        case .recoverTower:return (-7.5,156.3236531522125,-Double.pi/2,0)
        }
    }
}
/// Default historical no-wall scope is unchanged. The separate developer
/// tower candidate is not an entitlement to rails, tipping or other walls.
enum CitySessionWallPolicy {case refuseBroadPhase,qualifiedTowerFaces}
/// A separate local-only candidate. Enabling this never authorizes tower
/// walls, challenge gates, remote events or fractured static shelters.
enum CitySessionStreetPolicy {case refuseContacts,qualifiedLocalProps}
/// The old test lane historically omitted dynamic traffic rather than
/// asserting that the source world has none. Preserve that default; the
/// new opt-in has an immutable authenticated timetable and a real ledger.
enum CitySessionTrafficPolicy {case legacyOmitted,qualifiedLocal(CityTrafficRegistry)}
/// Explicit fresh local standing-launch reward, independent of legacy defaults.
enum CitySessionGreenStartPolicy:Equatable {case legacyOmitted,qualifiedLocalStock}
enum CitySessionCheckpointPolicy:Equatable {case legacyOmitted,qualifiedLocalStock}
/// A distinct developer-only capability. X23 qualified read-only points
/// are not application authority until this separate source lane is chosen.
enum CitySessionRecoverPolicy:Equatable {case readOnly,qualifiedLocalStock}
/// Original safe point receipt from one exact committed session state.
/// Only the separately opted-in local Recover owner may consume it once.
struct CityRecoveryReceipt:Equatable {
    let selection:CityRecoverySelection
    fileprivate let lease:CityTileLease
    fileprivate let epoch:UUID
    fileprivate let windowRevision:UInt64
    fileprivate let ticks:Int
    fileprivate let clock:Double
}
enum CitySessionError:Error,Equatable {case unavailableOwner,paused,invalidTime,unsupportedInitialFloor,unsupportedStreetContact(Int),invalidCandidate,missingTrafficTerrain}
struct CitySessionSnapshot:Equatable {
    let ticks:Int
    let pose:CityMotionPose
    let ground:CityFloorSupport
    let controls:CityControlsState
    let tyres:CityTyreState
    let ax,ay:Double
    let forces:PassTireForces?
    let patch:CityWheelSupportSnapshot
    let wallHistory:CityWallHistory
    let wallStrike:CityWallStrike?
    let streetHistory:CityStreetHistory
    let streetEffects:[CityStreetEffect]
    let trafficHistory:CityTrafficHistory?
    let closePasses:Int
    let recoveryWarp:Int?
    let greenStartHistory:CityGreenStartHistory?
    let checkpointHistory:CityCheckpointHistory?
    init(ticks:Int,pose:CityMotionPose,ground:CityFloorSupport,controls:CityControlsState,tyres:CityTyreState,
         ax:Double,ay:Double,forces:PassTireForces?,patch:CityWheelSupportSnapshot,wallHistory:CityWallHistory = .fresh,wallStrike:CityWallStrike?=nil,
         streetHistory:CityStreetHistory = .init(),streetEffects:[CityStreetEffect]=[],
         trafficHistory:CityTrafficHistory?=nil,closePasses:Int=0,recoveryWarp:Int?=nil,checkpointHistory:CityCheckpointHistory?=nil,greenStartHistory:CityGreenStartHistory?=nil){
        self.ticks=ticks;self.pose=pose;self.ground=ground;self.controls=controls;self.tyres=tyres
        self.ax=ax;self.ay=ay;self.forces=forces;self.patch=patch;self.wallHistory=wallHistory;self.wallStrike=wallStrike
        self.streetHistory=streetHistory;self.streetEffects=streetEffects
        self.trafficHistory=trafficHistory;self.closePasses=closePasses;self.recoveryWarp=recoveryWarp;self.greenStartHistory=greenStartHistory;self.checkpointHistory=checkpointHistory
    }
}

/// The exact *read-only* original streetTouches negative geometry gate.
/// Actual candidate IDs and their physical footprints come from the sealed
/// admitted source tiles. No StreetState knock, event, rubble or impulse.
/// The session stops before a real possible source contact; it does not
/// pretend a street prop is non-solid or synthesize an impact.
struct CityStreetContactGuard {
    private let archive:CityTileArchive
    private let trig:PassReferenceTrig
    private static let bumper=sqrt(0.88)
    init(archive:CityTileArchive,referenceTrig:PassReferenceTrig){self.archive=archive;trig=referenceTrig}
    private func roundContact(_ dx:Double,_ dz:Double,_ f:Double,_ c:Double,_ reach:Double,_ radius:Double)->Bool{
        let along=max(-reach,min(1.4,dx*f-dz*c)),x=dx-f*along,z=dz+c*along,r=radius+Self.bumper
        return x*x+z*z<=r*r
    }
    private func endMeetsBox(_ x:Double,_ z:Double,_ w:Double,_ d:Double)->Bool{
        let u=max(0,abs(x)-w),v=max(0,abs(z)-d);return u*u+v*v<=0.88
    }
    private func cornerMeetsSpine(_ x:Double,_ z:Double,_ f:Double,_ g:Double,_ h:Double)->Bool{
        abs(x*f+z*g)<=h && abs(x*g-z*f)<=Self.bumper
    }
    private func fenceTouches(_ o:CityStreetCollider,_ dx:Double,_ dz:Double,_ f:Double,_ c:Double,_ reach:Double)->Bool{
        let F=f*o.cs+c*o.sn,G=f*o.sn-c*o.cs,mid=(1.4-reach)*0.5,h=(1.4+reach)*0.5
        let x=dx*o.cs-dz*o.sn-mid*F,z=dx*o.sn+dz*o.cs-mid*G,w=o.w,d=o.d,ax=abs(x),az=abs(z),hx=h*F,hz=h*G
        let X=w+abs(hx),Z=d+abs(hz)
        if ax>X+Self.bumper || az>Z+Self.bumper{return false}
        let normal=abs(x*G-z*F),span=w*abs(G)+d*abs(F)
        if normal>span+Self.bumper{return false}
        if ax<=X && az<=Z && normal<=span{return true}
        return endMeetsBox(x-hx,z-hz,w,d)||endMeetsBox(x+hx,z+hz,w,d)||cornerMeetsSpine(x-w,z-d,F,G,h)||cornerMeetsSpine(x-w,z+d,F,G,h)||cornerMeetsSpine(x+w,z-d,F,G,h)||cornerMeetsSpine(x+w,z+d,F,G,h)
    }
    private func touches(_ o:CityStreetCollider,_ dx:Double,_ dz:Double,_ f:Double,_ c:Double,_ reach:Double)->Bool{
        if o.kind=="railing" || o.kind=="timber"{return fenceTouches(o,dx,dz,f,c,reach)}
        if o.kind=="fountain"{return roundContact(dx,dz,f,c,reach,2.3)}
        if o.kind=="pot"{return roundContact(dx,dz,f,c,reach,0.69)}
        if o.kind=="urn"{return roundContact(dx,dz,f,c,reach,0.579)}
        if o.kind=="table"{
            if roundContact(dx,dz,f,c,reach,0.68){return true}
            let a=1.153*o.cs,b=1.153*o.sn
            return roundContact(dx+a,dz-b,f,c,reach,0.287)||roundContact(dx-a,dz+b,f,c,reach,0.287)
        }
        let along=max(-reach,min(1.4,dx*f-dz*c)),x=dx-f*along,z=dz+c*along
        let u=max(0,abs(x*o.cs-z*o.sn)-o.w),v=max(0,abs(x*o.sn+z*o.cs)-o.d)
        return u*u+v*v<=0.88
    }
    /// Original StreetState.tick runs AFTER WheelContact and TrafficPasses.
    /// Its speed/altitude/range tests use the actual preceding candidate,
    /// not the pre-curb pose. This bare local lane excludes challenge
    /// gates; opted-in traffic is already applied. Real touches stop atomically.
    func firstTouch(_ p:CitySupportVehicleBody,window:CityTileWindow)throws->Int?{
        if p.v<1.6{return nil}
        let f=trig.sin(p.azimuth),c=trig.cos(p.azimuth),reach=1.41+min(0.65,p.v*(1.0/120.0)*0.5)
        for id in try window.streetCandidateIDs(x:p.x,z:p.z){
            guard let o=archive.streetCollider(id)else{throw CityTileError.invalidMembership}
            if o.kind=="post"{continue} // source events absent on fresh City
            let dx=CityTileGrid.wrap(o.x-p.x),dz=CityTileGrid.wrap(o.z-p.z)
            if abs(dx)>o.queryRange || abs(dz)>o.queryRange || p.altitude>o.y+o.h || p.altitude+1.1<o.y{continue}
            if touches(o,dx,dz,f,c,reach){return id}
        }
        return nil
    }
}

/// One self-contained 120 Hz City feedback owner for the exact stock local
/// upright lane. Admission and pure candidate checks are independent of
/// physics state. A complete validated tick commits the single wheel owner
/// once, then publishes one immutable pose/controls/tyre/time snapshot.
/// No asynchronous stage, no source/JS witness exchange at runtime.
@MainActor
final class CityVehicleSession {
    private let bridge:CityVehicleMotionBridge
    private let controls:CityVehicleControls
    private let tyres:CityVehicleTyres
    private let street:CityStreetContactGuard
    private let wall:CityGroundedWallResponseKernel?
    private let streetKernel:CityStreetResponseKernel?
    private let trafficKernel:CityTrafficResponseKernel?
    private var greenStartKernel:CityGreenStartKernel?
    private let checkpointKernel:CityCheckpointKernel?
    private let recoverPolicy:CitySessionRecoverPolicy
    private var recoveryEpoch:UUID?
    let lease:CityTileLease
    private var window:CityTileWindow?
    private var active=true
    private(set) var paused=false
    private(set) var snapshot:CitySessionSnapshot
    var tileIDs:[Int]{window?.tileIDs ?? []}
    var residentHeightBytes:Int{window?.residentHeightBytes ?? 0}

    init(archive:CityTileArchive,start:CitySessionStart = .orbital,tiles:[Int]=CityTileGrid.scopeIDs,capacity:Int=4,
         scope:CityVehicleSupportScope = .stockZxcSportClear,referenceTrig:PassReferenceTrig = .platform,
         wallPolicy:CitySessionWallPolicy = .refuseBroadPhase,streetPolicy:CitySessionStreetPolicy = .refuseContacts,
         trafficPolicy:CitySessionTrafficPolicy = .legacyOmitted,greenStartPolicy:CitySessionGreenStartPolicy = .legacyOmitted,checkpointPolicy:CitySessionCheckpointPolicy = .legacyOmitted,recoverPolicy:CitySessionRecoverPolicy = .readOnly)throws{
        // New developer starts exist only under the fixed six-tile archive
        // and the canonical reference profile. Legacy starts remain exact.
        switch start {
        case .westNorthCross,.westSouthCross,.westCrossroads,.westNorthTower,.westSouthTower:
            guard archive.scope == .qualifiedWest,referenceTrig == .node24LinuxX64 else{throw CityTileError.unsupportedSource}
        case .trafficWestTruck,.trafficWestReverse,.trafficOncomingPass,.trafficSameDirectionPass,.trafficParked,.trafficCombined:
            guard archive.scope == .qualifiedWest,referenceTrig == .node24LinuxX64,case .qualifiedLocal=trafficPolicy else{throw CityTrafficError.unsupportedScope}
        case .signalNorth,.signalAcross:
            guard greenStartPolicy == .qualifiedLocalStock else{throw CityGreenStartError.unsupportedScope}
        case .checkpointTie,.checkpointTieMirror,.checkpointStreetEdge,.checkpointUnsafeStop,.checkpointEastOutside:
            guard checkpointPolicy == .qualifiedLocalStock else{throw CityCheckpointError.unsupportedScope}
        case .recoverArmedAcross,.recoverTower:
            guard recoverPolicy == .qualifiedLocalStock else{throw CityRecoverError.disabled}
        default:break
        }
        if archive.scope == .qualifiedWest,referenceTrig != .node24LinuxX64 {throw CityTileError.unsupportedSource}
        bridge=try CityVehicleMotionBridge(archive:archive,capacity:capacity,scope:scope,referenceTrig:referenceTrig)
        controls=try CityVehicleControls(scope:scope,referenceTrig:referenceTrig)
        tyres=try CityVehicleTyres(scope:scope,referenceTrig:referenceTrig)
        street=CityStreetContactGuard(archive:archive,referenceTrig:referenceTrig)
        switch wallPolicy{
        case .refuseBroadPhase:wall=nil
        case .qualifiedTowerFaces:
            guard referenceTrig == .node24LinuxX64 else{throw CityWallError.unsupportedScope}
            wall=try CityGroundedWallResponseKernel(archive:archive,scope:scope,referenceTrig:referenceTrig,allowsRecoverProtection:recoverPolicy == .qualifiedLocalStock)
        }
        switch streetPolicy{
        case .refuseContacts:streetKernel=nil
        case .qualifiedLocalProps:streetKernel=try CityStreetResponseKernel(archive:archive,scope:scope,referenceTrig:referenceTrig)
        }
        switch trafficPolicy {
        case .legacyOmitted:trafficKernel=nil
        case .qualifiedLocal(let registry):
            guard archive.scope == .qualifiedWest else{throw CityTrafficError.unsupportedScope}
            trafficKernel=try CityTrafficResponseKernel(registry:registry,scope:scope,referenceTrig:referenceTrig)
        }
        switch greenStartPolicy{
        case .legacyOmitted:greenStartKernel=nil
        case .qualifiedLocalStock:
            guard archive.scope == .qualifiedWest,trafficKernel != nil,wall != nil else{throw CityGreenStartError.unsupportedScope}
            greenStartKernel=try CityGreenStartKernel(scope:scope,referenceTrig:referenceTrig,warp:start == .orbital ? 0:1)
        }
        switch checkpointPolicy{
        case .legacyOmitted:checkpointKernel=nil;recoveryEpoch=nil
        case .qualifiedLocalStock:
            guard greenStartKernel != nil else{throw CityCheckpointError.unsupportedScope}
            checkpointKernel=try CityCheckpointKernel(archive:archive,scope:scope,referenceTrig:referenceTrig)
            recoveryEpoch=UUID()
        }
        if recoverPolicy == .qualifiedLocalStock{
            guard checkpointKernel != nil,streetKernel != nil,greenStartKernel != nil,trafficKernel != nil,wall != nil else{throw CityRecoverError.disabled}
        }
        self.recoverPolicy=recoverPolicy
        let explicitTravel=start != .orbital
        let token=bridge.begin();lease=token
        guard let admitted=try bridge.admit(tiles,lease:token)else{throw CitySessionError.unavailableOwner}
        window=admitted
        let start=start.pose(archive),a=start.a,speed=start.speed,base=try admitted.baseHeight(x:start.x,z:start.z)
        var body=CitySupportVehicleBody(x:start.x,z:start.z,altitude:base,mx:speed*referenceTrig.sin(a),mz:-speed*referenceTrig.cos(a),v:speed,vx:0,azimuth:a,
            airborne:false,loose:0,kerbLift:0,heaveRate:0,deflection:0,strut:0,strutRate:0,pitchRate:0,rollRate:0,roadPulse:0,roadKick:0,roadSide:0,roadSound:false)
        let ground=try bridge.initialGround(body,lease:token)
        guard ground.kind == .terrain else{throw CitySessionError.unsupportedInitialFloor}
        body.altitude=ground.y
        let checkpoint=try checkpointKernel?.initial(body,ground:ground,explicitTravel:explicitTravel,window:admitted)
        let initial=CityMotionPose(body:body,time:0,s:0,heading:a,yaw:a,slip:0,grade:0,bank:0,airPitch:0,landAt:-12,gear:1,recovering:false,
            rearWheel:speed,frontWheel:speed,longitudinal:speed,lateral:0,yawRate:0,reverse:false,backTimer:0,tumbleRoll:0,tumblePitch:0,bankRate:0,endRate:0)
        var tyre=CityTyreState();tyre.tyres.front.wheel=speed;tyre.tyres.rear.wheel=speed
        snapshot = .init(ticks:0,pose:initial,ground:ground,controls:.init(),tyres:tyre,ax:0,ay:0,forces:nil,patch:try bridge.supportSnapshot(lease:token),wallHistory:.fresh,wallStrike:nil,trafficHistory:trafficKernel == nil ? nil:CityTrafficHistory(),recoveryWarp:recoverPolicy == .qualifiedLocalStock ? greenStartKernel?.sourceWarp:nil,checkpointHistory:checkpoint,greenStartHistory:greenStartKernel == nil ? nil:CityGreenStartHistory())
    }
    private func live(_ token:CityTileLease)throws{
        guard active && token==lease else{throw CitySessionError.unavailableOwner}
    }
    @discardableResult func admit(_ ids:[Int],lease token:CityTileLease)throws->CityTileWindow?{
        try live(token)
        guard let proposed=try bridge.admit(ids,lease:token)else{throw CitySessionError.unavailableOwner}
        window=proposed;return proposed
    }
    /// Inspect actual owner history, not the snapshot's copied receipt.
    /// Useful for qualified diagnostics without exposing mutable support.
    func wheelHistory(lease token:CityTileLease)throws->CityWheelSupportSnapshot{
        try live(token);return try bridge.supportSnapshot(lease:token)
    }
    /// Only the active session authorizes its local ledger. Retired
    /// immutable snapshots are historical values, not collision authority.
    func streetHistory(lease token:CityTileLease)throws->CityStreetHistory{
        try live(token);return snapshot.streetHistory
    }
    /// Only the one live vehicle owner's committed local timetable history
    /// is authoritative. A historical snapshot cannot restart it.
    func trafficHistory(lease token:CityTileLease)throws->CityTrafficHistory?{
        try live(token);return snapshot.trafficHistory
    }
    func greenStartHistory(lease token:CityTileLease)throws->CityGreenStartHistory?{
        try live(token);return snapshot.greenStartHistory
    }
    func checkpointHistory(lease token:CityTileLease)throws->CityCheckpointHistory?{
        try live(token);return snapshot.checkpointHistory
    }
    /// Read-only original recoveryPoint. Do not retain or publish a
    /// preparation before every competitive source safety sample passes.
    func recoveryPoint(lease token:CityTileLease)throws->CityRecoveryReceipt?{
        try live(token);guard !paused else{throw CitySessionError.paused}
        guard let kernel=checkpointKernel,let before=snapshot.checkpointHistory,
              let epoch=recoveryEpoch,let current=window else{throw CityCheckpointError.disabled}
        let result:CityRecoverySelection?
        do{
            result=try kernel.select(snapshot.pose.body,history:before,window:current,
                floor:{try bridge.recoveryFloor(x:$0,z:$1,lease:token)},
                insideSolid:{try bridge.recoveryInsideSolid(x:$0,y:$1,z:$2,lease:token)})
        }catch CityTileError.unavailableTile{throw CityCheckpointError.missingTerrain}
        return result.map{.init(selection:$0,lease:token,epoch:epoch,windowRevision:current.revision,ticks:snapshot.ticks,clock:snapshot.pose.time)}
    }
    func acceptsRecovery(_ receipt:CityRecoveryReceipt,lease token:CityTileLease)->Bool{
        active && !paused && token==lease && receipt.lease==lease && receipt.epoch==recoveryEpoch &&
        receipt.windowRevision==window?.revision && receipt.ticks==snapshot.ticks && receipt.clock==snapshot.pose.time
    }
    /// Same actual active lease, current source safety receipt only. All
    /// values and physical reset are prepared while old state is intact.
    /// Only the one support commit may write; then publish one reset
    /// snapshot and revoke the consumed receipt. No new simulation.
    @discardableResult func recover(_ receipt:CityRecoveryReceipt,lease token:CityTileLease)throws->CitySessionSnapshot{
        try live(token);guard !paused else{throw CitySessionError.paused}
        guard recoverPolicy == .qualifiedLocalStock,let kernel=checkpointKernel,let green=greenStartKernel,
              let current=window,let before=snapshot.checkpointHistory else{throw CityRecoverError.disabled}
        guard acceptsRecovery(receipt,lease:token) else{throw CityRecoverError.staleReceipt}
        let old=snapshot,point=receipt.selection.point
        let target=CityRecoveryPoint(x:CityTileGrid.wrap(point.x),z:CityTileGrid.wrap(point.z),azimuth:point.azimuth,s:point.s)
        let prepared:CityWheelRecoveryPreparation
        do{prepared=try bridge.prepareRecovery(x:target.x,z:target.z,clock:old.pose.time,lease:token)}
        catch CityTileError.unavailableTile{throw CityRecoverError.missingTerrain}
        catch CityVehicleSupportError.unsupportedScope{throw CityRecoverError.unsupportedTarget}
        let checkpoint=try kernel.afterRecover(target,ground:prepared.ground,station:old.pose.s,history:before,clock:old.pose.time,window:current)
        let nextGreen=try green.advancingRecoveryWarp()
        let next=try CityRecoverTransition.candidate(old,target:target,prepared:prepared,checkpoint:checkpoint,warp:nextGreen.sourceWarp)
        let epoch=UUID()
        _=try bridge.commitRecovery(prepared,lease:token)
        // Nothing may throw beyond the actual source clear/bind commit.
        greenStartKernel=nextGreen;recoveryEpoch=epoch; snapshot=next
        return next
    }
    func pause(lease token:CityTileLease)throws{
        try live(token)
        if !paused && recoveryEpoch != nil{recoveryEpoch=UUID()}
        paused=true
    }
    func resume(lease token:CityTileLease)throws{try live(token);paused=false}
    @discardableResult func retire(lease token:CityTileLease)throws->Bool{
        try live(token);guard bridge.retire(token)else{throw CitySessionError.unavailableOwner};active=false;paused=true;window=nil;recoveryEpoch=nil;return true
    }
    /// Deliberately reject variable timestep or catch-up; the real outer
    /// scheduler must manage pause/resume. Missing/admission failures may
    /// be retried from exactly the same committed snapshot/patch state.
    @discardableResult func step(_ command:PassAssistCommand,lease token:CityTileLease,dt:Double=1.0/120.0)throws->CitySessionSnapshot{
        try live(token);guard !paused else{throw CitySessionError.paused}
        guard let activeWindow=window else{throw CitySessionError.unavailableOwner}
        let old=snapshot
        guard dt==1.0/120.0,old.ticks<Int.max else{throw CitySessionError.invalidTime}
        // Decay at the real outer source clock before motion/force, not
        // after a fresh strike. This remains a value until final commit.
        let history=try wall?.decayHistory(old.wallHistory,dt:dt) ?? old.wallHistory
        let prepared=try bridge.prepare(old.pose,prior:old.ground,command:command,lease:token,dt:dt,usesSelectedPriorFloor:wall != nil)
        let prior=old.tyres.suspension
        let control=try controls.candidate(state:old.controls,input:.init(prepared:prepared,axPrevious:old.ax,ayPrevious:old.ay,frontLoad:prior.frontLoad,rearLoad:prior.rearLoad),dt:dt)
        let force=try tyres.candidate(state:old.tyres,input:.init(prepared:prepared,controls:control,axPrevious:old.ax,ayPrevious:old.ay,impact:history.impact),dt:dt)
        let q=force.state.suspension
        let channels=CityGroundedSupportChannels(deflection:q.deflection,heaveRate:q.heaveRate,pitchRate:q.pitchRate,rollRate:q.rollRate)
        let candidate:CityGroundedCommitCandidate,response:CityWallReceipt?
        if let wall{
            let (proposed,contact)=try bridge.prepareGroundedTowerCommit(prepared,after:force.motion,channels:channels,wall:wall,history:history)
            candidate=proposed;response=contact
        }else{
            candidate=try bridge.prepareGroundedCommit(prepared,after:force.motion,channels:channels);response=nil
        }
        let w=candidate.wheel.receipt,settled=candidate.settled,frame=settled.free.frame
        let wallNow=response?.state.history ?? history
        // Original acquisition sees the actual post-WheelContact body,
        // source-selected pre-wall ground, station and post-wall impact.
        // Before TrafficPasses/StreetState and no publication yet.
        let checkpoint:CityCheckpointHistory?
        if let checkpointKernel{
            guard let before=old.checkpointHistory else{throw CitySessionError.invalidCandidate}
            do{
                checkpoint=try checkpointKernel.acquire(w.body,ground:settled.ground,station:settled.free.s,impact:wallNow.impact,history:before,
                    clock:prepared.time,window:activeWindow,insideSolid:{try bridge.recoveryInsideSolid(x:$0,y:$1,z:$2,lease:token)})
            }catch CityTileError.unavailableTile{throw CityCheckpointError.missingTerrain}
        }else{
            guard old.checkpointHistory==nil else{throw CitySessionError.invalidCandidate}
            checkpoint=nil
        }
        // Original TrafficPasses follows actual WheelContact and wall
        // response, and precedes StreetState. Only the original prior
        // committed center and local fixed-step clock authorize it. The
        // source reads post-wall invulnerability and pre-traffic tank.
        // Do not advance the old patch, traffic ledger or controls yet.
        var nextControls=control.state
        let traffic:CityTrafficReceipt?,afterTraffic:CitySupportVehicleBody,trafficYaw:Double,closePasses:Int
        if let trafficKernel{
            guard let before=old.trafficHistory else{throw CitySessionError.invalidCandidate}
            let input=CityTrafficVehicleBody(support:w.body,invulnerable:wallNow.invulnerable,tank:control.state.assists.tank,
                empty:control.state.assists.empty,closePasses:old.closePasses,yawRate:frame.yawRate)
            let receipt:CityTrafficReceipt
            do{receipt=try trafficKernel.candidate(input,previousX:old.pose.body.x,previousZ:old.pose.body.z,history:before,
                                                  clock:prepared.time,dt:dt,window:activeWindow)}
            catch CityTileError.unavailableTile{throw CitySessionError.missingTrafficTerrain}
            guard receipt.history.clock==prepared.time else{throw CitySessionError.invalidCandidate}
            // The outer original City step clears only combo if its
            // counted wall hits changed from the last completed tick.
            // On fresh first tick priorHits is the current hit count.
            let resetCombo=old.ticks>0 && wallNow.gameHits != old.wallHistory.gameHits
            traffic = .init(body:receipt.body,history:resetCombo ? receipt.history.resettingComboAfterWallHit():receipt.history)
            afterTraffic=receipt.body.support;trafficYaw=receipt.body.yawRate;closePasses=receipt.body.closePasses
            // Traffic grants fuel after motion/drivetrain. Persist only the
            // actual post-pass tank and rearm, not a second force step.
            nextControls.assists.tank=receipt.body.tank;nextControls.assists.empty=receipt.body.empty
        }else{
            guard old.trafficHistory==nil,old.closePasses==0 else{throw CitySessionError.invalidCandidate}
            traffic=nil;afterTraffic=w.body;trafficYaw=frame.yawRate;closePasses=old.closePasses
        }
        // Original StreetState consumes the ACTUAL post-traffic body and
        // the SAME active tile window. A downstream refusal still rolls
        // back the entire preceding candidate, including traffic.
        let local:CityStreetReceipt?,body:CitySupportVehicleBody,yawRate:Double
        if let streetKernel{
            let receipt=try streetKernel.candidate(.init(support:afterTraffic,yawRate:trafficYaw,airY:settled.airY),history:old.streetHistory,time:prepared.time,dt:dt,window:activeWindow)
            guard receipt.history.time==prepared.time else{throw CitySessionError.invalidCandidate}
            local=receipt;body=receipt.body.support;yawRate=receipt.body.yawRate
        }else{
            if let site=try street.firstTouch(afterTraffic,window:activeWindow){throw CitySessionError.unsupportedStreetContact(site)}
            local=nil;body=afterTraffic;yawRate=trafficYaw
        }
        // Original GreenStart runs AFTER StreetState, with the
        // already-updated traffic clock and actual post-street body,
        // post-traffic tank, and committed-candidate filtered pedals.
        // Its reward feeds the next tick, never a second drivetrain step.
        let green:CityGreenStartHistory?
        if let greenStartKernel{
            guard let before=old.greenStartHistory,let clock=traffic?.history.clock else{throw CitySessionError.invalidCandidate}
            let input=CityGreenStartInput(x:body.x,z:body.z,azimuth:body.azimuth,v:body.v,reverse:prepared.pedals.reverse,airborne:body.airborne,
                boost:nextControls.assists.boost,brake:nextControls.assists.brake,tank:nextControls.assists.tank,empty:nextControls.assists.empty)
            let receipt=try greenStartKernel.candidate(input,history:before,clock:clock,dt:dt)
            green=receipt.history
            nextControls.assists.tank=receipt.tank;nextControls.assists.empty=receipt.empty
        }else{
            guard old.greenStartHistory==nil else{throw CitySessionError.invalidCandidate}
            green=nil
        }
        // Authoritative wheel speed is the *post-motion* frame, not the
        // earlier tyre force receipt: the source stationary return zeros it.
        var nextTyres=force.state
        nextTyres.tyres.front.wheel=frame.frontWheel;nextTyres.tyres.rear.wheel=frame.rearWheel
        // Traffic and street contacts update heave and pitch/roll rates, but the
        // completed WheelContact strutRate and drivetrain frame stay
        // unchanged. Feed the genuine suspension rate into next motion.
        nextTyres.suspension.deflection=body.deflection;nextTyres.suspension.heaveRate=body.heaveRate
        nextTyres.suspension.pitchRate=body.pitchRate;nextTyres.suspension.rollRate=body.rollRate
        nextTyres.suspension.airPitch=settled.airPitch
        let nextPose=CityMotionPose(body:body,time:prepared.time,s:settled.free.s,heading:settled.heading,yaw:settled.yaw,slip:settled.slip,
            grade:settled.grade,bank:settled.bank,airPitch:settled.airPitch,landAt:old.pose.landAt,gear:control.state.drivetrain.gear,recovering:frame.recovering,
            rearWheel:frame.rearWheel,frontWheel:frame.frontWheel,longitudinal:frame.longitudinal,lateral:frame.lateral,yawRate:yawRate,
            reverse:prepared.pedals.reverse,backTimer:prepared.pedals.backTimer,tumbleRoll:q.tumbleRoll,tumblePitch:q.tumblePitch,bankRate:q.bankRate,endRate:q.endRate)
        guard w.ground==settled.ground,prepared.time>old.pose.time,settled.free.s>=old.pose.s,!body.airborne,
              nextPose.tumbleRoll==0,nextPose.tumblePitch==0,nextPose.bankRate==0,nextPose.endRate==0 else{throw CitySessionError.invalidCandidate}
        let next=CitySessionSnapshot(ticks:old.ticks+1,pose:nextPose,ground:settled.ground,controls:nextControls,tyres:nextTyres,
            ax:force.forces.ax,ay:force.forces.ay,forces:force.forces,patch:.init(patchMemory:w.memory,time:prepared.time,selectedGround:wall != nil ? settled.ground:nil),
            wallHistory:wallNow,wallStrike:response?.strike,
            streetHistory:local?.history ?? old.streetHistory,streetEffects:local?.effects ?? [],
            trafficHistory:traffic?.history,closePasses:closePasses,recoveryWarp:old.recoveryWarp,checkpointHistory:checkpoint,greenStartHistory:green)
        // The only write to patch history. No operation that may throw or
        // refuse remains after this success; all other effects are values.
        _=try bridge.commitGrounded(candidate)
        snapshot=next
        return next
    }
}
