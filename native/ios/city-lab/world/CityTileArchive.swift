import Foundation

/// Deliberately isolated host candidate, not linked to the active app.
/// City v4 canonical torus, metres, +X east, +Y up, +Z south.
/// Legacy Helios Plaza street apron and explicitly source-locked western
/// expansion. Elevation is base terrain, NOT floorAt's pool/deck/ridge solver.
enum CityTileError: Error, Equatable {
    case unsupportedSource, invalidPayload, invalidIdentity, invalidGeometry
    case invalidMembership, invalidSeam, invalidCoordinate, unavailableTile
    case invalidWindow, exhaustedRevision
}

enum CityTileGrid {
    static let sourceRevision = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree = "b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let scopeIDs = [170,171,188,189]
    static let qualifiedWestIDs = [169,170,171,187,188,189]
    static let world = 2160.0, half = 1080.0, block = 120.0, cell = 3.0
    static let columns = 18, side = 41, tileBytes = 41 * 41 * 4
    static let maxCoordinate = 10_000_000.0

    static func wrap(_ x: Double) -> Double { x - world * floor((x + half) / world) }
    static func canonical(_ x: Double, _ z: Double) throws -> (x:Double,z:Double,id:Int) {
        guard x.isFinite,z.isFinite,abs(x)<=maxCoordinate,abs(z)<=maxCoordinate else {
            throw CityTileError.invalidCoordinate
        }
        let a=wrap(x),b=wrap(z)
        let i=Int(floor((a+half)/block)),j=Int(floor((b+half)/block))
        guard (0..<columns).contains(i),(0..<columns).contains(j) else {throw CityTileError.invalidCoordinate}
        return (a,b,i+j*columns)
    }
    static func origin(_ id:Int) -> (Double,Double) {
        (Double(id%columns)*block-half, Double(id/columns)*block-half)
    }
    static func owner(_ x:Double,_ z:Double) throws -> Int { try canonical(x,z).id }
    /// In these four exact tiles the atlas hairpin conditional is inactive.
    /// The physical street-distance grid is not a shader road material.
    static func streetDistance(_ x:Double,_ z:Double) throws -> Double {
        let p=try canonical(x,z)
        guard scopeIDs.contains(p.id) else {throw CityTileError.unavailableTile}
        return try admittedStreetDistance(x,z,canonicalX:p.x)
    }
    /// Both sealed physical scopes have the same source street grid; the
    /// separately authenticated window must prove ownership first.
    fileprivate static func admittedStreetDistance(_ x:Double,_ z:Double,canonicalX:Double)throws->Double{
        guard abs(wrap(canonicalX+480))>=180 else{throw CityTileError.unavailableTile}
        return min(abs(x-block*floor(x/block+0.5)),abs(z-block*floor(z/block+0.5)))
    }
    static func finite(_ x:Double,_ limit:ClosedRange<Double>) -> Bool { x.isFinite && limit.contains(x) }
    static func exactOrder(_ values:[Int],limit:Int,maxCount:Int) -> Bool {
        guard values.count<=maxCount else{return false}
        var last = -1
        for v in values {
            if v<=last || v>=limit {return false};last=v
        }
        return true
    }
    /// The original static wall negative broad phase uses these actual
    /// stock body envelopes. Scoped kinds are tower/sceneProp/portal;
    /// rock/canopy/stem bounds need a different, explicit qualification.
    static let wallHull:Double = {
        let r:Double=0.135
        let shapes:[(Double,Double)]=[(2.38,1.14),(1.21,0.44),(2.67,0.95),(2.65,1.76)]
        var hull=0.0
        for (length,width) in shapes {hull=max(hull,hypot(length-r,width-r))}
        return r+hull+1e-6
    }()
}

