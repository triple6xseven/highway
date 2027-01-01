import Foundation

/// Authenticated original rockProfile() cohort. Unlike null profiles, the
/// body narrowphase is a tapered octagon, with four ordered tapered
/// pentagonal spurs on Lyra. Source point occupancy intentionally retains
/// its original rectangular semantics; it is NOT used as body clearance.
/// No lease, world mutation or drive capability is granted by this type.
struct CityProfiledRockContact {
    enum Failure:Error {case source,invalid}
    enum Part:Equatable {case core,spur(Int)}
    struct Pressure:Equatable {
        let serial:Int,part:Part
        let nx,nz,depth,forward,right,low,high,projectedX,projectedZ:Double
        // The original shaped branch passes no solid/bottom/top to strike.
        // Never manufacture finite vertical bounds or a trip/tipping arm.
    }
    private struct Axis {let nx,nz:Double}
    private struct Spur {let x,z,r,h:Double}
    private struct Hit {var nx=0.0,nz=0.0,depth=Double.infinity}
    let source:CityFullStaticRecord
    let ownerID:Int
    let family:CityProfiledRockProof.Family
    private let ratio,base,middle,end,split:Double
    private let axes:[Axis],spurs:[Spur]
    private static let pentPoints=makeAxes(CityProfiledRockProof.pentagonPoints)
    private static let pentFaces=makeAxes(CityProfiledRockProof.pentagonFaces)
    private static let R=0.135,L=2.38-R,W=1.14-R,H=1.35
    private static func makeAxes(_ words:[UInt64])->[Axis]{
        stride(from:0,to:words.count,by:2).map{.init(nx:Double(bitPattern:words[$0]),nz:Double(bitPattern:words[$0+1]))}
    }
    init(source tile:CityFullCollisionTile,serial:Int)throws {
        guard let pin=CityProfiledRockProof.records.first(where:{$0.serial==serial}),
              tile.id==pin.owner,tile.staticOwned.contains(serial),tile.staticNearby.contains(serial),
              let b=tile.staticRecords.first(where:{$0.serial==serial}),b.kind == .rock,b.area==pin.area,
              [b.x,b.y,b.z,b.w,b.d,b.h,b.top].map(\.bitPattern)==pin.geometry,
              b.extensionMouth==nil,b.heliosPost==nil,b.marketCounter==nil,b.tapeBeachShelter==nil,
              b.galleryLamp==nil,b.glasslineCourt==nil,b.meetGate==nil,b.districtFixture==nil,b.vistaSupport==nil,
              b.shelterId==nil,b.stage==nil,b.mouthRail==nil,b.orchidStem==nil,b.copperStem==nil else{throw Failure.source}
        guard try CityTileGrid.owner(b.x,b.z)==pin.owner,pin.profile.count==13,
              pin.spurs.count==(pin.family == .lyra ? 16:0) else{throw Failure.source}
        let q=pin.profile.map{Double(bitPattern:$0)},v=pin.spurs.map{Double(bitPattern:$0)}
        guard q.allSatisfy(\.isFinite),v.allSatisfy(\.isFinite),q[0]>0,q[1]>0,q[2]>0,q[3]>0,(0...1).contains(q[4]),q[4]>0 else{throw Failure.source}
        source=b;ownerID=pin.owner;family=pin.family
        ratio=q[0];base=q[1];middle=q[2];end=q[3];split=q[4]
        axes=Self.makeAxes(Array(pin.profile[5..<13]))
        spurs=stride(from:0,to:v.count,by:4).map{.init(x:v[$0],z:v[$0+1],r:v[$0+2],h:v[$0+3])}
    }
    var depthBound:Double{
        let b=source
        return b.area==6 ? max(b.d*0.66,0.37*b.d+0.275*b.w):b.d*0.66
    }
    /// Original blocks.insideSolid deliberately uses its rectangular
    /// conservative point query for these original profiles, including prop
    /// placement. This does NOT authorize wall collision or roof support.
    func sourceOccupancy(x:Double,y:Double,z:Double,margin:Double=0,propPlacement:Bool=false)throws->Bool {
        guard [x,y,z,margin].allSatisfy(\.isFinite),(0...5).contains(margin)else{throw Failure.invalid}
        let b=source
        return y>b.y && y<b.top && abs(CityTileGrid.wrap(x-b.x))<b.w*0.5+margin && abs(CityTileGrid.wrap(z-b.z))<b.d*0.5+margin
    }
    private func support(_ nx:Double,_ nz:Double)->Double{
        let X=abs(nx),Z=ratio*abs(nz)
        return max(X,Z,CityProfiledRockProof.q*(X+Z))
    }
    /// The original rockTopContains tests the smaller load-bearing crown,
    /// not spurs, widest basal footprint, or the prop-placement rectangle.
    func crownContains(x worldX:Double,z worldZ:Double)throws->Bool {
        guard worldX.isFinite,worldZ.isFinite else{throw Failure.invalid}
        let b=source,x=CityTileGrid.wrap(worldX-b.x),z=CityTileGrid.wrap(worldZ-b.z)
        for a in axes {
            if abs(x*a.nx+z*a.nz)>end*support(a.nx,a.nz){return false}
        }
        return true
    }
    func floor(x:Double,z:Double,altitude:Double,priorY:Double)throws->Double? {
        guard [x,z,altitude,priorY].allSatisfy(\.isFinite) else{throw Failure.invalid}
        let b=source
        guard b.top>priorY,b.top<=altitude+0.27,
              abs(CityTileGrid.wrap(x-b.x))<=b.w*0.5,
              abs(CityTileGrid.wrap(z-b.z))<=b.d*0.5,
              try crownContains(x:x,z:z) else{return nil}
        return b.top
    }
    private static func norm(_ a:Double,_ b:Double)->Double{
        // Same finite two-argument V8 norm as the current wall kernel.
        let m=max(abs(a),abs(b));if m==0{return 0}
        let x=abs(a)/m,y=abs(b)/m;return sqrt(x*x+y*y)*m
    }
    private func octProject(_ out:inout Hit,_ r:Double,_ x:Double,_ z:Double,_ s:Double,_ c:Double,_ nx:Double,_ nz:Double)->Bool {
        let rock=r*support(nx,nz),centre=x*nx+z*nz
        let extent=Self.L*abs(s*nx-c*nz)+Self.W*abs(c*nx+s*nz)+Self.R
        let depth=rock+extent-abs(centre)
        if depth<=0{return false}
        if depth<out.depth {
            let sign=centre<0 ? -1.0:1.0;out.depth=depth;out.nx=nx*sign;out.nz=nz*sign
        }
        return true
    }
    private func octContact(_ bottom:Double,_ x:Double,_ z:Double,_ s:Double,_ c:Double)->Hit? {
        let b=source,t=max(0,min(1,(bottom-b.y)/b.h))
        let r=t<=split ? base+(middle-base)*t/split:middle+(end-middle)*(t-split)/(1-split)
        var out=Hit()
        guard octProject(&out,r,x,z,s,c,s,-c),octProject(&out,r,x,z,s,c,c,s)else{return nil}
        for a in axes {if !octProject(&out,r,x,z,s,c,a.nx,a.nz){return nil}}
        return out
    }
    private static func pentProject(_ out:inout Hit,_ r:Double,_ x:Double,_ z:Double,_ s:Double,_ c:Double,_ nx:Double,_ nz:Double,_ min:Double,_ max:Double)->Bool {
        let extent=L*abs(s*nx-c*nz)+W*abs(c*nx+s*nz)+R,u=x*nx+z*nz
        let ahead=r*max+extent-u,behind=u+extent-r*min
        if ahead<=0 || behind<=0{return false}
        if ahead<out.depth{out.depth=ahead;out.nx=nx;out.nz=nz}
        if behind<out.depth{out.depth=behind;out.nx = -nx;out.nz = -nz}
        return true
    }
    private static func pentContact(_ v:Spur,_ y:Double,_ x:Double,_ z:Double,_ s:Double,_ c:Double)->Hit? {
        if y>=v.h-0.035{return nil}
        let r=v.r+(0-v.r)*max(0,min(1,y/v.h))
        var out=Hit()
        for a in pentFaces {
            if !pentProject(&out,r,x,z,s,c,a.nx,a.nz,-1,CityProfiledRockProof.pentagonApothem){return nil}
        }
        var minF=Double.infinity,maxF = -Double.infinity,minR=Double.infinity,maxR = -Double.infinity
        for a in pentPoints {
            let f=s*a.nx-c*a.nz,b=c*a.nx+s*a.nz
            minF=min(minF,f);maxF=max(maxF,f);minR=min(minR,b);maxR=max(maxR,b)
        }
        guard pentProject(&out,r,x,z,s,c,s,-c,minF,maxF),pentProject(&out,r,x,z,s,c,c,s,minR,maxR)else{return nil}
        return out
    }
    /// Actual original `walls` branch for one stock player hull. The core
    /// and then four spurs use strict positive SAT depth, original axis and
    /// source spur order (not a union or minimum across shapes). The caller
    /// may not commit motion or permit overlaps/airborne from this result.
    func query(x worldX:Double,z worldZ:Double,altitude:Double,azimuth:Double,
               trig:PassReferenceTrig = .node24LinuxX64)throws->Pressure? {
        guard [worldX,worldZ,altitude,azimuth].allSatisfy(\.isFinite),
              (-Double.pi...Double.pi).contains(azimuth) else{throw Failure.invalid}
        let b=source
        if altitude+Self.H<=b.y{return nil}
        if altitude>=b.top-0.035 && !(b.area==6 && altitude<b.top+0.07*b.h && !spurs.isEmpty){return nil}
        let s=trig.sin(azimuth),c=trig.cos(azimuth)
        let ex=Self.R+Self.L*abs(s)+Self.W*abs(c),ez=Self.R+Self.L*abs(c)+Self.W*abs(s)
        let x=CityTileGrid.wrap(worldX-b.x),z=CityTileGrid.wrap(worldZ-b.z)
        if abs(x)>b.w*0.66+ex || abs(z)>depthBound+ez{return nil}
        var chosen:Hit?,part=Part.core
        if altitude<b.top-0.035{chosen=octContact(altitude,x,z,s,c)}
        if chosen==nil {
            for (i,v) in spurs.enumerated(){
                if let hit=Self.pentContact(v,altitude-b.y,x-v.x,z-v.z,s,c){chosen=hit;part = .spur(i);break}
            }
        }
        guard let hit=chosen else{return nil}
        let arm=Self.norm(Self.L,Self.W),nx=hit.nx,nz=hit.nz,d=hit.depth
        return .init(serial:b.serial,part:part,nx:nx,nz:nz,depth:d,forward:s*nx-c*nz,right:c*nx+s*nz,low:-arm,high:arm,
                     projectedX:CityTileGrid.wrap(worldX+nx*d),projectedZ:CityTileGrid.wrap(worldZ+nz*d))
    }
}
