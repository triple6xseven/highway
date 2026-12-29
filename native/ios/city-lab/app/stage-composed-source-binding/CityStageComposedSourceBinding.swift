import Foundation

/// Values alone are not authorization. Only the exact existing Stage's
/// private capability factory may issue a CityStageComposedCameraReceipt.
struct CityStageComposedInput {
    let terrain:CityTerrainVisualInput
    let glClipColumns:[SIMD4<Double>]
    let material:CityStockTerrainUniforms
    let eco,reduced,quiet:Bool
}
struct CityStageComposedStamp:Equatable {
    let stageID,bindingID,epoch,receiptID,viewID,materialID:UUID
    let physicalOwner:ObjectIdentifier
    let snapshot:CitySessionSnapshot
}

/// Inactive prospective read-only Stage adapter. New file does not create,
/// replace, advance, pause, Recover or retire a physical CityVehicleSession.
/// Its permit/receipt constructors live ONLY in the proposed same-file Stage
/// seam, not here. This source is intentionally excluded from current app.
@MainActor final class CityStageComposedSourceBinding<Look> {
    enum Failure:Error {case incompatible,stale,nested}
    struct Frame {
        fileprivate let source:CityStageComposedCameraReceipt<Look>,trafficRun:CityTrafficFullContextAuthority.Run
        let snapshot:CitySessionSnapshot
        let terrain:CityTerrainVisualSelectionCache.Receipt
        let traffic:CityTrafficFullContextAuthority.Frame
        let street:CityStreetVisualFrame
        var look:Look {source.look}
        var material:CityStockTerrainUniforms {source.input.material}
        var glClipColumns:[SIMD4<Double>] {source.input.glClipColumns}
        var eco:Bool {source.input.eco}
        var reduced:Bool {source.input.reduced}
        var quiet:Bool {source.input.quiet}
        var stamp:CityStageComposedStamp {source.stamp}
        fileprivate init(source:CityStageComposedCameraReceipt<Look>,trafficRun:CityTrafficFullContextAuthority.Run,
                         snapshot:CitySessionSnapshot,terrain:CityTerrainVisualSelectionCache.Receipt,
                         traffic:CityTrafficFullContextAuthority.Frame,street:CityStreetVisualFrame){
            self.source=source;self.trafficRun=trafficRun;self.snapshot=snapshot;self.terrain=terrain;self.traffic=traffic;self.street=street
        }
    }
    private weak var session:CityVehicleSession?
    private let lease:CityTileLease,permit:CityStageComposedReadPermit
    private let cache:CityTerrainVisualSelectionCache,traffic:CityTrafficFullContextAuthority,street:CityStreetVisualBinding
    private let acceptsLook:(Look)->Bool
    private var terrainRun:CityTerrainVisualSelectionCache.Run?,trafficRun:CityTrafficFullContextAuthority.Run?
    private var epoch:UUID?,issued:UUID?,consumed:UUID?,busy=false,retired=false
    private var cutID=UUID()
    var bindingID:UUID{permit.bindingID}
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Immutable diagnostic of cleanup effects, not a mutable owner/lease.
    var lifecycleForHost:(retired:Bool,hasSession:Bool,terrainRun:Bool,trafficRun:Bool) {
        (retired,session != nil,terrainRun != nil,trafficRun != nil)
    }
    #endif

