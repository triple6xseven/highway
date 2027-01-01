import Foundation

// Storage-only source values, deliberately NOT CityStaticCollider/
// CityStreetCollider solver input or CityTileLease. No new admission granted.
enum CityFullStaticKind: String, Decodable, CaseIterable {
    case atrium, canopy, column, crown, deck, dome, fir, house, keep, lodge, marble, orbit, pier, portal, rail, rib, rock, roof, sceneProp, spire, support, tower
}
enum CityFullStreetKind: String, Decodable, CaseIterable {
    case bench, bin, board, bollard, cone, crates, fountain, hedge, kiosk, lamp, marbleGatePost, palm, phone, pine, post, pot, railing, shelter, signal, table, timber, urn
}
enum CityFullStreetSound: String, Decodable, CaseIterable { case glass, stone, tin, wood }
struct CityFullStaticRecord: Decodable, Equatable {
    struct MouthRail: Decodable, Equatable {
        struct Gate: Decodable, Equatable {
            struct Branch: Decodable, Equatable {
                struct Layout: Decodable, Equatable {
                    let approach,crest,end,streetHalfWidth,flareEnd,flareSlope,tunnelEnd,capHalfWidth,capWidenLength: Double
                    let stripCount: Int
                }
                let index,stripCount:Int
                let layout:Layout
            }
            let index,pose,replay,layout:Int
            // Source field is always present; nil denotes explicit null.
            let previousLayout:Int?
            let id,name,number,clue:String
            let shared:Bool, x,z,dir,roadWidth:Double, zone,ink:Int
            let branch:Branch?
        }
        let g:Gate
        let side,from,to,c,s,hw,hd:Double
    }
    struct OrchidStem: Decodable, Equatable {
        let x,y,z,height,turn,h,base,tip:Double
        let color:Int
    }
    struct CopperStem: Decodable, Equatable {
        struct Shape: Decodable, Equatable {
            let points,faces:[[Double]]
            let apothem,opposite:Double
        }
        let a,b:[Double],base,tip,turn,dx,dz,h:Double
        let axes:[[Double]],shape:Shape
    }
    let serial:Int,kind:CityFullStaticKind,x,y,z,w,d,h,top:Double,area:Int
    let extensionMouth,heliosPost,marketCounter,tapeBeachShelter,galleryLamp,glasslineCourt:Bool?
    let meetGate,districtFixture,vistaSupport:String?
    let shelterId,stage:Int?
    let mouthRail:MouthRail?,orchidStem:OrchidStem?,copperStem:CopperStem?
}
struct CityFullStreetRecord: Decodable, Equatable {
    let id:Int,kind:CityFullStreetKind,sound:CityFullStreetSound
    let x,y,z,w,d,h,mass,sn,cs,queryRange:Double
    let yaw,radius,gx,gz,seed,delay:Double?
    let zone:Int?,across:Bool?,sibling:Int?
}
struct CityFullCollisionPool: Decodable, Equatable {let index:Int,x,y,z,r:Double}
struct CityFullCollisionRamp: Decodable, Equatable {
    let name:String,x,z,w,d,h,base:Double,dir:Double?
}
struct CityFullCollisionRampEntry: Decodable, Equatable {
    let id:Int,record:CityFullCollisionRamp
}
struct CityFullCollisionTile: Equatable {
    let id,x,z,region,seed:Int
    let staticOwned,staticNearby:[Int],wallRows:[UInt16],streetOwned:[Int],contactBins:[[Int]]
    let staticRecords:[CityFullStaticRecord],streetRecords:[CityFullStreetRecord]
    let pool:CityFullCollisionPool?,ramps:[CityFullCollisionRampEntry]
    let encodedBytes:Int
    // Names are deliberately broadphase-only. A true mask returns candidates,
    // NEVER a certified solid, height or resolved contact.
    func wallCandidates(column:Int,row:Int)->[Int]? {
        guard (0..<16).contains(column),(0..<16).contains(row) else{return nil}
        return wallRows[row] & (UInt16(1)<<column) != 0 ? staticNearby : []
    }
    func streetCandidates(column:Int,row:Int)->[Int]? {
        guard (0..<6).contains(column),(0..<6).contains(row) else{return nil}
        return contactBins[row*6+column]
    }
}
/// Source-locked owner pack: exactly one seek/read/verify/decode per missing
/// tile. All original IDs are global; no runtime re-indexing of shapes.
/// One synchronous owner per instance; this is not a second Stage or lease.
final class CityFullCollisionStore {
    enum Failure:Error,Equatable {case manifest,header,size,tile,invalidPayload,window}
    static let sourceSHA="cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48"
    static let priorSHA="52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4"
    static let manifestSHA="64ed390baf2db1f2df44d612d9bc46c82f7246e9727bca11ce198051fb0c5cc6"
    static let fileBytes=1_775_144,tileCount=324,maxWindow=4,maxTileBytes=10_022
    private struct Directory:Decodable {
        struct Tile:Decodable {let id,offset,bytes:Int,sha256:String}
        let version,tileCount,fileBytes:Int
        let sourceSHA,priorSHA,sourceRevision,sourceTree:String
        let tiles:[Tile]
    }
    private struct Metadata:Decodable {
        let staticRecords:[CityFullStaticRecord],pool:CityFullCollisionPool?,ramps:[CityFullCollisionRampEntry]
    }
    // Safe checked byte cursor. No Data-backed struct rebinding.
    private struct Cursor {
        let data:Data
        var offset=0
        mutating func raw<T:FixedWidthInteger>(_ type:T.Type)throws->T {
            let width=MemoryLayout<T>.size
            guard offset<=data.count-width else{throw Failure.invalidPayload}
            let v=data.withUnsafeBytes {T(littleEndian:$0.loadUnaligned(fromByteOffset:offset,as:T.self))}
            offset+=width;return v
        }
        mutating func int8()throws->Int {Int(try raw(UInt8.self))}
        mutating func int16()throws->Int {Int(try raw(UInt16.self))}
        mutating func signed16()throws->Int {Int(try raw(Int16.self))}
        mutating func double()throws->Double {
            let v=Double(bitPattern:try raw(UInt64.self))
            guard v.isFinite else {throw Failure.invalidPayload}
            return v
        }
        mutating func ids(limit:Int,max:Int)throws->[Int] {
            let n=try int16();guard n<=max else{throw Failure.invalidPayload}
            var result=[Int]();result.reserveCapacity(n)
            for _ in 0..<n {
                let v=try int16()
                guard (v < limit) && (v > (result.last ?? -1)) else{throw Failure.invalidPayload}
                result.append(v)
            }
            return result
        }
        mutating func bytes(_ count:Int)throws->Data {
            guard count>=0,count<=data.count-offset else{throw Failure.invalidPayload}
            let p=data.subdata(in:offset..<(offset+count));offset+=count;return p
        }
        mutating func optional(_ bit:Int,_ mask:Int)throws->Double? {
            guard mask & (1<<bit) != 0 else{return nil}
            return try double()
        }
        mutating func street()throws->CityFullStreetRecord {
            let id=try int16(),kind=try int8(),sound=try int8(),mask=try int16()
            guard id<11310,kind<CityFullStreetKind.allCases.count,sound<CityFullStreetSound.allCases.count,mask&(~511)==0 else{throw Failure.invalidPayload}
            let x=try double(),y=try double(),z=try double(),w=try double(),d=try double(),h=try double(),mass=try double(),sn=try double(),cs=try double(),query=try double()
            let yaw=try optional(0,mask),radius=try optional(1,mask),gx=try optional(2,mask),gz=try optional(3,mask),seed=try optional(4,mask),delay=try optional(5,mask)
            let zone=mask&64 != 0 ? try int8():nil
            var across:Bool?
            if mask&128 != 0 {
                let v=try int8();guard v<2 else{throw Failure.invalidPayload};across=v==1
            }
            let sibling=mask&256 != 0 ? try int16():nil
            guard w>0,d>0,h>0,mass>0,query>0,zone.map({$0<9}) ?? true,sibling.map({$0<11310}) ?? true else{throw Failure.invalidPayload}
            return .init(id:id,kind:CityFullStreetKind.allCases[kind],sound:CityFullStreetSound.allCases[sound],
                         x:x,y:y,z:z,w:w,d:d,h:h,mass:mass,sn:sn,cs:cs,queryRange:query,
                         yaw:yaw,radius:radius,gx:gx,gz:gz,seed:seed,delay:delay,zone:zone,across:across,sibling:sibling)
        }
    }
    private let file:FileHandle,directory:Directory
    private var cache:[Int:CityFullCollisionTile]=[:]
    private(set) var verifiedReads=0
    private(set) var verifiedEncodedBytes=0
    private(set) var verifiedReadNS:UInt64=0
    private(set) var peakTransientEncodedBytes=0
    var residentIDs:[Int]{cache.keys.sorted()}
    /// Serialized equivalent size only, not Swift allocation/RSS proof.
    var residentEncodedBytes:Int{cache.values.reduce(0){$0+$1.encodedBytes}}
    init(fileURL:URL,manifestURL:URL)throws {
        let m=try FileHandle(forReadingFrom:manifestURL)
        defer {try? m.close()}
        guard let bytes=try m.read(upToCount:65_537),bytes.count<=65_536,
              CityFullHeightDigest.hex(bytes)==Self.manifestSHA,
              let d=try? JSONDecoder().decode(Directory.self,from:bytes),
              d.version==1,d.tileCount==Self.tileCount,d.fileBytes==Self.fileBytes,
              d.sourceSHA==Self.sourceSHA,d.priorSHA==Self.priorSHA,d.sourceRevision==CityFullHeightStore.sourceRevision,
              d.sourceTree==CityFullHeightStore.sourceTree,d.tiles.count==Self.tileCount else{throw Failure.manifest}
        var end=16
        for (i,t) in d.tiles.enumerated(){
            guard t.id==i,t.offset==end,(1...Self.maxTileBytes).contains(t.bytes),
                  t.sha256.count==64 else{throw Failure.manifest}
            end+=t.bytes
        }
        guard end==Self.fileBytes else{throw Failure.manifest}
        let h=try FileHandle(forReadingFrom:fileURL)
        do {
            guard try h.seekToEnd()==UInt64(Self.fileBytes) else{throw Failure.size}
            try h.seek(toOffset:0)
            guard let head=try h.read(upToCount:16),head.count==16,
                  head.prefix(8)==Data("HWYCOL01".utf8) else{throw Failure.header}
            var c=Cursor(data:head,offset:8)
            guard try c.raw(UInt32.self)==324,try c.raw(UInt32.self)==1 else{throw Failure.header}
        }catch{try? h.close();throw error}
        file=h;directory=d
    }
    deinit{try? file.close()}
    /// Borrow without installing a second resident cache.
    func verifiedTile(_ id:Int)throws->CityFullCollisionTile {
        guard (0..<Self.tileCount).contains(id) else{throw Failure.tile}
        let entry=directory.tiles[id],start=DispatchTime.now().uptimeNanoseconds
        try file.seek(toOffset:UInt64(entry.offset))
        guard let bytes=try file.read(upToCount:entry.bytes),bytes.count==entry.bytes,
              CityFullHeightDigest.hex(bytes)==entry.sha256 else{throw Failure.tile}
        let tile=try Self.decode(bytes,id:id)
        verifiedReads+=1;verifiedEncodedBytes+=bytes.count;verifiedReadNS &+= DispatchTime.now().uptimeNanoseconds-start
        return tile
    }
    private static func decode(_ data:Data,id:Int)throws->CityFullCollisionTile {
        var c=Cursor(data:data)
        let identity=try c.int16(),x=try c.signed16(),z=try c.signed16(),region=try c.int8(),seed=try c.int16()
        guard identity==id,x==id%18*120-1080,z==id/18*120-1080,(0..<9).contains(region),seed<=467 else{throw Failure.invalidPayload}
        let owned=try c.ids(limit:1369,max:36),near=try c.ids(limit:1369,max:38)
        var walls=[UInt16]();for _ in 0..<16{walls.append(try c.raw(UInt16.self))}
        let street=try c.ids(limit:11310,max:72)
        var bins=[[Int]]();for _ in 0..<36{bins.append(try c.ids(limit:11310,max:10))}
        let n=Int(try c.raw(UInt32.self))
        guard n<=Self.maxTileBytes,let m=try? JSONDecoder().decode(Metadata.self,from:c.bytes(n)),
              m.staticRecords.map(\.serial)==near,Set(owned).isSubset(of:Set(near)),
              m.ramps.allSatisfy({(0..<7).contains($0.id)}),
              Set(m.ramps.map(\.id)).count==m.ramps.count else{throw Failure.invalidPayload}
        let count=try c.int16()
        let expected=Set(street).union(bins.joined()).sorted()
        guard count==expected.count,count<=72 else{throw Failure.invalidPayload}
        var records=[CityFullStreetRecord]();records.reserveCapacity(count)
        for i in expected{
            let record=try c.street();guard record.id==i else{throw Failure.invalidPayload};records.append(record)
        }
        guard c.offset==data.count else{throw Failure.invalidPayload}
        return .init(id:id,x:x,z:z,region:region,seed:seed,staticOwned:owned,staticNearby:near,wallRows:walls,streetOwned:street,contactBins:bins,staticRecords:m.staticRecords,streetRecords:records,pool:m.pool,ramps:m.ramps,encodedBytes:data.count)
    }
    /// Missing tiles are authenticated before publication. Failed mixed
    /// windows preserve old tile contents and IDs; overlap is recycled.
    func install(_ ids:[Int])throws {
        guard !ids.isEmpty,ids.count<=Self.maxWindow,Set(ids).count==ids.count,
              ids.allSatisfy({(0..<Self.tileCount).contains($0)}) else{throw Failure.window}
        if ids.count==cache.count,ids.allSatisfy({cache[$0] != nil}){return}
        let before=residentEncodedBytes
        var next:[Int:CityFullCollisionTile]=[:],missingBytes=0
        next.reserveCapacity(ids.count)
        for id in ids.sorted(){
            if let t=cache[id]{next[id]=t}
            else {
                let t=try verifiedTile(id);next[id]=t;missingBytes+=t.encodedBytes
                peakTransientEncodedBytes=max(peakTransientEncodedBytes,before+missingBytes)
            }
        }
        cache=next
    }
    func tile(_ id:Int)throws->CityFullCollisionTile {
        guard let t=cache[id] else{throw Failure.tile}
        return t
    }
    func retire(){cache.removeAll(keepingCapacity:false)}
}
