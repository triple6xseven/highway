import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum SoloHighwaySceneryError:Error,Equatable {case manifest,digest,layout,bounds,unknownAsset}
struct SoloHighwayStaticStream:Decodable {
    let name,storage:String
    let components,count,length,offset:Int
    let normalized:Bool
    var wordBytes:Int{switch storage{case "f32","u32":return 4;case "u16","i16":return 2;case "u8":return 1;default:return 0}}
}
struct SoloHighwayInstanceStream:Decodable {
    let name,storage:String
    let components,count:Int
    let normalized:Bool
}
struct SoloHighwaySourceMaterial:Decodable {
    let kind:String
    let side,blending,blendSrc,blendDst:Int
    let transparent,depthWrite,depthTest,vertexColors:Bool
    let color:[Double]?
    let vertexShader,fragmentShader:String?
}
struct SoloHighwaySceneryMesh:Decodable {
    struct Group:Decodable{let start,count,materialIndex:Int}
    let id,kind,sha256:String
    let bytes,vertexCount,instanceCapacity,renderOrder:Int
    let attributeStreams:[SoloHighwayStaticStream], index:SoloHighwayStaticStream?, instanceStreams:[SoloHighwayInstanceStream]
    let material:SoloHighwaySourceMaterial,groups:[Group],matrix:[Double]
}

