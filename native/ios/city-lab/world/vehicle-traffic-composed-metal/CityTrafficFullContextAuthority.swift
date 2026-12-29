import Foundation

/// New isolated full-visual-context traffic evidence. Physical tile admission,
/// collisions, history and session lifecycle are still owned by CityVehicleSession.
/// The original X27 four-tile traffic authority remains unchanged.
enum CityFullTrafficError:Error {case source, stale, invalidQuery, invalidHistory, retired}
@MainActor final class CityTrafficFullContextAuthority {
    struct Run:Equatable {fileprivate let token:UUID}
    struct Stamp:Equatable {let ticks:Int,clock:Double,warp:Int,x,z:Double}
    enum Disposition:Equatable {case hidden,culled,capped,pose}
    struct Row:Equatable {
        let id:Int,truck:Bool,paint:Int,braking:Bool
        let disposition:Disposition
        let words:[UInt32]?
        let centerY:Double?
        let axles:[Double]?
    }
    struct Frame {
        let stamp:Stamp,query:CityTrafficVisualQuery
        let sedan,truck:[SIMD4<Float>]
        let sedanIDs,truckIDs:[Int]
        let rows:[Row]
        fileprivate let run:Run,owner:UUID,sequence:UUID,history:CityTrafficHistory
        fileprivate init(stamp:Stamp,query:CityTrafficVisualQuery,sedan:[SIMD4<Float>],truck:[SIMD4<Float>],
                         sedanIDs:[Int],truckIDs:[Int],rows:[Row],run:Run,owner:UUID,sequence:UUID,history:CityTrafficHistory) {
            self.stamp=stamp;self.query=query;self.sedan=sedan;self.truck=truck;self.sedanIDs=sedanIDs;self.truckIDs=truckIDs
            self.rows=rows;self.run=run;self.owner=owner;self.sequence=sequence;self.history=history
        }
    }
    private weak var session:CityVehicleSession?
    private let lease:CityTileLease,registry:CityTrafficRegistry
    private let heightField:Data
    private let owner=UUID()
    private var active:Run?,current:UUID?
    private var retired=false
    init(session:CityVehicleSession,registry:CityTrafficRegistry,resource:CityTerrainVisualResource)throws {
        self.session=session;self.lease=session.lease;self.registry=registry
        // The sealed X29 resource has only a private constructor. Its already
        // authenticated little-endian 720² f32 height field shares immutable
        // Data backing; no re-hash, decode, or duplicate allocation per frame.
        guard resource.heightField.count==720*720*4 else{throw CityFullTrafficError.source}
        heightField=resource.heightField
        _=try live()
    }
    private func live()throws->(Stamp,CityTrafficHistory) {
        guard !retired,let session,session.lease==lease,!session.paused else{throw CityFullTrafficError.retired}
        guard let traffic=try? session.trafficHistory(lease:lease),let warp=session.snapshot.recoveryWarp else{throw CityFullTrafficError.invalidHistory}
        let n=session.snapshot,p=n.pose.body
        guard traffic==n.trafficHistory,traffic.clock==n.pose.time,traffic.clock.isFinite,traffic.clock>=0,traffic.clock<=10_000_000,
              traffic.hiddenUntil.count==registry.fleet.count,traffic.parkedUntil.count==registry.parked.count,
              p.x.isFinite,p.z.isFinite,abs(p.x)<=CityTileGrid.maxCoordinate,abs(p.z)<=CityTileGrid.maxCoordinate else{throw CityFullTrafficError.invalidHistory}
        return (.init(ticks:n.ticks,clock:traffic.clock,warp:warp,x:p.x,z:p.z),traffic)
    }
    func begin()throws->Run {
        _=try live();guard active==nil else{throw CityFullTrafficError.stale}
        let r=Run(token:UUID());active=r;current=nil;return r
    }
    func invalidate(){active=nil;current=nil}
    func retire(){invalidate();retired=true;session=nil}
    func matchesCurrent(_ frame:Frame,run:Run,query:CityTrafficVisualQuery)->Bool {
        guard active==run,frame.run==run,frame.owner==owner,current==frame.sequence,frame.query==query,
              let (now,history)=try? live() else{return false}
        return now==frame.stamp && history==frame.history
    }