    init(session:CityVehicleSession,lease:CityTileLease,registry:CityTrafficRegistry,resource:CityComposedVisualResources,
         catalogue:CityStreetVisualCatalogue,terrainCache:CityTerrainVisualSelectionCache,authority:CityStageComposedReadPermit,acceptsLook:@escaping(Look)->Bool)throws {
        guard session.lease==lease,authority.physicalOwner==ObjectIdentifier(session),authority.lease==lease,
              catalogue.scope == .qualifiedWest,session.snapshot.trafficHistory != nil,
              session.snapshot.recoveryWarp != nil,!session.paused else{throw Failure.incompatible}
        self.session=session;self.lease=lease;permit=authority;self.acceptsLook=acceptsLook
        cache=terrainCache
        traffic=try CityTrafficFullContextAuthority(session:session,registry:registry,resource:resource.terrain)
        street=try CityStreetVisualBinding(session:session,lease:lease,catalogue:catalogue)
    }
    /// Invalidation retires the logical identity first, including if called
    /// while an external look or prepare closure is executing. Source
    /// cleanup is deferred until that synchronous read leaves its guard.
    func invalidate(){
        issued=nil;epoch=nil;cutID=UUID()
        if !busy{clearSourceEpoch()}
    }
    private func clearSourceEpoch(){
        if let old=terrainRun{_=cache.retire(old)}
        terrainRun=nil;trafficRun=nil
        traffic.invalidate();try? street.invalidate()
    }
    func retire(){
        retired=true;invalidate();session=nil
        if !busy{traffic.retire();try? street.retire()}
    }
    private func finished(){
        busy=false
        if epoch==nil{clearSourceEpoch()}
        if retired{traffic.retire();try? street.retire()}
    }
    private func sourceCurrent(_ receipt:CityStageComposedCameraReceipt<Look>)->Bool {
        guard !retired,let session,!session.paused,session.lease==lease,
              receipt.stamp.bindingID==permit.bindingID,receipt.stamp.stageID==permit.stageID,
              receipt.stamp.physicalOwner==ObjectIdentifier(session),
              receipt.stamp.snapshot==session.snapshot,permit.accepts(receipt.stamp) else{return false}
        // Appearance owner is independent. A callback can synchronously
        // change it or try retiring this binder: recheck stage/physical
        // authority afterwards rather than trust the first boolean.
        let before=cutID
        guard acceptsLook(receipt.look),cutID==before,!retired,permit.accepts(receipt.stamp),
              self.session===session,receipt.stamp.snapshot==session.snapshot else{return false}
        return true
    }
    func accepts(_ receipt:CityStageComposedCameraReceipt<Look>)->Bool {
        guard !busy else{return false};busy=true;defer{finished()}
        return sourceCurrent(receipt)
    }
    func resolve(_ receipt:CityStageComposedCameraReceipt<Look>)throws->Frame? {
        guard !busy else{return nil};busy=true;defer{finished()}
        guard sourceCurrent(receipt),consumed != receipt.stamp.receiptID,let session else{return nil}
        if epoch != receipt.stamp.epoch{
            clearSourceEpoch();epoch=receipt.stamp.epoch;issued=nil
        }
        consumed=receipt.stamp.receiptID;issued=nil
        let input=receipt.input,s=receipt.stamp.snapshot,p=s.pose.body,t=input.terrain,m=input.material.vectors
        // The narrow X31 receipt is stock/clear/mobile reduced-motion:
        // no normal motion, optics, PC FX, underwater, weather or west art.
        // Old qualified physical session may span six tiles; street
        // content still only the original authored four-tile domain.
        guard input.reduced,input.eco,input.quiet,t.reach==292.0+172.0*0.08,t.tick==s.ticks,t.x==p.x,t.z==p.z,
              !p.airborne,p.loose==0,s.pose.tumbleRoll==0,s.pose.tumblePitch==0,
              s.pose.bankRate==0,s.pose.endRate==0,
              CityTileGrid.scopeIDs.contains(try CityTileGrid.owner(p.x,p.z)) else{return nil}
        try CityTerrainVisualContext.validate(t)
        guard m.count==16,m[10] == .zero,m[11] == .zero,m[12].w==0,m[12].z<=CityStockTerrainUniforms.maximumClearHeliosFourTileSubmerged,
              m[0].x==Float(t.eye[0]),m[0].y==Float(t.eye[1]),m[0].z==Float(t.eye[2]),m[13].x==Float(t.reach) else{return nil}
        _=try CityTerrainContextClip.pack(input.glClipColumns,planes:t.planes)
        if terrainRun==nil{terrainRun=cache.begin()}
        if trafficRun==nil{trafficRun=try traffic.begin()}
        guard let gr=terrainRun,let nr=trafficRun,let ground=try cache.select(t,run:gr)else{return nil}
        let q=CityTrafficVisualQuery(reach:t.reach,eco:input.eco,quiet:input.quiet,planes:t.planes.map{.init(x:$0[0],y:$0[1],z:$0[2],c:$0[3])})
        let moving=try traffic.capture(q,run:nr)
        let props=try street.sample(s,lease:lease,input:.init(eye:.init(x:t.eye[0],y:t.eye[1],z:t.eye[2]),reach:t.reach,eco:input.eco,reduced:input.reduced))
        guard props.states.count==140,props.tick==s.ticks,props.time==s.pose.time,props.trafficClock==moving.stamp.clock,
              props.tileIDs==session.tileIDs,moving.stamp.ticks==s.ticks,moving.stamp.warp==s.recoveryWarp,
              moving.stamp.x==p.x,moving.stamp.z==p.z,sourceCurrent(receipt),epoch==receipt.stamp.epoch else{return nil}
        let frame=Frame(source:receipt,trafficRun:nr,snapshot:s,terrain:ground,traffic:moving,street:props)
        issued=receipt.stamp.receiptID
        guard matches(frame)else{issued=nil;return nil};return frame
    }
    private func matches(_ f:Frame)->Bool {
        guard !retired,epoch==f.stamp.epoch,issued==f.stamp.receiptID,sourceCurrent(f.source),
              epoch==f.stamp.epoch,issued==f.stamp.receiptID,f.snapshot==session?.snapshot,
              cache.isCurrentSelection(f.terrain),trafficRun==f.trafficRun,
              traffic.matchesCurrent(f.traffic,run:f.trafficRun,query:f.traffic.query),
              (try? street.withAccepted(f.street){_ in true})==true else{return false}
        return true
    }
    func current(_ frame:Frame)->Bool {
        guard !busy else{return false};busy=true;defer{finished()};return matches(frame)
    }
    func withAcceptedTraffic<T>(_ frame:Frame,_ prepare:(CityTrafficFullContextAuthority,CityTrafficFullContextAuthority.Run,CityTrafficFullContextAuthority.Frame)throws->T)throws->T? {
        guard !busy else{return nil};busy=true;defer{finished()}
        guard matches(frame)else{return nil}
        let value=try prepare(traffic,frame.trafficRun,frame.traffic)
        return matches(frame) ? value:nil
    }
    func withAcceptedStreet<T>(_ frame:Frame,_ prepare:(CityStreetVisualFrame)throws->T)throws->T? {
        guard !busy else{return nil};busy=true;defer{finished()}
        guard matches(frame)else{return nil}
        let value=try prepare(frame.street)
        return matches(frame) ? value:nil
    }
}
