import Foundation

/// Exact source-only null-profile rock cohort. The pinned producer evaluated
/// original rockProfile() for all 147 rocks and sealed 37 literal fallback
/// records. Do not infer this capability from kind or area, or instantiate
/// for an original profiled rock. No gameplay lease/owner/impulse is granted.
struct CityNullProfileRockContact {
    enum Failure:Error {case source,invalid}
    let collider:CityStaticCollider
    let ownerID:Int
    init(source:CityFullCollisionTile,serial:Int)throws {
        guard let pin=CityNullRockProof.records.first(where:{$0.serial==serial}),
              source.id==pin.owner,source.staticOwned.contains(serial),source.staticNearby.contains(serial),
              let b=source.staticRecords.first(where:{$0.serial==serial}),
              b.kind == .rock,b.area==pin.area,
              [b.x,b.y,b.z,b.w,b.d,b.h,b.top].map(\.bitPattern)==pin.words,
              b.extensionMouth==nil,b.heliosPost==nil,b.marketCounter==nil,b.tapeBeachShelter==nil,
              b.galleryLamp==nil,b.glasslineCourt==nil,b.meetGate==nil,b.districtFixture==nil,b.vistaSupport==nil,
              b.shelterId==nil,b.stage==nil,b.mouthRail==nil,b.orchidStem==nil,b.copperStem==nil
        else{throw Failure.source}
        guard (try CityTileGrid.owner(b.x,b.z))==pin.owner else{throw Failure.source}
        collider = .init(serial:b.serial,kind:b.kind.rawValue,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,h:b.h,top:b.top,area:b.area,
            extensionMouth:nil,heliosPost:nil,marketCounter:nil,meetGate:nil,rail:nil,tapeBeachShelter:nil,shelterId:nil)
        ownerID=pin.owner
    }
    /// Original ROCK broad-phase, even for nil rockProfile. The fallback
    /// rectangular core never replaces the wider negative candidate mask.
    var depthBound:Double{
        let b=collider
        return b.area==6 ? max(b.d*0.66,0.37*b.d+0.275*b.w):b.d*0.66
    }
    /// Original blocks.insideSolid literal fallback, inclusive vertical
    /// rejection and strict XZ margins, same answer for propPlacement.
    func contains(x:Double,y:Double,z:Double,margin:Double=0,propPlacement:Bool=false)throws->Bool {
        guard x.isFinite,y.isFinite,z.isFinite,margin.isFinite,(0...5).contains(margin)else{throw Failure.invalid}
        let b=collider
        return y>b.y && y<b.top &&
            abs(CityTileGrid.wrap(x-b.x))<b.w*0.5+margin &&
            abs(CityTileGrid.wrap(z-b.z))<b.d*0.5+margin
    }
    /// Original floorAt uses inclusive horizontal bounds, strict prior,
    /// and altitude+.27. Source rockTopContains returns null for this cohort, never false.
    func floor(x:Double,z:Double,altitude:Double,priorY:Double)throws->Double? {
        guard x.isFinite,z.isFinite,altitude.isFinite,priorY.isFinite else{throw Failure.invalid}
        let b=collider
        guard b.top>priorY,b.top<=altitude+0.27,
              abs(CityTileGrid.wrap(x-b.x))<=b.w*0.5,
              abs(CityTileGrid.wrap(z-b.z))<=b.d*0.5 else{return nil}
        return b.top
    }
    struct Pressure:Equatable {
        let hit:CityStockWallContact
        let forward,right,low,high:Double
    }
    private static let R=0.135,L=2.38-R,W=1.14-R,H=1.35
    private static func sign(_ x:Double)->Double{x==0 ? 0:x<0 ? -1:1}
    private static func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double{min(hi,max(lo,x))}
    private struct Rounded {let nx,nz,depth,arm:Double}
    private func rounded(_ x:Double,_ z:Double,_ hw:Double,_ hd:Double,_ s:Double,_ c:Double)->Rounded? {
        let R=Self.R,L=Self.L,W=Self.W
        var best=R*R,dx=0.0,dz=0.0,bx=0.0,bz=0.0
        // Exact corner order and opposing-vertex clamp from source
        // roundedContact. Preserve pressure lever, unlike old geometry-only
        // rounded query. Do not treat SAT-positive separated corners as hits.
        for i in [-1.0,1.0]{for j in [-1.0,1.0]{
            let u=x+i*L*s+j*W*c,v=z-i*L*c+j*W*s
            let a=Self.clamp(u,-hw,hw),b=Self.clamp(v,-hd,hd),m=u-a,n=v-b,dist=m*m+n*n
            if dist<best{best=dist;dx=m;dz=n;bx=a;bz=b}
            let X=i*hw-x,Z=j*hd-z
            let along=s*X-c*Z,across=c*X+s*Z
            let f=Self.clamp(along,-L,L)-along,r=Self.clamp(across,-W,W)-across,d=f*f+r*r
            if d<best{best=d;dx=s*f+c*r;dz = -c*f+s*r;bx=i*hw;bz=j*hd}
        }}
        if best==R*R{return nil}
        let gap=sqrt(best),nx=gap>1e-7 ? dx/gap:0,nz=gap>1e-7 ? dz/gap:0
        return .init(nx:nx,nz:nz,depth:R-gap,arm:(z-bz)*nx-(x-bx)*nz)
    }
    /// Only stock grounded-body geometric projection. Previous-Y underside,
    /// actual trip/endwise dynamics, subsequent wall candidates and commit
    /// remain in the original response owner (not guessed here).
    func query(x worldX:Double,z worldZ:Double,altitude:Double,azimuth:Double,
               trig:PassReferenceTrig = .node24LinuxX64)throws->Pressure? {
        guard worldX.isFinite,worldZ.isFinite,altitude.isFinite,azimuth.isFinite,
              (-Double.pi...Double.pi).contains(azimuth) else{throw Failure.invalid}
        let b=collider,R=Self.R,L=Self.L,W=Self.W
        if altitude+Self.H<=b.y || altitude>=b.top-0.035{return nil}
        let s=trig.sin(azimuth),c=trig.cos(azimuth),as_=abs(s),ac=abs(c)
        let ex=R+L*as_+W*ac,ez=R+L*ac+W*as_
        let hw=b.w*0.5,hd=b.d*0.5,x=CityTileGrid.wrap(worldX-b.x),z=CityTileGrid.wrap(worldZ-b.z)
        if abs(x)>b.w*0.66+ex || abs(z)>depthBound+ez{return nil}
        let dx=hw+ex-abs(x),dz=hd+ez-abs(z)
        if dx<=0 || dz<=0{return nil}
        let u=x*s-z*c,v=x*c+z*s
        let du=L+R+as_*hw+ac*hd-abs(u),dv=W+R+ac*hw+as_*hd-abs(v)
        if du<=0 || dv<=0{return nil}
        var depth=min(dx,dz,du,dv),reduced:Rounded?
        if depth<R{guard let e=rounded(x,z,hw,hd,s,c)else{return nil};reduced=e}
        var nx=0.0,nz=0.0,shape=CityStockWallContact.Shape.faceSAT
        if depth==dx{nx=x==0 ? 1:Self.sign(x)}
        else if depth==dz{nz=z==0 ? 1:Self.sign(z)}
        else if depth==du{nx=s*Self.sign(u);nz = -c*Self.sign(u)}
        else{nx=c*Self.sign(v);nz=s*Self.sign(v)}
        let low,high:Double
        if let e=reduced,abs(e.nx*nz-e.nz*nx)>1e-7 {
            nx=e.nx;nz=e.nz;depth=e.depth;low=e.arm;high=e.arm;shape = .roundedCorner
        }else{
            let centre=z*nx-x*nz,span=hw*abs(nz)+hd*abs(nx)
            let corner=depth<min(dx,dz),pin=centre+hw*Self.sign(nx)*nz-hd*Self.sign(nz)*nx
            low=corner ? pin:centre-span;high=corner ? pin:centre+span
        }
        let hit=CityStockWallContact(serial:b.serial,nx:nx,nz:nz,depth:depth,bottom:b.y,top:b.top,
             projectedX:CityTileGrid.wrap(worldX+nx*depth),projectedZ:CityTileGrid.wrap(worldZ+nz*depth),shape:shape)
        return .init(hit:hit,forward:s*nx-c*nz,right:c*nx+s*nz,low:low,high:high)
    }

