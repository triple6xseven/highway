import Foundation

/// Original Three r187 building lights. This is purely visual geometry and
/// a source trim selector: no body collision, stage lease, camera owner,
/// frame publication or new resource registration is implied by load().
enum CityBuildingGlowError:Error,Equatable {case layout,source,view,identity,gpu}
struct CityBuildingGlowPoint:Equatable {
    let x,y,z,extent:Float
    let tint:SIMD3<UInt8>
}
final class CityBuildingGlowPack {
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6",sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let count=3943,bytes=78884,stride=20,header=24,manifestBytes=1559
    static let payloadSHA="e9dd54770bb0b6bb43a50216c43af39d05e53c955cb9c70386a73d6fa9030764"
    static let manifestSHA="3def30ac2251b22edab0bc8f90267b6f2df82956946a533e3698cff247be5c25"
    static let vertexSHA="2d27a3c556fc92900d34dc420427c5cd52f0a98696c751d3997752fd8f05a163"
    static let fragmentSHA="cfe0770a44eace10149f3b4139f7a2a8d02b4921f4be2834c5534284bfd197ec"
    private struct Wire:Decodable {
        let schema,three,points,payloadBytes,vertexBytes:Int
        let kind,sourceRevision,sourceTree,payloadSHA256,positionSHA256,tintSHA256,extentSHA256,vertexSHA256,fragmentSHA256,primitive,clock:String
        let transparent,depthWrite,depthTest,premultipliedAlpha,activation:Bool
        let glowReach:Double
        let blend:[String]
    }
    private let sealed:Data
    private init(sealed:Data){self.sealed=sealed}
    private static func read(_ root:URL,_ name:String,_ count:Int,_ digest:String)throws->Data{
        let p=root.appendingPathComponent(name).standardizedFileURL
        guard p.resolvingSymlinksInPath()==p,
              let v=try? p.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey]),v.isRegularFile==true,v.fileSize==count else{throw CityBuildingGlowError.layout}
        let f=try FileHandle(forReadingFrom:p);defer{try? f.close()}
        guard let bytes=try f.read(upToCount:count+1),bytes.count==count,CityArchiveDigest.hex(bytes)==digest else{throw CityBuildingGlowError.source}
        return bytes
    }
    static func load(root:URL)throws->CityBuildingGlowPack{
        let r=root.standardizedFileURL
        guard r.isFileURL,r.resolvingSymlinksInPath()==r else{throw CityBuildingGlowError.layout}
        return try CityBuildingGlowPack(
            manifest:read(r,"BuildingGlowManifest.v1.json",manifestBytes,manifestSHA),
            bytes:read(r,"BuildingGlow.native.bin",bytes,payloadSHA))
    }
    // Owning copy protects against caller NSData/bytesNoCopy alias changes.
    convenience init(manifest:Data,bytes:Data)throws{
        guard manifest.count==Self.manifestBytes,bytes.count==Self.bytes else{throw CityBuildingGlowError.layout}
        let mdata=manifest.withUnsafeBytes{Data(bytes:$0.baseAddress!,count:$0.count)}
        let owned=bytes.withUnsafeBytes{Data(bytes:$0.baseAddress!,count:$0.count)}
        guard CityArchiveDigest.hex(mdata)==Self.manifestSHA,CityArchiveDigest.hex(owned)==Self.payloadSHA else{throw CityBuildingGlowError.source}
        let m=try JSONDecoder().decode(Wire.self,from:mdata)
        guard m.schema==1,m.kind=="city.buildings.glow.original.points.x42",m.three==187,m.sourceRevision==Self.sourceRevision,m.sourceTree==Self.sourceTree,
              m.points==Self.count,m.payloadBytes==Self.bytes,m.vertexBytes==Self.stride,m.payloadSHA256==Self.payloadSHA,
              m.vertexSHA256==Self.vertexSHA,m.fragmentSHA256==Self.fragmentSHA,m.glowReach==0.64,m.primitive=="points",
              m.transparent,m.depthTest,!m.depthWrite,!m.premultipliedAlpha,!m.activation,m.blend==["srcAlpha","one","one","one"],
              m.clock=="no source clock read in point material; visibility depends on camera/reach" else{throw CityBuildingGlowError.source}
        try owned.withUnsafeBytes{raw in
            guard String(bytes:raw.prefix(8),encoding:.ascii)=="HWBLGW1\u{0}" else{throw CityBuildingGlowError.layout}
            for (i,v) in [1,Self.count,Self.stride,4].enumerated(){
                guard UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:8+4*i,as:UInt32.self))==UInt32(v)else{throw CityBuildingGlowError.layout}
            }
            var p=Data(capacity:Self.count*12),t=Data(capacity:Self.count*3),e=Data(capacity:Self.count*4)
            for i in 0..<Self.count {
                let off=Self.header+Self.stride*i
                for j in 0..<4{
                    let v=Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:off+4*j,as:UInt32.self)))
                    guard v.isFinite,abs(v)<10_000,j != 3 || v>0 else{throw CityBuildingGlowError.layout}
                }
                guard raw[off+19]==0 else{throw CityBuildingGlowError.layout}
                p.append(contentsOf:UnsafeRawBufferPointer(rebasing:raw[off..<off+12]))
                e.append(contentsOf:UnsafeRawBufferPointer(rebasing:raw[off+12..<off+16]))
                t.append(contentsOf:UnsafeRawBufferPointer(rebasing:raw[off+16..<off+19]))
            }
            guard CityArchiveDigest.hex(p)==m.positionSHA256,CityArchiveDigest.hex(t)==m.tintSHA256,CityArchiveDigest.hex(e)==m.extentSHA256 else{throw CityBuildingGlowError.source}
        }
        self.init(sealed:owned)
    }
    func point(at id:Int)throws->CityBuildingGlowPoint{
        guard (0..<Self.count).contains(id) else{throw CityBuildingGlowError.identity}
        return pointUnchecked(id)
    }
    fileprivate func pointUnchecked(_ id:Int)->CityBuildingGlowPoint{
        sealed.withUnsafeBytes{(raw:UnsafeRawBufferPointer)->CityBuildingGlowPoint in
            let o=Self.header+Self.stride*id
            func f(_ k:Int)->Float{Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:o+4*k,as:UInt32.self)))}
            return .init(x:f(0),y:f(1),z:f(2),extent:f(3),tint:.init(raw[o+16],raw[o+17],raw[o+18]))
        }
    }
    func withVertexBytes<R>(_ f:(UnsafeRawBufferPointer)throws->R)rethrows->R{
        try sealed.withUnsafeBytes{try f(UnsafeRawBufferPointer(rebasing:$0[Self.header...]))}
    }
}
/// Value receipt for exact current source-visible primitive order. Can only
/// be made by this immutable geometry owner's selector. It does not own
/// current material, camera, stage, GPU slot or a presentation command.
struct CityBuildingGlowSelection {
    fileprivate let pack:CityBuildingGlowPack
    let ids:[UInt16],eye:SIMD3<Double>,reach:Double
    func belongs(to candidate:CityBuildingGlowPack)->Bool{pack === candidate}
}
/// Reproduce the original prepareGlowWindow cache semantics (including
/// hysteresis, original district order, exact inclusion <= and wrap ties).
/// One stateful instance per actual building owner, never shared by views.
@MainActor final class CityBuildingGlowSelector {
    private struct Packet {let x,hx,z,hz:Double;let start,end:Int}
    let pack:CityBuildingGlowPack
    private let packets:[Packet],x:[Double],z:[Double]
    private var cellX=Double.infinity,cellZ=Double.infinity,upper = -Double.infinity,selected=[UInt16]()
    private(set) var updates=0
    init(pack:CityBuildingGlowPack){
        self.pack=pack
        var xs=[Double](),zs=[Double]();xs.reserveCapacity(CityBuildingGlowPack.count);zs.reserveCapacity(CityBuildingGlowPack.count)
        for id in 0..<CityBuildingGlowPack.count {let v=pack.pointUnchecked(id);xs.append(Double(v.x));zs.append(Double(v.z))}
        x=xs;z=zs
        var list=[Packet]()
        for start in stride(from:0,to:xs.count,by:32){
            let end=min(start+32,xs.count),r=start..<end,x0=xs[r].min()!,x1=xs[r].max()!,z0=zs[r].min()!,z1=zs[r].max()!
            list.append(.init(x:(x1+x0)*0.5,hx:(x1-x0)*0.5,z:(z1+z0)*0.5,hz:(z1-z0)*0.5,start:start,end:end))
        }
        packets=list
    }
    private static func eyeCell(_ n:Double)->Double{
        60*floor((CityTileGrid.wrap(n)+1080)/60)-1080+30
    }
    func select(eye:SIMD3<Double>,reach:Double)throws->CityBuildingGlowSelection{
        guard (0..<3).allSatisfy({eye[$0].isFinite&&abs(eye[$0])<=CityTileGrid.maxCoordinate}),reach.isFinite,reach>0,reach<=2160 else{throw CityBuildingGlowError.view}
        let cx=Self.eyeCell(eye.x),cz=Self.eyeCell(eye.z),reband=reach>upper || reach<=upper-48
        if reband || cx != cellX || cz != cellZ {
            if reband{upper=24*ceil(reach/24)}
            cellX=cx;cellZ=cz;selected.removeAll(keepingCapacity:true)
            let radius=0.64*upper+0.25,limit=radius*radius,margin=radius+30
            for b in packets{
                if abs(CityTileGrid.wrap(b.x-cx))>margin+b.hx || abs(CityTileGrid.wrap(b.z-cz))>margin+b.hz{continue}
                for i in b.start..<b.end{
                    let dx=max(0,abs(CityTileGrid.wrap(x[i]-cx))-30)
                    if dx>radius{continue}
                    let dz=max(0,abs(CityTileGrid.wrap(z[i]-cz))-30)
                    if dx*dx+dz*dz>limit{continue}
                    selected.append(UInt16(i))
                }
            }
            updates+=1
        }
        return .init(pack:pack,ids:selected,eye:eye,reach:reach)
    }
}

