import Foundation

/// Source-only moving NPC presentation values. The physical City session
/// remains the only owner of the actual traffic clock, hide and burst
/// histories. These values never authorize Metal, gameplay or a draw.
enum CityTrafficVisualError:Error,Equatable {case unavailableOwner,staleGeneration,paused,invalidQuery,invalidHistory,unavailableVisualTerrain}
struct CityTrafficVisualPlane:Decodable,Equatable {
    let x,y,z,c:Double
    fileprivate var valid:Bool {x.isFinite&&y.isFinite&&z.isFinite&&c.isFinite&&abs(x*x+y*y+z*z-1)<=1e-9}
    fileprivate func excludes(_ a:Double,_ b:Double,_ d:Double,_ radius:Double)->Bool {x*a+y*b+z*d+c < -radius}
}
struct CityTrafficVisualQuery:Decodable,Equatable {
    let reach:Double,eco,quiet:Bool,planes:[CityTrafficVisualPlane]
    var range:Double {min(reach*0.84,eco ? 170:267)}
    fileprivate func validate()throws{
        guard reach.isFinite,(0...CityTileGrid.maxCoordinate).contains(reach),planes.count==6,planes.allSatisfy(\.valid) else{throw CityTrafficVisualError.invalidQuery}
    }
}
/// Exact source spare-w instance words (paint and brake metadata) are NOT
/// a conventional homogeneous transform. Actual body/wheels are baked in
/// source traffic-view.js, so no fictitious per-wheel animation is added.
struct CityTrafficVisualPose:Equatable {
    let words:[UInt32]
    let axleHeights:[Double]
    let centerY,gx,gz:Double
    fileprivate init(words:[UInt32],axleHeights:[Double],centerY:Double,gx:Double,gz:Double){self.words=words;self.axleHeights=axleHeights;self.centerY=centerY;self.gx=gx;self.gz=gz}
}
enum CityTrafficVisualDisposition:Equatable {
    case hidden,frustumCulled,paintCapped
    case missingCenter(Int),missingAxles([Int]),uncertainPaintCap
    case pose(CityTrafficVisualPose)
    var complete:Bool {switch self{case .missingCenter,.missingAxles,.uncertainPaintCap:return false;default:return true}}
}
struct CityTrafficVisualRow:Equatable {
    let id:Int,truck:Bool,x,z,gap,speed,cruiseSpeed,forwardZ:Double,paint:Int,braking:Bool,hiddenUntil:Double
    let disposition:CityTrafficVisualDisposition
}
struct CityTrafficVisualBurst:Equatable {
    let id:Int,x,y,z,at,age,speed:Double,fragments:Int
}
struct CityTrafficVisualGeneration:Equatable {fileprivate let token:UUID}
struct CityTrafficVisualStamp:Equatable {
    let ticks:Int,clock:Double,warp:Int,x,z:Double,visualRevision:UInt64
}
/// These rows have source stable IDs rather than transient compacted
/// instance indices. An incomplete frame is a diagnostic only: missing
/// visual terrain cannot be treated as a skipped source draw or fake floor.
struct CityTrafficVisualFrame {
    let stamp:CityTrafficVisualStamp,query:CityTrafficVisualQuery,rows:[CityTrafficVisualRow],parkedHiddenIDs:[Int],bursts:[CityTrafficVisualBurst]
    fileprivate let owner:UUID,generation:CityTrafficVisualGeneration
    var completeSourceCandidates:Bool {rows.allSatisfy{$0.disposition.complete}}
    fileprivate init(stamp:CityTrafficVisualStamp,query:CityTrafficVisualQuery,rows:[CityTrafficVisualRow],parkedHiddenIDs:[Int],bursts:[CityTrafficVisualBurst],owner:UUID,generation:CityTrafficVisualGeneration){
        self.stamp=stamp;self.query=query;self.rows=rows;self.parkedHiddenIDs=parkedHiddenIDs;self.bursts=bursts;self.owner=owner;self.generation=generation
    }
}

