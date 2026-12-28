import Foundation

/// Deliberately isolated original City contact queries. No vehicle movement,
/// impulse, recovery policy, breakable state, render or network authority.
enum CityContactScope: Equatable {case stockStreet,prototype,ridge,online,propPlacement}
enum CityContactError: Error,Equatable {case unsupportedScope,inactiveOwner,invalidInput,invalidSourceCollider}
enum CitySupportKind: Equatable {
    case terrain,solid(Int),mouthRail(Int),pool(Int)
}
struct CityFloorSupport: Equatable {
    let y,gx,gz:Double
    let kind:CitySupportKind
}
struct CityStockWallContact: Equatable {
    enum Shape:Equatable {case faceSAT,roundedCorner}
    let serial:Int
    let nx,nz,depth,bottom,top,projectedX,projectedZ:Double
    let shape:Shape
}

/// Actual constants from the pinned bundled Node24 source. The mouth
/// derivative is -mountainSampler(14).grade(2400)*approach, NOT the
/// standalone Canyon reference. No runtime host-profile switch.
private enum CityContactReference {
    static let mouthSlope=Double(bitPattern:0x4013496e9b5a2bc8)
    static let mouthBase=Double(bitPattern:0x3f740423a0000000)
    static let tan15=Double(bitPattern:0x3fd126145e9ecd56)
    static let diag=Double(bitPattern:0x3fe76cf5d0b09955)
    static let guardHeight=0.8,railThickness=1.31
    static let radius=0.135
    static let length=2.38-radius,width=1.14-radius,height=1.35
    static func clamp(_ x:Double,_ lo:Double,_ hi:Double)->Double {max(lo,min(hi,x))}
    static func sign(_ x:Double)->Double{x==0 ? x:x<0 ? -1:1}
    static func reach(_ f:Double,_ r:Double)->Double{radius+length*abs(f)+width*abs(r)}
}

/// Owns the ONE existing world cache. Queries can only use its current
/// immutable window with the same archive records; cannot accept an injected
/// geometry, an old window or a different archive's collider table.
@MainActor
final class CityContactOwner {
    private let archive:CityTileArchive
    private let cache:CityTileCache
    init(archive:CityTileArchive,capacity:Int=2,scope:CityContactScope = .stockStreet)throws {
        guard scope == .stockStreet else{throw CityContactError.unsupportedScope}
        self.archive=archive;cache=try CityTileCache(archive:archive,capacity:capacity)
    }
    @discardableResult func begin()->CityTileLease{cache.begin()}
    @discardableResult func admit(_ ids:[Int],lease:CityTileLease)throws->CityTileWindow?{try cache.admit(ids,lease:lease)}
    @discardableResult func retire(_ lease:CityTileLease)->Bool{cache.retire(lease)}
    func accepts(_ window:CityTileWindow)->Bool{cache.accepts(window)}
    private func live(_ lease:CityTileLease)throws->CityTileWindow {
        guard let w=cache.window(for:lease),cache.accepts(w)else{throw CityContactError.inactiveOwner}
        return w
    }
    private func validAltitude(_ y:Double)throws {
        guard y.isFinite,(-100...500).contains(y)else{throw CityContactError.invalidInput}
    }

