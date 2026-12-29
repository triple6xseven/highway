import Foundation

/// Isolated prospective composition owner. The single native physical
/// session and its read-only bindings are private. This does not replace
/// CityPracticeStage or its X29 adapter; that stage must eventually expose
/// an actual same-owner seam, never a second independently opened session.
/// A Frame is complete only for these scoped source CPU candidates. It is
/// NOT an authority to present, or a full original City scene.
@MainActor final class CityLogicalFrameAdmission<Look> {
    enum Failure:Error {case staleRun,transition,terminalPending}
    struct Run:Equatable {fileprivate let token:UUID}
    struct Camera {
        fileprivate let owner,epoch,id:UUID
        fileprivate let run:Run
        fileprivate let tick:Int
        fileprivate let warp:Int?
        fileprivate let look:Look
    }
    struct Frame {
        fileprivate let camera:Camera
        fileprivate let trafficRun:CityTrafficFullContextAuthority.Run
        let snapshot:CitySessionSnapshot
        let terrain:CityTerrainVisualSelectionCache.Receipt
        let traffic:CityTrafficFullContextAuthority.Frame
        let street:CityStreetVisualFrame
        let eco,reduced,quiet:Bool
        var look:Look{camera.look}
    }

    private let owner=UUID(),session:CityVehicleSession
    private let cache:CityTerrainVisualSelectionCache
    private let traffic:CityTrafficFullContextAuthority
    private let street:CityStreetVisualBinding
    private let capture:()->Look?,accepts:(Look)->Bool
    private var epoch=UUID(),latest:UUID?,consumed:UUID?,issued:UUID?
    private var run:Run?,terrainRun:CityTerrainVisualSelectionCache.Run?,trafficRun:CityTrafficFullContextAuthority.Run?
    private var retired=false,busy=false
    var snapshot:CitySessionSnapshot {session.snapshot}
    var tileIDs:[Int]{session.tileIDs}
    var activeRun:Run?{run}

