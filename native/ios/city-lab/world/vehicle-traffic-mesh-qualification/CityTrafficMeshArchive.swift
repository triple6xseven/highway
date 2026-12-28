import Foundation

/// Exact original moving sedan/truck CPU mesh data, not a Metal renderer,
/// shader, material, collision or drawable owner. Only sealed original
/// source data is accepted; no caller-created substitute geometry.
enum CityTrafficMeshError:Error,Equatable {case unsupportedSource,invalidPayload,invalidGeometry,invalidInstance,unavailablePose}
enum CityTrafficMeshKind:UInt8,CaseIterable {case sedan=0,truck=1}
struct CityTrafficMeshRGB:Equatable {
    let r,g,b:UInt8
    fileprivate var bytes:[UInt8]{[r,g,b]}
}
struct CityTrafficMeshVertex:Equatable {
    let x,y,z:Float
    let r,g,b,mode:UInt8
    fileprivate var position:[Float]{[x,y,z]}
    fileprivate var tint:[UInt8]{[r,g,b,mode]}
}
struct CityTrafficMeshWheel:Equatable {
    let vertexStart,vertexCount,indexStart,indexCount:Int
    let box:[Double] // actual source box x,y,z,w,h,d (binary64)
    fileprivate init(vertexStart:Int,vertexCount:Int,indexStart:Int,indexCount:Int,box:[Double]){self.vertexStart=vertexStart;self.vertexCount=vertexCount;self.indexStart=indexStart;self.indexCount=indexCount;self.box=box}
}
struct CityTrafficMeshAsset {
    let kind:CityTrafficMeshKind,capacity,drawStart,drawCount:Int
    let vertices:[CityTrafficMeshVertex],indices:[UInt16],bounds:[Float],wheels:[CityTrafficMeshWheel]
    let modeCounts:[Int]
    // Typed immutable arrays, no duplicate retained raw geometry payload.
    // Exact bytes are provided on demand for a future upload/reference
    // check; a draw may never use them without separate live authority.
    fileprivate init(kind:CityTrafficMeshKind,capacity:Int,drawStart:Int,drawCount:Int,vertices:[CityTrafficMeshVertex],indices:[UInt16],bounds:[Float],wheels:[CityTrafficMeshWheel],modeCounts:[Int]){
        self.kind=kind;self.capacity=capacity;self.drawStart=drawStart;self.drawCount=drawCount;self.vertices=vertices;self.indices=indices;self.bounds=bounds;self.wheels=wheels;self.modeCounts=modeCounts
    }
    var positionBytes:Data {var b=Data();b.reserveCapacity(vertices.count*12);for v in vertices{b.word32(v.x.bitPattern);b.word32(v.y.bitPattern);b.word32(v.z.bitPattern)};return b}
    var tintBytes:Data {var b=Data();b.reserveCapacity(vertices.count*4);for v in vertices{b.append(contentsOf:v.tint)};return b}
    var indexBytes:Data {var b=Data();b.reserveCapacity(indices.count*2);for i in indices{b.word16(i)};return b}
}
struct CityTrafficMeshReferenceDigests:Equatable {
    let vertices,wheelVertices:Int
    let worldSHA,shadeSHA,wheelSHA:String
}
private extension Data {
    mutating func word32(_ n:UInt32){var x=n.littleEndian;Swift.withUnsafeBytes(of:&x){append(contentsOf:$0)}}
    mutating func word16(_ n:UInt16){var x=n.littleEndian;Swift.withUnsafeBytes(of:&x){append(contentsOf:$0)}}
    mutating func floatWord(_ n:Double){word32(Float(n).bitPattern)}
}
private struct MeshCursor {
    let data:Data
    private(set) var offset=0
    var remaining:Int {data.count-offset}
    mutating func bytes(_ n:Int)throws->Data{
        guard n>=0,n<=remaining else{throw CityTrafficMeshError.invalidPayload}
        let a=data.startIndex+offset;offset+=n;return data.subdata(in:a..<(a+n))
    }
    mutating func word(_ n:Int)throws->UInt64{
        guard (1...8).contains(n),n<=remaining else{throw CityTrafficMeshError.invalidPayload}
        var value:UInt64=0
        for i in 0..<n{value |= UInt64(data[data.startIndex+offset+i]) << (8*i)}
        offset+=n;return value
    }
    mutating func u8()throws->UInt8 {UInt8(try word(1))}
    mutating func u16()throws->UInt16 {UInt16(try word(2))}
    mutating func u32()throws->UInt32 {UInt32(try word(4))}
    mutating func int32()throws->Int {Int(try u32())}
    mutating func float()throws->Float {Float(bitPattern:try u32())}
    mutating func double()throws->Double {Double(bitPattern:try word(8))}
    mutating func hex(_ n:Int)throws->String{try bytes(n).map{String(format:"%02x",$0)}.joined()}
}