/// Physical static serial and body bounds are from blocks.js; width/depth
/// are FULL extents. A mouth rail's enclosing AABB is only broad phase:
/// its retained local frame needs the original mouth height narrow solver.
struct CityStaticCollider: Decodable, Equatable {
    struct MouthRail: Decodable, Equatable {
        struct Gate: Decodable, Equatable {
            let index:Int,id:String,pose,layout:Int
            let x,z,dir,roadWidth:Double
        }
        let gate:Gate
        let side,from,to,c,s,hw,hd:Double
    }
    let serial:Int,kind:String
    let x,y,z,w,d,h,top:Double
    let area:Int
    let extensionMouth,heliosPost,marketCounter:Bool?
    let meetGate:String?
    let rail:MouthRail?
    var requiresMouthSolver:Bool { rail != nil }
    fileprivate func validate() throws {
        let f=CityTileGrid.finite
        guard ["tower","sceneProp","portal"].contains(kind),area==4,
              f(x,-1080...1079.999999999),f(z,-1080...1079.999999999),
              f(y,-100...200),f(w,0.001...160),f(d,0.001...160),f(h,0.001...200),
              f(top,-100...400),top==y+h,
              extensionMouth==nil || extensionMouth==true,
              heliosPost==nil || heliosPost==true,marketCounter==nil || marketCounter==true,
              meetGate==nil || meetGate=="solar-court" else {throw CityTileError.invalidGeometry}
        if let r=rail {
            guard kind=="portal",extensionMouth==true,r.gate.index==14,r.gate.id=="ridge14",
                  r.gate.pose==16,r.gate.layout==2,r.gate.x==60,r.gate.z==225,r.gate.dir == -1,
                  r.gate.roadWidth==8.6,(r.side == -1 || r.side==1),
                  f(r.from,0...18),f(r.to,0...18),r.from<r.to,
                  f(r.c,0...1),f(r.s,-1...1),abs(r.c*r.c+r.s*r.s-1)<1e-12,
                  f(r.hw,0.001...1),f(r.hd,0.001...20) else {throw CityTileError.invalidGeometry}
        }
    }
}

/// Separate breakable-street identity from street-plan.js (NOT a static
/// serial or renderer asset ID). w,d are source HALF extents. Contact bin
/// membership is broad phase only; no impulse/break lifecycle is ported.
struct CityStreetCollider: Decodable, Equatable {
    let id:Int,kind:String
    let x,y,z,w,d,h,mass,sn,cs,queryRange:Double
    let yaw,radius,gx,gz:Double?
    let sound:String
    let zone:Int?
    let seed,delay:Double?
    let across:Bool?
    fileprivate func validate() throws {
        let f=CityTileGrid.finite
        let kinds=["board","pot","palm","bollard","lamp","railing","bin","bench","signal","phone",
                   "hedge","kiosk","post","table","fountain","shelter"]
        guard kinds.contains(kind),f(x,-1080...1079.999999999),f(z,-1080...1079.999999999),f(y,-100...200),
              f(w,0.001...20),f(d,0.001...20),f(h,0.001...50),f(mass,0.001...2000),
              f(sn,-1...1),f(cs,-1...1),abs(sn*sn+cs*cs-1)<1e-12,
              queryRange==(kind=="railing" ? 5.31:5),
              ["glass","stone","wood","tin"].contains(sound) else {throw CityTileError.invalidGeometry}
        if let yaw, !f(yaw,-20...20) {throw CityTileError.invalidGeometry}
        if let radius, !f(radius,0.001...20) {throw CityTileError.invalidGeometry}
        for v in [gx,gz] {if let v,!f(v,-20...20){throw CityTileError.invalidGeometry}}
        if let zone, !(0...8).contains(zone) {throw CityTileError.invalidGeometry}
        for v in [seed,delay] {if let v,!v.isFinite {throw CityTileError.invalidGeometry}}
    }
}

/// Explicit nonterrain floor hint from helios-pools.js. No approximated
/// base-terrain collision is permitted to masquerade as poolFloor.
struct CityPoolFeature: Decodable, Equatable {
    let index:Int
    let x,y,z,r:Double
}

struct CityOrbitalSpawn: Decodable, Equatable {
    let id:String
    let x,z,heading:Double
}

