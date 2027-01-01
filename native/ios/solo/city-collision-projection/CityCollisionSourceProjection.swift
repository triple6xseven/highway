import Foundation

/// Source-only read-only projection of one authenticated tile. Reuses the
/// existing contact-shaped value types for compatible records. Never
/// fabricates a CityTileWindow, lease, archive scope, wall strike or owner.
/// Source data remains retained as-is (even fields the legacy view lacks).
struct CityCollisionSourceProjection {
    enum Failure:Error,Equatable {case coordinate,unsupportedFloor,unsupportedInside,unqualifiedRail}
    struct Audit:Encodable {
        let id:Int,priorOwner:Bool
        let floorBlockers,wallResponseBlockers,streetCohorts,otherDriveProofs:[String]
        let floorCompatible:Bool
        var adjacentCandidate:Bool {
            let c=id%18,r=id/18
            let adjacent=[r*18+(c+1)%18,r*18+(c+17)%18,((r+1)%18)*18+c,((r+17)%18)*18+c]
            return !priorOwner && adjacent.contains(where:{CityTileGrid.damageIDs.contains($0)}) &&
                floorBlockers.isEmpty && wallResponseBlockers.isEmpty && otherDriveProofs.isEmpty
        }
    }
    let source:CityFullCollisionTile
    // Original shape/behavior distinctions, not inferred from visual assets.
    private static let ordinary:Set<CityFullStaticKind>=[.tower,.house,.sceneProp,.marble,.column,.portal,.atrium,.crown,.roof,.fir,.orbit,.lodge,.spire,.keep,.pier,.support,.rail,.dome]
    static let newStreetKinds:Set<CityFullStreetKind>=[.cone,.crates,.pine]
    private static let gateTiles:Set<Int>=[255,184,75,45,283,178,254,69,242,77,287,207,181,232,189,282,30]
    private static func railSupported(_ b:CityFullStaticRecord)->Bool {
        guard let r=b.mouthRail else{return true}
        let g=r.g
        return g.index==14 && g.id=="ridge14" && g.pose==16 && g.layout==2 && g.x==60 && g.z==225 && g.dir == -1 && g.roadWidth==8.6 &&
            g.branch==nil && (0...18).contains(r.from) && r.from<r.to && r.to<=18
    }
    private static func staticReadOnly(_ b:CityFullStaticRecord)->CityStaticCollider? {
        // Do not let a stem, rock, special rib/deck wall or unknown extra
        // flag become a plain old-shaped box. Labels absent from legacy DTO
        // are reason to refuse rather than silently erase them.
        guard ordinary.contains(b.kind),b.orchidStem==nil,b.copperStem==nil,b.galleryLamp==nil,
              b.districtFixture==nil,b.glasslineCourt==nil,b.vistaSupport==nil,b.stage==nil,
              b.shelterId==nil || (b.shelterId==3 && b.tapeBeachShelter==true && (1172...1180).contains(b.serial)),
              railSupported(b) else{return nil}
        var rail:CityStaticCollider.MouthRail?
        if let m=b.mouthRail {
            let g=m.g
            rail = .init(gate:.init(index:g.index,id:g.id,pose:g.pose,layout:g.layout,x:g.x,z:g.z,dir:g.dir,roadWidth:g.roadWidth),
                         side:m.side,from:m.from,to:m.to,c:m.c,s:m.s,hw:m.hw,hd:m.hd)
        }
        return .init(serial:b.serial,kind:b.kind.rawValue,x:b.x,y:b.y,z:b.z,w:b.w,d:b.d,h:b.h,top:b.top,area:b.area,
                     extensionMouth:b.extensionMouth,heliosPost:b.heliosPost,marketCounter:b.marketCounter,meetGate:b.meetGate,rail:rail,tapeBeachShelter:b.tapeBeachShelter,shelterId:b.shelterId)
    }
    // The pinned street source and native StreetFootprint both use generic
    // oriented rectangular overlap for cone/crates/pine, not invented
    // geometry. New cohorts still need actual response/trajectory tests.
    private static func streetReadOnly(_ o:CityFullStreetRecord)->CityStreetCollider {
        .init(id:o.id,kind:o.kind.rawValue,x:o.x,y:o.y,z:o.z,w:o.w,d:o.d,h:o.h,mass:o.mass,sn:o.sn,cs:o.cs,
              queryRange:o.queryRange,yaw:o.yaw,radius:o.radius,gx:o.gx,gz:o.gz,sound:o.sound.rawValue,zone:o.zone,
              seed:o.seed,delay:o.delay,across:o.across,sibling:o.sibling)
    }
    func staticGeometry(_ id:Int)->CityStaticCollider? {
        guard let b=source.staticRecords.first(where:{$0.serial==id})else{return nil}
        return Self.staticReadOnly(b)
    }
    func streetGeometry(_ id:Int)->CityStreetCollider? {
        source.streetRecords.first(where:{$0.id==id}).map(Self.streetReadOnly)
    }
    private var floorBlockers:[String] {
        var b=Set<String>()
        if !source.ramps.isEmpty{b.insert("ramp-floor")}
        if source.id==166{b.insert("dawn-octagon-floor")}
        // parkingFloor footprint x=378..462,z=140..220 -> tile 192.
        if source.id==192{b.insert("parking-deck-floor")}
        for s in source.staticRecords where Self.staticReadOnly(s)==nil {
            if s.mouthRail != nil && !Self.railSupported(s){b.insert("mouth-top:"+s.mouthRail!.g.id)}
            if s.orchidStem != nil{b.insert("orchid-stem")}
            if s.copperStem != nil{b.insert("copper-stem")}
            if s.galleryLamp != nil{b.insert("gallery-lamp")}
            if !Self.ordinary.contains(s.kind){b.insert("static:"+s.kind.rawValue)}
            if s.districtFixture != nil{b.insert("district-fixture")}
            if s.glasslineCourt != nil{b.insert("glassline-court")}
            if s.vistaSupport != nil{b.insert("vista-support")}
            if s.stage != nil{b.insert("raised-stage")}
            if s.shelterId != nil && s.shelterId != 3{b.insert("shelter-group:"+String(s.shelterId!))}
        }
        return b.sorted()
    }
    func audit()->Audit {
        let f=floorBlockers
        var wall=Set<String>(),other=Set<String>()
        for s in source.staticRecords {
            if Self.staticReadOnly(s)==nil{wall.insert("unsupported-shape:"+s.kind.rawValue)}
            if s.kind != .tower && !(CityTileGrid.damageStaticIDs.contains(s.serial) && s.area==3 && [.marble,.column,.sceneProp].contains(s.kind)){
                wall.insert("response-cohort:"+s.kind.rawValue)
            }
            if s.mouthRail != nil{wall.insert("rotated-rail-response")}
        }
        // Physical tires use region-independent paved ring, except the
        // pinned off-road/hairpin, trail and gate-line conditions.
        if source.x+60 < -300 && source.z+60 > 250{other.insert("unpaved-curb")}
        let x=Double(source.x),z=Double(source.z)
        for t in [(-1020.0,1080.0,720.0),(-540.0,-360.0,720.0),(180.0,720.0,360.0)]{
            if x<t.0+32 && x+120>t.0-32 && z<t.1 && z+120>t.1-t.2 {other.insert("loose-trail")}
        }
        if Self.gateTiles.contains(source.id) && source.id != 189{other.insert("different-mouth-curb")}
        if z<240 && z+120 > -272 && [480.0,600.0].contains(where:{x < $0+13 && x+120 > $0-13}){other.insert("stunt-tune")}
        let new=Set(source.streetRecords.map(\.kind)).intersection(Self.newStreetKinds).map(\.rawValue).sorted()
        return .init(id:source.id,priorOwner:CityTileGrid.damageIDs.contains(source.id),floorBlockers:f,
                     wallResponseBlockers:wall.sorted(),streetCohorts:new,otherDriveProofs:other.sorted(),floorCompatible:f.isEmpty)
    }
    private func local(_ x:Double,_ z:Double)throws->(x:Double,z:Double,id:Int) {
        let p=try CityTileGrid.canonical(x,z)
        guard p.id==source.id else{throw Failure.coordinate}
        return p
    }
    // Broadphase source lookup for ANY original tile, including unsupported
    // shape cohorts. Candidate membership is not proof of overlap.
    func wallCandidates(x:Double,z:Double)throws->[Int] {
        let p=try local(x,z)
        let i=Int(floor((p.x+1080)/7.5))&15,j=Int(floor((p.z+1080)/7.5))&15
        guard let v=source.wallCandidates(column:i,row:j)else{throw Failure.coordinate}
        return v
    }
    func streetCandidates(x:Double,z:Double)throws->[Int] {
        let p=try local(x,z)
        let i=Int(floor((p.x+1080)/20))-p.id%18*6,j=Int(floor((p.z+1080)/20))-p.id/18*6
        guard let v=source.streetCandidates(column:i,row:j)else{throw Failure.coordinate}
        return v
    }
    // Exact read-only projection of the already ported support selector.
    // Caller supplies the active height owner: no new cache or contact owner.
    typealias Elevation=(Double,Double)throws->Double
    typealias Hidden=(CityStaticCollider)->Bool
    private func projected()throws->[CityStaticCollider] {
        guard floorBlockers.isEmpty else{throw Failure.unsupportedFloor}
        return try source.staticNearby.map{ id in
            guard let s=staticGeometry(id)else{throw Failure.unsupportedFloor};return s
        }
    }
    func support(x:Double,z:Double,altitude:Double,elevation:Elevation,hidden:Hidden={_ in false})throws->CityFloorSupport {
        _=try local(x,z)
        guard altitude.isFinite,(-100...500).contains(altitude)else{throw Failure.coordinate}
        let slabs=try projected()
        var y=try elevation(x,z),kind=CitySupportKind.terrain
        for b in slabs where !hidden(b) {
            if b.rail != nil{
                if b.top<=y || b.y>altitude+0.27 || !mouthContains(b,x,z,0){continue}
                let top=try mouthTop(b,x,z,elevation)
                if top>y && top<=altitude+0.27{y=top;kind = .mouthRail(b.serial)}
                continue
            }
            if b.top<=y || b.top>altitude+0.27{continue}
            if abs(CityTileGrid.wrap(x-b.x))<=b.w*0.5 && abs(CityTileGrid.wrap(z-b.z))<=b.d*0.5{y=b.top;kind = .solid(b.serial)}
        }
        var gx=0.0,gz=0.0
        if kind == .terrain {
            gx=0.5 * (try elevation(x+1,z)-elevation(x-1,z))
            gz=0.5 * (try elevation(x,z+1)-elevation(x,z-1))
        }
        var f=CityFloorSupport(y:y,gx:gx,gz:gz,kind:kind)
        if let pool=source.pool {f=poolSupport(pool,x,z,altitude,f)}
        return f
    }
    func insideSolid(x:Double,y:Double,z:Double,margin:Double=0,elevation:Elevation,hidden:Hidden={_ in false})throws->Bool {
        _=try local(x,z)
        guard y.isFinite,(-100...500).contains(y),margin.isFinite,(0...5).contains(margin)else{throw Failure.coordinate}
        let slabs:[CityStaticCollider]
        do{slabs=try projected()}catch{throw Failure.unsupportedInside}
        for b in slabs where !hidden(b) {
            if y<=b.y || y>=b.top || abs(CityTileGrid.wrap(x-b.x))>=b.w*0.5+margin || abs(CityTileGrid.wrap(z-b.z))>=b.d*0.5+margin{continue}
            if b.rail==nil{return true}
            if !mouthContains(b,x,z,margin){continue}
            let top=try mouthTop(b,x,z,elevation)
            if y<top && y>top-1.31{return true}
        }
        return false
    }
    private func clamp(_ x:Double,_ a:Double,_ b:Double)->Double{max(a,min(b,x))}
    private func sign(_ x:Double)->Double{x==0 ? x:x<0 ? -1:1}
    private func mouthContains(_ slab:CityStaticCollider,_ x:Double,_ z:Double,_ margin:Double)->Bool {
        guard let r=slab.rail else{return false}
        let X=CityTileGrid.wrap(x-slab.x),Z=CityTileGrid.wrap(z-slab.z)
        return abs(X*r.c-Z*r.s)<r.hw+margin && abs(X*r.s+Z*r.c)<r.hd+margin
    }
    private func mouthTop(_ slab:CityStaticCollider,_ x:Double,_ z:Double,_ elevation:Elevation)throws->Double {
        guard let r=slab.rail,r.gate.id=="ridge14",r.gate.index==14,r.gate.dir == -1,r.from>=0,r.to<=18 else{throw Failure.unqualifiedRail}
        let X=CityTileGrid.wrap(x-slab.x),Z=CityTileGrid.wrap(z-slab.z)
        let u=clamp(X*r.c-Z*r.s,-r.hw,r.hw),v=clamp(X*r.s+Z*r.c,-r.hd,r.hd)
        let d=clamp(CityTileGrid.wrap(slab.z+v*r.c-u*r.s-r.gate.z)*r.gate.dir,r.from,r.to)
        let lateral=slab.x+u*r.c+v*r.s,base=try elevation(r.gate.x,r.gate.z)
        guard base==Double(bitPattern:0x3f740423a0000000)else{throw Failure.unqualifiedRail}
        let f=d/128,rise=11*f*f*(3-2*f)+Double(bitPattern:0x4013496e9b5a2bc8)*f*f*(f-1),y=base+rise
        let ground=try elevation(lateral,r.gate.z+r.gate.dir*d),feather=1-d/24
        return y+(ground-y)*(feather*feather)+0.8
    }
    private func poolSupport(_ pool:CityFullCollisionPool,_ x:Double,_ z:Double,_ altitude:Double,_ old:CityFloorSupport)->CityFloorSupport {
        let u=CityTileGrid.wrap(x-pool.x),v=CityTileGrid.wrap(z-pool.z),a=abs(u),b=abs(v),r=pool.r
        if a>r || b>r{return old}
        let tan15=Double(bitPattern:0x3fd126145e9ecd56),diag=Double(bitPattern:0x3fe76cf5d0b09955)
        let side=max(a,b)+tan15*min(a,b),corner=diag*(a+b),d=max(side,corner)
        if d>r{return old}
        let rim=d>=r-0.69,gradient=rim ? 0:0.047/(r-0.69-0.35)
        let y=pool.y+(rim ? 0.36:0.29+gradient*max(0,d-0.35))
        if y<=old.y || y>altitude+0.44{return old}
        let slope=d<=0.35 ? 0:gradient
        return .init(y:y,gx:slope*sign(u)*(corner>side ? diag:a>=b ? 1:tan15),gz:slope*sign(v)*(corner>side ? diag:a>=b ? tan15:1),kind:.pool(pool.index))
    }
}
