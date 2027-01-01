import Foundation

/// Source-only negative wall broadphase. Consumes the verified complete
/// raw record list in original order, including all shape metadata.
/// This is NOT a narrow shape solver, drive capability or tile lease.
struct CitySourceWallBroadphase {
    enum Failure:Error {case source,coordinate}
    let id:Int,rows:[UInt16],nearby:[Int]
    init(source:CityFullCollisionTile)throws {
        guard (0..<324).contains(source.id),source.staticNearby==source.staticRecords.map(\.serial),
              source.staticNearby.count==Set(source.staticNearby).count else{throw Failure.source}
        id=source.id;nearby=source.staticNearby
        let cx=Double(source.x)+60,cz=Double(source.z)+60,hull=CityTileGrid.wallHull
        var rows=[UInt16](repeating:0,count:16)
        for b in source.staticRecords {
            let x=CityTileGrid.wrap(b.x-cx)+60,z=CityTileGrid.wrap(b.z-cz)+60
            let stem:Double
            if b.kind == .canopy{stem=4.6}
            else if b.galleryLamp==true || b.orchidStem != nil || b.copperStem != nil {stem=b.w*0.5}
            else{stem=0}
            let trim:Double = b.kind == .tower ? 0.21 : b.kind == .rib ? 0.14:0
            let rockDepth=b.area==6 ? max(b.d*0.66,0.37*b.d+0.275*b.w):b.d*0.66
            let w=hull+max(stem,b.kind == .rock ? b.w*0.66:b.w*0.5+trim)
            let d=hull+max(stem,b.kind == .rock ? rockDepth:b.d*0.5+trim)
            guard [x,z,w,d].allSatisfy(\.isFinite),w>0,d>0 else{throw Failure.source}
            let i0=max(0,Int(floor((x-w)/7.5))),i1=min(15,Int(floor((x+w)/7.5)))
            if i1<i0{continue}
            let j0=max(0,Int(floor((z-d)/7.5))),j1=min(15,Int(floor((z+d)/7.5)))
            if j1<j0{continue}
            let mask=(UInt16.max<<i0)&(UInt16.max>>(15-i1))
            for j in j0...j1{rows[j] |= mask}
        }
        self.rows=rows
    }
    func candidates(x:Double,z:Double)throws->[Int] {
        let p=try CityTileGrid.canonical(x,z)
        guard p.id==id else{throw Failure.coordinate}
        let i=Int(floor((p.x+1080)/7.5))&15,j=Int(floor((p.z+1080)/7.5))&15
        return rows[j]&(UInt16(1)<<i) != 0 ? nearby:[]
    }
}