private struct EncodedCityTile: Decodable {
    let id,x,z,region:Int
    let seed:Double
    let heights:String
    let staticOwned,staticNearby:[Int]
    let wallRows:[UInt16]
    let streetOwned:[Int],contactBins:[[Int]]
    let pool:CityPoolFeature?
    let floorRamps:[Int]
}

/// Raw validated immutable tile. No decoded height array retained until
/// streaming admission; seam witnesses are checked in the exact Float32
/// words on the shared lattice, never by approximate interpolation.
private struct SealedCityTile {
    let id:Int,raw:Data
    let staticOwned,staticNearby:[Int]
    let wallRows:[UInt16]
    let streetOwned:[Int],contactBins:[[Int]]
    let pool:CityPoolFeature?
    let floorRamps:[Int]
    func word(_ i:Int)->UInt32 {
        raw.withUnsafeBytes {UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:i*4,as:UInt32.self))}
    }
    func activate()->CityTileSnapshot {
        let heights:[Float]=raw.withUnsafeBytes {bytes in
            (0..<(CityTileGrid.side*CityTileGrid.side)).map{
                Float(bitPattern:UInt32(littleEndian:bytes.loadUnaligned(fromByteOffset:$0*4,as:UInt32.self)))
            }
        }
        return .init(id:id,heights:heights,staticOwned:staticOwned,staticNearby:staticNearby,
                     wallRows:wallRows,streetOwned:streetOwned,contactBins:contactBins,pool:pool,floorRamps:floorRamps)
    }
}

/// Canonical *derived* centreline identity from atlas.street (not an
/// authored mesh or a new turn/route ID). Four source grid edges per tile;
/// adjacent owners refer to the same edge and exact 41 height words.
struct CityRoadCentreline: Equatable {
    let key:String,x0,z0,x1,z1:Double
    let heightWords:[UInt32]
}

struct CityTileSnapshot {
    let id:Int
    private let heights:[Float]
    let staticOwned,staticNearby:[Int]
    let wallRows:[UInt16]
    let streetOwned:[Int],contactBins:[[Int]]
    let pool:CityPoolFeature?,floorRamps:[Int]
    fileprivate init(id:Int,heights:[Float],staticOwned:[Int],staticNearby:[Int],wallRows:[UInt16],
                     streetOwned:[Int],contactBins:[[Int]],pool:CityPoolFeature?,floorRamps:[Int]) {
        self.id=id;self.heights=heights;self.staticOwned=staticOwned;self.staticNearby=staticNearby
        self.wallRows=wallRows;self.streetOwned=streetOwned;self.contactBins=contactBins;self.pool=pool;self.floorRamps=floorRamps
    }
    static let residentHeightBytes=CityTileGrid.tileBytes
    var heightCount:Int {heights.count}
    func heightWord(i:Int,j:Int)throws->UInt32 {
        guard (0..<41).contains(i),(0..<41).contains(j)else{throw CityTileError.invalidCoordinate}
        return heights[j*41+i].bitPattern
    }
    func roadCentrelines()->[CityRoadCentreline] {
        let col=id%18,row=id/18,(x,z)=CityTileGrid.origin(id)
        // Canonical axes go east and south. No paved width, visual style
        // or ownership of neighbouring mesh data is inferred.
        return [
            .init(key:"ns:\(col):\(row)",x0:x,z0:z,x1:x,z1:z+120,
                  heightWords:(0..<41).map{heights[$0*41].bitPattern}),
            .init(key:"ns:\((col+1)%18):\(row)",x0:x+120,z0:z,x1:x+120,z1:z+120,
                  heightWords:(0..<41).map{heights[$0*41+40].bitPattern}),
            .init(key:"ew:\(row):\(col)",x0:x,z0:z,x1:x+120,z1:z,
                  heightWords:(0..<41).map{heights[$0].bitPattern}),
            .init(key:"ew:\((row+1)%18):\(col)",x0:x,z0:z+120,x1:x+120,z1:z+120,
                  heightWords:(0..<41).map{heights[40*41+$0].bitPattern})
        ]
    }
    fileprivate func baseHeight(_ p:(x:Double,z:Double,id:Int)) throws -> Double {
        // Preserve the actual atlas elevation arithmetic/triangle diagonal,
        // including GLOBAL lattice phase. Don't bilinearly interpolate.
        let u=(p.x+CityTileGrid.half)/3,v=(p.z+CityTileGrid.half)/3
        let I=Int(floor(u)),J=Int(floor(v))
        let i=I-(id%18)*40,j=J-(id/18)*40,a=u-Double(I),b=v-Double(J)
        guard p.id==id,(0..<40).contains(i),(0..<40).contains(j)else{throw CityTileError.invalidCoordinate}
        let k=j*41+i
        let h00=Double(heights[k]),h10=Double(heights[k+1]),h01=Double(heights[k+41]),h11=Double(heights[k+42])
        let edge=a*h10+b*h01
        if a+b<=1 {return edge+h00*(1-a-b)}
        return (1-b)*h10+(1-a)*h01+(a+b-1)*h11
    }
    fileprivate func staticWalls(_ p:(x:Double,z:Double,id:Int)) throws -> [Int] {
        let i=Int(floor((p.x+1080)/7.5))&15,j=Int(floor((p.z+1080)/7.5))&15
        guard p.id==id else{throw CityTileError.invalidCoordinate}
        return wallRows[j]&(UInt16(1)<<i) != 0 ? staticNearby:[]
    }
    fileprivate func streets(_ p:(x:Double,z:Double,id:Int)) throws -> [Int] {
        let i=Int(floor((p.x+1080)/20))-(id%18)*6,j=Int(floor((p.z+1080)/20))-(id/18)*6
        guard p.id==id,(0..<6).contains(i),(0..<6).contains(j)else{throw CityTileError.invalidCoordinate}
        return contactBins[j*6+i]
    }
}

