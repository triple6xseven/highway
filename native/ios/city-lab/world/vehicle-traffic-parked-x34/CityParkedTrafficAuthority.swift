import Foundation

struct CityParkedTrafficSelection {
    struct Batch:Equatable {
        let ids:[Int],columns:[SIMD4<Float>]
    }
    let batches:[Batch],hiddenIDs:[Int]
    /// Source-only geometry witness; cannot mint an actual session receipt.
    /// Original two-argument V8 FastMathHypot, exact max-normalized scale
    /// from Node24.24/V8 `math.tq` (see existing native/ios/core/physics/math/V8-LICENSE.txt).
    /// The physics helper is private. This is only original visual range.
    private static func sourceHypot(_ x:Double,_ z:Double)->Double {
        let a=abs(x),b=abs(z),m=max(a,b)
        if m==0{return 0}
        let u=a/m,v=b/m;return sqrt(u*u+v*v)*m
    }
    static func select(registry:CityTrafficRegistry,archive:CityParkedTrafficArchive,x:Double,z:Double,clock:Double,parkedUntil:[Double],query:CityTrafficVisualQuery)throws->Self {
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,
              clock.isFinite,(0...10_000_000).contains(clock),parkedUntil.count==63,parkedUntil.allSatisfy({$0.isFinite && $0>=0}),
              archive.sites.count==63,registry.parked.count==63,
              query.reach.isFinite,(1...2160).contains(query.reach),query.planes.count==6,
              query.planes.allSatisfy({p in [p.x,p.y,p.z,p.c].allSatisfy(\.isFinite)&&abs(p.c)<=1e8&&abs(p.x*p.x+p.y*p.y+p.z*p.z-1)<=1e-9}) else{throw CityParkedTrafficError.invalidQuery}
        let range=(query.eco ? 86.0:135.0)+42,hidden=parkedUntil.indices.filter{parkedUntil[$0] != 0 && parkedUntil[$0]>clock}
        var ids=[[Int]](repeating:[],count:4),columns=[[SIMD4<Float>]](repeating:[],count:4)
        for slot in registry.slots {
            if sourceHypot(CityTileGrid.wrap(slot.x-x),CityTileGrid.wrap(slot.z-z))>range{continue}
            for id in slot.ids {
                if parkedUntil[id] != 0 && parkedUntil[id]>clock{continue}
                let car=registry.parked[id],site=archive.sites[id],px=x+CityTileGrid.wrap(car.x-x),pz=z+CityTileGrid.wrap(car.z-z)
                // Actual original Three Sphere at y+.81, radius 3.4. No
                // flat/eye-distance approximation, nearest-center resample,
                // wheel-ground query, moving-entering state or color cap.
                if query.planes.contains(where:{p in p.x*px+p.y*(car.y+0.81)+p.z*pz+p.c < -3.4}){continue}
                ids[site.color].append(id);columns[site.color].append(contentsOf:site.basis)
                columns[site.color].append(SIMD4(Float(px),Float(car.y),Float(pz),1))
            }
        }
        return .init(batches:(0..<4).map{.init(ids:ids[$0],columns:columns[$0])},hiddenIDs:hidden)
    }
}

/// Same actual City session, read-only exact parked hide ledger. The stage
/// owns lifecycle and one concurrent frame admission; no physics advance,
/// synthetic vehicles, separate traffic clock, or display timer is introduced.
@MainActor final class CityParkedTrafficAuthority {
    struct Run:Equatable {fileprivate let token:UUID}
    struct Stamp:Equatable {let physicalOwner:ObjectIdentifier,tick:Int,clock:Double,warp:Int,x,z:Double}
    struct Frame {
        let stamp:Stamp,query:CityTrafficVisualQuery,selection:CityParkedTrafficSelection
        fileprivate let owner:UUID,run:Run,sequence:UUID,history:CityTrafficHistory
        fileprivate init(stamp:Stamp,query:CityTrafficVisualQuery,selection:CityParkedTrafficSelection,owner:UUID,run:Run,sequence:UUID,history:CityTrafficHistory){
            self.stamp=stamp;self.query=query;self.selection=selection;self.owner=owner;self.run=run;self.sequence=sequence;self.history=history
        }
    }
    private weak var session:CityVehicleSession?
    private let lease:CityTileLease,registry:CityTrafficRegistry,archive:CityParkedTrafficArchive,id=UUID()
    private var active:Run?,current:UUID?,retired=false
    init(session:CityVehicleSession,registry:CityTrafficRegistry,archive:CityParkedTrafficArchive)throws {
        self.session=session;self.lease=session.lease;self.registry=registry;self.archive=archive
        _=try live()
    }
    private func live()throws->(Stamp,CityTrafficHistory){
        guard !retired,let session,session.lease==lease,!session.paused else{throw CityParkedTrafficError.retired}
        guard let h=try session.trafficHistory(lease:lease),let warp=session.snapshot.recoveryWarp else{throw CityParkedTrafficError.invalidHistory}
        let n=session.snapshot,p=n.pose.body
        guard h==n.trafficHistory,h.clock==n.pose.time,h.parkedUntil.count==registry.parked.count,h.hiddenUntil.count==registry.fleet.count,
              h.parkedUntil.allSatisfy({$0.isFinite && $0>=0}),h.clock.isFinite,h.clock>=0,
              p.x.isFinite,p.z.isFinite,abs(p.x)<=CityTileGrid.maxCoordinate,abs(p.z)<=CityTileGrid.maxCoordinate else{throw CityParkedTrafficError.invalidHistory}
        return (.init(physicalOwner:ObjectIdentifier(session),tick:n.ticks,clock:h.clock,warp:warp,x:p.x,z:p.z),h)
    }
    func begin()throws->Run {
        _=try live();guard active==nil else{throw CityParkedTrafficError.stale};let r=Run(token:UUID());active=r;current=nil;return r
    }
    func invalidate(){active=nil;current=nil}
    func retire(){invalidate();retired=true;session=nil}
    func capture(_ query:CityTrafficVisualQuery,run:Run)throws->Frame {
        guard active==run else{throw CityParkedTrafficError.stale};current=nil
        let (stamp,history)=try live(),selection=try CityParkedTrafficSelection.select(registry:registry,archive:archive,x:stamp.x,z:stamp.z,clock:stamp.clock,parkedUntil:history.parkedUntil,query:query)
        let sequence=UUID();current=sequence
        return .init(stamp:stamp,query:query,selection:selection,owner:id,run:run,sequence:sequence,history:history)
    }
    func matchesCurrent(_ f:Frame,run:Run,query:CityTrafficVisualQuery)->Bool {
        guard active==run,f.owner==id,f.run==run,current==f.sequence,f.query==query,let (stamp,history)=try? live() else{return false}
        return stamp==f.stamp && history==f.history
    }
}
