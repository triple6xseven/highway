import Foundation

/// New district spatial surface authority candidate. Build once from the
/// exact native mesh and chart sampler. Road heights are analytic, junctions,
/// pedestrian pavements and soil use the actual compiled floor triangles.
/// This is NOT a registered CityVehicleSession or a gameplay permit.
struct TidalWorldSurface {
    enum Kind:String {case road,junction,pedestrian,soil}
    struct Contact {
        let kind:Kind, sectionID:String, height:Double, normal:SIMD3<Double>
        let roadID:UInt32?, wearID:UInt32?
        let station,lateral:Double?
    }
    private struct Cell:Hashable {let x,z:Int}
    private struct Segment {
        let id:String,road:AfterglowRoadSurface
        let a,b:HAPlanPoint,sa,sb:Double
    }
    private struct Face {
        let kind:Kind,id:String,a,b,c:SIMD3<Double>,normal:SIMD3<Double>
        let inv:Double
    }
    private let map:HAWorldTopology,segments:[Segment],faces:[Face]
    private let roads:[Cell:[Int]],floor:[Cell:[Int]]
    let peakRoadCandidates,peakFloorCandidates:Int
    static let cellMeters=8.0
    private static func cell(_ x:Double,_ z:Double)->Cell {
        .init(x:Int((x/cellMeters).rounded(.down)),z:Int((z/cellMeters).rounded(.down)))
    }
    private static func insert(_ index:Int,minX:Double,maxX:Double,minZ:Double,maxZ:Double,in grid:inout [Cell:[Int]]) {
        let a=cell(minX,minZ),b=cell(maxX,maxZ)
        for z in a.z...b.z{for x in a.x...b.x{grid[.init(x:x,z:z),default:[]].append(index)}}
    }
    private static func cross(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->SIMD3<Double>{
        .init(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
    }
    private static func unit(_ p:SIMD3<Double>)->SIMD3<Double>{
        let l=(p.x*p.x+p.y*p.y+p.z*p.z).squareRoot();return p/l
    }
    init(mesh:TidalDistrictMesh)throws {
        let district=HATidalSwitchyard.district(),map=try HAWorldTopology(district)
        var s=[Segment](),r=[Cell:[Int]](),f=[Face](),g=[Cell:[Int]]()
        for road in district.roads.sorted(by:{$0.id<$1.id}) {
            guard let surface=mesh.roadSurfaces[road.id],let len=mesh.roadLengths[road.id],len==map.length(of:road.id) else{throw TidalDistrictMesh.Failure.topology}
            let count=Int(ceil((surface.end-surface.start)/2.0)),arc=HAStreetArc(road:road.id,reverse:false)
            for i in 0..<count{
                let a=surface.start+(surface.end-surface.start)*Double(i)/Double(count)
                let b=i==count-1 ? surface.end:surface.start+(surface.end-surface.start)*Double(i+1)/Double(count)
                guard let p=map.pose(on:arc,meters:a)?.point,let q=map.pose(on:arc,meters:b)?.point else{throw TidalDistrictMesh.Failure.geometry}
                let margin=surface.halfWidth+0.25
                Self.insert(s.count,minX:min(p.x,q.x)-margin,maxX:max(p.x,q.x)+margin,minZ:min(p.z,q.z)-margin,maxZ:max(p.z,q.z)+margin,in:&r)
                s.append(.init(id:road.id,road:surface,a:p,b:q,sa:a,sb:b))
            }
        }
        // Never turn facades, trees, roofs or visual-only street objects
        // into floor support. Their separate collision proxies come later.
        func pos(_ i:UInt32)->SIMD3<Double>{
            let v=mesh.vertices[Int(i)].positionMetal;return .init(Double(v.x),Double(v.y),Double(v.z))
        }
        for section in mesh.sections {
            let kind:Kind
            if section.id.hasPrefix("terrain.") || section.id.hasPrefix("shoulder."){kind = .soil}
            else if section.id.hasPrefix("junction."){kind = .junction}
            else if section.id.hasPrefix("walk."){kind = .pedestrian}
            else{continue}
            for i in stride(from:section.firstIndex,to:section.firstIndex+section.indexCount,by:3){
                let a=pos(mesh.indices[i]),b=pos(mesh.indices[i+1]),c=pos(mesh.indices[i+2]),n=Self.cross(b-a,c-a)
                // Exactly upward-facing triangles only: curb wall is not a
                // drivable horizontal surface; line/paint on road is masked
                // by the analytic road query below.
                guard n.y>0.000001 else{continue}
                let den=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z)
                guard abs(den)>1e-8 else{continue}
                Self.insert(f.count,minX:min(a.x,b.x,c.x),maxX:max(a.x,b.x,c.x),minZ:min(a.z,b.z,c.z),maxZ:max(a.z,b.z,c.z),in:&g)
                f.append(.init(kind:kind,id:section.id,a:a,b:b,c:c,normal:Self.unit(n),inv:1/den))
            }
        }
        let rp=r.values.map(\.count).max() ?? 0,fp=g.values.map(\.count).max() ?? 0
        guard rp>0,rp<=128,fp>0,fp<=1600 else{throw TidalDistrictMesh.Failure.capacity}
        self.map=map;segments=s;faces=f;roads=r;floor=g;peakRoadCandidates=rp;peakFloorCandidates=fp
    }
    private func projection(_ p:HAPlanPoint,_ segment:Segment)->(Double,Double) {
        let d=segment.b-segment.a,v=p-segment.a
        let t=max(0,min(1,v.dot(d)/d.dot(d))),q=segment.a+d*t
        return (segment.sa+(segment.sb-segment.sa)*t,(p-q).dot(p-q))
    }
    private func roadContact(_ p:HAPlanPoint,_ cell:Cell)->Contact? {
        guard let bucket=roads[cell]else{return nil}
        // Buckets are populated in stable road/station order. Evaluate the
        // closest candidate from each road, not just the narrowest nearby
        // centreline: a wider adjacent road can legitimately own the point.
        var cursor=0,result:Contact?,best=Double.infinity
        while cursor<bucket.count {
            let group=segments[bucket[cursor]].id
            var selected=bucket[cursor],approx=Double.infinity
            while cursor<bucket.count,segments[bucket[cursor]].id==group {
                let index=bucket[cursor],s=segments[index],(_,q)=projection(p,s)
                if q<approx{approx=q;selected=index}
                cursor+=1
            }
            let candidate=segments[selected],radius=candidate.road.halfWidth+0.25
            if approx<=radius*radius,let c=roadCandidate(p,candidate),let lateral=c.lateral,abs(lateral)<best {
                result=c;best=abs(lateral)
            }
        }
        return result
    }
    private func roadCandidate(_ p:HAPlanPoint,_ s:Segment)->Contact? {
        let arc=HAStreetArc(road:s.id,reverse:false)
        // Bounded 1D search around the closest segment, including adjoining
        // charts. All lookups are immutable, with no asynchronous action.
        let (guess,_)=projection(p,s)
        var lo=max(s.road.start,guess-2.5),hi=min(s.road.end,guess+2.5)
        func distance(_ t:Double)->Double {
            guard let q=map.pose(on:arc,meters:t)?.point else{return .infinity}
            let d=p-q;return d.dot(d)
        }
        for _ in 0..<24{
            let d=(hi-lo)/3,a=lo+d,b=hi-d
            if distance(a)<=distance(b){hi=b}else{lo=a}
        }
        var st=(lo+hi)/2
        if distance(s.road.start)<distance(st){st=s.road.start}
        if distance(s.road.end)<distance(st){st=s.road.end}
        guard let q=map.pose(on:arc,meters:st)else{return nil}
        let right=HAPlanPoint(q.forward.z,-q.forward.x),error=p-q.point,lateral=error.dot(right),longitudinal=error.dot(q.forward)
        guard abs(longitudinal)<0.035,abs(lateral)<=s.road.halfWidth+1e-5,
              let v=s.road.sample(station:st,lateral:max(-s.road.halfWidth,min(s.road.halfWidth,lateral)))else{return nil}
        let lo2=max(0,st-0.15),hi2=min(map.length(of:s.id) ?? st,st+0.15)
        guard hi2>lo2,let a=map.pose(on:arc,meters:lo2),let b=map.pose(on:arc,meters:hi2)else{return nil}
        let curvature=(b.forward-a.forward).dot(right)/(hi2-lo2)
        guard let n=v.roadFrameUnitNormal(stationMetric:1-curvature*lateral)else{return nil}
        let f=SIMD3(q.forward.x,0,q.forward.z),r=SIMD3(right.x,0,right.z)
        return .init(kind:.road,sectionID:"road."+s.id,height:v.height,normal:Self.unit(r*n.x+SIMD3(0,n.y,0)+f*n.z),roadID:v.roadID,wearID:v.wearID,station:st,lateral:lateral)
    }
    func contact(x:Double,z:Double)->Contact? {
        guard x.isFinite,z.isFinite,abs(x)<=1_000_000,abs(z)<=1_000_000 else{return nil}
        let cell=Self.cell(x,z)
        if let result=roadContact(HAPlanPoint(x,z),cell){return result}
        guard let bucket=floor[cell]else{return nil}
        var result:Contact?
        for id in bucket {
            let t=faces[id]
            let a=((t.b.z-t.c.z)*(x-t.c.x)+(t.c.x-t.b.x)*(z-t.c.z))*t.inv
            let b=((t.c.z-t.a.z)*(x-t.c.x)+(t.a.x-t.c.x)*(z-t.c.z))*t.inv,c=1-a-b
            guard a >= -1e-7,b >= -1e-7,c >= -1e-7 else{continue}
            let y=a*t.a.y+b*t.b.y+c*t.c.y
            if result==nil || y>result!.height {
                result = .init(kind:t.kind,sectionID:t.id,height:y,normal:t.normal,roadID:nil,wearID:nil,station:nil,lateral:nil)
            }
        }
        return result
    }
}