/// Original static mesh streams, material identity/flags and exact pool caps.
/// Source shaders are identified, not represented as a fictitious native
/// fallback material. Existing renderer owns translation and instancing.
struct SoloHighwaySceneryCatalog {
    private struct Wire:Decodable{let format,sourceTree:String;let version,threeRevision:Int;let meshes:[SoloHighwaySceneryMesh]}
    static let expectedSHA256="1e9fe178597a72dc82d046f57a721522a4a5f2aaf443b12127ec4561ca954d39"
    static let ids=[
        "coast.palm","coast.lamp","coast.gate","coast.bridge","coast.marker","coast.manta","coast.chevron","coast.motes",
        "district.palm","district.portal","district.cliff","district.falls","district.wave","district.tower","district.billboard","district.bubble",
        "ramp.fixed","ramp.truck","prism.collectible","viaduct.deck","viaduct.shuttle","viaduct.light","viaduct.sign",
        "abbey.nave","abbey.tower","abbey.arch","fauna.whale","fauna.shoal","wraith.near","wraith.far","wraith.dust"]
    static let capacities=[96,26,28,6,182,10,65,0,54,5,52,52,12,544,75,242,6,6,3,3,60,64,8,22,52,4,3,160,12,12,0]
    let meshes:[SoloHighwaySceneryMesh]
    private init(meshes:[SoloHighwaySceneryMesh]){self.meshes=meshes}
    static func isDigest(_ x:String)->Bool{x.utf8.count==64&&x.utf8.allSatisfy{(48...57).contains($0)||(97...102).contains($0)}}
    static func checked(_ data:Data,sha256:(Data)->String)throws->Self{
        guard data.count>0,data.count<=256*1024 else{throw SoloHighwaySceneryError.bounds}
        guard sha256(data)==expectedSHA256 else{throw SoloHighwaySceneryError.digest}
        let doc=try JSONDecoder().decode(Wire.self,from:data)
        guard doc.version==1,doc.threeRevision==187,doc.format=="HighwaySoloScenery",
              doc.sourceTree=="bdbde5d7dbbece7035d350a02891de8e59e17daf",doc.meshes.map(\.id)==ids,
              doc.meshes.map(\.instanceCapacity)==capacities else{throw SoloHighwaySceneryError.manifest}
        var unique=Set<String>(),total=0
        for m in doc.meshes{
            guard ("points"==m.kind||"triangles"==m.kind),(3...32768).contains(m.vertexCount),m.bytes>16,m.bytes<=2*1024*1024,
                  isDigest(m.sha256),m.matrix.count==16,m.matrix.allSatisfy({$0.isFinite}),
                  m.attributeStreams.count>0,m.attributeStreams.count<=8,m.groups.count<=6,m.instanceStreams.count<=2,
                  ["ShaderMaterial","MeshBasicMaterial"].contains(m.material.kind) else{throw SoloHighwaySceneryError.layout}
            if unique.insert(m.sha256).inserted{total+=m.bytes;guard total<=4*1024*1024 else{throw SoloHighwaySceneryError.bounds}}
            if m.material.kind=="ShaderMaterial"{
                guard let v=m.material.vertexShader,let f=m.material.fragmentShader,isDigest(v),isDigest(f) else{throw SoloHighwaySceneryError.layout}
            }else if m.material.vertexShader != nil||m.material.fragmentShader != nil{throw SoloHighwaySceneryError.layout}
            if let c=m.material.color{guard c.count==3,c.allSatisfy({$0.isFinite})else{throw SoloHighwaySceneryError.layout}}
            var end=16,names=Set<String>()
            for stream in m.attributeStreams+(m.index.map{[$0]} ?? []){
                guard names.insert(stream.name).inserted,stream.wordBytes>0,(1...4).contains(stream.components),
                      stream.count>0,stream.count<=200000,stream.offset==((end+3) & ~3),
                      stream.length==stream.count*stream.components*stream.wordBytes,
                      stream.length<=m.bytes-stream.offset else{throw SoloHighwaySceneryError.layout}
                if stream.name=="index" {
                    guard m.index != nil,stream.components==1,!stream.normalized,stream.count%3==0,
                          stream.storage=="u16"||stream.storage=="u32" else{throw SoloHighwaySceneryError.layout}
                }else{guard stream.count==m.vertexCount else{throw SoloHighwaySceneryError.layout}}
                end=stream.offset+stream.length
            }
            guard ((end+3) & ~3)==m.bytes,
                  let pos=m.attributeStreams.first(where:{$0.name=="position"}),pos.components==3,pos.storage=="f32",!pos.normalized,
                  m.attributeStreams.map(\.name)==m.attributeStreams.map(\.name).sorted(),
                  m.kind != "points" || (m.instanceCapacity==0&&m.index==nil)
            else{throw SoloHighwaySceneryError.layout}
            let count=m.index?.count ?? m.vertexCount
            for g in m.groups{
                guard g.start>=0,g.count>=0,g.start<=count,g.count<=count-g.start,g.materialIndex>=0,g.materialIndex<=5 else{throw SoloHighwaySceneryError.bounds}
            }
            var instanceNames=Set<String>()
            for a in m.instanceStreams{
                guard instanceNames.insert(a.name).inserted,a.count==m.instanceCapacity,m.instanceCapacity>0,
                      (a.name=="hwOpacity"&&a.components==1||a.name=="board"&&a.components==4),
                      a.storage=="f32",!a.normalized else{throw SoloHighwaySceneryError.layout}
            }
        }
        guard unique.count==30 else{throw SoloHighwaySceneryError.manifest}
        return .init(meshes:doc.meshes)
    }
    func descriptor(id:String)throws->SoloHighwaySceneryMesh{
        guard let i=Self.ids.firstIndex(of:id)else{throw SoloHighwaySceneryError.unknownAsset}
        return meshes[i]
    }
    /// Validate one original packet before handing immutable data to an
    /// existing upload owner. No dynamic texture or shader admission here.
    func validate(bytes data:Data, id:String,sha256:(Data)->String)throws->SoloHighwaySceneryMesh{
        let d=try descriptor(id:id)
        guard data.count==d.bytes else{throw SoloHighwaySceneryError.bounds}
        guard sha256(data)==d.sha256 else{throw SoloHighwaySceneryError.digest}
        try data.withUnsafeBytes{ (b:UnsafeRawBufferPointer) in
            func u32(_ i:Int)->UInt32{UInt32(littleEndian:b.loadUnaligned(fromByteOffset:i,as:UInt32.self))}
            guard b[0..<7].elementsEqual("HWSGEO1".utf8),b[7]==0,u32(8)==UInt32(data.count),u32(12)==0 else{throw SoloHighwaySceneryError.layout}
            var end=16
            for stream in d.attributeStreams+(d.index.map{[$0]} ?? []){
                guard b[end..<stream.offset].allSatisfy({$0==0})else{throw SoloHighwaySceneryError.layout}
                if stream.name=="index" {
                    for i in 0..<stream.count{
                        let p=stream.offset+i*stream.wordBytes,index=stream.wordBytes==2 ? UInt32(UInt16(littleEndian:b.loadUnaligned(fromByteOffset:p,as:UInt16.self))):u32(p)
                        guard index<d.vertexCount else{throw SoloHighwaySceneryError.bounds}
                    }
                } else if stream.storage=="f32"{
                    for p in stride(from:stream.offset,to:stream.offset+stream.length,by:4){
                        let f=Float(bitPattern:u32(p))
                        guard f.isFinite,stream.name != "position"||abs(f)<=2048 else{throw SoloHighwaySceneryError.bounds}
                    }
                }
                end=stream.offset+stream.length
            }
            guard b[end..<b.count].allSatisfy({$0==0})else{throw SoloHighwaySceneryError.layout}
        }
        return d
    }
}
enum SoloHighwaySceneryFiles {
    static func read(url:URL,limit:Int)throws->Data{
        guard limit>0&&limit<=2*1024*1024 else{throw SoloHighwaySceneryError.bounds}
        let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
        var result=Data()
        while result.count<=limit{
            guard let b=try f.read(upToCount:min(65536,limit+1-result.count)),!b.isEmpty else{break}
            result.append(b)
        }
        guard result.count<=limit else{throw SoloHighwaySceneryError.bounds}
        return result
    }
    #if canImport(CryptoKit)
    static func sha256(_ data:Data)->String{SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()}
    #endif
}
