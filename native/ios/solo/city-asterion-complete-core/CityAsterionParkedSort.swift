import Foundation

/// Three r187 geometry sphere and first-visible InstancedMesh union. One
/// fixed local sphere per authored mesh; cached original world centers never
/// move when a later frame compacts or hides the source rows.
struct CityAsterionParkedSort {
    struct Sphere:Equatable {
        var center:SIMD3<Double>,radius:Double
        static let empty=Self(center:.zero,radius:-1)
        private static func squared(_ v:SIMD3<Double>)->Double{v.x*v.x+v.y*v.y+v.z*v.z}
        mutating func expand(_ point:SIMD3<Double>) {
            if radius<0{center=point;radius=0;return}
            let v=point-center,n=Self.squared(v)
            if n>radius*radius {
                let l=sqrt(n),delta=(l-radius)*0.5
                center += v*(delta/l);radius+=delta
            }
        }
        mutating func union(_ s:Sphere) {
            if s.radius<0{return}
            if radius<0{self=s;return}
            if s.center==center{radius=max(radius,s.radius);return}
            let d=s.center-center,l=sqrt(Self.squared(d))
            let v=(d*(1/l))*s.radius
            expand(s.center+v);expand(s.center-v)
        }
        func transformed(_ a:ArraySlice<SIMD4<Float>>)throws->Sphere {
            let m=a.map{SIMD4<Double>($0)}
            guard m.count==4,m[0].w==0,m[1].w==0,m[2].w==0,m[3].w==1 else{throw CityParkedTrafficError.source}
            let c=m[0]*center.x+m[1]*center.y+m[2]*center.z+m[3]
            let scale=sqrt(max(Self.squared(.init(m[0].x,m[0].y,m[0].z)),Self.squared(.init(m[1].x,m[1].y,m[1].z)),Self.squared(.init(m[2].x,m[2].y,m[2].z))))
            let r=radius*scale
            guard c.x.isFinite,c.y.isFinite,c.z.isFinite,r.isFinite,r>=0 else{throw CityParkedTrafficError.source}
            return .init(center:.init(c.x,c.y,c.z),radius:r)
        }
    }
    private let local:[Sphere]
    private(set) var cached:[Sphere?]=Array(repeating:nil,count:4)
    init(archive:CityParkedTrafficArchive)throws {
        local=try archive.vertices.withUnsafeBytes { bytes in
            try archive.models.map { m in
                var minV=SIMD3<Double>(repeating:.infinity),maxV=SIMD3<Double>(repeating: -.infinity)
                func v(_ i:Int)->SIMD3<Double> {
                    let p=m.vertexOffset+i*16
                    func word(_ k:Int)->Double{Double(Float(bitPattern:UInt32(littleEndian:bytes.loadUnaligned(fromByteOffset:p+4*k,as:UInt32.self))))}
                    return .init(word(0),word(1),word(2))
                }
                guard m.vertexCount>0,m.vertexOffset+m.vertexCount*16<=bytes.count else{throw CityParkedTrafficError.source}
                for i in 0..<m.vertexCount{let p=v(i);for j in 0..<3{minV[j]=min(minV[j],p[j]);maxV[j]=max(maxV[j],p[j])}}
                let center=(minV+maxV)*0.5
                var radius2=0.0
                for i in 0..<m.vertexCount{let d=v(i)-center;radius2=max(radius2,d.x*d.x+d.y*d.y+d.z*d.z)}
                return Sphere(center:center,radius:sqrt(radius2))
            }
        }
        guard local.count==4 else{throw CityParkedTrafficError.source}
    }
    /// Called only on a real scene-list attempt; invisible batches never
    /// seed a sphere. Caller commits the value after a successful encode.
    mutating func order(selection:CityParkedTrafficSelection,clip:[SIMD4<Double>])throws->[Int] {
        guard selection.batches.count==4,clip.count==4 else{throw CityParkedTrafficError.invalidQuery}
        var keys=[CityParkedTrafficSortSource.Key]()
        for k in 0..<4 {
            let b=selection.batches[k]
            guard b.ids.count<=63,b.columns.count==4*b.ids.count else{throw CityParkedTrafficError.source}
            if b.ids.isEmpty{continue}
            if cached[k]==nil{
                var sphere=Sphere.empty
                for n in 0..<b.ids.count{try sphere.union(local[k].transformed(b.columns[n*4..<(n+1)*4]))}
                cached[k]=sphere
            }
            guard let c=cached[k]?.center else{throw CityParkedTrafficError.source}
            let z=clip[0].z*c.x+clip[1].z*c.y+clip[2].z*c.z+clip[3].z
            guard z.isFinite else{throw CityParkedTrafficError.invalidQuery}
            keys.append(.init(color:k,z:z))
        }
        return CityParkedTrafficSortSource.sorted(keys)
    }
}
