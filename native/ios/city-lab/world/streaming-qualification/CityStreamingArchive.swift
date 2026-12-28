import Foundation

/// Separate test-only source data contract; no new narrow phase, app,
/// renderer, road mode, vehicle authority or generalized production cache.
enum CityStreamingError:Error,Equatable {case unsupportedSource,invalidPayload,invalidIdentity,invalidGeometry,invalidMembership,invalidSeam,invalidSourceBytes,invalidWindow,unavailableTile,invalidCoordinate,exhaustedRevision}
enum CityStreamingPack:String,CaseIterable,Decodable {
    case heliosRing,torusSeam
    var tileIDs:[Int]{switch self{case .heliosRing:return [151,152,153,154,169,170,171,172,187,188,189,190,205,206,207,208];case .torusSeam:return [7,162,179,313]}}
    var bytes:Int{self == .heliosRing ? 421901:90576}
    var sha256:String{self == .heliosRing ? "28eab4dcfacd70fea26863e26144062618d0d5db7a734a0f512d40d2828d57cb":"3abf32fb2dc582999313fb20bb347dc3ed6012b362f758568bea8ec472ebf1ac"}
    var staticCount:Int{self == .heliosRing ? 95:8}
    var streetCount:Int{self == .heliosRing ? 620:137}
    var poolIDs:[Int]{self == .heliosRing ? [0,1,2,3,4]:[]}
    var rampIDs:[Int]{self == .heliosRing ? [4]:[]}
    fileprivate func district(_ id:Int)->String{
        if self == .heliosRing{return "Helios Plaza"}
        switch id{case 7:return "Abyss Choir";case 162:return "Opal Garden";case 179:return "Little Giant Wood";case 313:return "Tape Beach";default:return ""}
    }
}
/// Exact source serialized record bytes, NOT a shape/physics entitlement.
struct CityStreamingRecord:Equatable {
    let id:Int
    let raw:Data
    let queryRange:Double?
}
struct CityStreamingMetadata:Equatable {
    let id,region:Int
    let district:String
    let seed:Double
    let staticOwned,staticNearby:[Int]
    let wallRows:[UInt16]
    let streetOwned:[Int],contactBins:[[Int]]
    let pool:Int?,floorRamps:[Int]
    let extras:Data
}
private struct StreamingSealedTile {
    let metadata:CityStreamingMetadata,raw:Data
    func word(_ i:Int)->UInt32{raw.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:i*4,as:UInt32.self))}}
    func activate()->CityStreamingTile{
        let values:[Float]=raw.withUnsafeBytes{buf in (0..<1681).map{Float(bitPattern:UInt32(littleEndian:buf.loadUnaligned(fromByteOffset:$0*4,as:UInt32.self)))}}
        return .init(metadata:metadata,heights:values)
    }
}
struct CityStreamingTile {
    let metadata:CityStreamingMetadata
    fileprivate let heights:[Float]
    var id:Int{metadata.id}
    func heightWord(i:Int,j:Int)throws->UInt32{
        guard (0..<41).contains(i),(0..<41).contains(j)else{throw CityStreamingError.invalidCoordinate}
        return heights[j*41+i].bitPattern
    }
    func edges()->[CityRoadCentreline]{
        let col=id%18,row=id/18,(x,z)=CityTileGrid.origin(id)
        // Edge coordinates in this tile's nearest image. The key is the
        // same for its periodic neighbour; compare wrapped endpoints.
        return [
          .init(key:"ns:\(col):\(row)",x0:x,z0:z,x1:x,z1:z+120,heightWords:(0..<41).map{heights[$0*41].bitPattern}),
          .init(key:"ns:\((col+1)%18):\(row)",x0:x+120,z0:z,x1:x+120,z1:z+120,heightWords:(0..<41).map{heights[$0*41+40].bitPattern}),
          .init(key:"ew:\(row):\(col)",x0:x,z0:z,x1:x+120,z1:z,heightWords:(0..<41).map{heights[$0].bitPattern}),
          .init(key:"ew:\((row+1)%18):\(col)",x0:x,z0:z+120,x1:x+120,z1:z+120,heightWords:(0..<41).map{heights[40*41+$0].bitPattern})]
    }
    fileprivate func baseHeight(_ p:(x:Double,z:Double,id:Int))throws->Double{
        // Same global lattice phase and triangle expression as v1 and the
        // original atlas. Never bilinear, clamped or tile-local rephased.
        let u=(p.x+1080)/3,v=(p.z+1080)/3,I=Int(floor(u)),J=Int(floor(v))
        let i=I-(id%18)*40,j=J-(id/18)*40,a=u-Double(I),b=v-Double(J)
        guard p.id==id,(0..<40).contains(i),(0..<40).contains(j)else{throw CityStreamingError.invalidCoordinate}
        let k=j*41+i,h00=Double(heights[k]),h10=Double(heights[k+1]),h01=Double(heights[k+41]),h11=Double(heights[k+42])
        let edge=a*h10+b*h01
        if a+b<=1{return edge+h00*(1-a-b)}
        return (1-b)*h10+(1-a)*h01+(a+b-1)*h11
    }
    fileprivate func walls(_ p:(x:Double,z:Double,id:Int))throws->[Int]{
        guard p.id==id else{throw CityStreamingError.invalidCoordinate}
        let i=Int(floor((p.x+1080)/7.5))&15,j=Int(floor((p.z+1080)/7.5))&15
        return metadata.wallRows[j]&(UInt16(1)<<i) != 0 ? metadata.staticNearby:[]
    }
    fileprivate func streets(_ p:(x:Double,z:Double,id:Int))throws->[Int]{
        let i=Int(floor((p.x+1080)/20))-(id%18)*6,j=Int(floor((p.z+1080)/20))-(id/18)*6
        guard p.id==id,(0..<6).contains(i),(0..<6).contains(j)else{throw CityStreamingError.invalidCoordinate}
        return metadata.contactBins[j*6+i]
    }
}