/// Historical schema1 remains the default. Schema2 is independently
/// source-locked at runtime and explicitly scoped to the six real western
/// tiles; no caller-provided digest or auto-detection is accepted.
enum CityPhysicalArchiveScope:Equatable {
    case legacyFour,qualifiedWest
    fileprivate var ids:[Int]{self == .legacyFour ? CityTileGrid.scopeIDs:CityTileGrid.qualifiedWestIDs}
    fileprivate var schema:Int{self == .legacyFour ? 1:2}
    fileprivate var staticCount:Int{self == .legacyFour ? 38:45}
    fileprivate var streetCount:Int{self == .legacyFour ? 159:236}
}
/// Bounded immutable archive. Legacy identity is checked by its deterministic
/// exporter as before; the opt-in west archive also checks exact locked bytes.
final class CityTileArchive {
    static let maxPayloadBytes = 256 * 1024
    private struct Wire: Decodable {
        let schema,cityVersion:Int
        let sourceRevision,sourceTree:String
        let world,block,cell:Double
        let xAxis,zAxis,yAxis,units,heading:String
        let spawn:CityOrbitalSpawn
        let totalChunks,totalStatic,totalStreet:Int
        let tiles:[EncodedCityTile],staticRecords:[CityStaticCollider],streetRecords:[CityStreetCollider]
    }
    let spawn:CityOrbitalSpawn
    let inputBytes:Int
    let scope:CityPhysicalArchiveScope
    private let sealed:[Int:SealedCityTile]
    private let staticRecords:[Int:CityStaticCollider]
    private let streetRecords:[Int:CityStreetCollider]
    var tileIDs:[Int]{sealed.keys.sorted()}
    var archiveHeightBytes:Int {sealed.count*CityTileGrid.tileBytes}
    var staticCount:Int {staticRecords.count}
    var streetCount:Int {streetRecords.count}

    static func load(from url:URL,scope:CityPhysicalArchiveScope = .legacyFour)throws->CityTileArchive {
        let handle=try FileHandle(forReadingFrom:url)
        defer {try? handle.close()}
        var bytes=Data()
        while bytes.count<=maxPayloadBytes {
            let count=min(32*1024,maxPayloadBytes+1-bytes.count)
            guard let part=try handle.read(upToCount:count),!part.isEmpty else {break}
            bytes.append(part)
        }
        guard bytes.count<=maxPayloadBytes else{throw CityTileError.invalidPayload}
        return try CityTileArchive(data:bytes,scope:scope)
    }

