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
    static let qualifiedHeliosX36IDs = [133,134,135,136,151,154,169,170,171,187,188,189,190]
    static let qualifiedHelios132X42IDs = [132]+qualifiedHeliosX36IDs
    static let qualifiedAsterionX44IDs = [126,127,128,129,130,131,132,133,134,135,136,144,145,146,147,149,150,151,154,162,163,164,165,168,169,170,171,180,182,183,185,186,187,188,189,190]
    static let damageIDs = (qualifiedAsterionX44IDs+[148,167]).sorted()
    static var asterionSceneIDs:[Int] {
        #if (HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE) || (HIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION && (HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION || HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE) && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE)
        return CityExpandedScopeSeal.wave48.ids
        #elseif (HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION || HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE) && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        return CityExpandedScopeSeal.combined41.ids
        #elseif HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        return CityExpandedScopeSeal.north115.ids
        #elseif HIGHWAY_CITY_STAGE_HOST_ONLY || HIGHWAY_CITY_STAGE_METAL_TEST || HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        return damageIDs
        #else
        return qualifiedAsterionX44IDs
        #endif
    }
    static let damageStaticIDs = asterionStaticIDs+[370,371,419,420,673,675,678,680,682,1172,1173,1174,1175,1176,1177,1178,1179,1180]
    static let asterionOwnerIDs = [126,127,128,129,130,131,132,144,145,146,147,149,150,162,163,164,165,168,180,182,183,185,186]
    static let asterionStaticIDs = [305,306,307,308,309,310,311,312,313,314,315,316,317,318,319,320,321,322,323,324,325,359,360,361,362,363,364,365,366,367,368,369,372,373,374,375,403,404,405,406,407,408,409,410,411,412,413,414,415,416,421,422,423,424,455,456,457,461,462,463,464,466,467,468,469,667,668,669,670,671,672,674,676,684,686]
    private static let asterionBendWords:[UInt32] = [
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,0x00000000,
        0x00000000,0x00000000,0x00000000,0x00000000,0x3ba02c82,0x3d1f0fbb,0x3e04a754,0x3e9aaa0d,0x3f13df3b,0x3f78f070,0x3fbf97c9,0x4009e4c4,
        0x403c5008,0x40765e75,0x409b7420,0x40be28a1,0x40e248ad,0x41035036,0x4114ea22,0x41253544,0x41336b3f,0x413ec23a,0x4146734a,0x4149c0fe,
        0x4147fdec,0x41409304,0x41330576,0x411efc01,0x4104437c,0x40c5a4e9,0x406b2f06,0x3f47fef3,0xc01e4a28,0xc0c1809f,0xc11e3371,0xc15eeee8,
        0xc190e9a2,0xc1b2d231,0xc1d48805,0xc1f55aae,0xc20a4b32,0xc218c41c,0xc225c12a,0xc230f022,0xc23a0585,0xc240be85,0xc244e2c3,0xc24645de,
        0xc244c8bb,0xc2405a83,0xc238f94b,0xc22eb264,0xc221a251,0xc211f45e,0xc1ffc3c2,0xc1d7623b,0xc1ab67c1,0xc1791734,0xc11729c7,0xc04ab293,
        0x404ab293,0x411729c7,0x41791734,0x41ab67c1,0x41d7623b,0x41ffc3c2,0x4211f45e,0x4221a251,0x422eb264,0x4238f94b,0x42405a83,0x4244c8bb,
        0x424645de,0x4244e2c3,0x4240be85,0x423a0585,0x4230f022,0x4225c12a,0x4218c41c,0x420a4b32,0x41f55aae,0x41d48805,0x41b2d231,0x4190e9a2,
        0x415eeee8,0x411e3371,0x40c1809f,0x401e4a28,0xbf47fef3,0xc06b2f06,0xc0c5a4e9,0xc104437c,0xc11efc01,0xc1330576,0xc1409304,0xc147fdec,
        0xc149c0fe,0xc146734a,0xc13ec23a,0xc1336b3f,0xc1253544,0xc114ea22,0xc1035036,0xc0e248ad,0xc0be28a1,0xc09b7420,0xc0765e75,0xc03c5008,
        0xc009e4c4,0xbfbf97c9,0xbf78f070,0xbf13df3b,0xbe9aaa0d,0xbe04a754,0xbd1f0fbb,0xbba02c82,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,
        0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000,0x80000000
    ]
    private static func hairpin(_ z:Double)->Double{
        let v=(wrap(z)+half)/cell,j=Int(floor(v))
        let a=Double(Float(bitPattern:asterionBendWords[j%720])),b=Double(Float(bitPattern:asterionBendWords[(j+1)%720]))
        return a+(b-a)*(v-Double(j))
    }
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
        return try admittedStreetDistance(x,z,canonicalX:p.x,ownerID:p.id)
    }
    /// Both sealed physical scopes have the same source street grid; the
    /// separately authenticated window must prove ownership first.
    fileprivate static func admittedStreetDistance(_ x:Double,_ z:Double,canonicalX:Double,ownerID:Int)throws->Double{
        let phase=wrap(x+480)
        if abs(phase)<180 && (asterionOwnerIDs.contains(ownerID) || [148,167].contains(ownerID)) && ownerID != 132{
            let dx=min(abs(phase-hairpin(z)),abs(abs(phase)-120))
            return min(dx,abs(z-block*floor(z/block+0.5)))
        }
        guard abs(wrap(canonicalX+480))>=180 || ownerID==132 else{throw CityTileError.unavailableTile}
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
    let tapeBeachShelter:Bool?
    let shelterId:Int?
    var requiresMouthSolver:Bool { rail != nil }
    fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false,additional:CityExpandedScopeSeal?=nil) throws {
        let f=CityTileGrid.finite
        let legacy=["tower","sceneProp","portal"].contains(kind) && area==4
        let marble=allowMarble && kind=="marble" && area==3 && (322...325).contains(serial) &&
            rail==nil && extensionMouth==nil && heliosPost==nil && marketCounter==nil && meetGate==nil
        let ordinary=allowAsterion && area==3 && ["marble","column","sceneProp"].contains(kind) &&
            CityTileGrid.asterionStaticIDs.contains(serial) && rail==nil && extensionMouth==nil && heliosPost==nil && marketCounter==nil && meetGate==nil
        let damage=allowDamage && area==3 && ["marble","column","sceneProp"].contains(kind) && CityTileGrid.damageStaticIDs.contains(serial) && rail==nil && extensionMouth==nil && heliosPost==nil && marketCounter==nil && meetGate==nil
        guard (tapeBeachShelter==nil && shelterId==nil) || (allowDamage && tapeBeachShelter==true && shelterId==3 && (1172...1180).contains(serial)) else{throw CityTileError.invalidGeometry}
        guard legacy || marble || ordinary || damage || additional?.acceptsStatic(self)==true,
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
    let sibling:Int?
    fileprivate func validate(allowMarble:Bool=false,allowAsterion:Bool=false,allowDamage:Bool=false,additional:CityExpandedScopeSeal?=nil) throws {
        let f=CityTileGrid.finite
        let kinds=["board","pot","palm","bollard","lamp","railing","bin","bench","signal","phone",
                   "hedge","kiosk","post","table","fountain","shelter"]
        let marbleShape=allowMarble && (kind=="urn" && [2243,2246,2252,2259,2262].contains(id) || kind=="timber" && id==9464)
        let asterionShape=allowAsterion && (kind=="urn" && [14,26,35,40,2121,2123,2128,2139,2144,2159,2164,2165,2182,2183,2192,2193,2194,2197,2198,2202,2205,2232,2241,2243,2246,2252,2259,2262,2548,2551,2558,2559,2569,2570,2577,2583,2586,2592,2593,2606,2624,2635,2636,2651,2652,2667,2674,2679,2938,2940,2941,2942,2947,2952,2956,2958,2962,2967,2971,2982,2984,2993,3003,3008,3011,3016,3018,3022,3058,3063,3349,3350,3352,3377,3380,3385,3386,3387,3392,3396,3397,3406,3455,3461,3478,3479,9446,9933,9946].contains(id) || kind=="timber" && [9411,9412,9413,9414,9418,9421,9422,9423,9434,9435,9464,9570,9580,9589,9594,9595,9596,9597,9618,9619,9620,9627,9740,9741,9747,9749,9751,9752,9755,9756,9760,9761,9801,9927,9928,9955].contains(id))
        let damage=allowDamage && (kind=="marbleGatePost" && [11308,11309].contains(id) || kind=="urn" && [9,31,2637,2641,2648,3043].contains(id) || kind=="timber" && [9788,9789].contains(id))
        guard sibling==nil || (allowDamage && kind=="marbleGatePost" && [11308,11309].contains(id) && sibling==22617-id) else{throw CityTileError.invalidGeometry}
        let additionalStreet=additional?.acceptsStreet(id:id,kind:kind) ?? false
        guard kinds.contains(kind) || marbleShape || asterionShape || damage || additionalStreet,f(x,-1080...1079.999999999),f(z,-1080...1079.999999999),f(y,-100...200),
              f(w,0.001...20),f(d,0.001...20),f(h,0.001...50),f(mass,0.001...2000),
              f(sn,-1...1),f(cs,-1...1),abs(sn*sn+cs*cs-1)<1e-12,
              queryRange==((kind=="railing" || kind=="timber") ? 5.31:5),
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
    func droppingHeight()->SealedCityTile {
        .init(id:id,raw:Data(),staticOwned:staticOwned,staticNearby:staticNearby,
              wallRows:wallRows,streetOwned:streetOwned,contactBins:contactBins,pool:pool,floorRamps:floorRamps)
    }
    func activate(raw:Data)->CityTileSnapshot {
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

/// Historical schema1 remains the default. Schema2 remains locked to six
/// western tiles. Schema3 is an explicit new data-only capability; its
/// source pin, bounded bytes and exact records are fixed, not inferred.
/// Immutable qualification descriptor; future scope additions need their own
/// exact schema/digest, owners, static/shape witnesses and range envelope.
/// No runtime construction from arbitrary IDs or a remotely supplied pack.
struct CityExpandedScopeSeal {
    private struct StaticRule {
        let kind:String,area:Int,heliosPost:Bool?,groundedFace:Bool
        func accepts(_ q:CityStaticCollider)->Bool{
            q.kind==kind && q.area==area && q.heliosPost==heliosPost && q.rail==nil &&
            q.extensionMouth==nil && q.marketCounter==nil && q.meetGate==nil && q.tapeBeachShelter==nil && q.shelterId==nil
        }
    }
    private struct StreetRule {
        let kind:String,contactUnqualified:Bool
    }
    private struct Owner {
        let id,region:Int,pool:CityPoolFeature?,statics:[Int:StaticRule],streets:[Int:StreetRule]
    }
    let schema,staticCount,streetCount,bytes:Int
    let leaf,sha:String
    let checkpointZ:ClosedRange<Double>
    let checkpointXMax:Double,additionalPalmIDs:Set<Int>
    let ids:[Int]
    private let owners:[Int:Owner],refusesUnqualifiedStreetContacts:Bool
    private init(schema:Int,staticCount:Int,streetCount:Int,bytes:Int,leaf:String,sha:String,checkpointZ:ClosedRange<Double>,checkpointXMax:Double=240,
                 owners:[Owner],refusesUnqualifiedStreetContacts:Bool){
        self.ids=(CityTileGrid.damageIDs+owners.map(\.id)).sorted()
        self.schema=schema;self.staticCount=staticCount;self.streetCount=streetCount;self.bytes=bytes;self.leaf=leaf;self.sha=sha
        self.checkpointZ=checkpointZ;self.checkpointXMax=checkpointXMax;self.owners=Dictionary(uniqueKeysWithValues:owners.map{($0.id,$0)})
        additionalPalmIDs=Set(owners.flatMap{owner in owner.streets.compactMap{$0.value.kind=="palm" ? $0.key:nil}})
        self.refusesUnqualifiedStreetContacts=refusesUnqualifiedStreetContacts
    }
    private static func streets(_ rows:[(String,[Int],Bool)])->[Int:StreetRule]{
        Dictionary(uniqueKeysWithValues:rows.flatMap{kind,ids,unqualified in ids.map{($0,.init(kind:kind,contactUnqualified:unqualified))}})
    }
    private static func staticRules(_ rows:[(String,Int,Bool?,Bool,[Int])])->[Int:StaticRule]{
        Dictionary(uniqueKeysWithValues:rows.flatMap{kind,area,post,face,ids in ids.map{($0,.init(kind:kind,area:area,heliosPost:post,groundedFace:face))}})
    }
    private static let north=Owner(id:115,region:1,pool:nil,statics:[:],streets:streets([
        ("urn",[1905,1908,1909],false),("crates",[1906,1910],true),("cone",[1907,1911],true)]))
    private static let east=Owner(id:172,region:4,pool:.init(index:4,x:202,y:0,z:63,r:8),statics:staticRules([
        ("tower",4,nil,false,[429,430,431,432]),("sceneProp",4,true,false,[1262,1263,1264,1265,1266])]),streets:[:])
    private static let south=Owner(id:205,region:7,pool:nil,statics:staticRules([
        ("house",7,nil,true,[527,528,529])]),streets:streets([
        ("crates",[3864],true),("cone",[3865],true),("timber",[10155,10156,10158,10159,10161],false)]))
    private static let wave137=Owner(id:137,region:5,pool:nil,statics:staticRules([("tower",5,nil,true,[339,340,341,342])]),streets:streets([("cone",[2376,2377,2378],true)]))
    private static let wave155=Owner(id:155,region:5,pool:nil,statics:staticRules([("tower",5,nil,true,[384,385,386])]),streets:streets([("cone",[2757,2758,2759,2761,2768,2769,2770,2781],true),("crates",[2760,2780],true)]))
    private static let wave173=Owner(id:173,region:5,pool:nil,statics:staticRules([("tower",5,nil,true,[433,434,435,436])]),streets:streets([("cone",[3152,3153,3154,3155,3156,3157,3164,3168,3169,3170,3175,3176,3177],true),("crates",[3163],true)]))
    private static let wave191=Owner(id:191,region:5,pool:nil,statics:staticRules([("tower",5,nil,true,[484,485,486,487])]),streets:streets([("cone",[3580],true),("crates",[3579,3593],true)]))
    private static let wave206=Owner(id:206,region:7,pool:nil,statics:staticRules([("house",7,nil,true,[530,531])]),streets:streets([("cone",[3884],true),("crates",[3883],true),("palm",[6538,6539,6540,6541,6542],false),("urn",[10172],true)]))
    private static let wave208=Owner(id:208,region:7,pool:nil,statics:staticRules([("house",7,nil,true,[533])]),streets:streets([("cone",[3954],true),("crates",[3943,3953],true)]))
    private static let wave209=Owner(id:209,region:8,pool:nil,statics:staticRules([("keep",8,nil,true,[743,747,748]),("spire",8,nil,true,[534])]),streets:streets([("cone",[3960],true),("crates",[3959],true),("urn",[3958],true)]))
    // Build55 bytes and its already selected defaults remain unchanged.
    static let north115=Self(schema:7,staticCount:160,streetCount:1437,bytes:777003,
        leaf:"terrain-asterion-39.json",sha:"df9d4d2e7894138ba13c7d98ada567db93daaca1ff841ea3b0e8796988697c22",
        checkpointZ:-360...240,owners:[north],refusesUnqualifiedStreetContacts:false)
    // Source-only candidate; no flag enabling it is added to a shipping build.
    static let combined41=Self(schema:8,staticCount:172,streetCount:1519,bytes:821448,
        leaf:"terrain-asterion-41.json",sha:"3fcb90ebae7b30608e46f9af285dd9fd289a6ba16ec5f4d1a541f7042578df69",
        checkpointZ:-360...360,owners:[north,east,south],refusesUnqualifiedStreetContacts:true)
    static let wave48=Self(schema:9,staticCount:194,streetCount:1797,bytes:970553,
        leaf:"terrain-asterion-48.json",sha:"1fee7976ca794087dd37ac4913ae39984ca410973ba303aef78b29e769436949",
        checkpointZ:-360...360,checkpointXMax:360,owners:[north,east,south,wave137,wave155,wave173,wave191,wave206,wave208,wave209],refusesUnqualifiedStreetContacts:true)
    func region(_ id:Int)->Int?{owners[id]?.region}
    func pool(_ id:Int)->CityPoolFeature?{owners[id]?.pool}
    func acceptsStreet(id:Int,kind:String)->Bool{owners.values.contains{$0.streets[id]?.kind==kind}}
    func refusesStreetContact(id:Int,kind:String)->Bool{
        refusesUnqualifiedStreetContacts && owners.values.contains{owner in
            guard let rule=owner.streets[id]else{return false}
            return rule.kind==kind && rule.contactUnqualified
        }
    }
    fileprivate func acceptsStatic(_ q:CityStaticCollider)->Bool{owners.values.contains{$0.statics[q.serial]?.accepts(q)==true}}
    fileprivate func validatesNearby(owner:Int,statics:[CityStaticCollider])->Bool{
        guard let entry=owners[owner]else{return false}
        return statics.map(\.serial)==entry.statics.keys.sorted() && statics.allSatisfy{entry.statics[$0.serial]?.accepts($0)==true}
    }
    func qualifiedGroundedFace(_ q:CityStaticCollider,owner:Int)->Bool{
        guard let rule=owners[owner]?.statics[q.serial]else{return false}
        return rule.groundedFace && rule.accepts(q)
    }
    func qualifiedHouseFace(_ q:CityStaticCollider,owner:Int)->Bool{q.kind=="house" && qualifiedGroundedFace(q,owner:owner)}
}
enum CityPhysicalArchiveScope:Equatable {
    case legacyFour,qualifiedWest,qualifiedHeliosX36,qualifiedHelios132X42,qualifiedAsterionX44,qualifiedAsterionDamageX45,qualifiedAsterionNorthX46,qualifiedAsterionCombinedX47,qualifiedAsterionWaveX48
    var extraSeal:CityExpandedScopeSeal?{
        switch self{case .qualifiedAsterionNorthX46:return .north115;case .qualifiedAsterionCombinedX47:return .combined41;case .qualifiedAsterionWaveX48:return .wave48;default:return nil}
    }
    var damageFamily:Bool{self == .qualifiedAsterionDamageX45 || extraSeal != nil}
    var damageFamilyIDs:[Int]{extraSeal?.ids ?? CityTileGrid.damageIDs}
    var checkpointZ:ClosedRange<Double>{extraSeal?.checkpointZ ?? -240...240}
    var checkpointXMax:Double{extraSeal?.checkpointXMax ?? 240}
    var extraEnabled:Bool{
        if extraSeal==nil{return true}
        #if (HIGHWAY_CITY_EXPANDED_48_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE) || (HIGHWAY_CITY_EXPANDED_48_SCOPE_QUALIFICATION && (HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION || HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE) && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE)
        if self == .qualifiedAsterionWaveX48{return true}
        #endif
        #if (HIGHWAY_CITY_EXPANDED_41_SCOPE_QUALIFICATION || HIGHWAY_CITY_EXPANDED_41_PRODUCT_CANDIDATE) && HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        if self == .qualifiedAsterionCombinedX47{return true}
        #endif
        #if HIGHWAY_CITY_EXPANDED_39_PRODUCT_CANDIDATE && HIGHWAY_CITY_EXPANDED_38_PRODUCT_CANDIDATE
        return self == .qualifiedAsterionNorthX46
        #else
        return false
        #endif
    }
    fileprivate var ids:[Int] {
        if let seal=extraSeal{return seal.ids}
        switch self{case .legacyFour:return CityTileGrid.scopeIDs;case .qualifiedWest:return CityTileGrid.qualifiedWestIDs;case .qualifiedHeliosX36:return CityTileGrid.qualifiedHeliosX36IDs;case .qualifiedHelios132X42:return CityTileGrid.qualifiedHelios132X42IDs;case .qualifiedAsterionX44:return CityTileGrid.qualifiedAsterionX44IDs;case .qualifiedAsterionDamageX45:return CityTileGrid.damageIDs;case .qualifiedAsterionNorthX46,.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48:preconditionFailure("missing sealed scope")}
    }
    fileprivate var schema:Int {
        if let seal=extraSeal{return seal.schema}
        switch self{case .legacyFour:return 1;case .qualifiedWest:return 2;case .qualifiedHeliosX36:return 3;case .qualifiedHelios132X42:return 4;case .qualifiedAsterionX44:return 5;case .qualifiedAsterionDamageX45:return 6;case .qualifiedAsterionNorthX46,.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48:preconditionFailure("missing sealed scope")}
    }
    fileprivate var staticCount:Int {
        if let seal=extraSeal{return seal.staticCount}
        switch self{case .legacyFour:return 38;case .qualifiedWest:return 45;case .qualifiedHeliosX36:return 67;case .qualifiedHelios132X42:return 71;case .qualifiedAsterionX44:return 142;case .qualifiedAsterionDamageX45:return 160;case .qualifiedAsterionNorthX46,.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48:preconditionFailure("missing sealed scope")}
    }
    fileprivate var streetCount:Int {
        if let seal=extraSeal{return seal.streetCount}
        switch self{case .legacyFour:return 159;case .qualifiedWest:return 236;case .qualifiedHeliosX36:return 508;case .qualifiedHelios132X42:return 545;case .qualifiedAsterionX44:return 1340;case .qualifiedAsterionDamageX45:return 1414;case .qualifiedAsterionNorthX46,.qualifiedAsterionCombinedX47,.qualifiedAsterionWaveX48:preconditionFailure("missing sealed scope")}
    }
    fileprivate var payloadLimit:Int {if let seal=extraSeal{return seal.bytes};return self == .qualifiedAsterionDamageX45 ? 760816:self == .qualifiedAsterionX44 ? 722350:self == .qualifiedHelios132X42 ? 298858:self == .qualifiedHeliosX36 ? 277524:CityTileArchive.maxPayloadBytes}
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
    private let heightSource:CityFullHeightStore?
    // Cold archive validation reads each admitted tile once. During play the
    // existing CityTileCache owns all snapshots; the seek source has no cache.
    var seekReads:Int {heightSource?.verifiedReads ?? 0}
    var seekReadNS:UInt64 {heightSource?.verifiedReadNS ?? 0}
    private let staticRecords:[Int:CityStaticCollider]
    private let streetRecords:[Int:CityStreetCollider]
    var tileIDs:[Int]{sealed.keys.sorted()}
    var archiveHeightBytes:Int {heightSource == nil ? sealed.count*CityTileGrid.tileBytes:0}
    var staticCount:Int {staticRecords.count}
    var streetCount:Int {streetRecords.count}

    static func load(from url:URL,scope:CityPhysicalArchiveScope = .legacyFour)throws->CityTileArchive {
        let handle=try FileHandle(forReadingFrom:url)
        defer {try? handle.close()}
        var bytes=Data()
        while bytes.count<=scope.payloadLimit {
            let count=min(32*1024,scope.payloadLimit+1-bytes.count)
            guard let part=try handle.read(upToCount:count),!part.isEmpty else {break}
            bytes.append(part)
        }
        guard bytes.count<=scope.payloadLimit else{throw CityTileError.invalidPayload}
        return try CityTileArchive(data:bytes,scope:scope)
    }

    init(data:Data,scope:CityPhysicalArchiveScope = .legacyFour,heightRoot:URL?=nil)throws {
        guard scope.extraEnabled else{throw CityTileError.unsupportedSource}
        if heightRoot != nil && !scope.damageFamily {throw CityTileError.unsupportedSource}
        // New product scope must use the authenticated seekable height file.
        // Old scopes retain their exact prior load/inline qualification paths.
        if let seal=scope.extraSeal{
            guard heightRoot != nil,data.count==seal.bytes,CityArchiveDigest.hex(data)==seal.sha else{throw CityTileError.unsupportedSource}
        }
        let source=try heightRoot.map{try CityFullHeightStore(fileURL:$0.appendingPathComponent("height.bin"),manifestURL:$0.appendingPathComponent("height.json"))}
        guard !data.isEmpty,data.count<=scope.payloadLimit else {throw CityTileError.invalidPayload}
        if scope == .qualifiedWest {
            // Exact source-derived physical projection, not the X18 data-
            // only ring, a caller hash, a remote patch or an arbitrary tile.
            guard data.count==129503,CityArchiveDigest.hex(data)=="f17ff239611eabd97d7ceef571ca8fabcc092ccad175f6f329d72f3c4a0cbba8" else{throw CityTileError.unsupportedSource}
        }
        if scope == .qualifiedHeliosX36 {
            guard data.count==277524,CityArchiveDigest.hex(data)=="deb576054d5169a6f94f14c9ceabe10b6a41458347eb647f69ec29713f450529" else{throw CityTileError.unsupportedSource}
        }
        if scope == .qualifiedHelios132X42 {
            guard data.count==298858,CityArchiveDigest.hex(data)=="a29098fcd95edcd384287ac67f7e42e2a57a3c5f5d8b97f5ba40a3b0b1ad3528" else{throw CityTileError.unsupportedSource}
        }
        if scope == .qualifiedAsterionX44 {
            guard data.count==722350,CityArchiveDigest.hex(data)=="d4cda080d15b0de3d7356ff642bd624a6c1ad571cfdbe9e4233e80946275e055" else{throw CityTileError.unsupportedSource}
        }
        if scope == .qualifiedAsterionDamageX45 {
            guard data.count==760816,CityArchiveDigest.hex(data)=="52f941e8d7ee83c3f15552267e5ee8438f058bf2be6a5561734b6bf368fb0de4" else{throw CityTileError.unsupportedSource}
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
        for s in wire.staticRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope.damageFamily,allowDamage:scope.damageFamily,additional:scope.extraSeal)}
        for s in wire.streetRecords{try s.validate(allowMarble:scope == .qualifiedHelios132X42,allowAsterion:scope == .qualifiedAsterionX44 || scope.damageFamily,allowDamage:scope.damageFamily,additional:scope.extraSeal)}
        var rawTiles=[Int:SealedCityTile]()
        var referencedStatic=Set<Int>(),referencedStreet=Set<Int>()
        for t in wire.tiles {
            let (x,z)=CityTileGrid.origin(t.id),cx=x+60,cz=z+60
            guard Double(t.x)==x,Double(t.z)==z,t.region==(scope.extraSeal?.region(t.id) ?? ((CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) ? 3:4)),
                  t.seed==(max(abs(cx),abs(cz))<720 ? (cx+660)/120+12*(cz+660)/120:144+Double(t.id)),t.floorRamps.isEmpty,
                  let raw=Data(base64Encoded:t.heights),raw.count==CityTileGrid.tileBytes,raw.base64EncodedString()==t.heights else{
                throw CityTileError.invalidGeometry
            }
            let tile=SealedCityTile(id:t.id,raw:raw,staticOwned:t.staticOwned,staticNearby:t.staticNearby,
                wallRows:t.wallRows,streetOwned:t.streetOwned,contactBins:t.contactBins,pool:t.pool,floorRamps:t.floorRamps)
            for i in 0..<1681 {
                let h=Float(bitPattern:tile.word(i))
                guard h.isFinite,(-100...200).contains(h) else{throw CityTileError.invalidGeometry}
            }
            let expectedPool:CityPoolFeature?
            switch t.id{
            case 170:expectedPool = .init(index:0,x:-52,y:0,z:76,r:12)
            case 171:expectedPool = .init(index:1,x:46,y:0,z:75,r:11)
            default:expectedPool=scope.extraSeal?.pool(t.id)
            }
            guard t.pool==expectedPool else{throw CityTileError.invalidGeometry}
            let owned=try wire.staticRecords.filter{try CityTileGrid.owner($0.x,$0.z)==t.id}.map(\.serial)
            let nearby=wire.staticRecords.filter{
                abs(CityTileGrid.wrap($0.x-cx))<$0.w*0.5+65 &&
                abs(CityTileGrid.wrap($0.z-cz))<$0.d*0.5+65
            }
            // The western expansion has only ordinary source tower faces
            // and existing known street shapes. No newly admitted deck,
            // pool, raised route or special wall cohort is implied.
            if let seal=scope.extraSeal,seal.region(t.id) != nil{
                guard seal.validatesNearby(owner:t.id,statics:nearby)else{throw CityTileError.invalidGeometry}
            }else if (scope == .qualifiedAsterionX44 || scope.damageFamily) && (CityTileGrid.asterionOwnerIDs.contains(t.id) || [148,167].contains(t.id)) {
                guard nearby.allSatisfy({$0.area==3 && ["marble","column","sceneProp"].contains($0.kind) &&
                    (scope.damageFamily ? CityTileGrid.damageStaticIDs:CityTileGrid.asterionStaticIDs).contains($0.serial) && !$0.requiresMouthSolver}) else{throw CityTileError.invalidGeometry}
            }else if t.id==132 {
                guard scope == .qualifiedHelios132X42,nearby.map(\.serial)==[322,323,324,325],
                      nearby.allSatisfy({$0.kind=="marble" && !$0.requiresMouthSolver}) else{throw CityTileError.invalidGeometry}
            }else if [169,187].contains(t.id) || ((scope == .qualifiedHeliosX36 || scope == .qualifiedHelios132X42 || scope == .qualifiedAsterionX44 || scope.damageFamily) && !CityTileGrid.qualifiedWestIDs.contains(t.id)){
                guard nearby.allSatisfy({$0.kind=="tower" && !$0.requiresMouthSolver})else{throw CityTileError.invalidGeometry}
            }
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
        if let source {
            // Every old gate above has already checked source bytes and seams.
            // Compare each independently sealed new tile, then drop heights
            // from metadata. Failed preparation publishes no archive.
            for id in scope.ids {
                guard let tile=rawTiles[id],try source.verifiedTile(id)==tile.raw else{throw CityTileError.invalidGeometry}
                rawTiles[id]=tile.droppingHeight()
            }
        }
        heightSource=source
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
        let raw:Data
        if let heightSource {raw=try heightSource.verifiedTile(id)}else{raw=tile.raw}
        guard raw.count==CityTileGrid.tileBytes else{throw CityTileError.invalidGeometry}
        return tile.activate(raw:raw)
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
    // One immutable, ordered owner list per admitted window. Its dictionary
    // cannot change after construction, including retained historical windows.
    // Returning this COW value preserves sorted public output without sorting
    // and allocating on each actual pose/camera/source guard.
    private let sortedTileIDs:[Int]
    fileprivate init(lease:CityTileLease,revision:UInt64,tiles:[Int:CityTileSnapshot]) {
        self.lease=lease;self.revision=revision;self.tiles=tiles
        self.sortedTileIDs=tiles.keys.sorted()
    }
    var tileIDs:[Int]{sortedTileIDs}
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
        let (_,p)=try local(x,z);return try CityTileGrid.admittedStreetDistance(x,z,canonicalX:p.x,ownerID:p.id)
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
