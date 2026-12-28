import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum CityChaseError:Error,Equatable {case invalidWorld,staleWorld,unavailableTile,invalidRay,unsupportedMode,invalidView,stalePose,duplicateSample,resetRequired,nestedSample,retired,generationExhausted}

/// The exact source boom's ordered static ray query and result. This is
/// camera clearance only: not vehicle wall SAT, floor, impulse, or physics.
struct CityChaseRay:Equatable {
    let x,z,sn,cs,y,rise,length:Double
}
struct CityChaseRayReceipt:Equatable {
    let ray:CityChaseRay
    let midpointTile:Int
    let nearby:[Int]
    let limits:[Int]
    let allowed:Double
}

/// Borrow the already accepted immutable tile snapshot from the real world
/// cache. No new cache, terrain decode, fabricated floor or independently
/// supplied collider table. Authenticate the camera-relevant existing
/// source membership, bounds/rail fields and exact 41² heights once per
/// admitted window (four small original per-tile SHA receipts).
@MainActor final class CityChaseWorld {
    private weak var cache:CityTileCache?
    private let archive:CityTileArchive
    private let window:CityTileWindow
    let identity=UUID()
    let cacheIdentity:ObjectIdentifier
    let tileIDs:[Int]
    let revision:UInt64
    private static let pins:[Int:String]=[
        170:"5832f24755c914a489b676e2ab4cbe2285605617cf259bc60aa514a5e14987eb",
        171:"0149f3522ace31f89997280a6d8648bc92684d8d0177a3fb0666f764dfa3b345",
        188:"3603ee2b037a9d1927042a9ef80cd1ee59275b2e8f15c1c1defb17bf25a6e484",
        189:"675e3d35c8e55f2c33bb66adca1c4cb28aaae1870fe1089cbe165c8b4941ef73"
    ]
    #if canImport(CryptoKit)
    static func open(archive:CityTileArchive,cache:CityTileCache,window:CityTileWindow)throws->CityChaseWorld {
        try .init(archive:archive,cache:cache,window:window,digest:{SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()})
    }
    #endif
    #if HIGHWAY_CITY_CHASE_HOST_ONLY && !canImport(CryptoKit)
    static func openForHost(archive:CityTileArchive,cache:CityTileCache,window:CityTileWindow,digest:(Data)throws->String)throws->CityChaseWorld {
        try .init(archive:archive,cache:cache,window:window,digest:digest)
    }
    #endif
    private init(archive:CityTileArchive,cache:CityTileCache,window:CityTileWindow,digest:(Data)throws->String)throws {
        guard cache.accepts(window),!window.tileIDs.isEmpty,window.tileIDs.count<=4 else{throw CityChaseError.staleWorld}
        for id in window.tileIDs {
            guard let expected=Self.pins[id]else{throw CityChaseError.invalidWorld}
            let tile=try window.tile(id),ids=tile.staticNearby
            var bytes=Data();bytes.reserveCapacity(8192)
            func word(_ x:UInt32){var x=x.littleEndian;withUnsafeBytes(of:&x){bytes.append(contentsOf:$0)}}
            func number(_ x:Double){var v=x.bitPattern.littleEndian;withUnsafeBytes(of:&v){bytes.append(contentsOf:$0)}}
            word(UInt32(id));word(UInt32(ids.count))
            for serial in ids {
                guard let b=archive.staticCollider(serial),let kind=["tower","sceneProp","portal"].firstIndex(of:b.kind)else{throw CityChaseError.invalidWorld}
                word(UInt32(serial));word(UInt32(kind));for x in [b.x,b.y,b.z,b.w,b.d,b.h,b.top,Double(b.area)]{number(x)}
                if let rail=b.rail{word(1);for x in [rail.c,rail.s,rail.hw,rail.hd]{number(x)}}else{word(0)}
            }
            for j in 0..<41{for i in 0..<41{word(try tile.heightWord(i:i,j:j))}}
            guard try digest(bytes)==expected else{throw CityChaseError.invalidWorld}
        }
        self.archive=archive;self.cache=cache;self.window=window;cacheIdentity=ObjectIdentifier(cache);tileIDs=window.tileIDs;revision=window.revision
    }
    var accepted:Bool {cache?.accepts(window)==true}
    private func live()throws{guard accepted else{throw CityChaseError.staleWorld}}
    func baseHeight(x:Double,z:Double)throws->Double {
        try live()
        do{return try window.baseHeight(x:x,z:z)}catch CityTileError.unavailableTile{throw CityChaseError.unavailableTile}
    }
    /// Original walls.js boomLength exact scoped box/rotated-mouth slabs.
    /// The entire four-tile original source table has only these three kinds
    /// and no dynamic tape shelter/specialized canopy, copper/orchid, lamp
    /// or rock flags. Outside a validated tile refusal, never approximate.
    func boom(_ ray:CityChaseRay)throws->CityChaseRayReceipt {
        try live()
        let p=ray,sn=p.sn,cs=p.cs,length=p.length,rise=p.rise
        guard [p.x,p.z,sn,cs,p.y,rise,length].allSatisfy(\.isFinite),abs(sn*sn+cs*cs-1)<1e-10,
              (0...7.53).contains(length),abs(rise)<=50,(-100...600).contains(p.y) else{throw CityChaseError.invalidRay}
        let mx=p.x-sn*length*0.5,mz=p.z+cs*length*0.5
        let tile=try CityTileGrid.owner(mx,mz),ids:[Int]
        do{ids=try window.nearbyStaticIDs(x:mx,z:mz)}catch CityTileError.unavailableTile{throw CityChaseError.unavailableTile}
        let ix=abs(sn)<1e-8 ? 1e9 : -1/sn,iz=abs(cs)<1e-8 ? 1e9 : 1/cs,iy=abs(rise)<1e-8 ? 1e9:length/rise
        var allowed=length,limits=[Int]()
        for id in ids {
            guard let b=archive.staticCollider(id)else{throw CityChaseError.invalidWorld}
            let pad=b.kind=="tower" ? 0.65:0.37,x=CityTileGrid.wrap(b.x-p.x),w=0.5*b.w+pad
            if abs(x)>w+allowed{continue}
            let z=CityTileGrid.wrap(b.z-p.z),d=0.5*b.d+pad
            if abs(z)>d+allowed{continue}
            var X=x,Z=z,W=w,D=d,I=ix,J=iz
            if let r=b.rail {
                X=x*r.c-z*r.s;Z=x*r.s+z*r.c
                let dx = -sn*r.c-cs*r.s,dz = -sn*r.s+cs*r.c
                I=abs(dx)<1e-8 ? 1e9:1/dx;J=abs(dz)<1e-8 ? 1e9:1/dz;W=r.hw+pad;D=r.hd+pad
            }
            let x0=(X-W)*I,x1=(X+W)*I,z0=(Z-D)*J,z1=(Z+D)*J,y0=(b.y-p.y-0.28)*iy,y1=(b.top-p.y+0.28)*iy
            let first=max(0,min(x0,x1),min(y0,y1),min(z0,z1)),last=min(allowed,max(x0,x1),max(y0,y1),max(z0,z1))
            if first<last {allowed=first;limits.append(id)}
        }
        return .init(ray:ray,midpointTile:tile,nearby:ids,limits:limits,allowed:allowed)
    }
}
