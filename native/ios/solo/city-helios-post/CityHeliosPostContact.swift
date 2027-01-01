import Foundation

/// Source-bound narrow geometry/pressure seam for the 25 actual Helios
/// pool mast/lamps. Not a tile lease, response owner, broadphase replacement,
/// shape whitelist, or permission to admit a sector. The original owner
/// must supply an authenticated candidate record in source list order.
struct CityHeliosPostContact {
    enum Failure:Error {case source,invalid}
    let collider:CityStaticCollider
    let ownerID,poolIndex:Int
    private struct Pool {let owner:Int,x,z,r:Double}
    private static let pools=[
        Pool(owner:170,x:-52,z:76,r:12),Pool(owner:171,x:46,z:75,r:11),
        Pool(owner:153,x:46,z:-76,r:10),Pool(owner:152,x:-56,z:-94,r:9),
        Pool(owner:172,x:202,z:63,r:8)
    ]
    /// Check all shape flags and the exact authored post transform.
    /// Full store/source projection remains the caller's authenticated owner.
    init(source:CityFullCollisionTile,serial:Int)throws {
        guard (1242...1266).contains(serial) else{throw Failure.source}
        let i=(serial-1242)/5,j=(serial-1242)%5,p=Self.pools[i]
        guard source.id==p.owner,source.region==4,source.staticOwned.contains(serial),source.staticNearby.contains(serial),
              let b=source.staticRecords.first(where:{$0.serial==serial}),let pool=source.pool,
              pool.index==i,pool.x==p.x,pool.z==p.z,pool.r==p.r,pool.y==0,
              b.kind == .sceneProp,b.area==4,b.heliosPost==true,b.extensionMouth==nil,b.marketCounter==nil,
              b.tapeBeachShelter==nil,b.galleryLamp==nil,b.glasslineCourt==nil,b.meetGate==nil,
              b.districtFixture==nil,b.vistaSupport==nil,b.shelterId==nil,b.stage==nil,b.mouthRail==nil,
              b.orchidStem==nil,b.copperStem==nil else{throw Failure.source}
        // Pinned source positions: radius-.69 at the four cardinal vertices;
        // source trigonometric residue is below a coordinate ULP here.
        let reach=p.r-0.69,xy:[SIMD2<Double>]=[.init(p.x,p.z),.init(p.x+reach,p.z),.init(p.x,p.z+reach),.init(p.x-reach,p.z),.init(p.x,p.z-reach)]
        let y=j==0 ? 0.24:0.36,w=j==0 ? 0.79:0.37,h=j==0 ? 4.3:2.4
        guard b.x==xy[j].x,b.z==xy[j].y,b.y==y,b.w==w,b.d==w,b.h==h,b.top==y+h,
              let projected=CityCollisionSourceProjection(source:source).staticGeometry(serial) else{throw Failure.source}
        collider=projected;ownerID=p.owner;poolIndex=i
    }
    /// Source blocks.insideSolid uses a rectangular extent for these
    /// sceneProp records even where the *visual* mast is round.
    /// Prop placement MUST skip heliosPost, to retain existing movable IDs.
    func contains(x:Double,y:Double,z:Double,margin:Double=0,propPlacement:Bool=false)throws->Bool {
        guard x.isFinite,y.isFinite,z.isFinite,margin.isFinite,(0...5).contains(margin)else{throw Failure.invalid}
        if propPlacement{return false}
        let b=collider
        return y>b.y && y<b.top &&
            abs(CityTileGrid.wrap(x-b.x))<b.w*0.5+margin &&
            abs(CityTileGrid.wrap(z-b.z))<b.d*0.5+margin
    }
    /// Original floorAt uses inclusive horizontal bounds, strict prior,
    /// and altitude+.27 (not the pool basin's .44).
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
}