    init(data:Data,scope:CityPhysicalArchiveScope = .legacyFour)throws {
        guard !data.isEmpty,data.count<=Self.maxPayloadBytes else {throw CityTileError.invalidPayload}
        if scope == .qualifiedWest {
            // Exact source-derived physical projection, not the X18 data-
            // only ring, a caller hash, a remote patch or an arbitrary tile.
            guard data.count==129503,CityArchiveDigest.hex(data)=="f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8" else{throw CityTileError.unsupportedSource}
        }
        let wire:Wire
        do {wire=try JSONDecoder().decode(Wire.self,from:data)}catch{throw CityTileError.invalidPayload}
        guard wire.schema==scope.schema,wire.cityVersion==4,wire.sourceRevision==CityTileGrid.sourceRevision,
              wire.sourceTree==CityTileGrid.sourceTree,wire.world==2160,wire.block==120,wire.cell==3,
              wire.xAxis=="east",wire.yAxis=="up",wire.zAxis=="south",wire.units=="metres",wire.heading=="clockwiseFromNorth",
              wire.totalChunks==324,wire.totalStatic==1369,wire.totalStreet==11310,
              wire.spawn==CityOrbitalSpawn(id:"orbital",x:0,z:127,heading:0) else {throw CityTileError.unsupportedSource}
        guard wire.tiles.map(\.id)==scope.ids,wire.staticRecords.count==scope.staticCount,wire.streetRecords.count==scope.streetCount,
              CityTileGrid.exactOrder(wire.staticRecords.map(\.serial),limit:1369,maxCount:scope.staticCount),
              CityTileGrid.exactOrder(wire.streetRecords.map(\.id),limit:11310,maxCount:scope.streetCount) else {throw CityTileError.invalidIdentity}
        for s in wire.staticRecords{try s.validate()}
        for s in wire.streetRecords{try s.validate()}
        var rawTiles=[Int:SealedCityTile]()
        var referencedStatic=Set<Int>(),referencedStreet=Set<Int>()
        for t in wire.tiles {
            let (x,z)=CityTileGrid.origin(t.id),cx=x+60,cz=z+60
            guard Double(t.x)==x,Double(t.z)==z,t.region==4,t.seed==(cx+660)/120+12*(cz+660)/120,t.floorRamps.isEmpty,
                  let raw=Data(base64Encoded:t.heights),raw.count==CityTileGrid.tileBytes,raw.base64EncodedString()==t.heights else{
                throw CityTileError.invalidGeometry
            }
            let tile=SealedCityTile(id:t.id,raw:raw,staticOwned:t.staticOwned,staticNearby:t.staticNearby,
                wallRows:t.wallRows,streetOwned:t.streetOwned,contactBins:t.contactBins,pool:t.pool,floorRamps:t.floorRamps)
            for i in 0..<1681 {
                let h=Float(bitPattern:tile.word(i))
                guard h.isFinite,(-100...200).contains(h) else{throw CityTileError.invalidGeometry}
            }
            if let pool=t.pool {
                let expected=t.id==170 ? CityPoolFeature(index:0,x:-52,y:0,z:76,r:12) :
                    CityPoolFeature(index:1,x:46,y:0,z:75,r:11)
                guard [170,171].contains(t.id),pool==expected else {throw CityTileError.invalidGeometry}
            } else if [170,171].contains(t.id){throw CityTileError.invalidGeometry}
            let owned=try wire.staticRecords.filter{try CityTileGrid.owner($0.x,$0.z)==t.id}.map(\.serial)
            let nearby=wire.staticRecords.filter{
                abs(CityTileGrid.wrap($0.x-cx))<$0.w*0.5+65 &&
                abs(CityTileGrid.wrap($0.z-cz))<$0.d*0.5+65
            }
            // The western expansion has only ordinary source tower faces
            // and existing known street shapes. No newly admitted deck,
            // pool, raised route or special wall cohort is implied.
            if [169,187].contains(t.id){guard nearby.allSatisfy({$0.kind=="tower" && !$0.requiresMouthSolver})else{throw CityTileError.invalidGeometry}}
            guard t.staticOwned==owned,t.staticNearby==nearby.map(\.serial),t.wallRows==Self.wallMask(nearby,cx,cz),
                  t.contactBins.count==36 else{throw CityTileError.invalidMembership}
            let ownSites=try wire.streetRecords.filter{try CityTileGrid.owner($0.x,$0.z)==t.id}.map(\.id)
            guard t.streetOwned==ownSites,t.contactBins==Self.streetBins(wire.streetRecords,t.id) else{throw CityTileError.invalidMembership}
            referencedStatic.formUnion(t.staticNearby);referencedStreet.formUnion(t.streetOwned)
            for row in t.contactBins{referencedStreet.formUnion(row)}
            rawTiles[t.id]=tile
        }
        guard referencedStatic==Set(wire.staticRecords.map(\.serial)),
              referencedStreet==Set(wire.streetRecords.map(\.id)) else {throw CityTileError.invalidMembership}
        for id in scope.ids {
            let a=rawTiles[id]!
            if let b=rawTiles[id+1] {for j in 0..<41 {
                guard a.word(j*41+40)==b.word(j*41) else{throw CityTileError.invalidSeam}
            }}
            if let b=rawTiles[id+18] {for i in 0..<41 {
                guard a.word(40*41+i)==b.word(i) else{throw CityTileError.invalidSeam}
            }}
        }
        self.scope=scope;spawn=wire.spawn;inputBytes=data.count;sealed=rawTiles
        staticRecords=Dictionary(uniqueKeysWithValues:wire.staticRecords.map{($0.serial,$0)})
        streetRecords=Dictionary(uniqueKeysWithValues:wire.streetRecords.map{($0.id,$0)})
    }
    /// Source markWalls' exact strict/rounded cell bounds for scoped kinds.
    private static func wallMask(_ items:[CityStaticCollider],_ cx:Double,_ cz:Double)->[UInt16] {
        var rows=[UInt16](repeating:0,count:16)
        for b in items{
            let x=CityTileGrid.wrap(b.x-cx)+60,z=CityTileGrid.wrap(b.z-cz)+60
            let trim=b.kind=="tower" ? 0.21:0
            let w=CityTileGrid.wallHull+b.w*0.5+trim,d=CityTileGrid.wallHull+b.d*0.5+trim
            let i0=max(0,Int(floor((x-w)/7.5))),i1=min(15,Int(floor((x+w)/7.5)))
            let j0=max(0,Int(floor((z-d)/7.5))),j1=min(15,Int(floor((z+d)/7.5)))
            if i0>i1 || j0>j1{continue}
            let mask=(UInt16.max<<i0) & (UInt16.max>>(15-i1))
            for j in j0...j1{rows[j] |= mask}
        }
        return rows
    }
    private static func streetBins(_ items:[CityStreetCollider],_ id:Int)->[[Int]] {
        var rows=[[Int]](repeating:[],count:36)
        for o in items{
            let r=o.queryRange
            for dx in [-r,r]{for dz in [-r,r]{
                let i=Int(floor((CityTileGrid.wrap(o.x+dx)+1080)/20))-(id%18)*6
                let j=Int(floor((CityTileGrid.wrap(o.z+dz)+1080)/20))-(id/18)*6
                if (0..<6).contains(i),(0..<6).contains(j),rows[j*6+i].last != o.id{rows[j*6+i].append(o.id)}
            }}
        }
        return rows
    }
    fileprivate func activate(_ id:Int)throws->CityTileSnapshot{
        guard let tile=sealed[id]else{throw CityTileError.unavailableTile}
        return tile.activate()
    }
    func staticCollider(_ serial:Int)->CityStaticCollider?{staticRecords[serial]}
    func streetCollider(_ id:Int)->CityStreetCollider?{streetRecords[id]}
}