/// One explicitly invalidated READ-ONLY presentation epoch. The outer
/// live stage must revoke this generation on pause/resume, stage/resource
/// changes and Recover, just like its existing material/view authority.
/// Public physical snapshots cannot tell a same-tick pause followed by
/// resume; this is not a substitute stage state machine/input authority.
@MainActor final class CityTrafficVisualAuthority {
    private weak var session:CityVehicleSession?
    private let lease:CityTileLease,registry:CityTrafficRegistry,visualLease:CityTileLease,visualCache:CityTileCache
    private let owner=UUID()
    private var generation:CityTrafficVisualGeneration?
    private var retired=false
    init(session:CityVehicleSession,registry:CityTrafficRegistry,visualCache:CityTileCache,visualLease:CityTileLease)throws{
        self.session=session;self.lease=session.lease;self.registry=registry;self.visualCache=visualCache;self.visualLease=visualLease
        // Read actual source authority (including a live same-owner
        // history), never accept a caller-supplied snapshot/clock/ledger.
        _=try live()
    }
    private func live()throws->(CityTrafficVisualStamp,CityTrafficHistory,CityTileWindow){
        guard !retired,let session,session.lease==lease else{throw CityTrafficVisualError.unavailableOwner}
        guard let traffic=try? session.trafficHistory(lease:lease),let warp=session.snapshot.recoveryWarp else{throw CityTrafficVisualError.unavailableOwner}
        guard !session.paused else{throw CityTrafficVisualError.paused}
        let n=session.snapshot,p=n.pose.body
        guard traffic==n.trafficHistory,traffic.clock==n.pose.time,traffic.clock.isFinite,traffic.clock>=0,
              traffic.hiddenUntil.count==registry.fleet.count,traffic.parkedUntil.count==registry.parked.count,traffic.bursts.count<=6,
              p.x.isFinite,p.z.isFinite else{throw CityTrafficVisualError.invalidHistory}
        // Existing four verified visual height tiles, not the physical
        // active window (which can genuinely be the western set).
        guard let w=visualCache.window(for:visualLease),visualCache.accepts(w),w.tileIDs==CityTileGrid.scopeIDs else{throw CityTrafficVisualError.unavailableVisualTerrain}
        return (.init(ticks:n.ticks,clock:traffic.clock,warp:warp,x:p.x,z:p.z,visualRevision:w.revision),traffic,w)
    }
    func begin()throws->CityTrafficVisualGeneration {
        _=try live();let next=CityTrafficVisualGeneration(token:UUID());generation=next;return next
    }
    func invalidate(){generation=nil}
    func retire(){invalidate();retired=true;session=nil}
    /// Current source-data identity only. The caller must pass its actual
    /// current camera query and outer stage generation; even a matching
    /// complete frame is not renderer/material/submission authority.
    func matchesCurrentSource(_ frame:CityTrafficVisualFrame,generation run:CityTrafficVisualGeneration,query:CityTrafficVisualQuery)->Bool {
        guard !retired,generation==run,frame.generation==run,frame.owner==owner,frame.query==query,let (now,_,_)=try? live() else{return false}
        return frame.stamp==now
    }
    func capture(_ query:CityTrafficVisualQuery,generation run:CityTrafficVisualGeneration)throws->CityTrafficVisualFrame {
        guard generation==run else{throw CityTrafficVisualError.staleGeneration};try query.validate()
        let (stamp,history,w)=try live(),range=query.range,px=stamp.x,pz=stamp.z,time=stamp.clock
        let admitted=Set(w.tileIDs)
        var rows=[CityTrafficVisualRow]();rows.reserveCapacity(registry.fleet.count)
        // Actual source TrafficWindow conservatively caches visitation.
        // This bounded read-only direct visit has the exact source order;
        // it does not borrow or mutate the physical 16m contact cache.
        // Unknown center heights can affect source paint-cap occupancy:
        // keep lower/upper counts rather than invent a compacted row.
        var lower=[Int](repeating:0,count:6),upper=lower
        for road in registry.roads where abs(CityTileGrid.wrap(road.x-px))<=range+7 {
            for lane in road.rows where abs(CityTileGrid.wrap(lane.x-px))<=range {
                for id in lane.ids {
                    let car=registry.fleet[id],gap=CityTileGrid.wrap(car.position(time)-pz)
                    if abs(gap)>range{continue}
                    let x=px+CityTileGrid.wrap(car.x-px),z=pz+gap,speed=car.velocity(time),paint=car.truck ? 4+id%2:id%4
                    let braking=abs(speed)<abs(car.speed)*0.94,forward=car.speed>0 ? 1.0:-1.0,hiddenUntil=history.hiddenUntil[id]
                    guard [x,z,gap,speed,hiddenUntil].allSatisfy(\.isFinite) else{throw CityTrafficVisualError.invalidHistory}
                    let disposition:CityTrafficVisualDisposition
                    if time<hiddenUntil {disposition = .hidden}
                    else {
                        let center=try CityTileGrid.owner(x,z)
                        if !admitted.contains(center){
                            disposition = .missingCenter(center);upper[paint]=min(28,upper[paint]+1)
                        }else{
                            let y=try w.baseHeight(x:x,z:z)
                            if query.planes.contains(where:{$0.excludes(x,y+1,z,car.truck ? 6:2.6)}){disposition = .frustumCulled}
                            else if lower[paint]==28{disposition = .paintCapped}
                            else if upper[paint]==28{
                                disposition = .uncertainPaintCap;lower[paint]=min(28,lower[paint]+1)
                            }else{
                                lower[paint]+=1;upper[paint]+=1
                                // Opposite source direction derives from
                                // cruise direction, NOT live zero speed.
                                let dir = -forward,half=(car.truck ? 2.45:1.92)*0.47
                                let front=(car.truck ? -3.72:-1.28)*dir,rear=(car.truck ? 4.01:1.29)*dir
                                let coords=[(x-half,z+front),(x+half,z+front),(x-half,z+rear),(x+half,z+rear)]
                                let missing=try Set(coords.map{try CityTileGrid.owner($0.0,$0.1)}).subtracting(admitted).sorted()
                                if !missing.isEmpty{disposition = .missingAxles(missing)}
                                else{
                                    let h=try coords.map{try w.baseHeight(x:$0.0,z:$0.1)}
                                    let (a,b,c,d)=(h[0],h[1],h[2],h[3]),gx=(b-a+d-c)/(4*half),gz=((c-a)+(d-b))/(2*(rear-front))
                                    let rootY=(a+b)*0.5-gz*front
                                    // Exact source trafficRoadPose(Matrix4,
                                    // x,y,z,fx=0,fz=forward,gx,gz), stored
                                    // column-major Float32 like Three.
                                    let f0=0.0,f1=forward,fy=gx*f0+gz*f1,il=1/sqrt(f0*f0+fy*fy+f1*f1),fx=f0*il,fz=f1*il
                                    let forwardY=fy*il,ny=1/sqrt(1+gx*gx+gz*gz),nx = -gx*ny,nz = -gz*ny
                                    let m=[forwardY*nz-fz*ny,fz*nx-fx*nz,fx*ny-forwardY*nx,Double(paint),
                                           nx,ny,nz,braking ? 1.0:0.0,-fx,-forwardY,-fz,0,x,rootY,z,1]
                                    guard m.allSatisfy(\.isFinite)else{throw CityTrafficVisualError.invalidHistory}
                                    disposition = .pose(.init(words:m.map{Float($0).bitPattern},axleHeights:h,centerY:y,gx:gx,gz:gz))
                                }
                            }
                        }
                    }
                    rows.append(.init(id:id,truck:car.truck,x:x,z:z,gap:gap,speed:speed,cruiseSpeed:car.speed,forwardZ:forward,paint:paint,braking:braking,hiddenUntil:hiddenUntil,disposition:disposition))
                }
            }
        }
        // Parked mesh/material is a separate original meet-view owner;
        // qualify its hidden IDs only, not its absent paint/geometry data.
        let parked=registry.parked.compactMap{c->Int? in let until=history.parkedUntil[c.id];return until != 0 && until>time ? c.id:nil}
        // Actual moving and parked explosion identities share source
        // namespace (parked IDs offset by fleet.count). Chip animation
        // is separate; only FIFO visibility, age and fragment count here.
        let bursts=query.quiet ? []:history.bursts.compactMap{b->CityTrafficVisualBurst? in
            let age=time-b.at;guard age>=0,age<=1.25 else{return nil}
            return .init(id:b.id,x:px+CityTileGrid.wrap(b.x-px),y:b.y,z:pz+CityTileGrid.wrap(b.z-pz),at:b.at,age:age,speed:b.speed,fragments:query.eco ? 5:10)
        }
        return .init(stamp:stamp,query:query,rows:rows,parkedHiddenIDs:parked,bursts:bursts,owner:owner,generation:run)
    }
}