    /// Original boomLength's literal rect fallback for this one record.
    /// Caller supplies already reduced allowed length in original source
    /// candidate order. Full camera source owner is unchanged.
    func cameraLimit(x worldX:Double,z worldZ:Double,sn:Double,cs:Double,y:Double,rise:Double,length:Double,allowed:Double)throws->Double {
        guard [worldX,worldZ,sn,cs,y,rise,length,allowed].allSatisfy(\.isFinite),
              abs(sn*sn+cs*cs-1)<1e-10,(0...7.53).contains(length),(0...length).contains(allowed)
        else{throw Failure.invalid}
        let b=collider,pad=0.37,x=CityTileGrid.wrap(b.x-worldX),z=CityTileGrid.wrap(b.z-worldZ)
        if abs(x)>b.w*0.66+pad+allowed || abs(z)>depthBound+pad+allowed{return allowed}
        let w=0.5*b.w+pad,d=0.5*b.d+pad
        if abs(x)>w+allowed || abs(z)>d+allowed{return allowed}
        let ix=abs(sn)<1e-8 ? 1e9 : -1/sn,iz=abs(cs)<1e-8 ? 1e9 : 1/cs,iy=abs(rise)<1e-8 ? 1e9:length/rise
        let x0=(x-w)*ix,x1=(x+w)*ix,z0=(z-d)*iz,z1=(z+d)*iz
        let y0=(b.y-y-0.28)*iy,y1=(b.top-y+0.28)*iy
        let first=max(0,min(x0,x1),min(y0,y1),min(z0,z1))
        let last=min(allowed,max(x0,x1),max(y0,y1),max(z0,z1))
        return first<last ? first:allowed
    }
}