/// Process-local owner capability. It cannot be fabricated from a tile ID,
/// a callback timestamp, or an earlier owner's immutable snapshot.
struct CityTileLease: Equatable { fileprivate let token:UUID }
struct CityTileWindow {
    fileprivate let lease:CityTileLease
    let revision:UInt64
    fileprivate let tiles:[Int:CityTileSnapshot]
    var tileIDs:[Int]{tiles.keys.sorted()}
    var residentHeightBytes:Int {tiles.count*CityTileGrid.tileBytes}
    func tile(_ id:Int)throws->CityTileSnapshot {
        guard let t=tiles[id]else{throw CityTileError.unavailableTile}
        return t
    }
    private func local(_ x:Double,_ z:Double)throws->(CityTileSnapshot,(x:Double,z:Double,id:Int)){
        let p=try CityTileGrid.canonical(x,z)
        return (try tile(p.id),p)
    }
    func baseHeight(x:Double,z:Double)throws->Double {
        let (t,p)=try local(x,z);return try t.baseHeight(p)
    }
    func baseGradient(x:Double,z:Double)throws->(gx:Double,gz:Double) {
        // Four independent physical positions must be admitted, even across a
        // cache seam. Never clamp the sample or silently use a stale tile.
        _=try local(x,z)
        return try (0.5*(baseHeight(x:x+1,z:z)-baseHeight(x:x-1,z:z)),
                    0.5*(baseHeight(x:x,z:z+1)-baseHeight(x:x,z:z-1)))
    }
    func streetDistance(x:Double,z:Double)throws->Double {
        let (_,p)=try local(x,z);return try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x)
    }
    func nearbyStaticIDs(x:Double,z:Double)throws->[Int] {let (t,_)=try local(x,z);return t.staticNearby}
    func wallCandidateIDs(x:Double,z:Double)throws->[Int]{let (t,p)=try local(x,z);return try t.staticWalls(p)}
    func streetCandidateIDs(x:Double,z:Double)throws->[Int]{let (t,p)=try local(x,z);return try t.streets(p)}
}

