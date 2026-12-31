import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

// On non-Apple qualification hosts, reuse the existing pinned City archive
// SHA-256 implementation. The actual iOS build uses CryptoKit.
enum CityFullHeightDigest {
    static func hex(_ data:Data)->String {
        #if canImport(CryptoKit)
        return SHA256.hash(data:data).map{String(format:"%02x",$0)}.joined()
        #else
        return CityArchiveDigest.hex(data)
        #endif
    }
}

/// Exact source Float32 heights, read a tile at a time. This is a storage
/// candidate only; it confers no collision, visual or gameplay admission.
/// One synchronous owner (the future physical Stage) owns each instance.
final class CityFullHeightStore {
    enum Failure:Error,Equatable {case manifest,header,size,window,tile,coordinate}
    private struct Directory:Decodable {
        struct Tile:Decodable {let id:Int,sha256:String}
        let version:Int,sourceRevision:String,sourceTree:String,tileCount:Int,tileBytes:Int,fileBytes:Int,tiles:[Tile]
    }
    static let tileCount=324,side=41,tileBytes=41*41*4,headerBytes=16
    static let fileBytes=headerBytes+tileCount*tileBytes,maxWindow=4
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let manifestSHA="2ac62fddc0a7c0b1209890f62996390b18e726e431fcde569d14cec66726bf42"
    private let file:FileHandle,manifest:Directory
    private var cache:[Int:Data]=[:]
    private(set) var verifiedReads=0
    private(set) var verifiedReadNS:UInt64=0
    var residentIDs:[Int]{cache.keys.sorted()}
    var residentHeightBytes:Int{cache.count*Self.tileBytes}

    private static func digest(_ data:Data)->String{
        CityFullHeightDigest.hex(data)
    }
    private static func word(_ data:Data,_ index:Int)->UInt32{
        let p=data.startIndex+index
        return UInt32(data[p]) | UInt32(data[p+1])<<8 | UInt32(data[p+2])<<16 | UInt32(data[p+3])<<24
    }
    init(fileURL:URL,manifestURL:URL)throws{
        // Manifest is a trusted generated directory, not arbitrary archive
        // metadata. Read at most 64 KiB before decoding.
        let m=try FileHandle(forReadingFrom:manifestURL)
        defer {try? m.close()}
        guard let data=try m.read(upToCount:65_537),data.count<=65_536,
              Self.digest(data)==Self.manifestSHA,
              let d=try? JSONDecoder().decode(Directory.self,from:data),
              d.version==1,d.sourceRevision==Self.sourceRevision,d.sourceTree==Self.sourceTree,
              d.tileCount==Self.tileCount,d.tileBytes==Self.tileBytes,d.fileBytes==Self.fileBytes,
              d.tiles.count==Self.tileCount,d.tiles.enumerated().allSatisfy({i,t in i==t.id && t.sha256.count==64})
        else{throw Failure.manifest}
        let h=try FileHandle(forReadingFrom:fileURL)
        do{
            guard try h.seekToEnd()==UInt64(Self.fileBytes) else{throw Failure.size}
            try h.seek(toOffset:0)
            guard let head=try h.read(upToCount:Self.headerBytes),head.count==Self.headerBytes,
                  head.prefix(8)==Data("HWYHGT01".utf8),
                  Self.word(head,8)==UInt32(Self.tileCount),Self.word(head,12)==UInt32(Self.tileBytes)
            else{throw Failure.header}
        }catch{try? h.close();throw error}
        file=h;manifest=d
    }
    deinit{try? file.close()}

    /// Prepare all missing tiles first; a failed disk read/digest leaves the
    /// previous window untouched. An unchanged window performs zero reads.
    /// At most four committed heights, at most eight during a full swap.
    func install(_ ids:[Int])throws{
        guard !ids.isEmpty,ids.count<=Self.maxWindow,Set(ids).count==ids.count,
              ids.allSatisfy({(0..<Self.tileCount).contains($0)}) else{throw Failure.window}
        if ids.count==cache.count,ids.allSatisfy({cache[$0] != nil}){return}
        var next:[Int:Data]=[:]
        next.reserveCapacity(ids.count)
        for id in ids.sorted(){
            if let data=cache[id]{next[id]=data;continue}
            next[id]=try verifiedTile(id)
        }
        cache=next
    }
    /// One verified immutable tile for the existing physical cache. Do not
    /// populate a second resident cache when the Stage owns the snapshots.
    func verifiedTile(_ id:Int)throws->Data {
        guard (0..<Self.tileCount).contains(id) else{throw Failure.tile}
        let start=DispatchTime.now().uptimeNanoseconds
        try file.seek(toOffset:UInt64(Self.headerBytes+id*Self.tileBytes))
        guard let data=try file.read(upToCount:Self.tileBytes),data.count==Self.tileBytes,
              Self.digest(data)==manifest.tiles[id].sha256 else{throw Failure.tile}
        verifiedReads+=1;verifiedReadNS &+= DispatchTime.now().uptimeNanoseconds-start
        return data
    }
    func heightWord(tileID:Int,column:Int,row:Int)throws->UInt32{
        guard (0..<Self.side).contains(column),(0..<Self.side).contains(row)else{throw Failure.coordinate}
        guard let data=cache[tileID]else{throw Failure.tile}
        return Self.word(data,(row*Self.side+column)*4)
    }
    func height(tileID:Int,column:Int,row:Int)throws->Float{
        Float(bitPattern:try heightWord(tileID:tileID,column:column,row:row))
    }
    func retire(){cache.removeAll(keepingCapacity:false)}
}
