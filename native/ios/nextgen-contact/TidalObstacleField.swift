import Foundation

/// Immutable broad/narrow geometry for the authored district. The same
/// geometry-emission call owns its proxy and stable ID. Neither this type
/// nor a caller may apply a vehicle impulse; the live physics owner must
/// separately admit a revision and perform its existing response.
struct TidalObstacleField {
    typealias Obstacle=TidalDistrictMesh.Obstacle
    struct Body {
        let center:SIMD3<Double>, right:SIMD2<Double>, forward:SIMD2<Double>
        let halfWidth,halfLength,height:Double
    }
    struct Hit:Equatable {
        let id:String,kind:Obstacle.Kind,normal:SIMD2<Double>,depth,bottom,top:Double
    }
    private struct Cell:Hashable {let x,z:Int}
    private struct Entry {
        let source:Obstacle, center:SIMD2<Double>, extent:SIMD2<Double>
        let polygon:[SIMD2<Double>], axes:[SIMD2<Double>], top:Double
    }
    private let entries:[Entry],grid:[Cell:[Int]]
    let peakBucket:Int
    static let cellMeters=8.0
    private static func cell(_ x:Double,_ z:Double)->Cell {
        .init(x:Int(floor(x/cellMeters)),z:Int(floor(z/cellMeters)))
    }
    private static func dot(_ a:SIMD2<Double>,_ b:SIMD2<Double>)->Double{a.x*b.x+a.y*b.y}
    private static func unit(_ v:SIMD2<Double>)->SIMD2<Double>{v/hypot(v.x,v.y)}
    private static func finite(_ v:SIMD2<Double>)->Bool{v.x.isFinite && v.y.isFinite}
    private static func xz(_ v:SIMD3<Double>)->SIMD2<Double>{.init(v.x,v.z)}
    private static func validFrame(_ r:SIMD2<Double>,_ f:SIMD2<Double>)->Bool {
        finite(r) && finite(f) && abs(dot(r,r)-1)<1e-8 && abs(dot(f,f)-1)<1e-8 && abs(dot(r,f))<1e-8
    }
    init(mesh:TidalDistrictMesh)throws {
        guard mesh.obstacles.count<=4096,Set(mesh.obstacles.map(\.id)).count==mesh.obstacles.count else{throw TidalDistrictMesh.Failure.capacity}
        var entries=[Entry](),grid=[Cell:[Int]]()
        for o in mesh.obstacles.sorted(by:{$0.id<$1.id}) {
            let c=Self.xz(o.center),top=o.center.y+o.height
            guard Self.finite(c),abs(c.x)<=1_000_000,abs(c.y)<=1_000_000,
                  o.center.y.isFinite,top.isFinite,o.height>0,o.height<=200,
                  o.firstIndex>=0,o.indexCount>0,o.indexCount%3==0,
                  o.firstIndex<=mesh.indices.count-o.indexCount,
                  mesh.sections.contains(where:{o.firstIndex >= $0.firstIndex && o.firstIndex+o.indexCount <= $0.firstIndex+$0.indexCount}) else{throw TidalDistrictMesh.Failure.geometry}
            let polygon:[SIMD2<Double>],axes:[SIMD2<Double>],e:SIMD2<Double>
            switch o.shape{
            case let .box(r0,f0,w,l):
                let r=Self.xz(r0),f=Self.xz(f0)
                guard abs(r0.y)<1e-8,abs(f0.y)<1e-8,Self.validFrame(r,f),w>0,w<=100,l>0,l<=100 else{throw TidalDistrictMesh.Failure.geometry}
                polygon=[-r*w/2-f*l/2,r*w/2-f*l/2,r*w/2+f*l/2,-r*w/2+f*l/2]
                axes=[r,f];e = .init(abs(r.x)*w/2+abs(f.x)*l/2,abs(r.y)*w/2+abs(f.y)*l/2)
            case let .taperedPolygon(r,t,n):
                guard r>0,r<=10,t>0,t<=r,(3...32).contains(n),o.kind != .platform else{throw TidalDistrictMesh.Failure.geometry}
                polygon=(0..<n).map{let a=Double($0)*2*Double.pi/Double(n);return SIMD2(cos(a),sin(a))*r}
                axes=polygon.indices.map{i in let d=polygon[(i+1)%n]-polygon[i];return Self.unit(.init(d.y,-d.x))}
                e = .init(repeating:r)
            }
            let a=Self.cell(c.x-e.x,c.y-e.y),b=Self.cell(c.x+e.x,c.y+e.y)
            for z in a.z...b.z{for x in a.x...b.x{grid[.init(x:x,z:z),default:[]].append(entries.count)}}
            entries.append(.init(source:o,center:c,extent:e,polygon:polygon,axes:axes,top:top))
        }
        let peak=grid.values.map(\.count).max() ?? 0
        guard peak>0,peak<=128 else{throw TidalDistrictMesh.Failure.capacity}
        self.entries=entries;self.grid=grid;peakBucket=peak
    }
    /// Candidate count bounded by grid; a caller can provide a reusable list
    /// for the later sequential wall-response kernel. IDs sorted stably.
    func overlaps(_ body:Body,into result:inout [Hit]) {
        result.removeAll(keepingCapacity:true)
        let p=Self.xz(body.center)
        guard Self.finite(p),abs(p.x)<=1_000_000,abs(p.y)<=1_000_000,
              body.center.y.isFinite,body.height.isFinite,(0.01...10).contains(body.height),
              Self.validFrame(body.right,body.forward),(0.01...5).contains(body.halfWidth),(0.01...8).contains(body.halfLength)else{return}
        let rx=abs(body.right.x)*body.halfWidth+abs(body.forward.x)*body.halfLength
        let rz=abs(body.right.y)*body.halfWidth+abs(body.forward.y)*body.halfLength
        let a=Self.cell(p.x-rx,p.y-rz),b=Self.cell(p.x+rx,p.y+rz)
        for z in a.z...b.z{for x in a.x...b.x{
            guard let bucket=grid[.init(x:x,z:z)]else{continue}
            for i in bucket{
                let e=entries[i],o=e.source
                // Visit only first intersected bucket of AABB, avoiding a
                // per-frame Set/array allocation and duplicate strikes.
                let first=Self.cell(e.center.x-e.extent.x,e.center.y-e.extent.y)
                guard x==max(a.x,first.x),z==max(a.z,first.z)else{continue}
                guard body.center.y<e.top,body.center.y+body.height>o.center.y else{continue}
                // A step within wheel-floor acceptance is support rather
                // than a wall. Platforms above step height remain obstacles.
                if o.kind == .platform && e.top <= body.center.y+0.27{continue}
                if let hit=overlap(body,p,e){result.append(hit)}
            }
        }}
        result.sort{$0.id<$1.id}
    }
    private func overlap(_ b:Body,_ p:SIMD2<Double>,_ e:Entry)->Hit?{
        let d=p-e.center
        let scale:Double
        if case let .taperedPolygon(r,t,_)=e.source.shape{
            let h=max(0,min(1,(b.center.y-e.source.center.y)/e.source.height))
            scale=(r+(t-r)*h)/r
        }else{scale=1}
        var minimum=Double.infinity,normal=SIMD2<Double>.zero
        // Separating axes of both polygons. Tapered polygon uses widest
        // section within vertical overlap, exact for vertical car envelope.
        func axis(_ a:SIMD2<Double>)->Bool {
            var lo=Double.infinity,hi = -Double.infinity
            for v in e.polygon{let x=Self.dot(v,a)*scale;lo=min(lo,x);hi=max(hi,x)}
            let center=Self.dot(d,a),r=abs(Self.dot(b.right,a))*b.halfWidth+abs(Self.dot(b.forward,a))*b.halfLength
            let pos=hi-(center-r),neg=(center+r)-lo
            guard pos>0,neg>0 else{return false}
            let depth=min(pos,neg)
            if depth<minimum{minimum=depth;normal=pos<=neg ? a : -a}
            return true
        }
        guard axis(b.right),axis(b.forward)else{return nil}
        for a in e.axes{if !axis(a){return nil}}
        return .init(id:e.source.id,kind:e.source.kind,normal:normal,depth:minimum,bottom:e.source.center.y,top:e.top)
    }
    /// An actual raised plinth/pedestrian platform can support the vehicle,
    /// but no building/bench/foliage top is promoted to road support here.
    func platformSupport(x:Double,z:Double,altitude:Double)->(id:String,y:Double)?{
        guard x.isFinite,z.isFinite,altitude.isFinite,abs(x)<=1_000_000,abs(z)<=1_000_000,
              let bucket=grid[Self.cell(x,z)]else{return nil}
        var result:(id:String,y:Double)?
        for i in bucket{
            let e=entries[i],o=e.source
            guard o.kind == .platform,e.top<=altitude+0.27,
                  case let .box(r,f,w,l)=o.shape else{continue}
            let d=SIMD2(x,z)-e.center
            guard abs(Self.dot(d,Self.xz(r)))<=w/2,abs(Self.dot(d,Self.xz(f)))<=l/2 else{continue}
            if result==nil || e.top>result!.y{result=(o.id,e.top)}
        }
        return result
    }
}
