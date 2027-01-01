import Foundation

/// Source-only, exactly three owner packs. No admission, movement, collision
/// cache or new vehicle/ridge/rounded response. Geometry from sealed packs;
/// actual tiled source height is supplied by the existing height authority.
struct CityExitRectangleGeometry {
    enum Failure:Error,Equatable {case owner,shape(Int),coordinate,mouth(Int),rounded(Int)}
    typealias Elevation=(Double,Double)throws->Double
    static let owners=[184,205,207]
    static let members:[Int:[Int]]=[
        184:[465,683,685,837,838,839,840,841,842,843,844,845,846,847,848,849],
        205:[527,528,529],
        207:[532,1291,1292,1293,1294,1295,1296,1297,1298,1299,1300,1301,1302,1303]]
    private static let rails1:Set<Int>=[837,838,843,844],rails11:Set<Int>=[1291,1292,1297,1298]
    private static let radius=0.135,length=2.38-radius,width=1.14-radius,height=1.35
    private let tile:CityFullCollisionTile
    init(_ tile:CityFullCollisionTile)throws{
        guard let exact=Self.members[tile.id],tile.staticNearby==exact,tile.staticRecords.map(\.serial)==exact,
              tile.ramps.isEmpty,tile.pool==nil else{throw Failure.owner}
        for b in tile.staticRecords{
            let expected:CityFullStaticKind=b.serial==465 ? .marble:[683,685].contains(b.serial) ? .column:(527...532).contains(b.serial) ? .house:.portal
            guard b.kind==expected,b.area==(tile.id==184 ? 3:7),b.top==b.y+b.h,b.w>0,b.d>0,b.h>0,
                  b.heliosPost==nil,b.marketCounter==nil,b.tapeBeachShelter==nil,b.galleryLamp==nil,b.glasslineCourt==nil,b.meetGate==nil,
                  b.districtFixture==nil,b.vistaSupport==nil,b.shelterId==nil,b.stage==nil,b.orchidStem==nil,b.copperStem==nil,
                  (b.serial>=1291 ? b.extensionMouth==true:b.extensionMouth==nil) else{throw Failure.shape(b.serial)}
            if Self.rails1.contains(b.serial) || Self.rails11.contains(b.serial){
                guard let r=b.mouthRail else{throw Failure.shape(b.serial)}
                let g=r.g,first=Self.rails1.contains(b.serial)
                guard g.index==(first ? 1:11),g.id==(first ? "ridge1":"ridge11"),g.x==(first ? -540:60),g.z==(first ? 225:255),
                      g.dir==(first ? -1:1),g.pose==(first ? 2:12),g.layout==(first ? 1:2),g.roadWidth==(first ? 6.4:8.9),
                      (r.side==1 || r.side == -1),((r.from==0&&r.to==16)||(r.from==16&&r.to==18)),
                      abs(r.c*r.c+r.s*r.s-1)<1e-12,r.hw>0,r.hd>0 else{throw Failure.mouth(b.serial)}
            }else if b.mouthRail != nil{throw Failure.shape(b.serial)}
        }
        self.tile=tile
    }
    func record(_ serial:Int)throws->CityFullStaticRecord{
        guard let r=tile.staticRecords.first(where:{$0.serial==serial})else{throw Failure.shape(serial)}
        return r
    }
    private func local(_ x:Double,_ z:Double)throws{
        guard try CityTileGrid.owner(x,z)==tile.id else{throw Failure.coordinate}
    }
    private func validElevation(_ y:Double)throws{
        guard y.isFinite,(-100...500).contains(y)else{throw Failure.coordinate}
    }
    private static func sign(_ x:Double)->Double{x==0 ? x:x<0 ? -1:1}
    private static func clamp(_ n:Double,_ a:Double,_ b:Double)->Double{max(a,min(b,n))}
    private static func reach(_ f:Double,_ r:Double)->Double{radius+length*abs(f)+width*abs(r)}
    private static func contains(_ b:CityFullStaticRecord,_ x:Double,_ z:Double,_ margin:Double)->Bool{
        guard let r=b.mouthRail else{return false}
        let X=CityTileGrid.wrap(x-b.x),Z=CityTileGrid.wrap(z-b.z)
        return abs(X*r.c-Z*r.s)<r.hw+margin&&abs(X*r.s+Z*r.c)<r.hd+margin
    }
    /// Exact ridge1/11 original mouthHeight on the projected rail segment.
    /// Source -mountainSampler(index).grade(2400)*128 bits (Node24).
    /// The height at the actual gate is checked against the sealed sampler.
    func mouthTop(serial:Int,x:Double,z:Double,elevation:Elevation)throws->Double{
        let b=try record(serial)
        guard let r=b.mouthRail else{throw Failure.mouth(serial)}
        let X=CityTileGrid.wrap(x-b.x),Z=CityTileGrid.wrap(z-b.z)
        let u=Self.clamp(X*r.c-Z*r.s,-r.hw,r.hw),v=Self.clamp(X*r.s+Z*r.c,-r.hd,r.hd)
        let station=Self.clamp(CityTileGrid.wrap(b.z+v*r.c-u*r.s-r.g.z)*r.g.dir,r.from,r.to)
        let base=try elevation(r.g.x,r.g.z),slope:Double,expected:Double
        switch r.g.index{
        case 1:slope=Double(bitPattern:0x400bf904565942a4);expected=0
        case 11:slope=Double(bitPattern:0x3ff5353e074f2e9a);expected=Double(bitPattern:0x3f6461f2e0000000)
        default:throw Failure.mouth(serial)
        }
        guard base==expected else{throw Failure.mouth(serial)}
        let f=station/128,y=base+(11*f*f*(3-2*f)+slope*f*f*(f-1))
        let ground=try elevation(b.x+u*r.c+v*r.s,r.g.z+r.g.dir*station)
        let feather=1-station/24
        return y+(ground-y)*(feather*feather)+0.8
    }
    func floor(x:Double,z:Double,altitude:Double,elevation:Elevation)throws->CityFloorSupport{
        try local(x,z);try validElevation(altitude)
        var y=try elevation(x,z),kind=CitySupportKind.terrain
        for b in tile.staticRecords{
            if b.mouthRail != nil{
                if b.top<=y || b.y>altitude+0.27 || !Self.contains(b,x,z,0){continue}
                let top=try mouthTop(serial:b.serial,x:x,z:z,elevation:elevation)
                if top>y && top<=altitude+0.27{y=top;kind = .mouthRail(b.serial)}
            }else if b.top>y && b.top<=altitude+0.27 &&
                abs(CityTileGrid.wrap(x-b.x))<=b.w*0.5 && abs(CityTileGrid.wrap(z-b.z))<=b.d*0.5{
                y=b.top;kind = .solid(b.serial)
            }
        }
        let gx=kind == .terrain ? 0.5 * (try elevation(x+1,z)-elevation(x-1,z)):0
        let gz=kind == .terrain ? 0.5 * (try elevation(x,z+1)-elevation(x,z-1)):0
        return .init(y:y,gx:gx,gz:gz,kind:kind)
    }
    func insideSolid(x:Double,y:Double,z:Double,margin:Double,elevation:Elevation)throws->Bool{
        try local(x,z);try validElevation(y)
        guard margin.isFinite,(0...5).contains(margin)else{throw Failure.coordinate}
        for b in tile.staticRecords{
            if y<=b.y || y>=b.top || abs(CityTileGrid.wrap(x-b.x))>=b.w*0.5+margin || abs(CityTileGrid.wrap(z-b.z))>=b.d*0.5+margin{continue}
            if b.mouthRail==nil{return true}
            if Self.contains(b,x,z,margin){
                let top=try mouthTop(serial:b.serial,x:x,z:z,elevation:elevation)
                if y<top&&y>top-1.31{return true}
            }
        }
        return false
    }
    /// Source negative rounded-corner test retained solely to reject SAT
    /// false positives or fail closed for an angled rounded response. No
    /// rounded arm/impulse is introduced in this candidate.
    private static func roundedNormal(_ x:Double,_ z:Double,_ hw:Double,_ hd:Double,_ s:Double,_ c:Double)->SIMD2<Double>?{
        let R=radius,L=length,W=width
        var best=R*R,dx=0.0,dz=0.0
        for i in [-1.0,1.0]{for j in [-1.0,1.0]{
            let u=x+i*L*s+j*W*c,v=z-i*L*c+j*W*s
            let a=clamp(u,-hw,hw),b=clamp(v,-hd,hd),m=u-a,n=v-b,dist=m*m+n*n
            if dist<best{best=dist;dx=m;dz=n}
            let X=i*hw-x,Z=j*hd-z,along=s*X-c*Z,across=c*X+s*Z
            let f=clamp(along,-L,L)-along,r=clamp(across,-W,W)-across,d=f*f+r*r
            if d<best{best=d;dx=s*f+c*r;dz = -c*f+s*r}
        }}
        if best==R*R{return nil}
        let gap=sqrt(best)
        return .init(gap>1e-7 ? dx/gap:0,gap>1e-7 ? dz/gap:0)
    }
    /// World normal and local pressure geometry are kept distinct. Use
    /// forward/right/pressureLow/High in the EXISTING grounded force tail.
    struct Face {
        let hit:CityStockWallContact
        let forward,right,pressureLow,pressureHigh:Double
    }
    func face(serial:Int,x worldX:Double,z worldZ:Double,altitude:Double,azimuth:Double,
              trig:PassReferenceTrig,elevation:Elevation)throws->Face?{
        try local(worldX,worldZ);try validElevation(altitude)
        guard azimuth.isFinite,(-Double.pi...Double.pi).contains(azimuth)else{throw Failure.coordinate}
        let b=try record(serial),R=Self.radius,L=Self.length,W=Self.width,height=Self.height
        if altitude+height<=b.y || altitude>=b.top-0.035{return nil}
        let sn=trig.sin(azimuth),cs=trig.cos(azimuth),ex=Self.reach(sn,cs),ez=Self.reach(cs,sn)
        var x=CityTileGrid.wrap(worldX-b.x),z=CityTileGrid.wrap(worldZ-b.z),hw=b.w*0.5,hd=b.d*0.5
        var dx=hw+ex-abs(x),dz=hd+ez-abs(z)
        if dx<=0 || dz<=0{return nil}
        var s=sn,c=cs
        if let r=b.mouthRail{
            let X=x*r.c-z*r.s;z=x*r.s+z*r.c;x=X
            s=sn*r.c+cs*r.s;c=cs*r.c-sn*r.s;hw=r.hw;hd=r.hd
            dx=hw+Self.reach(s,c)-abs(x);dz=hd+Self.reach(c,s)-abs(z)
            if dx<=0 || dz<=0{return nil}
        }
        let u=x*s-z*c,v=x*c+z*s
        let du=L+R+abs(s)*hw+abs(c)*hd-abs(u),dv=W+R+abs(c)*hw+abs(s)*hd-abs(v)
        if du<=0 || dv<=0{return nil}
        let depth=min(dx,dz,du,dv),shallow=depth<R
        var rounded:SIMD2<Double>?
        if shallow{
            guard let normal=Self.roundedNormal(x,z,hw,hd,s,c)else{return nil}
            rounded=normal
        }
        let top=b.mouthRail != nil ? try mouthTop(serial:serial,x:worldX,z:worldZ,elevation:elevation):b.top
        let bottom=b.mouthRail != nil ? top-1.31:b.y
        if b.mouthRail != nil && (altitude>=top-0.035 || altitude+height<=bottom){return nil}
        var nx=0.0,nz=0.0
        if depth==dx{nx=x==0 ? 1:Self.sign(x)}
        else if depth==dz{nz=z==0 ? 1:Self.sign(z)}
        else if depth==du{nx=s*Self.sign(u);nz = -c*Self.sign(u)}
        else{nx=c*Self.sign(v);nz=s*Self.sign(v)}
        if let r=rounded,abs(r.x*nz-r.y*nx)>1e-7{throw Failure.rounded(serial)}
        let forward=s*nx-c*nz,right=c*nx+s*nz
        let centre=z*nx-x*nz,span=hw*abs(nz)+hd*abs(nx)
        let corner=depth<min(dx,dz),pin=centre+hw*Self.sign(nx)*nz-hd*Self.sign(nz)*nx
        let low=corner ? pin:centre-span,high=corner ? pin:centre+span
        if let r=b.mouthRail{let X=nx*r.c+nz*r.s;nz=nz*r.c-nx*r.s;nx=X}
        let hit=CityStockWallContact(serial:serial,nx:nx,nz:nz,depth:depth,bottom:bottom,top:top,
            projectedX:CityTileGrid.wrap(worldX+nx*depth),projectedZ:CityTileGrid.wrap(worldZ+nz*depth),shape:.faceSAT)
        return .init(hit:hit,forward:forward,right:right,pressureLow:low,pressureHigh:high)
    }
}