    /// The actual original floorAt support selector in this exact scope,
    /// not a base terrain approximation or a full City/ridge contact solver.
    /// No painted ramp decks in these four owner chunks; actual pools and
    /// the rotated mouth rails are distinct physical surfaces.
    func floor(x:Double,z:Double,altitude:Double,lease:CityTileLease)throws->CityFloorSupport{
        let window=try live(lease)
        try validAltitude(altitude)
        let id=try CityTileGrid.owner(x,z),tile=try window.tile(id)
        guard tile.floorRamps.isEmpty else{throw CityContactError.unsupportedScope}
        var y=try window.baseHeight(x:x,z:z),kind=CitySupportKind.terrain
        for serial in tile.staticNearby{
            guard let slab=archive.staticCollider(serial)else{throw CityContactError.invalidSourceCollider}
            if slab.rail != nil{
                if slab.top<=y || slab.y>altitude+0.27 || !mouthContains(slab,x,z,0){continue}
                let top=try mouthTop(slab,x,z,window)
                if top>y && top<=altitude+0.27{y=top;kind = .mouthRail(serial)}
                continue
            }
            if slab.top<=y || slab.top>altitude+0.27{continue}
            // Actual source floor uses inclusive slab boundaries and no trim.
            let dx=CityTileGrid.wrap(x-slab.x),dz=CityTileGrid.wrap(z-slab.z)
            if abs(dx)<=slab.w*0.5 && abs(dz)<=slab.d*0.5 {y=slab.top;kind = .solid(serial)}
        }
        let gradient=kind == .terrain ? try window.baseGradient(x:x,z:z):(gx:0.0,gz:0.0)
        var support=CityFloorSupport(y:y,gx:gradient.gx,gz:gradient.gz,kind:kind)
        if let pool=tile.pool {support=poolSupport(pool,x,z,altitude,support)}
        // Original dawnDialCourtFloor and parkingFloor bounds are outside
        // all four admitted tiles, including their periodic images.
        return support
    }

    /// Original poolFloor's regular 12-sided physical basin, including
    /// exact clipped corners, inner slope, flat center, and raised rim.
    private func poolSupport(_ pool: CityPoolFeature,_ x:Double,_ z:Double,_ altitude:Double,
                             _ old:CityFloorSupport)->CityFloorSupport {
        let u=CityTileGrid.wrap(x-pool.x),v=CityTileGrid.wrap(z-pool.z),a=abs(u),b=abs(v),r=pool.r
        if a>r || b>r{return old}
        let tan15=CityContactReference.tan15,diag=CityContactReference.diag
        let side=max(a,b)+tan15*min(a,b),corner=diag*(a+b),d=max(side,corner)
        if d>r{return old}
        let rim=d>=r-0.69,gradient=rim ? 0:0.047/(r-0.69-0.35)
        let y=pool.y+(rim ? 0.36:0.29+gradient*max(0,d-0.35))
        if y<=old.y || y>altitude+0.44{return old}
        let slope=d<=0.35 ? 0:gradient
        return .init(y:y,
            gx:slope*CityContactReference.sign(u)*(corner>side ? diag:a>=b ? 1:tan15),
            gz:slope*CityContactReference.sign(v)*(corner>side ? diag:a>=b ? tan15:1),
            kind:.pool(pool.index))
    }

    /// Original mouthRailContains (strict oriented bounds, not its AABB).
    private func mouthContains(_ slab:CityStaticCollider,_ x:Double,_ z:Double,_ margin:Double)->Bool {
        guard let r=slab.rail else{return false}
        let X=CityTileGrid.wrap(x-slab.x),Z=CityTileGrid.wrap(z-slab.z)
        return abs(X*r.c-Z*r.s)<r.hw+margin && abs(X*r.s+Z*r.c)<r.hd+margin
    }

