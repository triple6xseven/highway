import Foundation

#if HIGHWAY_CITY_INDEXED_PHYSICAL_SOURCE_QUALIFICATION
/// Fixed 324-row authenticated metadata index over existing exact source
/// height/collision assets. It retains no geometry, no terrain words and no
/// independently resident cache. Indexed source rows are NOT drive permits.
struct CityIndexedPhysicalDirectory {
    enum Failure:Error,Equatable {case file,identity,header,directory,scope,owner,pack,membership}
    static let sourceArchiveSHA="868e348315dec2126c056b4448300fbc10ed34bc4dc57be9e63088983ec170d1"
    static let catalogSHA="ef9eba2e3e247db7aaefb75130c93215fc98b9e8b186321086fe3290b00641e2",catalogBytes=1_206_049
    static let indexSHA="b26335ad188250c47038853e62bdd43568480eb2059a462676a8f041a2d7745a",indexBytes=28_708
    static let headerBytes=196,rowBytes=88
    struct Entry:Equatable {
        let id:Int,guarded:Bool,region,seed:Int
        let heightOffset,heightBytes,collisionOffset,collisionBytes:Int
        let heightSHA,collisionSHA:String
    }
    private let entries:[Entry]
    var sourceIDs:[Int]{entries.map(\.id)}
    var guardedIDs:[Int]{entries.filter(\.guarded).map(\.id)}
    func entry(_ id:Int)throws->Entry{
        guard entries.indices.contains(id)else{throw Failure.owner};return entries[id]
    }
    private struct Cursor {
        let bytes:Data
        var position=0
        mutating func raw<T:FixedWidthInteger>(_ type:T.Type)throws->T{
            let width=MemoryLayout<T>.size
            guard position>=0,width<=bytes.count-position else{throw Failure.directory}
            let value=bytes.withUnsafeBytes{T(littleEndian:$0.loadUnaligned(fromByteOffset:position,as:T.self))}
            position+=width;return value
        }
        mutating func take(_ n:Int)throws->Data{
            guard n>=0,position>=0,n<=bytes.count-position else{throw Failure.directory}
            let lower=bytes.startIndex+position;position+=n
            return bytes.subdata(in:lower..<(lower+n))
        }
        mutating func hex(_ n:Int)throws->String{try take(n).map{String(format:"%02x",$0)}.joined()}
    }
    /// Exact bundled byte lock. No caller-supplied digest or trust from paths.
    static func load(_ url:URL)throws->Self{
        let d=try boundedRead(url,expected:indexBytes)
        guard CityFullHeightDigest.hex(d)==indexSHA else{throw Failure.identity}
        return try decode(d)
    }
    static func guardedCatalog(_ url:URL)throws->Data{
        let d=try boundedRead(url,expected:catalogBytes)
        guard CityFullHeightDigest.hex(d)==catalogSHA else{throw Failure.identity}
        return d
    }
    private static func boundedRead(_ u:URL,expected:Int)throws->Data{
        guard u.isFileURL,let a=try? u.resourceValues(forKeys:[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey]),a.isRegularFile==true,a.isSymbolicLink==false,a.fileSize==expected else{throw Failure.file}
        let h=try FileHandle(forReadingFrom:u);defer{try? h.close()}
        var result=Data();result.reserveCapacity(expected)
        while result.count<=expected{
            guard let part=try h.read(upToCount:min(32*1024,expected+1-result.count)),!part.isEmpty else{break}
            result.append(part)
        }
        guard result.count==expected else{throw Failure.file}
        return result
    }
    private static func decode(_ d:Data)throws->Self{
        // Fixed-width parse and checked monotone offsets even behind the hash.
        guard d.count==indexBytes else{throw Failure.header}
        var c=Cursor(bytes:d)
        guard try c.take(8)==Data("HWMETA01".utf8),try c.raw(UInt32.self)==1,
              try c.raw(UInt32.self)==UInt32(CityFullCollisionStore.tileCount),
              try c.raw(UInt32.self)==UInt32(rowBytes),
              try c.raw(UInt32.self)==UInt32(CityFullHeightStore.fileBytes),
              try c.raw(UInt32.self)==UInt32(CityFullCollisionStore.fileBytes),
              try c.hex(20)==CityFullHeightStore.sourceRevision,try c.hex(20)==CityFullHeightStore.sourceTree,
              try c.hex(32)==CityFullHeightStore.manifestSHA,try c.hex(32)==CityFullCollisionStore.manifestSHA,
              try c.hex(32)==sourceArchiveSHA,try c.hex(32)==catalogSHA,
              c.position==headerBytes else{throw Failure.header}
        var rows=[Entry]();rows.reserveCapacity(CityFullCollisionStore.tileCount)
        var heightEnd=CityFullHeightStore.headerBytes,collisionEnd=16
        for expected in 0..<CityFullCollisionStore.tileCount{
            let id=Int(try c.raw(UInt16.self)),flag=try c.raw(UInt8.self),region=Int(try c.raw(UInt8.self)),seed=Int(try c.raw(UInt16.self)),reserved=try c.raw(UInt16.self)
            let ho=Int(try c.raw(UInt32.self)),hn=Int(try c.raw(UInt32.self)),co=Int(try c.raw(UInt32.self)),cn=Int(try c.raw(UInt32.self))
            let hsha=try c.hex(32),csha=try c.hex(32)
            guard id==expected,flag<=1,(0..<9).contains(region),seed<=467,reserved==0,
                  ho==heightEnd,hn==CityFullHeightStore.tileBytes,ho<=CityFullHeightStore.fileBytes-hn,
                  co==collisionEnd,(1...CityFullCollisionStore.maxTileBytes).contains(cn),co<=CityFullCollisionStore.fileBytes-cn else{throw Failure.directory}
            heightEnd+=hn;collisionEnd+=cn
            rows.append(.init(id:id,guarded:flag==1,region:region,seed:seed,heightOffset:ho,heightBytes:hn,collisionOffset:co,collisionBytes:cn,heightSHA:hsha,collisionSHA:csha))
        }
        guard c.position==d.count,heightEnd==CityFullHeightStore.fileBytes,collisionEnd==CityFullCollisionStore.fileBytes else{throw Failure.directory}
        let result=Self(entries:rows)
        guard result.guardedIDs==CityExpandedScopeSeal.observed134.ids else{throw Failure.scope}
        return result
    }
    /// Only exact complementary sibling manifests may serve this directory;
    /// the preexisting readers verify each tile on its actual seek. The 324
    /// read comparisons here inspect directory values only and perform no IO.
    func matches(_ height:CityFullHeightStore)->Bool {
        height.residentIDs.isEmpty && entries.allSatisfy{height.matchesIndexedEntry($0)}
    }
    func matches(_ collision:CityFullCollisionStore)->Bool {
        collision.residentIDs.isEmpty && entries.allSatisfy{collision.matchesIndexedEntry($0)}
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY
    // Structural negatives only. Not a drive receipt or an alternate loader;
    // tests cannot get a product owner from a hand-constructed directory.
    static func validateStructureForHost(_ bytes:Data)throws{_=try decode(bytes)}
    #endif
}
#endif