/// One fixed source schema; no generic model/restore path. This is a
/// compact exact CPU asset witness for future separate renderer ownership.
struct CityTrafficMeshArchive {
    static let sourceSHA256="a01b06fb18c402a0ad8b674b703c1da0f919d97078edd2cbff12008a21f081fe",payloadBytes=21276
    static let vertexShaderSHA="db8ccf1f7cea9c95b8ced3602dac91da9dd936aef747b551d39bb6375415081a"
    static let fragmentShaderSHA="9dcf3a77bb49d171e5a6547b9954ae08a15544ffdfb1771232410fd6cb617485"
    static let materialFlags:[UInt8]=[2,0,1,1,3,4,2,0,0,0,3,7,28,0]
    static let instanceUsage=35048
    let palette:[CityTrafficMeshRGB]
    private let models:[CityTrafficMeshAsset]
    init(data:Data)throws{
        guard data.count==Self.payloadBytes,CityArchiveDigest.hex(data)==Self.sourceSHA256 else{throw CityTrafficMeshError.unsupportedSource}
        var c=MeshCursor(data:data)
        guard try c.bytes(8)==Data("HCTVMES1".utf8),try c.u16()==1,try c.u16()==2,try c.u16()==187,try c.u16()==6,
              try c.hex(20)==CityTileGrid.sourceRevision,try c.hex(20)==CityTileGrid.sourceTree,try c.hex(32)==Self.vertexShaderSHA,try c.hex(32)==Self.fragmentShaderSHA,
              try Array(c.bytes(Self.materialFlags.count))==Self.materialFlags,try c.int32()==Self.instanceUsage else{throw CityTrafficMeshError.invalidPayload}
        var colors=[CityTrafficMeshRGB]();colors.reserveCapacity(6)
        for _ in 0..<6{colors.append(try .init(r:c.u8(),g:c.u8(),b:c.u8()))}
        guard colors.map(\.bytes)==[[221,115,95],[104,180,199],[209,168,205],[129,136,179],[127,154,187],[220,174,131]] else{throw CityTrafficMeshError.invalidPayload}
        var assets=[CityTrafficMeshAsset]();assets.reserveCapacity(2)
        for kind in CityTrafficMeshKind.allCases{assets.append(try Self.decode(kind,&c))}
        guard c.remaining==0 else{throw CityTrafficMeshError.invalidPayload}
        palette=colors;models=assets
    }
    func asset(_ kind:CityTrafficMeshKind)->CityTrafficMeshAsset {models[Int(kind.rawValue)]}
    private static func decode(_ kind:CityTrafficMeshKind,_ c:inout MeshCursor)throws->CityTrafficMeshAsset{
        let truck=kind == .truck,starts=truck ? [148,172,196,424,448,472]:[116,140,244,268]
        let n=truck ? 700:372,iCount=truck ? 1050:558,cap=truck ? 56:112
        guard try c.u8()==kind.rawValue,try Int(c.u8())==starts.count,try Int(c.u16())==cap,try c.int32()==n,try c.int32()==iCount,
              try c.int32()==0,try c.int32()==iCount,try c.int32()==n*12,try c.int32()==n*4,try c.int32()==iCount*2 else{throw CityTrafficMeshError.invalidGeometry}
        var bounds=[Float]();for _ in 0..<6{bounds.append(try c.float())}
        guard bounds.allSatisfy(\.isFinite) else{throw CityTrafficMeshError.invalidGeometry}
        var wheels=[CityTrafficMeshWheel]();wheels.reserveCapacity(starts.count)
        let zs=truck ? [-3.72,2.75,4.01]:[-1.28,1.29],width=truck ? 2.45:1.92
        for (i,start) in starts.enumerated(){
            let vertexStart=try c.int32(),vertexCount=try c.int32(),indexStart=try c.int32(),indexCount=try c.int32()
            var box=[Double]();for _ in 0..<6{box.append(try c.double())}
            let side=i<zs.count ? -1.0:1.0
            guard vertexStart==start,vertexCount==24,indexStart==start/4*6,indexCount==36,
                  box==[side*width*0.47,0,zs[i%zs.count],0.28,0.665,0.69] else{throw CityTrafficMeshError.invalidGeometry}
            wheels.append(.init(vertexStart:vertexStart,vertexCount:vertexCount,indexStart:indexStart,indexCount:indexCount,box:box))
        }
        // Bounded exact source buffers, independent positions/tints packed
        // into one typed native vertex. No unsafe host-endian buffer cast.
        var coords=[Float]();coords.reserveCapacity(n*3)
        for _ in 0..<(n*3){let v=try c.float();guard v.isFinite,abs(v)<=10 else{throw CityTrafficMeshError.invalidGeometry};coords.append(v)}
        var vertices=[CityTrafficMeshVertex]();vertices.reserveCapacity(n)
        var modes=[Int](repeating:0,count:4)
        for i in 0..<n{
            let v=try CityTrafficMeshVertex(x:coords[i*3],y:coords[i*3+1],z:coords[i*3+2],r:c.u8(),g:c.u8(),b:c.u8(),mode:c.u8())
            guard v.mode<4,(v.mode != 1 || (v.r==255&&v.g==255&&v.b==255)) else{throw CityTrafficMeshError.invalidGeometry}
            modes[Int(v.mode)]+=1;vertices.append(v)
        }
        guard modes==(truck ? [272,72,344,12]:[136,116,96,24]) else{throw CityTrafficMeshError.invalidGeometry}
        // Preserve the actual Geometry.quadIndex winding and per-quad
        // tint identity; do not weld, reorder or recreate source indices.
        var indices=[UInt16]();indices.reserveCapacity(iCount)
        for q in 0..<(n/4){
            let v=q*4,expected=[v,v+1,v+2,v,v+2,v+3]
            for k in expected{let index=try c.u16();guard Int(index)==k else{throw CityTrafficMeshError.invalidGeometry};indices.append(index)}
            guard (1...3).allSatisfy({vertices[v+$0].tint==vertices[v].tint}) else{throw CityTrafficMeshError.invalidGeometry}
        }
        let actualBounds=[vertices.map(\.x).min()!,vertices.map(\.y).min()!,vertices.map(\.z).min()!,vertices.map(\.x).max()!,vertices.map(\.y).max()!,vertices.map(\.z).max()!]
        guard actualBounds==bounds else{throw CityTrafficMeshError.invalidGeometry}
        // Actual ordered source wheel box faces, not a modern replacement
        // shape/UI steering animation. Verify every baked static vertex.
        for w in wheels{
            let b=w.box,x=b[0],y=b[1],z=b[2],l=x-b[3]*0.5,r=x+b[3]*0.5,a=z-b[5]*0.5,d=z+b[5]*0.5,t=y+b[4]
            let base=[[l,y,a],[l,y,d],[r,y,d],[r,y,a]],top=base.map{[$0[0],t,$0[2]]}
            var expected=[[Double]]();expected.reserveCapacity(24)
            for i in 0..<4{let j=(i+1)%4;expected += [base[i],base[j],top[j],top[i]]};expected += top;expected += base
            for i in 0..<24{
                let v=vertices[w.vertexStart+i]
                guard v.position==expected[i].map(Float.init),v.tint==[27,25,53,0] else{throw CityTrafficMeshError.invalidGeometry}
            }
        }
        return .init(kind:kind,capacity:cap,drawStart:0,drawCount:iCount,vertices:vertices,indices:indices,bounds:bounds,wheels:wheels,modeCounts:modes)
    }