/// Actual source camera matrices, in original GL clip convention. Caller
/// must supply the same already-authorized camera/resolution as other
/// layers. This struct does not authorize an arbitrary frame or lens.
struct CityBuildingGlowUniforms {
    let words:[SIMD4<Float>]
    let eye:SIMD3<Double>,reach:Double
    init(eye:SIMD3<Double>,reach:Double,view:[Double],glProjection:[Double],resolution:SIMD2<Int>)throws {
        guard view.count==16,glProjection.count==16,(view+glProjection).allSatisfy({$0.isFinite&&abs($0)<1e8}),
              (0..<3).allSatisfy({eye[$0].isFinite&&abs(eye[$0])<=CityTileGrid.maxCoordinate}),reach.isFinite,reach>0,reach<=2160,
              (1...8192).contains(resolution.x),(1...8192).contains(resolution.y),glProjection[5]>0 else{throw CityBuildingGlowError.view}
        self.eye=eye;self.reach=reach
        let m=view+glProjection
        var matrices=[SIMD4<Float>]()
        matrices.reserveCapacity(8)
        for i in stride(from:0,to:m.count,by:4){
            let x=Float(m[i]),y=Float(m[i+1]),z=Float(m[i+2]),w=Float(m[i+3])
            matrices.append(SIMD4<Float>(x,y,z,w))
        }
        let eyeWords=SIMD4(Float(eye.x),Float(eye.y),Float(eye.z),0)
        let metrics=SIMD4(Float(reach),Float(resolution.x),Float(resolution.y),0)
        words=matrices+[eyeWords,metrics]
    }
    fileprivate var byteCount:Int{words.count*MemoryLayout<SIMD4<Float>>.stride}
}