/// Exact bounded resident-set transaction, not a graphics cache. The
/// synchronous main-actor owner validates all requested IDs before admitting
/// any tile. Immutable windows contain no renderer/entity or network owner.
/// External consumers can retain old snapshots (their own memory); only
/// accepts() can validate a snapshot as the current owner revision.
@MainActor
final class CityTileCache {
    struct Metrics:Equatable {
        fileprivate(set) var decoded=0,reused=0,retired=0
        fileprivate(set) var peakTransientHeightBytes=0
    }
    let capacity:Int
    private let archive:CityTileArchive
    private var lease:CityTileLease?
    private var current:CityTileWindow?
    private(set) var metrics=Metrics()
    var residentHeightBytes:Int {current?.residentHeightBytes ?? 0}
    var residentTiles:Int {current?.tiles.count ?? 0}
    init(archive:CityTileArchive,capacity:Int=2)throws {
        guard (1...4).contains(capacity) else{throw CityTileError.invalidWindow}
        self.archive=archive;self.capacity=capacity
    }
    @discardableResult func begin()->CityTileLease {
        // Invalidate all pending completions from a retired/previous owner.
        let l=CityTileLease(token:UUID());lease=l;current=nil;metrics=Metrics()
        return l
    }
    func accepts(_ window:CityTileWindow)->Bool {
        lease==window.lease && current?.revision==window.revision
    }
    func window(for requested:CityTileLease)->CityTileWindow? {
        lease==requested ? current:nil
    }
    /// Returns nil for stale owner without inspecting coordinates/IDs. On a
    /// valid lease refusal leaves the prior immutable window unchanged.
    @discardableResult func admit(_ requested:[Int],lease candidate:CityTileLease)throws->CityTileWindow? {
        guard lease==candidate else{return nil}
        guard !requested.isEmpty,requested.count<=capacity,Set(requested).count==requested.count,
              requested.allSatisfy({archive.scope.ids.contains($0)}) else{throw CityTileError.invalidWindow}
        let ids=requested.sorted()
        if let current,current.tileIDs==ids{return current}
        let revision=current?.revision ?? 0
        guard revision<UInt64.max,metrics.decoded<Int.max-4,metrics.reused<Int.max-4,metrics.retired<Int.max-4 else{
            throw CityTileError.exhaustedRevision
        }
        let old=current?.tiles ?? [:]
        var next=[Int:CityTileSnapshot](),decoded=0,reused=0
        next.reserveCapacity(ids.count)
        for id in ids {
            if let t=old[id]{next[id]=t;reused+=1}
            else{next[id]=try archive.activate(id);decoded+=1}
        }
        // All validation/decodes succeeded. During an atomic transition the
        // cache itself can own old+new only (<=2*capacity height payloads).
        metrics.peakTransientHeightBytes=max(metrics.peakTransientHeightBytes,(old.count+decoded)*CityTileGrid.tileBytes)
        metrics.decoded+=decoded;metrics.reused+=reused;metrics.retired+=old.count-reused
        let now=CityTileWindow(lease:candidate,revision:revision+1,tiles:next)
        current=now
        return now
    }
    @discardableResult func retire(_ candidate:CityTileLease)->Bool {
        guard lease==candidate else{return false}
        let (total,overflow)=metrics.retired.addingReportingOverflow(current?.tiles.count ?? 0)
        metrics.retired=overflow ? Int.max:total
        lease=nil;current=nil
        return true
    }
}

