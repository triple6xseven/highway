import Foundation

/// Authenticated original pine source, not a Metal asset/admission or a
/// physical collider. This narrow lane preserves reduced-motion intact
/// original rows. Any actual pine hit remains unsupported rather than being
/// hidden as a missing tree; regrowth/physics needs a separate owner proof.
struct CityDry134PineSource {
    enum Failure:Error {case source,geometry,query,damage}
    static let catalogueSHA="1d4e7b91c6798cbb36d00a1298ca458c3ff6ca207314b001279cc3869ca911f2"
    static let geometrySHA="fd50c5b6227d17e75d9f4cf87b479c7dd17f2f332b6254d1ccb94d4a3733720d"
    static let sourceRevision="9c9b6057e748332cb172de3b7a96a4158debb9c6",sourceTree="b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let cap=136,reach=305.76
    static let pineIDs=6614...7944
    struct Site:Decodable {let id,owner:Int;let x,y,z,angle,scale,h:Double}
    private struct Wire:Decodable {
        struct Group:Decodable {let owner:Int;let ids:[Int]}
        let schema,treeRadius,cap,ecoCap:Int;let base:Double
        let sourceRevision,sourceTree,sourceStreetPlanSHA,originalCollisionSourceSHA,kind:String
        let groupOwners:[Int],groups:[Group],pines:[Site]
    }
    private struct Tile {let x,z:Double;var sites:[Site]}
    private let tiles:[Tile]
    /// Immutable original attributes concatenated, no replacement geometry.
    let originalGeometry:Data
    private init(tiles:[Tile],geometry:Data){self.tiles=tiles;originalGeometry=geometry}
    static func load(catalogue:Data,geometry:Data)throws->Self {
        let digest=CityArchiveDigest.hex
        guard catalogue.count==218305,digest(catalogue)==catalogueSHA,geometry.count==3720,digest(geometry)==geometrySHA else{throw Failure.source}
        let w=try JSONDecoder().decode(Wire.self,from:catalogue)
        guard w.schema==1,w.sourceRevision==sourceRevision,w.sourceTree==sourceTree,
              w.sourceStreetPlanSHA=="06df30b40a82d2f08d9084a3b43f8e17957fe4cc7f4f2794e6c1bb680d5b6180",
              w.originalCollisionSourceSHA=="cf0d54ecb8574020c3b4c44e2a196e181be88de91cececbbafa2780bcddebd48",
              w.kind=="city.forest.pine.original.visual-only",w.treeRadius==16,w.cap==210,w.ecoCap==Self.cap,w.base==0.8,
              w.pines.map(\.id)==Array(pineIDs),w.groupOwners.count==47,w.groups.map(\.owner)==w.groupOwners,
              Set(w.groupOwners).count==47 else{throw Failure.source}
        var groups=[Tile](),groupIndex=[Int:Int](),groupIDs=[Int]();groups.reserveCapacity(47)
        for site in w.pines {
            guard [site.x,site.y,site.z,site.angle,site.scale,site.h].allSatisfy(\.isFinite),(-1080..<1080).contains(site.x),(-1080..<1080).contains(site.z),
                  (-100...200).contains(site.y),(0...6.28).contains(site.angle),site.scale==site.h*0.1,(6...16).contains(site.h),
                  site.owner==Int(floor((site.x+1080)/120))+18*Int(floor((site.z+1080)/120)) else{throw Failure.source}
            if let i=groupIndex[site.owner]{groups[i].sites.append(site)}
            else {groupIndex[site.owner]=groups.count;groupIDs.append(site.owner);groups.append(.init(x:floor(site.x/120)*120+60,z:floor(site.z/120)*120+60,sites:[site]))}
        }
        guard groupIDs==w.groupOwners,zip(groups,w.groups).allSatisfy({$0.sites.map(\.id)==$1.ids}) else{throw Failure.source}
        let parts:[(Range<Int>,String)]=[(0..<1440,"7de938cd4f402b775f9e56229f798fa90e142d8f1a2d490ef4a8bc427bf49fc4"),(1440..<1920,"8da8a813eb8d57dcc722c88ebc3d580733dcd91aa4610b5137e14ca6c7395913"),(1920..<3360,"5e4b5570de6bbaaaed6189874ed4e151ef409c7f76d7277a7e32aebc8dfc8ce2"),(3360..<3720,"2cf1e1c611f174610d6b45b7fee5c2c21b60ecb067d2c45895f949403c2e9de7")]
        guard parts.allSatisfy({digest(geometry.subdata(in:$0.0))==$0.1}) else{throw Failure.geometry}
        return .init(tiles:groups,geometry:geometry)
    }
    struct Row:Equatable {
        let id:Int
        let m0,m1,m2,m3:SIMD4<Float>
        var words:[UInt32]{[m0,m1,m2,m3].flatMap{v in [v.x.bitPattern,v.y.bitPattern,v.z.bitPattern,v.w.bitPattern]}}
    }
    struct Selection {let rows:[Row];let eligible,visitedTiles:Int;var sourceOnly:Bool{true}}
    /// Coordinate-only inspection has no authority. The actual Stage owner
    /// must validate current readout, actual camera, original dry state and
    /// absence of original hit events separately. Exact scalar six-plane
    /// test, same grouped source order + stable nearest fallback, no LOD loss.
    func inspect(x:Double,z:Double,planes:[[Double]],activeStreetIDs:[Int],eco:Bool,reduced:Bool)throws->Selection {
        guard eco,reduced,x.isFinite,z.isFinite,(-1080..<1080).contains(x),(-1080..<1080).contains(z),
              planes.count==6,planes.allSatisfy({p in p.count==4&&p.allSatisfy{v in v.isFinite&&abs(v)<=1e8}&&abs(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]-1)<=1e-8}) else{throw Failure.query}
        guard !activeStreetIDs.contains(where:Self.pineIDs.contains) else{throw Failure.damage}
        func wrap(_ v:Double)->Double {v-2160*floor((v+1080)/2160)}
        let cx=(floor(x/120)+0.5)*120,cz=(floor(z/120)+0.5)*120,span=Self.reach*0.61+76,cover=span+60+0.0001,r=Self.reach*0.61+16
        struct Visible{let site:Site,d:Double,ordinal:Int}
        var visible=[Visible](),visited=0;visible.reserveCapacity(Self.cap)
        for t in tiles {
            guard abs(wrap(t.x-cx))<=cover,abs(wrap(t.z-cz))<=cover else{continue}
            let tx=t.x-x,tz=t.z-z,sx=2160*floor((tx+1080)/2160),sz=2160*floor((tz+1080)/2160),dx=tx-sx,dz=tz-sz
            guard abs(dx)<=span,abs(dz)<=span else{continue}
            visited+=1;let same=abs(dx)<1020&&abs(dz)<1020
            for s in t.sites {
                let a=same ? s.x-x-sx:wrap(s.x-x),b=same ? s.z-z-sz:wrap(s.z-z),d=a*a+b*b
                if d>r*r{continue}
                if planes.contains(where:{p in p[0]*(x+a)+p[1]*(s.y+s.h*0.46)+p[2]*(z+b)+p[3] < -16}){continue}
                visible.append(.init(site:s,d:d,ordinal:visible.count))
            }
        }
        let n=visible.count
        if n>Self.cap{visible.sort{a,b in a.d==b.d ? a.ordinal<b.ordinal:a.d<b.d}}
        let rows=visible.prefix(Self.cap).map{v -> Row in
            let s=v.site,c=cos(s.angle),sinA=sin(s.angle),q=s.scale
            return .init(id:s.id,m0:.init(Float(c*q),0,Float(-sinA*q),0),m1:.init(0,Float(q),0,0),m2:.init(Float(sinA*q),0,Float(c*q),0),m3:.init(Float(x+wrap(s.x-x)),Float(s.y-0.8*q),Float(z+wrap(s.z-z)),1))
        }
        return .init(rows:rows,eligible:n,visitedTiles:visited)
    }
}