/// The exact data-only source pack identity is fixed in code, not supplied
/// by a file. Parse bounded structural data first, then verify the exact
/// original bytes (Node generator + independent native SHA-256). This
/// allows malformed structural fixtures to prove specific rejection before
/// the final source lock. No unsealed-data activation path.
final class CityStreamingArchive {
    static let maxPayloadBytes=512*1024
    private struct RawWire:Decodable{let id:Int,raw:String,queryRange:Double?}
    private struct TileWire:Decodable{
        let id,x,z,region:Int,district:String,seed:Double,heights:String,staticOwned,staticNearby:[Int],wallRows:[UInt16],streetOwned:[Int],contactBins:[[Int]],pool:Int?,floorRamps:[Int],extras:String
    }
    private struct Wire:Decodable{
        let schema,cityVersion:Int,pack:CityStreamingPack,sourceRevision,sourceTree:String,world,block,cell:Double
        let xAxis,yAxis,zAxis,units,heading:String,totalChunks,totalStatic,totalStreet:Int
        let tiles:[TileWire],staticRecords,streetRecords,poolRecords,rampRecords:[RawWire]
    }
    private struct StaticFields:Decodable{
        let serial,area:Int,kind:String,x,y,z,w,d,h,top:Double
    }
    private struct StreetFields:Decodable{
        let id:Int,kind:String,x,y,z,w,d,h,mass,sn,cs:Double,sound:String
    }
    private struct PoolFields:Decodable{let x,y,z,r:Double}
    private struct RampFields:Decodable{let name:String,x,z,w,d,h,base:Double,dir:Double?}
    let pack:CityStreamingPack,inputBytes:Int,sha256:String
    private let tiles:[Int:StreamingSealedTile],statics,streets,pools,ramps:[Int:CityStreamingRecord]
    var tileIDs:[Int]{tiles.keys.sorted()}
    var sealedHeightBytes:Int{tiles.count*CityTileGrid.tileBytes}
    var staticCount:Int{statics.count};var streetCount:Int{streets.count}
    func staticRecord(_ id:Int)->CityStreamingRecord?{statics[id]}
    func streetRecord(_ id:Int)->CityStreamingRecord?{streets[id]}
    func poolRecord(_ id:Int)->CityStreamingRecord?{pools[id]}
    func rampRecord(_ id:Int)->CityStreamingRecord?{ramps[id]}
    static func load(from url:URL,pack:CityStreamingPack)throws->CityStreamingArchive{
        let f=try FileHandle(forReadingFrom:url);defer{try? f.close()};var data=Data()
        while data.count<=maxPayloadBytes{
            let count=min(32768,maxPayloadBytes+1-data.count)
            guard let next=try f.read(upToCount:count),!next.isEmpty else{break};data.append(next)
        }
        guard data.count<=maxPayloadBytes else{throw CityStreamingError.invalidPayload}
        return try CityStreamingArchive(data:data,pack:pack)
    }
    private static func range(_ x:Double,_ r:ClosedRange<Double>)->Bool{x.isFinite&&r.contains(x)}
    private static func raw(_ s:String,max:Int)throws->Data{
        guard let data=Data(base64Encoded:s),!data.isEmpty,data.count<=max,data.base64EncodedString()==s else{throw CityStreamingError.invalidPayload};return data
    }
    private static func decode<T:Decodable>(_ type:T.Type,_ raw:Data)throws->T{
        do{return try JSONDecoder().decode(type,from:raw)}catch{throw CityStreamingError.invalidPayload}
    }
    private static func actualRegion(_ x:Double,_ z:Double)->Int{
        func band(_ v:Double)->Int{max(-1,min(1,Int(floor(CityTileGrid.wrap(v)/480+0.5))))};return band(x)+3*band(z)+4
    }
    init(data:Data,pack expected:CityStreamingPack)throws{
        guard !data.isEmpty,data.count<=Self.maxPayloadBytes else{throw CityStreamingError.invalidPayload}
        let wire=try Self.decode(Wire.self,data)
        guard wire.schema==2,wire.pack==expected,wire.cityVersion==4,wire.sourceRevision==CityTileGrid.sourceRevision,wire.sourceTree==CityTileGrid.sourceTree,
              wire.world==2160,wire.block==120,wire.cell==3,wire.xAxis=="east",wire.yAxis=="up",wire.zAxis=="south",wire.units=="metres",wire.heading=="clockwiseFromNorth",
              wire.totalChunks==324,wire.totalStatic==1369,wire.totalStreet==11310 else{throw CityStreamingError.unsupportedSource}
        guard wire.tiles.map(\.id)==expected.tileIDs,wire.staticRecords.count==expected.staticCount,wire.streetRecords.count==expected.streetCount,
              CityTileGrid.exactOrder(wire.staticRecords.map(\.id),limit:1369,maxCount:expected.staticCount),
              CityTileGrid.exactOrder(wire.streetRecords.map(\.id),limit:11310,maxCount:expected.streetCount),wire.poolRecords.map(\.id)==expected.poolIDs,wire.rampRecords.map(\.id)==expected.rampIDs else{throw CityStreamingError.invalidIdentity}
        var stat=[Int:CityStreamingRecord](),street=[Int:CityStreamingRecord](),pool=[Int:CityStreamingRecord](),ramp=[Int:CityStreamingRecord]()
        var sf=[StaticFields](),rf=[StreetFields](),pf=[Int:PoolFields](),af=[Int:RampFields]()
        let f=Self.range,staticKinds:Set<String>=["house","portal","sceneProp","tower","canopy","marble"],streetKinds:Set<String>=["bench","bin","board","bollard","cone","crates","fountain","hedge","kiosk","lamp","palm","phone","post","pot","railing","shelter","signal","table","timber","urn"]
        for item in wire.staticRecords{
            let raw=try Self.raw(item.raw,max:4096),o=try Self.decode(StaticFields.self,raw)
            guard item.queryRange==nil,o.serial==item.id,staticKinds.contains(o.kind),f(o.x,-1080...1079.999999999),f(o.z,-1080...1079.999999999),
                  f(o.y,-100...200),f(o.w,0.001...160),f(o.d,0.001...160),f(o.h,0.001...200),f(o.top,-100...400),o.top==o.y+o.h,
                  o.area==Self.actualRegion(o.x,o.z)else{throw CityStreamingError.invalidGeometry}
            stat[item.id] = .init(id:item.id,raw:raw,queryRange:nil);sf.append(o)
        }
        for item in wire.streetRecords{
            let raw=try Self.raw(item.raw,max:4096),o=try Self.decode(StreetFields.self,raw)
            let range=o.kind=="railing"||o.kind=="timber" ? 5.31:5.0
            guard item.queryRange==range,o.id==item.id,streetKinds.contains(o.kind),f(o.x,-1080...1079.999999999),f(o.z,-1080...1079.999999999),f(o.y,-100...200),
                  f(o.w,0.001...20),f(o.d,0.001...20),f(o.h,0.001...50),f(o.mass,0.001...2000),f(o.sn,-1...1),f(o.cs,-1...1),abs(o.sn*o.sn+o.cs*o.cs-1)<1e-12,
                  ["glass","stone","wood","tin"].contains(o.sound)else{throw CityStreamingError.invalidGeometry}
            street[item.id] = .init(id:item.id,raw:raw,queryRange:range);rf.append(o)
        }
        for item in wire.poolRecords{
            let raw=try Self.raw(item.raw,max:4096),o=try Self.decode(PoolFields.self,raw)
            guard item.queryRange==nil,f(o.x,-1080...1079.999999999),f(o.z,-1080...1079.999999999),f(o.y,-100...200),f(o.r,0.001...120)else{throw CityStreamingError.invalidGeometry}
            pool[item.id] = .init(id:item.id,raw:raw,queryRange:nil);pf[item.id]=o
        }
        for item in wire.rampRecords{
            let raw=try Self.raw(item.raw,max:4096),o=try Self.decode(RampFields.self,raw)
            guard item.queryRange==nil,!o.name.isEmpty,f(o.x,-1080...1079.999999999),f(o.z,-1080...1079.999999999),f(o.w,0.001...160),f(o.d,0.001...160),
                  f(o.h,0.001...200),f(o.base,-100...200),o.dir.map({$0==1||$0 == -1}) ?? true else{throw CityStreamingError.invalidGeometry}
            ramp[item.id] = .init(id:item.id,raw:raw,queryRange:nil);af[item.id]=o
        }
        var sealed=[Int:StreamingSealedTile](),rs=Set<Int>(),rt=Set<Int>(),rp=Set<Int>(),ra=Set<Int>()
        for t in wire.tiles{
            let (x,z)=CityTileGrid.origin(t.id),cx=x+60,cz=z+60
            let seed=max(abs(cx),abs(cz))<720 ? (cx+660)/120+12*(cz+660)/120:Double(144+t.id)
            guard Double(t.x)==x,Double(t.z)==z,t.region==Self.actualRegion(cx,cz),t.district==expected.district(t.id),t.seed==seed else{throw CityStreamingError.invalidGeometry}
            let raw=try Self.raw(t.heights,max:CityTileGrid.tileBytes),extras=try Self.raw(t.extras,max:4096)
            guard raw.count==CityTileGrid.tileBytes else{throw CityStreamingError.invalidGeometry}
            guard let object=try? JSONSerialization.jsonObject(with:extras),let fields=object as? [String:Any],fields.keys.allSatisfy({["walk","twilightMarket"].contains($0)})else{throw CityStreamingError.invalidGeometry}
            if let walk=fields["walk"]{guard let n=walk as? NSNumber,f(n.doubleValue,0...1)else{throw CityStreamingError.invalidGeometry}}
            if let market=fields["twilightMarket"]{guard t.id==171,market is [String:Any] else{throw CityStreamingError.invalidGeometry}}
            let metadata=CityStreamingMetadata(id:t.id,region:t.region,district:t.district,seed:t.seed,staticOwned:t.staticOwned,staticNearby:t.staticNearby,wallRows:t.wallRows,streetOwned:t.streetOwned,contactBins:t.contactBins,pool:t.pool,floorRamps:t.floorRamps,extras:extras)
            let s=StreamingSealedTile(metadata:metadata,raw:raw)
            for i in 0..<1681{let h=Float(bitPattern:s.word(i));guard h.isFinite,(-100...200).contains(h)else{throw CityStreamingError.invalidGeometry}}
            let owned=try sf.filter{try CityTileGrid.owner($0.x,$0.z)==t.id}.map(\.serial)
            let nearby=sf.filter{let stem=$0.kind=="canopy" ? 4.6:0.0;return abs(CityTileGrid.wrap($0.x-cx))<max($0.w*0.5,stem)+65 && abs(CityTileGrid.wrap($0.z-cz))<max($0.d*0.5,stem)+65}
            let ownSites=try rf.filter{try CityTileGrid.owner($0.x,$0.z)==t.id}.map(\.id)
            guard t.staticOwned==owned,t.staticNearby==nearby.map(\.serial),t.wallRows==Self.wallMask(nearby,cx,cz),t.streetOwned==ownSites,t.contactBins==Self.streetBins(rf,t.id)else{throw CityStreamingError.invalidMembership}
            rs.formUnion(t.staticOwned);rs.formUnion(t.staticNearby);rt.formUnion(t.streetOwned);for bin in t.contactBins{rt.formUnion(bin)}
            let ownPools=try expected.poolIDs.filter{id in let o=pf[id]!;return try CityTileGrid.owner(o.x,o.z)==t.id}
            guard ownPools.count<=1,t.pool==ownPools.first else{throw CityStreamingError.invalidMembership}
            if let id=t.pool{rp.insert(id)}
            let nearRamps=expected.rampIDs.filter{id in let r=af[id]!,center=r.z+(r.dir ?? 1)*r.d*0.5
                return abs(CityTileGrid.wrap(r.x-cx))<=(r.w+120)*0.5+0.01 && abs(CityTileGrid.wrap(center-cz))<=(r.d+120)*0.5+0.01}
            guard t.floorRamps==nearRamps else{throw CityStreamingError.invalidMembership};ra.formUnion(t.floorRamps)
            sealed[t.id]=s
        }
        guard rs==Set(stat.keys),rt==Set(street.keys),rp==Set(pool.keys),ra==Set(ramp.keys)else{throw CityStreamingError.invalidMembership}
        for id in expected.tileIDs{
            let a=sealed[id]!,col=id%18,row=id/18,east=row*18+(col+1)%18,south=((row+1)%18)*18+col
            if let b=sealed[east]{for j in 0..<41{guard a.word(j*41+40)==b.word(j*41)else{throw CityStreamingError.invalidSeam}}}
            if let b=sealed[south]{for i in 0..<41{guard a.word(40*41+i)==b.word(i)else{throw CityStreamingError.invalidSeam}}}
        }
        let digest=CityStreamingDigest.hex(data)
        guard data.count==expected.bytes,digest==expected.sha256 else{throw CityStreamingError.invalidSourceBytes}
        pack=expected;inputBytes=data.count;sha256=digest;tiles=sealed;statics=stat;streets=street;pools=pool;ramps=ramp
    }
    private static func wallMask(_ items:[StaticFields],_ cx:Double,_ cz:Double)->[UInt16]{
        var rows=[UInt16](repeating:0,count:16)
        for b in items{
            let x=CityTileGrid.wrap(b.x-cx)+60,z=CityTileGrid.wrap(b.z-cz)+60,stem=b.kind=="canopy" ? 4.6:0,trim=b.kind=="tower" ? 0.21:0
            let w=CityTileGrid.wallHull+max(stem,b.w*0.5+trim),d=CityTileGrid.wallHull+max(stem,b.d*0.5+trim)
            let i0=max(0,Int(floor((x-w)/7.5))),i1=min(15,Int(floor((x+w)/7.5))),j0=max(0,Int(floor((z-d)/7.5))),j1=min(15,Int(floor((z+d)/7.5)))
            if i0>i1||j0>j1{continue};let mask=(UInt16.max<<i0)&(UInt16.max>>(15-i1));for j in j0...j1{rows[j] |= mask}
        };return rows
    }
    private static func streetBins(_ items:[StreetFields],_ id:Int)->[[Int]]{
        var rows=[[Int]](repeating:[],count:36)
        for o in items{let r=o.kind=="railing"||o.kind=="timber" ? 5.31:5.0
            for dx in [-r,r]{for dz in [-r,r]{let i=Int(floor((CityTileGrid.wrap(o.x+dx)+1080)/20))-(id%18)*6,j=Int(floor((CityTileGrid.wrap(o.z+dz)+1080)/20))-(id/18)*6
                if (0..<6).contains(i),(0..<6).contains(j),rows[j*6+i].last != o.id{rows[j*6+i].append(o.id)}}}
        };return rows
    }
    fileprivate func activate(_ id:Int)throws->CityStreamingTile{guard let t=tiles[id]else{throw CityStreamingError.unavailableTile};return t.activate()}
}

