import Foundation

/// Authenticated ORIGINAL distant visual box catalogue. Never collision or
/// physical terrain authority, and never a replacement for detailed tiles.
enum CitySkylineError:Error,Equatable {case invalidResource,invalidQuery,invalidMaterial,stale,incompatibleTarget,allocation}
struct CitySkylineInstance:Equatable {
    let serial:Int
    let scale,center:SIMD4<Float>
    var sourceWords:[UInt32] {[scale.x,scale.y,scale.z,center.x,center.y,center.z].map(\.bitPattern)}
}
struct CitySkylineSourceRecord {
    let serial:Int
    let x,y,z,halfX,halfZ,top,radius:Double
    let instance:CitySkylineInstance
    fileprivate init(serial:Int,x:Double,y:Double,z:Double,w:Double,h:Double,d:Double){
        self.serial=serial;self.x=x;self.y=y;self.z=z
        halfX=w*0.5;halfZ=d*0.5;top=y+h;radius=hypot(w,d)*0.5
        instance=CitySkylineInstance(serial:serial,scale:.init(Float(w*0.997),Float(h*0.998),Float(d*0.997),0),
                                     center:.init(Float(x),Float(y+h*0.5),Float(z),0))
    }
}
struct CitySkylineVisualResources {
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let count=713,vertexCount=24,indexCount=36
    static let placementBytes=16+count*52
    static let positionsSHA256="684624d0687cbb7ce0a1119f1588586e3d1d758cf5bee26b78af640572a1e1bd"
    static let normalsSHA256="cf38d80691f04d52b9686807b830aec77584c7ecdc0ceed56144923548dd5593"
    static let indicesSHA256="7d2c65fffb490f18b89d5d949a36ac6fe37f052789bdc3ad49759abb3ecd0898"
    static let placementsSHA256="4cce0de8d0fff7830d8ab74c355cc96a8b37003dec78c8c8f9ef1ab8c90f970a"
    let positions,normals,indices:Data
    let sources:[CitySkylineSourceRecord]
    private init(positions:Data,normals:Data,indices:Data,sources:[CitySkylineSourceRecord]) {
        self.positions=positions;self.normals=normals;self.indices=indices;self.sources=sources
    }
    /// Immutable dedicated four-file visual root. No unbounded read, linked
    /// file, mutable caller catalogue, or hidden alternate mesh is accepted.
    static func load(root:URL)throws->Self {
        let expected:[(String,Int)]=[("SkylinePlacements.bin",placementBytes),("SkylinePositions.bin",vertexCount*12),
            ("SkylineNormals.bin",vertexCount*12),("SkylineIndices.bin",indexCount*2)]
        let info=try root.resourceValues(forKeys:[.isDirectoryKey,.isSymbolicLinkKey])
        guard info.isDirectory==true,info.isSymbolicLink != true,
              Set(try FileManager.default.contentsOfDirectory(atPath:root.path))==Set(expected.map{$0.0}) else{throw CitySkylineError.invalidResource}
        var data=[Data]()
        for (name,size) in expected {
            let url=root.appendingPathComponent(name,isDirectory:false)
            let info=try url.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey])
            guard info.isRegularFile==true,info.isSymbolicLink != true,info.fileSize==size else{throw CitySkylineError.invalidResource}
            data.append(try Data(contentsOf:url))
        }
        return try load(placements:data[0],positions:data[1],normals:data[2],indices:data[3])
    }
    static func load(placements:Data,positions:Data,normals:Data,indices:Data)throws->Self {
        guard placements.count==placementBytes,positions.count==vertexCount*12,normals.count==vertexCount*12,indices.count==indexCount*2,
              CityArchiveDigest.hex(placements)==placementsSHA256,CityArchiveDigest.hex(positions)==positionsSHA256,
              CityArchiveDigest.hex(normals)==normalsSHA256,CityArchiveDigest.hex(indices)==indicesSHA256 else{throw CitySkylineError.invalidResource}
        let sources:[CitySkylineSourceRecord]=try placements.withUnsafeBytes{ (raw:UnsafeRawBufferPointer) in
            func u32(_ i:Int)->UInt32{UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:i,as:UInt32.self))}
            func f64(_ i:Int)->Double{Double(bitPattern:UInt64(littleEndian:raw.loadUnaligned(fromByteOffset:i,as:UInt64.self)))}
            guard Array(raw[0..<4])==[72,87,83,75],u32(4)==1,u32(8)==UInt32(count),u32(12)==52 else{throw CitySkylineError.invalidResource}
            var rows=[CitySkylineSourceRecord]();rows.reserveCapacity(count);var previous = -1
            for i in 0..<count {
                let a=16+i*52,serial=Int(u32(a)),x=f64(a+4),y=f64(a+12),z=f64(a+20),w=f64(a+28),h=f64(a+36),d=f64(a+44)
                guard serial>previous,serial<715,[x,y,z,w,h,d].allSatisfy(\.isFinite),(-1080..<1080).contains(x),(-1080..<1080).contains(z),
                      (-1000...1000).contains(y),w>0,h>0,d>0,w<=2160,h<=1000,d<=2160 else{throw CitySkylineError.invalidResource}
                previous=serial;rows.append(.init(serial:serial,x:x,y:y,z:z,w:w,h:h,d:d))
            }
            return rows
        }
        // Exact Three r187 BoxGeometry, 24 independent normal/position
        // vertices, six outward faces and twelve triangles. No UV use in
        // the pinned source shader; the geometry is not a detailed facade.
        func floats(_ data:Data)->[SIMD3<Float>] {data.withUnsafeBytes{raw in
            (0..<vertexCount).map{i in
                func lane(_ j:Int)->Float{Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:i*12+j*4,as:UInt32.self)))}
                return SIMD3(lane(0),lane(1),lane(2))
            }
        }}
        let p=floats(positions),n=floats(normals),idx:[Int]=indices.withUnsafeBytes{raw in
            (0..<indexCount).map{Int(UInt16(littleEndian:raw.loadUnaligned(fromByteOffset:$0*2,as:UInt16.self)))}
        }
        func dot(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->Float{a.x*b.x+a.y*b.y+a.z*b.z}
        func cross(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->SIMD3<Float>{.init(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
        guard p.allSatisfy({abs($0.x)==0.5&&abs($0.y)==0.5&&abs($0.z)==0.5}),
              n.allSatisfy({abs($0.x)+abs($0.y)+abs($0.z)==1&&dot($0,$0)==1}),idx.allSatisfy(p.indices.contains) else{throw CitySkylineError.invalidResource}
        for i in stride(from:0,to:idx.count,by:3){
            let a=idx[i],b=idx[i+1],c=idx[i+2]
            guard n[a]==n[b],n[b]==n[c],dot(cross(p[b]-p[a],p[c]-p[a]),n[a])>0 else{throw CitySkylineError.invalidResource}
        }
        return .init(positions:positions,normals:normals,indices:indices,sources:sources)
    }
}