    /// CPU reference for the actual source vertex shader's XYZ transform
    /// and paint/lamp *input*. No fragment evaluation, GPU rounding,
    /// raster or draw claim. Requires a source-qualified available X27
    /// pose row; caller must separately authenticate live view generation.
    func referenceDigests(for row:CityTrafficVisualRow,asset kind:CityTrafficMeshKind)throws->CityTrafficMeshReferenceDigests {
        guard case .pose(let pose)=row.disposition else{throw CityTrafficMeshError.unavailablePose}
        guard (0..<288).contains(row.id),kind==(row.truck ? .truck:.sedan),row.paint==(row.truck ? 4+row.id%2:row.id%4),pose.words.count==16 else{throw CityTrafficMeshError.invalidInstance}
        let m=pose.words.map{Double(Float(bitPattern:$0))}
        guard m.allSatisfy(\.isFinite),m[3]==Double(row.paint),m[7]==(row.braking ? 1:0),m[11]==0,m[15]==1 else{throw CityTrafficMeshError.invalidInstance}
        let mesh=asset(kind),paint=palette[row.paint]
        var world=Data(),shade=Data(),wheel=Data();world.reserveCapacity(mesh.vertices.count*12);shade.reserveCapacity(mesh.vertices.count*16);wheel.reserveCapacity(mesh.wheels.count*24*12)
        for v in mesh.vertices{
            let x=Double(v.x),y=Double(v.y),z=Double(v.z)
            // Source Three Vector4.applyMatrix4 + original GLSL .xyz.
            // Matrix W contains paint/brake, never divide by homogeneous w.
            let wx=m[0]*x+m[4]*y+m[8]*z+m[12],wy=m[1]*x+m[5]*y+m[9]*z+m[13],wz=m[2]*x+m[6]*y+m[10]*z+m[14]
            world.floatWord(wx);world.floatWord(wy);world.floatWord(wz)
            let rgb=v.mode==1 ? paint:CityTrafficMeshRGB(r:v.r,g:v.g,b:v.b)
            var r=Double(rgb.r)/255,g=Double(rgb.g)/255,b=Double(rgb.b)/255
            if v.mode==2 && z>0{let gain=0.64+m[7]*0.94;r*=gain;g*=gain;b*=gain}
            shade.floatWord(r);shade.floatWord(g);shade.floatWord(b);shade.floatWord(Double(v.mode==1 ? 0:v.mode))
        }
        for w in mesh.wheels{wheel.append(world.subdata(in:(w.vertexStart*12)..<((w.vertexStart+w.vertexCount)*12)))}
        return .init(vertices:mesh.vertices.count,wheelVertices:mesh.wheels.count*24,worldSHA:CityArchiveDigest.hex(world),shadeSHA:CityArchiveDigest.hex(shade),wheelSHA:CityArchiveDigest.hex(wheel))
    }
}