    init(legacy:CityPracticeResourceBundle,advanced:CityPracticeAdvancedResourcesV1,
         resource:CityTerrainVisualResource,cache:CityTerrainVisualSelectionCache,
         start:CitySessionStart = .orbital, capture:@escaping ()->Look?,accepts:@escaping (Look)->Bool)throws {
        // Same immutable physical catalogue and registry for both bindings.
        // Confirm exact independently sealed bytes before a new owner.
        guard CityArchiveDigest.hex(legacy.stageAssets.world)=="4e6bdebc0436fe4bb2bcaf63b53109c8e78dbf9c34b53393fb2e80df21a570b0",CityArchiveDigest.hex(advanced.terrainWest)=="f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8",CityArchiveDigest.hex(advanced.trafficRegistry)==CityTrafficRegistry.sourceSHA256 else{throw Failure.transition}
        let a=try CityTileArchive(data:advanced.terrainWest,scope:.qualifiedWest)
        let registry=try CityTrafficRegistry(data:advanced.trafficRegistry)
        let session=try CityVehicleSession(archive:a,start:start,tiles:CityTileGrid.scopeIDs,capacity:4,
            referenceTrig:.node24LinuxX64,wallPolicy:.qualifiedTowerFaces,streetPolicy:.qualifiedLocalProps,
            trafficPolicy:.qualifiedLocal(registry),greenStartPolicy:.qualifiedLocalStock,
            checkpointPolicy:.qualifiedLocalStock,recoverPolicy:.qualifiedLocalStock)
        self.session=session;self.cache=cache;self.capture=capture;self.accepts=accepts
        traffic=try CityTrafficFullContextAuthority(session:session,registry:registry,resource:resource)
        street=try CityStreetVisualBinding(session:session,lease:session.lease,catalogue:CityStreetVisualCatalogue(archive:a))
        // Match explicit developer Resume rather than automatically advancing.
        try session.pause(lease:session.lease)
    }
    private func live(_ request:Run)->Bool { !retired && run==request && !session.paused }
    private func checkedRun(_ request:Run)throws {
        guard !busy,live(request) else{throw Failure.staleRun}
    }
    /// Invalidate the logical epoch first. The street invalidation can only
    /// refuse nested reads; no external callback executes inside its read.
    /// Even a defensive failure cannot revive an earlier logical frame.
    private func cut(){
        epoch=UUID();latest=nil;consumed=nil;issued=nil
        if let old=terrainRun{_=cache.retire(old)}
        terrainRun=nil;trafficRun=nil
        traffic.invalidate();try? street.invalidate()
    }
    func resume()throws->Run {
        guard !busy,!retired,run==nil else{throw Failure.transition}
        #if HIGHWAY_CITY_STAGE_HOST_ONLY
        guard pendingForHost==nil else{throw Failure.terminalPending}
        #endif
        try session.resume(lease:session.lease)
        cut();let next=Run(token:UUID());run=next;return next
    }
    func pause(run captured:Run)throws {
        try checkedRun(captured);try session.pause(lease:session.lease)
        run=nil;cut()
    }
    @discardableResult func step(_ command:PassAssistCommand,run captured:Run)throws->CitySessionSnapshot {
        try checkedRun(captured);let next=try session.step(command,lease:session.lease)
        // The committed tick differs, so no outstanding sample is current.
        // Keep the selection cache generation; a changed numerical request
        // retires cached CPU evidence independently.
        issued=nil;latest=nil;return next
    }
    func admit(_ ids:[Int],run captured:Run)throws {
        try checkedRun(captured)
        _=try session.admit(ids,lease:session.lease)
        cut() // even A→B→A at identical physical time
    }
    func recoveryPoint(run captured:Run)throws->CityRecoveryReceipt?{
        try checkedRun(captured);return try session.recoveryPoint(lease:session.lease)
    }
    @discardableResult func recover(_ receipt:CityRecoveryReceipt,run captured:Run)throws->CitySessionSnapshot{
        try checkedRun(captured);let committed=try session.recover(receipt,lease:session.lease)
        run=nil;cut()
        // The native Recover is already committed. Do not silently restore
        // a previous pose or reissue the logical run if a defensive pause
        // were to fail. The private physical owner stays the same.
        try session.pause(lease:session.lease);return committed
    }
    func retire()throws{
        guard !busy,!retired else{throw Failure.transition}
        #if HIGHWAY_CITY_STAGE_HOST_ONLY
        guard pendingForHost==nil else{throw Failure.terminalPending}
        #endif
        _=try session.retire(lease:session.lease);run=nil;cut()
        traffic.retire();try street.retire();retired=true
    }
    func camera(run captured:Run)->Camera? {
        guard !busy,live(captured) else{return nil}
        busy=true;defer{busy=false}
        latest=nil;issued=nil
        guard let look=capture(),accepts(look) else{return nil}
        let s=session.snapshot,id=UUID();latest=id
        return .init(owner:owner,epoch:epoch,id:id,run:captured,tick:s.ticks,warp:s.recoveryWarp,look:look)
    }
    private func valid(_ c:Camera)->Bool{
        live(c.run)&&c.owner==owner&&c.epoch==epoch&&c.id==latest &&
         c.tick==session.snapshot.ticks&&c.warp==session.snapshot.recoveryWarp&&accepts(c.look)
    }
    /// One camera/quality request derives all source inputs, not three
    /// independently prepared camera values. Refusal issues no packet.
    func resolve(_ camera:Camera,input:CityTerrainVisualInput,eco:Bool,reduced:Bool,quiet:Bool)throws->Frame?{
        guard !busy else{return nil}
        busy=true;defer{busy=false}
        guard valid(camera),camera.id != consumed else{return nil}
        consumed=camera.id;issued=nil
        let s=session.snapshot,p=s.pose.body
        guard input.tick==s.ticks,input.x==p.x,input.z==p.z else{return nil}
        try CityTerrainVisualContext.validate(input)
        if terrainRun==nil{terrainRun=cache.begin()}
        if trafficRun==nil{trafficRun=try traffic.begin()}
        guard let tr=terrainRun,let nr=trafficRun,let ground=try cache.select(input,run:tr)else{return nil}
        let q=CityTrafficVisualQuery(reach:input.reach,eco:eco,quiet:quiet,planes:input.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
        let moving=try traffic.capture(q,run:nr)
        let eye=input.eye
        let props=try street.sample(s,lease:session.lease,input:.init(eye:.init(x:eye[0],y:eye[1],z:eye[2]),reach:input.reach,eco:eco,reduced:reduced))
        guard props.states.count==140,props.tick==s.ticks,props.time==s.pose.time,
              props.trafficClock==moving.stamp.clock,props.tileIDs==session.tileIDs,
              moving.stamp.ticks==s.ticks,moving.stamp.warp==s.recoveryWarp,
              moving.stamp.x==p.x,moving.stamp.z==p.z,valid(camera) else{return nil}
        let f=Frame(camera:camera,trafficRun:nr,snapshot:s,terrain:ground,traffic:moving,street:props,eco:eco,reduced:reduced,quiet:quiet)
        issued=camera.id
        guard matches(f) else{issued=nil;return nil}
        return f
    }
    private func matches(_ f:Frame)->Bool {
        guard valid(f.camera),issued==f.camera.id,f.snapshot==session.snapshot,
              cache.isCurrentSelection(f.terrain),trafficRun==f.trafficRun,
              traffic.matchesCurrent(f.traffic,run:f.trafficRun,query:f.traffic.query),
              (try? street.withAccepted(f.street){_ in true})==true else{return false}
        return true
    }
    func current(_ frame:Frame)->Bool{
        guard !busy else{return false}
        busy=true;defer{busy=false};return matches(frame)
    }
    /// Prepare-only scope: no side effects on command buffers or present.
    /// The new native render owner verifies its own exact buffers/targets.
    /// A callback may not mutate this owner (including via another captured
    /// reference); the immutable packet is rechecked after preparation.
    func withAcceptedTraffic<T>(_ frame:Frame,_ prepare:(CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,CityTrafficFullContextAuthority.Frame)throws->T)throws->T?{
        guard !busy else{return nil}
        busy=true;defer{busy=false}
        guard matches(frame)else{return nil}
        let result=try prepare(traffic,frame.trafficRun,frame.traffic)
        return matches(frame) ? result:nil
    }
    func withAcceptedStreet<T>(_ frame:Frame,_ prepare:(CityStreetVisualFrame)throws->T)throws->T?{
        guard !busy else{return nil}
        busy=true;defer{busy=false}
        guard matches(frame)else{return nil}
        let result=try prepare(frame.street)
        return matches(frame) ? result:nil
    }

    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // CPU fixture lifetime only. No command, presentation, or server
    // identity exists here. X29's actual stage reducer terminal test is
    // separate and remains required. An old Frame retains its exact Look.
    struct HostFlight:Equatable {fileprivate let owner,id:UUID}
    private var pendingForHost:(HostFlight,Frame)?
    func retainForHost(_ frame:Frame)->HostFlight?{
        guard pendingForHost==nil,current(frame)else{return nil}
        let f=HostFlight(owner:owner,id:UUID());pendingForHost=(f,frame);return f
    }
    var retainedLookForHost:Look?{pendingForHost?.1.look}
    func finishForHost(_ f:HostFlight)->Bool{
        guard !busy,pendingForHost?.0==f else{return false};pendingForHost=nil;return true
    }
    var physicalOwnerForHost:ObjectIdentifier{ObjectIdentifier(session)}
    var physicalLeaseForHost:CityTileLease{session.lease}
    #endif
}