    /// Original dynamic mouthRoof rail top at a point; source projection
    /// onto the actual rail segment, then real terrain feather at station
    /// <24. Distinct from the full raised-ridge route's solver.
    private func mouthTop(_ slab:CityStaticCollider,_ x:Double,_ z:Double,_ window:CityTileWindow)throws->Double {
        guard let r=slab.rail,r.gate.id=="ridge14",r.gate.index==14,r.gate.dir == -1,
              r.from>=0,r.to<=18 else{throw CityContactError.invalidSourceCollider}
        let X=CityTileGrid.wrap(x-slab.x),Z=CityTileGrid.wrap(z-slab.z)
        let u=CityContactReference.clamp(X*r.c-Z*r.s,-r.hw,r.hw)
        let v=CityContactReference.clamp(X*r.s+Z*r.c,-r.hd,r.hd)
        let d=CityContactReference.clamp(CityTileGrid.wrap(slab.z+v*r.c-u*r.s-r.gate.z)*r.gate.dir,r.from,r.to)
        let lateral=slab.x+u*r.c+v*r.s
        let base=try window.baseHeight(x:r.gate.x,z:r.gate.z)
        guard base==CityContactReference.mouthBase else{throw CityContactError.invalidSourceCollider}
        let f=d/128
        let rise=11*f*f*(3-2*f)+CityContactReference.mouthSlope*f*f*(f-1)
        let y=base+rise
        let ground=try window.baseHeight(x:lateral,z:r.gate.z+r.gate.dir*d)
        let feather=1-d/24
        return y+(ground-y)*(feather*feather)+CityContactReference.guardHeight
    }

    /// Actual original blocks.insideSolid for active stock street recovery/
    /// contact samples. Margin bounded to the original 5 m spatial apron.
    /// No propPlacement, dynamic shelter state or other unqualified shapes.
    func insideSolid(x:Double,y:Double,z:Double,margin:Double=0,lease:CityTileLease)throws->Bool {
        let window=try live(lease)
        try validAltitude(y)
        guard margin.isFinite,(0...5).contains(margin)else{throw CityContactError.invalidInput}
        for serial in try window.nearbyStaticIDs(x:x,z:z) {
            guard let b=archive.staticCollider(serial)else{throw CityContactError.invalidSourceCollider}
            if y<=b.y || y>=b.top ||
                abs(CityTileGrid.wrap(x-b.x))>=b.w*0.5+margin ||
                abs(CityTileGrid.wrap(z-b.z))>=b.d*0.5+margin{continue}
            if b.rail==nil{return true}
            if !mouthContains(b,x,z,margin){continue}
            let top=try mouthTop(b,x,z,window)
            if y<top && y>top-CityContactReference.railThickness{return true}
        }
        return false
    }