    /// Literal source atlas.js wrap / heightAt interpolation, double operation
    /// order, using the sealed original Float32 grid. No physical tile fallback.
    private static func elevation(_ bytes:UnsafeRawBufferPointer,_ x:Double,_ z:Double)->Double {
        let u=(CityTileGrid.wrap(x)+1080)/3,v=(CityTileGrid.wrap(z)+1080)/3
        let i=Int(floor(u)),j=Int(floor(v)),a=u-Double(i),b=v-Double(j)
        let l=i%720,r=(i+1)%720,t=j%720*720,f=(j+1)%720*720
        func h(_ n:Int)->Double {Double(Float(bitPattern:UInt32(littleEndian:bytes.loadUnaligned(fromByteOffset:n*4,as:UInt32.self))))}
        let edge=a*h(t+r)+b*h(f+l)
        if a+b<=1{return edge+h(t+l)*(1-a-b)}
        return (1-b)*h(t+r)+(1-a)*h(f+l)+(a+b-1)*h(f+r)
    }
    func capture(_ query:CityTrafficVisualQuery,run:Run)throws->Frame {
        guard active==run else{throw CityFullTrafficError.stale}
        // Any attempted new same-owner capture retires the previous visual
        // selection, even if the new query later fails validation.
        current=nil
        guard query.reach.isFinite,(1...2160).contains(query.reach),query.planes.count==6,
              query.planes.allSatisfy({ p in p.x.isFinite && p.y.isFinite && p.z.isFinite && p.c.isFinite &&
                  abs(p.c)<=1e8 && abs(p.x*p.x+p.y*p.y+p.z*p.z-1)<=1e-9 }) else{throw CityFullTrafficError.invalidQuery}
        let (stamp,history)=try live(),range=query.range,px=stamp.x,pz=stamp.z,time=stamp.clock
        var rows=[Row](),sedan=[SIMD4<Float>](),truck=[SIMD4<Float>](),sids=[Int](),tids=[Int](),counts=[Int](repeating:0,count:6)
        try heightField.withUnsafeBytes { bytes in
            for road in registry.roads where abs(CityTileGrid.wrap(road.x-px))<=range+7 {
                for lane in road.rows where abs(CityTileGrid.wrap(lane.x-px))<=range {
                    for id in lane.ids {
                        let car=registry.fleet[id],gap=CityTileGrid.wrap(car.position(time)-pz)
                        if abs(gap)>range{continue}
                        let x=px+CityTileGrid.wrap(car.x-px),z=pz+gap,speed=car.velocity(time),paint=car.truck ? 4+id%2:id%4
                        let braking=abs(speed)<abs(car.speed)*0.94,forward=car.speed>0 ? 1.0:-1.0
                        let hiddenUntil=history.hiddenUntil[id]
                        guard [x,z,gap,speed,hiddenUntil].allSatisfy(\.isFinite) else{throw CityFullTrafficError.invalidHistory}
                        func skip(_ disposition:Disposition){rows.append(.init(id:id,truck:car.truck,paint:paint,braking:braking,
                            disposition:disposition,words:nil,centerY:nil,axles:nil))}
                        if time<hiddenUntil {skip(.hidden);continue}
                        let y=Self.elevation(bytes,x,z)
                        if query.planes.contains(where:{p in p.x*x+p.y*(y+1)+p.z*z+p.c < -(car.truck ? 6.0:2.6)}){skip(.culled);continue}
                        if counts[paint]==28{skip(.capped);continue}
                        counts[paint]+=1
                        let dir = -forward,half=(car.truck ? 2.45:1.92)*0.47
                        let front=(car.truck ? -3.72:-1.28)*dir,rear=(car.truck ? 4.01:1.29)*dir
                        let a=Self.elevation(bytes,x-half,z+front),b=Self.elevation(bytes,x+half,z+front)
                        let c=Self.elevation(bytes,x-half,z+rear),d=Self.elevation(bytes,x+half,z+rear)
                        let gx=(b-a+d-c)/(4*half),gz=((c-a)+(d-b))/(2*(rear-front)),rootY=(a+b)*0.5-gz*front
                        // Same ordered trafficRoadPose expressions as X27 and
                        // actual Three source. Source spare W is paint/brake.
                        let f0=0.0,f1=forward,fy=gx*f0+gz*f1,il=1/sqrt(f0*f0+fy*fy+f1*f1),fx=f0*il,fz=f1*il
                        let forwardY=fy*il,ny=1/sqrt(1+gx*gx+gz*gz),nx = -gx*ny,nz = -gz*ny
                        let m=[forwardY*nz-fz*ny,fz*nx-fx*nz,fx*ny-forwardY*nx,Double(paint),
                               nx,ny,nz,braking ? 1.0:0.0,-fx,-forwardY,-fz,0,x,rootY,z,1]
                        guard [a,b,c,d,y].allSatisfy(\.isFinite),m.allSatisfy(\.isFinite)else{throw CityFullTrafficError.invalidHistory}
                        let words=m.map{Float($0).bitPattern},cols=try CityTrafficMaterialRows.columns(words,paint:paint,brake:braking)
                        if car.truck{truck.append(contentsOf:cols);tids.append(id)}else{sedan.append(contentsOf:cols);sids.append(id)}
                        rows.append(.init(id:id,truck:car.truck,paint:paint,braking:braking,disposition:.pose,words:words,centerY:y,axles:[a,b,c,d]))
                    }
                }
            }
        }
        let sequence=UUID()
        let f=Frame(stamp:stamp,query:query,sedan:sedan,truck:truck,sedanIDs:sids,truckIDs:tids,rows:rows,run:run,owner:owner,sequence:sequence,history:history)
        current=sequence;return f
    }
}
