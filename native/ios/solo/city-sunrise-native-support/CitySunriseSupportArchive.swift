import Foundation

/// Exact pin for eight original Sunrise tape halo owners. No active City
/// lease, stage, visual owner or general collision authority. Immutable four-
/// owner candidates reuse retained data; all query methods are disk-free.
@MainActor final class CitySunriseSupportArchive {
    enum Failure:Error,Equatable {case manifest,leaf(Int),coordinate,unavailableOwner(Int),foreignWindow,mouthRail(Int),unsupportedPool(Int),spawn,curb,stale,unsupportedRampWall,unsupportedStaticWall,sequence}
    struct Spawn:Decodable {let x,z,azimuth,altitude:Double;let seat,seed,variant:Int}
    private struct Directory:Decodable {
        struct Entry:Decodable {let id:Int,name:String,bytes:Int,sha256:String,slabCount:Int}
        let version:Int,sourceRevision,sourceTree,sourceTapeSHA256:String,spawn:Spawn,owners:[Entry]
    }
    fileprivate struct Rail:Decodable {let c,s,hw,hd:Double}
    fileprivate struct Slab:Decodable {let id:Int,kind:String,x,z,y,w,d,top:Double,rail:Rail?}
    fileprivate struct Pool:Decodable {let id:Int,x,z,y,r:Double}
    fileprivate struct Tile:Decodable {let id:Int,slabs:[Slab],ramps:[Int],pool:Pool?}
    fileprivate struct Resident {let height:Data,source:Tile,sourceBytes:Int}
    struct Window {
        fileprivate let identity:UUID,tiles:[Int:Resident]
        var ownerIDs:[Int]{tiles.keys.sorted()}
        var heightBytes:Int{tiles.count*CityFullHeightStore.tileBytes}
        var sourceBytes:Int{tiles.values.reduce(0){$0+$1.sourceBytes}}
    }
    enum Structure:Equatable {case slab(Int),pool(Int)}
    struct Support:Equatable {
        let y,gx,gz:Double,structure:Structure?,rampID:Int?
        func flightFloor()throws->CityCenteredRampFlight.Floor{
            let id:Int?
            switch structure {case nil:id=nil;case .slab(let n):id=n;case .pool(let n):throw Failure.unsupportedPool(n)}
            return .init(y:y,gx:gx,gz:gz,structureSerial:id,rampID:rampID,banked:false)
        }
    }
    struct GroundSample {let y,gx,gz,street:Double}
    static let sourceOwners=[134,135,152,153,170,171,188,189]
    static let manifestSHA="35842f6d2142aeb74a02c75dbc3dce126b6fc2bef2f04fb74a19af75bb5caeaf"
    private let directory:Directory,root:URL,store:CityFullHeightStore,bends:[Float],identity=UUID()
    private(set) var verifiedLeafReads=0
    var verifiedHeightReads:Int{store.verifiedReads}
    var spawn:Spawn{directory.spawn}
    private static func read(_ url:URL,_ limit:Int)throws->Data{
        let f=try FileHandle(forReadingFrom:url);defer{try? f.close()}
        guard let data=try f.read(upToCount:limit+1),data.count<=limit else{throw Failure.manifest}
        return data
    }
    init(supportURL:URL,heightURL:URL,heightManifestURL:URL,bendsURL:URL)throws{
        try CitySourceRampFloor.qualify()
        let d=try Self.read(supportURL,4096)
        guard CityArchiveDigest.hex(d)==Self.manifestSHA,
              let dir=try? JSONDecoder().decode(Directory.self,from:d),dir.version==1,
              dir.sourceRevision==CitySourceRampData.sourceRevision,dir.sourceTree==CitySourceRampData.sourceTree,
              dir.sourceTapeSHA256=="da49e819c2537b6c727c0f176eb818d1943255a4bdb17768ced8238131761996",
              dir.owners.map(\.id)==Self.sourceOwners,dir.owners.allSatisfy({$0.name=="owner-\($0.id).json" && $0.bytes>0 && $0.bytes<=4096 && $0.sha256.count==64 && $0.slabCount>0}),
              dir.spawn.x==6,dir.spawn.z == -189,dir.spawn.azimuth==Double.pi,dir.spawn.altitude.bitPattern==0,
              dir.spawn.seat==0,dir.spawn.seed==668,dir.spawn.variant==31 else{throw Failure.manifest}
        let b=try Self.read(bendsURL,2880)
        guard b.count==2880,CityFullHeightDigest.hex(b)=="2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8" else{throw Failure.manifest}
        var words:[Float]=[];words.reserveCapacity(720)
        for p in stride(from:0,to:2880,by:4){let n=UInt32(b[p])|UInt32(b[p+1])<<8|UInt32(b[p+2])<<16|UInt32(b[p+3])<<24;let f=Float(bitPattern:n);guard f.isFinite else{throw Failure.manifest};words.append(f)}
        root=supportURL.deletingLastPathComponent();directory=dir;bends=words
        store=try CityFullHeightStore(fileURL:heightURL,manifestURL:heightManifestURL)
    }
    private func checked(_ x:Double,_ z:Double)throws{
        guard x.isFinite,z.isFinite,(-1080..<1080).contains(x),(-1080..<1080).contains(z) else{throw Failure.coordinate}
    }
    private func live(_ window:Window)throws{guard window.identity==identity else{throw Failure.foreignWindow}}
    func prepare(x:Double,z:Double,previous:Window?=nil)throws->Window{
        try checked(x,z);if let w=previous{try live(w)}
        var ids=Set<Int>()
        for dx in [-9.0,9.0]{for dz in [-9.0,9.0]{ids.insert(try CityTileGrid.owner(x+dx,z+dz))}}
        guard !ids.isEmpty,ids.count<=4 else{throw Failure.coordinate}
        // Preflight ALL identities before any I/O. Candidate creation does not
        // replace committed owners on refusal or after a failing read.
        for id in ids.sorted(){guard Self.sourceOwners.contains(id)else{throw Failure.unavailableOwner(id)}}
        if let w=previous,w.ownerIDs==ids.sorted(){return w}
        var candidate:[Int:Resident]=[:];candidate.reserveCapacity(ids.count)
        for id in ids.sorted(){
            if let t=previous?.tiles[id]{candidate[id]=t;continue}
            guard let e=directory.owners.first(where:{$0.id==id})else{throw Failure.unavailableOwner(id)}
            let b:Data
            do{b=try Self.read(root.appendingPathComponent(e.name),e.bytes)}catch{throw Failure.leaf(id)}
            guard b.count==e.bytes,CityArchiveDigest.hex(b)==e.sha256,
                  let t=try? JSONDecoder().decode(Tile.self,from:b),t.id==id,t.slabs.count==e.slabCount,
                  Set(t.slabs.map(\.id)).count==t.slabs.count,t.ramps == (try CitySourceRampFloor.expectedRampIDs(ownerID:id)),
                  t.slabs.allSatisfy({s in (0..<1369).contains(s.id) && [s.x,s.z,s.y,s.w,s.d,s.top].allSatisfy(\.isFinite) && s.w>0 && s.d>0 && s.top>s.y && ["tower","sceneProp","portal"].contains(s.kind) && (s.rail.map({r in [r.c,r.s,r.hw,r.hd].allSatisfy(\.isFinite) && r.hw>0 && r.hd>0}) ?? true)}),
                  t.pool.map({p in (0..<5).contains(p.id) && [p.x,p.z,p.y,p.r].allSatisfy(\.isFinite) && p.r>0.69+0.35}) ?? true else{throw Failure.leaf(id)}
            let h=try store.verifiedTile(id);verifiedLeafReads+=1
            candidate[id] = .init(height:h,source:t,sourceBytes:b.count)
        }
        return .init(identity:identity,tiles:candidate)
    }
    private func tile(_ id:Int,_ w:Window)throws->Resident{
        try live(w);guard let t=w.tiles[id]else{throw Failure.unavailableOwner(id)};return t
    }
    private func lattice(_ n:Double)throws->(Int,Double){
        let u=(CityTileGrid.wrap(n)+1080)/3,i=u.rounded(.down)
        guard i>=0,i<720 else{throw Failure.coordinate};return (Int(i),u-i)
    }
    /// Original source Float32 lattice and interpolation, same exact operation
    /// order as CityFullGroundSampler. Reads only current immutable candidate.
    func elevation(x:Double,z:Double,window w:Window)throws->Double{
        try checked(x,z);let (i,a)=try lattice(x),(j,b)=try lattice(z),id=i/40+(j/40)*18,c=i%40,r=j%40,h=try tile(id,w).height
        func value(_ col:Int,_ row:Int)->Double{let p=(row*41+col)*4;let n=UInt32(h[p])|UInt32(h[p+1])<<8|UInt32(h[p+2])<<16|UInt32(h[p+3])<<24;return Double(Float(bitPattern:n))}
        let rt=value(c+1,r),lb=value(c,r+1)
        if a+b<=1{let lt=value(c,r),edge=a*rt+b*lb;return edge+lt*(1-a-b)}
        return (1-b)*rt+(1-a)*lb+(a+b-1)*value(c+1,r+1)
    }
    private func roundJS(_ n:Double)->Double{let low=n.rounded(.down);return n-low<0.5 ? low:low+1}
    func street(x:Double,z:Double,window w:Window)throws->Double{
        try checked(x,z);_=try tile(CityTileGrid.owner(x,z),w)
        let phase=CityTileGrid.wrap(x+480),dx:Double
        if abs(phase)<180{let(j,t)=try lattice(z),a=Double(bends[j]),b=Double(bends[(j+1)%720]),bend=a+(b-a)*t;dx=min(abs(phase-bend),abs(abs(phase)-120))}
        else{dx=abs(x-120*roundJS(x/120))}
        return min(dx,abs(z-120*roundJS(z/120)))
    }
    func sample(x:Double,z:Double,window w:Window)throws->GroundSample{
        let y=try elevation(x:x,z:z,window:w)
        let gx=0.5*(try elevation(x:x+1,z:z,window:w)-elevation(x:x-1,z:z,window:w))
        let gz=0.5*(try elevation(x:x,z:z+1,window:w)-elevation(x:x,z:z-1,window:w))
        return .init(y:y,gx:gx,gz:gz,street:try street(x:x,z:z,window:w))
    }
    private func sign(_ x:Double)->Double{x==0 ? x:x<0 ? -1:1}
    func floor(x:Double,z:Double,altitude:Double,window w:Window)throws->Support{
        try checked(x,z);guard altitude.isFinite,(-100...500).contains(altitude)else{throw Failure.coordinate}
        let id=try CityTileGrid.owner(x,z),t=try tile(id,w).source
        var y=try elevation(x:x,z:z,window:w),structure:Structure?,rampID:Int?,gx=0.0,gz=0.0
        for slab in t.slabs{
            // Exactly source branch-order. Oriented rails are known but not
            // admitted here when actually eligible; never treat as an AABB.
            if let r=slab.rail {
                if slab.top<=y || slab.y>altitude+0.27{continue}
                let X=CityTileGrid.wrap(x-slab.x),Z=CityTileGrid.wrap(z-slab.z)
                if abs(X*r.c-Z*r.s)<r.hw && abs(X*r.s+Z*r.c)<r.hd{throw Failure.mouthRail(slab.id)}
                continue
            }
            if slab.top<=y || slab.top>altitude+0.27{continue}
            if abs(CityTileGrid.wrap(x-slab.x))<=slab.w*0.5 && abs(CityTileGrid.wrap(z-slab.z))<=slab.d*0.5{y=slab.top;structure = .slab(slab.id)}
        }
        if let ramp=try CitySourceRampFloor.select(x:x,z:z,altitude:altitude,priorY:y,admittedOwnerID:id,floorRampIDs:t.ramps){y=ramp.y;rampID=ramp.rampID;gz=ramp.gz}
        else if structure==nil {let s=try sample(x:x,z:z,window:w);gx=s.gx;gz=s.gz}
        if let p=t.pool {
            let u=CityTileGrid.wrap(x-p.x),v=CityTileGrid.wrap(z-p.z),a=abs(u),b=abs(v),r=p.r
            if a<=r && b<=r {
                let tan15=Double(bitPattern:0x3fd126145e9ecd56),diag=Double(bitPattern:0x3fe76cf5d0b09955)
                let side=max(a,b)+tan15*min(a,b),corner=diag*(a+b),d=max(side,corner)
                if d<=r{let rim=d>=r-0.69,gradient=rim ? 0:0.047/(r-0.69-0.35),height=p.y+(rim ? 0.36:0.29+gradient*max(0,d-0.35))
                    if height>y && height<=altitude+0.44{y=height;structure = .pool(p.id);let slope=d<=0.35 ? 0:gradient;gx=slope*sign(u)*(corner>side ? diag:a>=b ? 1:tan15);gz=slope*sign(v)*(corner>side ? diag:a>=b ? tan15:1)}
                }
            }
        }
        // Dawn Dial and Parking source bounds are outside these exact eight
        // canonical owner intervals (x -120..<120 and z -240..<240).
        return .init(y:y,gx:gx,gz:gz,structure:structure,rampID:rampID)
    }
    func road(_ s:CityAuthoredRampFlightCandidate.Snapshot,window w:Window)throws->CityRampForcePhase.RoadWitness{
        let p=s.pose,g=s.ground;var probe:CityRampForcePhase.TerrainProbe?
        // Node24's centered two-component hypot normalization, identical to
        // CityRampForcePhase. No supplied source post-force or height data.
        let ax=abs(p.mx),az=abs(p.mz),m=max(ax,az),speed=m==0 ? 0:sqrt((ax/m)*(ax/m)+(az/m)*(az/m))*m
        if !s.vertical.airborne && speed>=4 && g.structureSerial==nil && g.rampID==nil {
            let span=max(4.5,min(9,0.104*speed)),dx=p.mx*span/speed,dz=p.mz*span/speed
            let fx=p.x+dx,fz=p.z+dz,bx=p.x-dx,bz=p.z-dz
            probe = .init(fx:fx,fz:fz,bx:bx,bz:bz,forward:try elevation(x:fx,z:fz,window:w),back:try elevation(x:bx,z:bz,window:w))
        }
        return .init(x:p.x,z:p.z,street:try street(x:p.x,z:p.z,window:w),gameGrip:1,weatherGrip:1,terrain:probe)
    }
    func authoredSpawn(window w:Window)throws->CityAuthoredRampFlightCandidate.SpawnProof {
        let p=directory.spawn,base=try elevation(x:p.x,z:p.z,window:w)
        let ground=try floor(x:p.x,z:p.z,altitude:base,window:w).flightFloor()
        guard base.bitPattern==p.altitude.bitPattern,ground.y.bitPattern==p.altitude.bitPattern,
              ground.structureSerial==nil,ground.rampID==nil,ground.gx.bitPattern==0,ground.gz.bitPattern==0 else{throw Failure.spawn}
        // Exact source rampBlocksStop broad predicate at the authored spawn:
        // every ground ramp is separated by the 2.7 m expanded footprint.
        for r in CitySourceRampData.ramps where r.name != "Lift"{
            if abs(p.x-r.x)>=r.width*0.5+2.7 || ground.y+1.35<=r.base{continue}
            let l=Double(r.direction)*(p.z-r.z)
            if l <= -0.07-2.7 || l>=r.length+2.7{continue}
            throw Failure.spawn // do not admit an unproved spawn needing fallback
        }
        return .init(start:.sunrise,sourceRevision:directory.sourceRevision,sourceTree:directory.sourceTree,tapeSHA256:directory.sourceTapeSHA256,
                     preset:"sport",weather:"clear",seed:p.seed,vehicleID:p.variant,x:p.x,z:p.z,altitude:base,azimuth:p.azimuth,distance:0,v:0,mx:0,mz:0,ground:ground)
    }
    /// Only clear static-wall broad cases. Actual SAT/impulses and dynamic
    /// traffic/street contact are deliberately not part of this candidate.
    /// Reject any possible static overlap instead of synthesizing a no-hit.
    func clearStaticEnvelope(snapshot s:CityAuthoredRampFlightCandidate.Snapshot,window w:Window)throws->Bool{
        let p=s.pose,id=try CityTileGrid.owner(p.x,p.z),t=try tile(id,w).source
        for slab in t.slabs{
            // Ignore height entirely to cover even swept underside contact.
            // 3m contains stock rounded core rotated reach plus tower trim.
            // Only a conservative no-contact proof, not a SAT solver.
            if abs(CityTileGrid.wrap(p.x-slab.x))<=slab.w*0.5+3 && abs(CityTileGrid.wrap(p.z-slab.z))<=slab.d*0.5+3{return false}
        }
        return true
    }
}