/// Test-data authority only. Distinct from the current CityTileLease; no
/// conversion into CityVehicleSession or runtime physics owner exists.
struct CityStreamingLease:Equatable{fileprivate let token:UUID}
struct CityStreamingWindow {
    fileprivate let lease:CityStreamingLease
    let revision:UInt64
    fileprivate let tiles:[Int:CityStreamingTile]
    var tileIDs:[Int]{tiles.keys.sorted()}
    var residentHeightBytes:Int{tiles.count*CityTileGrid.tileBytes}
    func tile(_ id:Int)throws->CityStreamingTile{guard let t=tiles[id]else{throw CityStreamingError.unavailableTile};return t}
    private func local(_ x:Double,_ z:Double)throws->(CityStreamingTile,(x:Double,z:Double,id:Int)){
        let p=try CityTileGrid.canonical(x,z);return (try tile(p.id),p)
    }
    func baseHeight(x:Double,z:Double)throws->Double{let (t,p)=try local(x,z);return try t.baseHeight(p)}
    func baseGradient(x:Double,z:Double)throws->(gx:Double,gz:Double){_=try local(x,z);return try (0.5*(baseHeight(x:x+1,z:z)-baseHeight(x:x-1,z:z)),0.5*(baseHeight(x:x,z:z+1)-baseHeight(x:x,z:z-1)))}
    func streetDistance(x:Double,z:Double)throws->Double{
        let (_,p)=try local(x,z)
        // Only these actual source grid-street packs. Hairpin data is
        // deliberately not approximated by a straight road.
        guard abs(CityTileGrid.wrap(p.x+480))>=180 else{throw CityStreamingError.invalidCoordinate}
        return min(abs(x-120*floor(x/120+0.5)),abs(z-120*floor(z/120+0.5)))
    }
    func nearbyStaticIDs(x:Double,z:Double)throws->[Int]{let (t,_)=try local(x,z);return t.metadata.staticNearby}
    func wallCandidateIDs(x:Double,z:Double)throws->[Int]{let (t,p)=try local(x,z);return try t.walls(p)}
    func streetCandidateIDs(x:Double,z:Double)throws->[Int]{let (t,p)=try local(x,z);return try t.streets(p)}
}
/// Data-only required window for genuine source centre/gradient and a
/// pair of 9m travel-direction samples. No motion integration or auto
/// drive. All required physical owners must be in the explicit pack.
enum CityStreamingAdmission {
    static func required(pack:CityStreamingPack,x:Double,z:Double,dx:Double,dz:Double)throws->[Int]{
        guard [0,-1,1].contains(dx),[0,-1,1].contains(dz),abs(dx)+abs(dz)==1 else{throw CityStreamingError.invalidCoordinate}
        let points=[(x,z),(x-1,z-1),(x-1,z+1),(x+1,z-1),(x+1,z+1),(x-1,z),(x+1,z),(x,z-1),(x,z+1),(x+9*dx,z+9*dz),(x-9*dx,z-9*dz)]
        let ids=try Set(points.map{try CityTileGrid.owner($0.0,$0.1)}).sorted()
        guard ids.count<=4,ids.allSatisfy({pack.tileIDs.contains($0)})else{throw CityStreamingError.unavailableTile};return ids
    }
}
/// Bounded, synchronous test cache, the same old/new window discipline as
/// v1. A previously captured immutable window is not the current lease.
@MainActor
final class CityStreamingCache {
    struct Metrics:Equatable{fileprivate(set) var decoded=0,reused=0,retired=0,peakTransientHeightBytes=0}
    private let archive:CityStreamingArchive
    let capacity:Int
    private var lease:CityStreamingLease?,current:CityStreamingWindow?
    private(set) var metrics=Metrics()
    var residentHeightBytes:Int{current?.residentHeightBytes ?? 0}
    init(archive:CityStreamingArchive,capacity:Int=4)throws{guard (1...4).contains(capacity)else{throw CityStreamingError.invalidWindow};self.archive=archive;self.capacity=capacity}
    @discardableResult func begin()->CityStreamingLease{let token=CityStreamingLease(token:UUID());lease=token;current=nil;metrics=Metrics();return token}
    func accepts(_ w:CityStreamingWindow)->Bool{lease==w.lease&&current?.revision==w.revision}
    func window(lease token:CityStreamingLease)->CityStreamingWindow?{lease==token ? current:nil}
    @discardableResult func admit(_ requested:[Int],lease token:CityStreamingLease)throws->CityStreamingWindow?{
        guard lease==token else{return nil}
        guard !requested.isEmpty,requested.count<=capacity,Set(requested).count==requested.count,requested.allSatisfy({archive.pack.tileIDs.contains($0)})else{throw CityStreamingError.invalidWindow}
        let ids=requested.sorted();if let current,current.tileIDs==ids{return current}
        let revision=current?.revision ?? 0
        guard revision<UInt64.max,metrics.decoded<Int.max-4,metrics.reused<Int.max-4,metrics.retired<Int.max-4 else{throw CityStreamingError.exhaustedRevision}
        let old=current?.tiles ?? [:];var next=[Int:CityStreamingTile](),decoded=0,reused=0
        next.reserveCapacity(ids.count)
        for id in ids{if let t=old[id]{next[id]=t;reused+=1}else{next[id]=try archive.activate(id);decoded+=1}}
        metrics.peakTransientHeightBytes=max(metrics.peakTransientHeightBytes,(old.count+decoded)*CityTileGrid.tileBytes)
        metrics.decoded+=decoded;metrics.reused+=reused;metrics.retired+=old.count-reused
        let result=CityStreamingWindow(lease:token,revision:revision+1,tiles:next);current=result;return result
    }
    @discardableResult func retire(_ token:CityStreamingLease)->Bool{
        guard lease==token else{return false}
        let (n,overflow)=metrics.retired.addingReportingOverflow(current?.tiles.count ?? 0);metrics.retired=overflow ? Int.max:n
        lease=nil;current=nil;return true
    }
}