/// Portable content-identity check for fixed source-locked data packs.
/// SHA-256 per FIPS 180-4; no provider dependency, external tools, key,
/// signature or trust in a caller-supplied digest. Test vectors + Node's
/// independent source SHA-256 qualify the bounded reader. Never per tick.
enum CityArchiveDigest {
    private static let k:[UInt32]=[
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]
    @inline(__always) private static func r(_ x:UInt32,_ n:UInt32)->UInt32{(x>>n)|(x<<(32-n))}
    static func hex(_ data:Data)->String {
        var h:[UInt32]=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]
        var w=[UInt32](repeating:0,count:64)
        func block(_ buf:UnsafeRawBufferPointer,_ off:Int){
            for i in 0..<16{w[i]=UInt32(bigEndian:buf.loadUnaligned(fromByteOffset:off+i*4,as:UInt32.self))}
            for i in 16..<64{
                let a=w[i-15],b=w[i-2]
                let s0=r(a,7)^r(a,18)^(a>>3),s1=r(b,17)^r(b,19)^(b>>10)
                w[i]=w[i-16]&+s0&+w[i-7]&+s1
            }
            var a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],v=h[7]
            for i in 0..<64{
                let s1=r(e,6)^r(e,11)^r(e,25),ch=(e&f)^((~e)&g)
                let t1=v&+s1&+ch&+k[i]&+w[i]
                let s0=r(a,2)^r(a,13)^r(a,22),maj=(a&b)^(a&c)^(b&c),t2=s0&+maj
                v=g;g=f;f=e;e=d&+t1;d=c;c=b;b=a;a=t1&+t2
            }
            h[0]&+=a;h[1]&+=b;h[2]&+=c;h[3]&+=d;h[4]&+=e;h[5]&+=f;h[6]&+=g;h[7]&+=v
        }
        // Seal the content without copying the complete bounded archive.
        data.withUnsafeBytes{buf in
            let count=buf.count,full=count & ~63,tail=count-full
            for i in stride(from:0,to:full,by:64){block(buf,i)}
            var padding=[UInt8](repeating:0,count:tail<56 ? 64:128)
            for i in 0..<tail{padding[i]=buf[full+i]}
            padding[tail]=0x80
            let bits=UInt64(count)&*8
            for i in 0..<8{padding[padding.count-1-i]=UInt8(truncatingIfNeeded:bits>>UInt64(i*8))}
            padding.withUnsafeBytes{last in for i in stride(from:0,to:last.count,by:64){block(last,i)}}
        }
        return h.map{String(format:"%08x",$0)}.joined()
    }
}
