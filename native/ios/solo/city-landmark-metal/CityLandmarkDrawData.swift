import Foundation

/// A single immutable original carriage and emblem pack, plus bounded
/// instance words. Normals and UVs are authenticated by the source decoder;
/// MeshBasic vertex-color material does not consume them.
struct CityLandmarkDrawData {
    let source:CityHeliosRailRelicAssets
    let railVertices,railIndices,relicVertices:Data
    init(_ a:CityHeliosRailRelicAssets)throws {
        source=a
        guard let rp=a.rail.attributes["position"]?.bytes,let rt=a.rail.attributes["tint"]?.bytes,
              let ri=a.rail.indices?.bytes,let bp=a.relic.attributes["position"]?.bytes,let bc=a.relic.attributes["color"]?.bytes,
              rp.count==672*12,rt.count==672*4,ri.count==1008*2,bp.count==636*12,bc.count==636*12,
              a.shaders["rail"]?.side==2,a.shaders["relic"]?.side==0 else{throw CityHeliosLandmarkError.layout}
        var rv=Data(capacity:672*16),bv=Data(capacity:636*24)
        for i in 0..<672 {
            guard rt[4*i+3]==0 || rt[4*i+3]==2 else{throw CityHeliosLandmarkError.layout}
            rv.append(rp[12*i..<12*i+12]);rv.append(rt[4*i..<4*i+4])
        }
        // Every color/location is original Float32, no clamping or gamma
        // conversion of the linear vertex colors.
        for i in 0..<636 {bv.append(bp[12*i..<12*i+12]);bv.append(bc[12*i..<12*i+12])}
        guard NativeRelic.original.count==a.relics.count,zip(NativeRelic.original,a.relics).allSatisfy({l,r in l.id==r.id && l.x==r.x && l.y==r.y && l.z==r.z && l.jump==r.jump && l.zone==r.zone}) else{throw CityHeliosLandmarkError.source}
        railVertices=rv;railIndices=ri;relicVertices=bv
    }
    static func railWords(_ rows:[CityHeliosRailInstance])throws->[SIMD4<Float>] {
        guard rows.count<=72 else{throw CityHeliosLandmarkError.layout}
        var words=[SIMD4<Float>]();words.reserveCapacity(rows.count*5)
        for r in rows{
            guard r.matrix.count==16,r.matrix.allSatisfy(\.isFinite),r.matrix[3]==0,r.matrix[7]==0,r.matrix[11]==0,r.matrix[15]==1,
                  (0..<3).allSatisfy({(0...1).contains(r.color[$0])}) else{throw CityHeliosLandmarkError.invalidView}
            for i in stride(from:0,to:16,by:4){words.append(.init(r.matrix[i],r.matrix[i+1],r.matrix[i+2],r.matrix[i+3]))}
            words.append(.init(r.color.x,r.color.y,r.color.z,0))
        }
        return words
    }
    static func relicRows(x:Double,z:Double,time:Double,planes:[[Double]],hunt:NativeRelicHunt)throws->[NativeRelicInstance]{
        guard x.isFinite,z.isFinite,abs(x)<=1080,abs(z)<=1080,time.isFinite,time>=0,time<1_000_000,
              planes.count==6,planes.allSatisfy({$0.count==4 && $0.allSatisfy(\.isFinite) && abs($0[0]*$0[0]+$0[1]*$0[1]+$0[2]*$0[2]-1)<1e-8}) else{throw CityHeliosLandmarkError.invalidView}
        var rows=[NativeRelicInstance]();rows.reserveCapacity(70)
        NativeRelicDrawPlan.visit(x:x,z:z,time:time,reduced:true,hunt:hunt,scope:.localCity,visible:{ x,y,z,r in
            planes.allSatisfy{$0[0]*x+$0[1]*y+$0[2]*z+$0[3] >= -r}
        },emit:{rows.append($0)})
        return rows
    }
    static func relicWords(_ rows:[NativeRelicInstance])throws->[SIMD4<Float>]{
        guard rows.count<=70,rows.map(\.id)==rows.map(\.id).sorted(),Set(rows.map(\.id)).count==rows.count,
              rows.allSatisfy({(0..<70).contains($0.id)}) else{throw CityHeliosLandmarkError.layout}
        let a=rows.flatMap{[$0.c0,$0.c1,$0.c2,$0.c3]}
        guard a.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}}) else{throw CityHeliosLandmarkError.invalidView}
        return a
    }
}
/// Exact original Three r187 geometry boundingSphere and InstancedMesh
/// sphere union on the first *visible* source list. Never refresh the cached
/// sphere merely because the dynamic instance prefix changes.
struct CityLandmarkRailSort {
    struct Sphere {var center:SIMD3<Double>;var radius:Double}
    private let mesh:Sphere
    private(set) var cached:Sphere?
    init(_ data:CityLandmarkDrawData)throws{
        let d=data.source.rail.attributes["position"]!.bytes
        var v=[SIMD3<Double>]();v.reserveCapacity(672)
        for i in stride(from:0,to:d.count,by:12){
            func f(_ k:Int)->Double{Double(Float(bitPattern:UInt32(littleEndian:d.withUnsafeBytes{$0.loadUnaligned(fromByteOffset:i+k,as:UInt32.self)})))}
            v.append(.init(f(0),f(4),f(8)))
        }
        var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating: -.infinity)
        for q in v{for j in 0..<3{lo[j]=min(lo[j],q[j]);hi[j]=max(hi[j],q[j])}}
        let c=(lo+hi)*0.5,r=sqrt(v.map{Self.length2($0-c)}.max() ?? 0)
        guard r.isFinite,r>0 else{throw CityHeliosLandmarkError.layout}
        mesh = .init(center:c,radius:r)
    }
    private static func length2(_ v:SIMD3<Double>)->Double{v.x*v.x+v.y*v.y+v.z*v.z}
    mutating func key(rows:[CityHeliosRailInstance],clip:[SIMD4<Double>])throws->Double?{
        guard clip.count==4,clip.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}})else{throw CityHeliosLandmarkError.invalidView}
        if rows.isEmpty{return nil}
        if cached==nil{
            var b:Sphere?
            for row in rows {
                guard row.matrix.count==16,row.matrix.allSatisfy(\.isFinite)else{throw CityHeliosLandmarkError.invalidView}
                let m=row.matrix.map(Double.init)
                let c=mesh.center
                let t=SIMD3(m[0]*c.x+m[4]*c.y+m[8]*c.z+m[12],m[1]*c.x+m[5]*c.y+m[9]*c.z+m[13],m[2]*c.x+m[6]*c.y+m[10]*c.z+m[14])
                let scale=sqrt(max(m[0]*m[0]+m[1]*m[1]+m[2]*m[2],max(m[4]*m[4]+m[5]*m[5]+m[6]*m[6],m[8]*m[8]+m[9]*m[9]+m[10]*m[10])))
                let s=Sphere(center:t,radius:mesh.radius*scale)
                guard var a=b else{b=s;continue}
                if a.center==s.center{a.radius=max(a.radius,s.radius)}
                else{
                    let delta=s.center-a.center
                    let axis=delta*(s.radius/sqrt(Self.length2(delta)))
                    for p in [s.center+axis,s.center-axis]{
                        let v=p-a.center,d2=Self.length2(v)
                        if d2>a.radius*a.radius{let len=sqrt(d2),dr=(len-a.radius)*0.5;a.center+=v*(dr/len);a.radius+=dr}
                    }
                }
                b=a
            }
            cached=b
        }
        guard let o=cached else{throw CityHeliosLandmarkError.invalidView}
        let p=o.center,z=clip[0].z*p.x+clip[1].z*p.y+clip[2].z*p.z+clip[3].z
        guard z.isFinite else{throw CityHeliosLandmarkError.invalidView};return z
    }
    /// Parked batches share the same facade material, so the rail belongs
    /// INSIDE that sorted family. Exact tie: rail object created before parked.
    static func insertion(z:Double,parked:[CityParkedTrafficSortSource.Key])throws->Int{
        guard z.isFinite,parked.count<=4,Set(parked.map(\.color)).count==parked.count,
              parked.allSatisfy({(0..<4).contains($0.color)&&$0.z.isFinite})else{throw CityHeliosLandmarkError.invalidView}
        return parked.filter{$0.z<z}.count
    }
}