    /// One actual source stock-body wall geometric overlap, BEFORE source
    /// strike/impulse or underside-flight handling. Only an authoritative
    /// broad-phase serial from the CURRENT window can enter the SAT path.
    /// No full wall-loop correction (which changes subsequent contacts).
    /// Caller may query each candidate at a fixed pose, never apply these
    /// as a purported sequential driving solver.
    func stockWallContact(serial:Int,x:Double,z:Double,altitude:Double,azimuth:Double,
                          lease:CityTileLease)throws->CityStockWallContact?{
        let window=try live(lease)
        try validAltitude(altitude)
        guard azimuth.isFinite,(-Double.pi...Double.pi).contains(azimuth)else{throw CityContactError.invalidInput}
        guard let b=archive.staticCollider(serial)else{throw CityContactError.invalidSourceCollider}
        guard try window.wallCandidateIDs(x:x,z:z).contains(serial)else{return nil}
        return try bodyOverlap(b,x,z,altitude,azimuth,window)
    }
    private struct Rounded {let nx,nz,depth:Double}
    /// Exact source rounded core separation check; SAT alone can report
    /// false corner contacts near radius .135 m.
    private func rounded(_ x:Double,_ z:Double,_ hw:Double,_ hd:Double,_ s:Double,_ c:Double)->Rounded? {
        let R=CityContactReference.radius,L=CityContactReference.length,W=CityContactReference.width
        var best=R*R,dx=0.0,dz=0.0
        for i in [-1.0,1.0]{for j in [-1.0,1.0]{
            let u=x+i*L*s+j*W*c,v=z-i*L*c+j*W*s
            let a=CityContactReference.clamp(u,-hw,hw),b=CityContactReference.clamp(v,-hd,hd)
            let m=u-a,n=v-b,dist=m*m+n*n
            if dist<best{best=dist;dx=m;dz=n}
            let X=i*hw-x,Z=j*hd-z
            let along=s*X-c*Z,across=c*X+s*Z
            let f=CityContactReference.clamp(along,-L,L)-along,r=CityContactReference.clamp(across,-W,W)-across
            let d=f*f+r*r
            if d<best{best=d;dx=s*f+c*r;dz = -c*f+s*r}
        }}
        if best==R*R{return nil}
        let gap=sqrt(best)
        return .init(nx:gap>1e-7 ? dx/gap:0,nz:gap>1e-7 ? dz/gap:0,depth:R-gap)
    }
    private func bodyOverlap(_ b:CityStaticCollider,_ worldX:Double,_ worldZ:Double,_ altitude:Double,
                             _ azimuth:Double,_ window:CityTileWindow)throws->CityStockWallContact? {
        let R=CityContactReference.radius,L=CityContactReference.length,W=CityContactReference.width,height=CityContactReference.height
        if altitude+height<=b.y || altitude>=b.top-0.035{return nil}
        let sn=sin(azimuth),cs=cos(azimuth)
        let ex=CityContactReference.reach(sn,cs),ez=CityContactReference.reach(cs,sn)
        let trim=b.kind=="tower" ? 0.21:0
        var x=CityTileGrid.wrap(worldX-b.x),z=CityTileGrid.wrap(worldZ-b.z)
        var hw=b.w*0.5+trim,hd=b.d*0.5+trim
        var dx=hw+ex-abs(x),dz=hd+ez-abs(z)
        if dx<=0 || dz<=0{return nil}
        var s=sn,c=cs
        if let rail=b.rail{
            let u=x*rail.c-z*rail.s
            z=x*rail.s+z*rail.c;x=u
            s=sn*rail.c+cs*rail.s;c=cs*rail.c-sn*rail.s
            hw=rail.hw;hd=rail.hd
            dx=hw+CityContactReference.reach(s,c)-abs(x)
            dz=hd+CityContactReference.reach(c,s)-abs(z)
            if dx<=0 || dz<=0{return nil}
        }
        let absS=abs(s),absC=abs(c)
        let u=x*s-z*c,v=x*c+z*s
        let du=L+R+absS*hw+absC*hd-abs(u)
        let dv=W+R+absC*hw+absS*hd-abs(v)
        if du<=0 || dv<=0{return nil}
        var depth=min(dx,dz,du,dv),reduced:Rounded?
        if depth<R {
            guard let corner=rounded(x,z,hw,hd,s,c)else{return nil}
            reduced=corner
        }
        let top=b.rail != nil ? try mouthTop(b,worldX,worldZ,window):b.top
        let bottom=b.rail != nil ? top-CityContactReference.railThickness:b.y
        if b.rail != nil && (altitude>=top-0.035 || altitude+height<=bottom){return nil}
        var nx=0.0,nz=0.0
        // Original deterministic tie order dx, dz, du, dv.
        if depth==dx{nx=x==0 ? 1:CityContactReference.sign(x)}
        else if depth==dz{nz=z==0 ? 1:CityContactReference.sign(z)}
        else if depth==du{nx=s*CityContactReference.sign(u);nz = -c*CityContactReference.sign(u)}
        else{nx=c*CityContactReference.sign(v);nz=s*CityContactReference.sign(v)}
        var shape=CityStockWallContact.Shape.faceSAT
        if let corner=reduced,abs(corner.nx*nz-corner.nz*nx)>1e-7 {
            nx=corner.nx;nz=corner.nz;depth=corner.depth;shape = .roundedCorner
        }
        if let rail=b.rail{
            let globalX=nx*rail.c+nz*rail.s
            nz=nz*rail.c-nx*rail.s;nx=globalX
        }
        return .init(serial:b.serial,nx:nx,nz:nz,depth:depth,bottom:bottom,top:top,
            projectedX:CityTileGrid.wrap(worldX+nx*depth),projectedZ:CityTileGrid.wrap(worldZ+nz*depth),shape:shape)
    }
}
