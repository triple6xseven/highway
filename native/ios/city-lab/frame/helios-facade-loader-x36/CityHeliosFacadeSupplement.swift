import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

/// X36 proof-only candidate; not an app camera/material/epoch or encoder receipt.
enum CityHeliosFacadeError:Error,Equatable {case layout,source,unsupported,missingTile(Int),view}
struct CityHeliosFacadeSupplement {
    static let receiptSHA="9e70f88d562f99051ededddf8fe9ae6092dd3b03b8cb211a0ede834508e37226"
    static let payloadSHA="7d65ca23ad8bf41ef18028ee947a63b67886f84b9656a96ee75cd3437606bdf7"
    static let expandedIDs:Set<Int>=[133,134,135,136,151,154,169,170,171,187,188,189,190]
    enum Lane:Equatable {case base,extra}
    struct MeshRange:Equatable {
        let id:Int,lane:Lane,vertexOffset:Int,indexOffset:Int,vertices:Int,indices:Int,indexStride:Int
    }
    private struct Record:Decodable {
        let id,vertexOffset,indexOffset,vertices,indices,indexStride:Int
        let vertexSHA256,indexSHA256,originalPositionSHA256,originalTintSHA256:String
        let kinds:[String:Int]
    }
    private struct Receipt:Decodable {
        let schema,three,tileCount,vertexCount,indexCount,geometryBytes:Int
        let kind,sourceRevision,sourceTree,baseManifestSHA256,baseGeometrySHA256,coverageSHA256,geometrySHA256:String
        let records:[Record]
    }
    private struct Resident {
        let range:MeshRange
        let runs:[Range<Int>]
    }
    /// Existing immutable, fully authenticated base owner is reused, including
    /// the original source shaders and texture descriptors/bytes.
    let base:CityBuildingsVisualPack
    let extra:Data
    private let residents:[Resident?]
    private init(base:CityBuildingsVisualPack,extra:Data,residents:[Resident?]){
        self.base=base;self.extra=extra;self.residents=residents
    }
    var ranges:[MeshRange]{residents.compactMap{$0?.range}}
    static func digest(_ data:Data)->String{
        #if canImport(CryptoKit)
        return SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
        #else
        return CityArchiveDigest.hex(data)
        #endif
    }
    private static func read(_ root:URL,_ name:String,_ length:Int,_ hash:String)throws->Data{
        let r=root.standardizedFileURL,p=r.appendingPathComponent(name).standardizedFileURL
        guard r.isFileURL,r.resolvingSymlinksInPath()==r,p.resolvingSymlinksInPath()==p,
              let v=try? p.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey]),v.isRegularFile==true,v.fileSize==length else{throw CityHeliosFacadeError.layout}
        let b=try Data(contentsOf:p)
        guard b.count==length,digest(b)==hash else{throw CityHeliosFacadeError.source}
        return b
    }
    /// The existing owner's private initializer and existing loader gates remain
    /// intact. A caller cannot supply an alternate base manifest or texture set.
    static func load(base:CityBuildingsVisualPack,supplementRoot:URL)throws->Self{
        let receiptBytes=try read(supplementRoot,"SupplementReceipt.v1.json",4761,receiptSHA)
        let r=try JSONDecoder().decode(Receipt.self,from:receiptBytes)
        guard r.schema==1,r.three==187,r.kind=="city.buildings.helios.supplement.x36",
              r.sourceRevision==CityBuildingsVisualPack.sourceRevision,r.sourceTree==CityBuildingsVisualPack.sourceTree,
              r.baseManifestSHA256==CityBuildingsVisualPack.manifestSHA256,r.baseGeometrySHA256==CityBuildingsVisualPack.geometrySHA256,
              r.coverageSHA256=="eb79e3f2cb0d36fa0e70f2d725a5c8282badc96c5af84ba8c0ab0ac84a8b54d7",
              r.geometrySHA256==payloadSHA,r.geometryBytes==401080,r.tileCount==8,r.vertexCount==18985,r.indexCount==48660,
              r.records.map(\.id)==Array(77...84) else{throw CityHeliosFacadeError.source}
        let extra=try read(supplementRoot,"ExtraFacades.native.bin",r.geometryBytes,r.geometrySHA256)
        var resident=[Resident?](repeating:nil,count:324)
        // Recreate static runs over the original authenticated bytes; never copy
        // or modify those bytes. The base loader already checked each stream.
        var cursor=0,totalV=0,totalI=0
        for t in base.manifest.rows where t.packed{
            guard let vo=t.vertexOffset,let io=t.indexOffset,let v=t.vertexSHA256,let i=t.indexSHA256,
                  let ps=t.originalPositionSHA256,let ts=t.originalTintSHA256,let k=t.kinds,t.id>=0,t.id<324,resident[t.id]==nil else{throw CityHeliosFacadeError.layout}
            let row=MeshRange(id:t.id,lane:.base,vertexOffset:vo,indexOffset:io,vertices:t.vertices,indices:t.indices,indexStride:t.indexStride)
            let (entry,end)=try qualify(row,data:base.geometry,expectedCursor:cursor,vHash:v,iHash:i,pHash:ps,tHash:ts,kinds:k)
            resident[t.id]=entry;cursor=end;totalV+=t.vertices;totalI+=t.indices
        }
        guard cursor==base.geometry.count,resident.compactMap({$0}).count==100,
              totalV==191515,totalI==499698 else{throw CityHeliosFacadeError.layout}
        cursor=0;totalV=0;totalI=0
        for s in r.records{
            let t=base.manifest.rows[s.id]
            guard !t.packed,resident[s.id]==nil,t.vertices==s.vertices,t.indices==s.indices,t.indexStride==s.indexStride else{throw CityHeliosFacadeError.layout}
            let row=MeshRange(id:s.id,lane:.extra,vertexOffset:s.vertexOffset,indexOffset:s.indexOffset,vertices:s.vertices,indices:s.indices,indexStride:s.indexStride)
            let (entry,end)=try qualify(row,data:extra,expectedCursor:cursor,vHash:s.vertexSHA256,iHash:s.indexSHA256,pHash:s.originalPositionSHA256,tHash:s.originalTintSHA256,kinds:s.kinds)
            resident[s.id]=entry;cursor=end;totalV+=s.vertices;totalI+=s.indices
        }
        guard cursor==extra.count,totalV==r.vertexCount,totalI==r.indexCount,resident.compactMap({$0}).count==108 else{throw CityHeliosFacadeError.layout}
        return .init(base:base,extra:extra,residents:resident)
    }
    private static func qualify(_ q:MeshRange,data:Data,expectedCursor:Int,vHash:String,iHash:String,pHash:String,tHash:String,kinds:[String:Int])throws->(Resident,Int){
        guard q.vertices>0,q.vertices<=1_000_000,q.indices>0,q.indices<=6_000_000,q.indices%3==0,[2,4].contains(q.indexStride),
              q.vertexOffset==expectedCursor,q.indexOffset==q.vertexOffset+16*q.vertices else{throw CityHeliosFacadeError.layout}
        let end=q.indexOffset+q.indices*q.indexStride,next=(end+3) & ~3
        guard next<=data.count else{throw CityHeliosFacadeError.layout}
        guard digest(data.subdata(in:q.vertexOffset..<q.indexOffset))==vHash,digest(data.subdata(in:q.indexOffset..<end))==iHash else{throw CityHeliosFacadeError.source}
        return try data.withUnsafeBytes { bytes in
            var pos=Data(capacity:q.vertices*12),tint=Data(capacity:q.vertices*4)
            for i in 0..<q.vertices {
                let o=q.vertexOffset+16*i
                for j in 0..<3{let f=Float(bitPattern:UInt32(littleEndian:bytes.loadUnaligned(fromByteOffset:o+4*j,as:UInt32.self)));guard f.isFinite,abs(f)<10000 else{throw CityHeliosFacadeError.layout}}
                pos.append(contentsOf:UnsafeRawBufferPointer(rebasing:bytes[o..<o+12]));tint.append(contentsOf:UnsafeRawBufferPointer(rebasing:bytes[o+12..<o+16]))
            }
            guard digest(pos)==pHash,digest(tint)==tHash else{throw CityHeliosFacadeError.source}
            func index(_ i:Int)->Int{let o=q.indexOffset+i*q.indexStride;return q.indexStride==2 ? Int(UInt16(littleEndian:bytes.loadUnaligned(fromByteOffset:o,as:UInt16.self))):Int(UInt32(littleEndian:bytes.loadUnaligned(fromByteOffset:o,as:UInt32.self)))}
            var counted=[String:Int](),runs=[Range<Int>](),first:Int?
            for j in stride(from:0,to:q.indices,by:3){
                let a=index(j),b=index(j+1),c=index(j+2)
                guard a<q.vertices,b<q.vertices,c<q.vertices else{throw CityHeliosFacadeError.layout}
                let k=Int(bytes[q.vertexOffset+16*a+15]);guard Int(bytes[q.vertexOffset+16*b+15])==k,Int(bytes[q.vertexOffset+16*c+15])==k else{throw CityHeliosFacadeError.layout}
                counted[String(k),default:0]+=3
                if CityBuildingsVisualPack.supportedKind(k){if first==nil{first=j}}
                else{guard (160...183).contains(k)||(200...227).contains(k) else{throw CityHeliosFacadeError.unsupported};if let f=first{runs.append(f..<j);first=nil}}
            }
            if let f=first{runs.append(f..<q.indices)}
            guard counted==kinds,(end..<next).allSatisfy({bytes[$0]==0}) else{throw CityHeliosFacadeError.source}
            return (.init(range:q,runs:runs),next)
        }
    }

    /// Missing selected geometry is a fatal error, never a blank draw or a
    /// replacement skyline mesh. No caller-supplied buffer indices allowed.
    func selection(id:Int,indices:Range<Int>)throws->(MeshRange,[Range<Int>]){
        guard residents.indices.contains(id),let row=residents[id] else{throw CityHeliosFacadeError.missingTile(id)}
        guard indices.lowerBound>=0,indices.upperBound<=row.range.indices,!indices.isEmpty,indices.lowerBound%3==0,indices.upperBound%3==0 else{throw CityHeliosFacadeError.layout}
        let ranges=row.runs.compactMap{v -> Range<Int>? in let a=max(v.lowerBound,indices.lowerBound),b=min(v.upperBound,indices.upperBound);return a<b ? a..<b:nil}
        return (row.range,ranges)
    }
}
