import Foundation

/// Authored local City street-view rows only. These are NOT mesh bounds or
/// collision shapes, and a row never writes back into StreetState/physics.
enum CityStreetVisualError:Error,Equatable {case unsupportedSource,invalidSample,invalidHistory,unavailableOwner,staleSnapshot,nestedRead}
struct CityStreetVisualKey:Equatable,Hashable {
    let id,ownerTile:Int
    let kind:String
    fileprivate init(id:Int,ownerTile:Int,kind:String){self.id=id;self.ownerTile=ownerTile;self.kind=kind}
}
struct CityStreetVisualSite {
    let key:CityStreetVisualKey
    let collider:CityStreetCollider // existing source physical shape, not a render mesh
    let palette:SIMD3<Float>
    fileprivate init(key:CityStreetVisualKey,collider:CityStreetCollider,palette:SIMD3<Float>){self.key=key;self.collider=collider;self.palette=palette}
}

/// The exact source identity of ALL 157 owned street-plan IDs (including
/// the 12 separately rendered palms and 5 invisible posts), not the 159
/// entries in the four-tile contact registry. Six-tile physical owners can
/// supply the same immutable four-tile subset without claiming west art.
struct CityStreetVisualCatalogue {
    static let sourceDigest="37ae62f9b0cc42dcded355d256d903c5e935546d5bd1e2da86a88cb9344946e3"
    static let kinds:Set<String>=["shelter","phone","fountain","hedge","railing","timber","bench","bin","pot","kiosk","table","board","lamp","urn","cone","bollard","crates","signal"]
    private static let pigments:[UInt32]=[0xff5eaf,0x68d3ff,0xd95189,0x52d5de,0xff8f72,0x976fef,0xf09f47,0xff536c,0x886395]
    let scope:CityPhysicalArchiveScope
    let sites:[CityStreetVisualSite]
    private let byID:[Int:CityStreetVisualSite]
    private let sourceRecords:[Int:CityStreetCollider]

    init(archive:CityTileArchive)throws {
        var all=[Int:CityStreetCollider](),owned=[(Int,CityStreetCollider)](),rows=[CityStreetVisualSite]()
        let scope=archive.scope
        for id in 0..<11310 {
            guard let s=archive.streetCollider(id)else{continue}
            all[id]=s
            let tile=try CityTileGrid.owner(s.x,s.z)
            if CityTileGrid.scopeIDs.contains(tile){owned.append((tile,s))}
        }
        guard all.count==archive.streetCount,owned.count==157,Self.digest(owned)==Self.sourceDigest else{throw CityStreetVisualError.unsupportedSource}
        for (tile,s) in owned {
            if s.kind=="palm" || s.kind=="post"{continue}
            guard Self.kinds.contains(s.kind),let zone=s.zone,let seed=s.seed,let _=s.gx,let _=s.gz,let _=s.radius,
                  (0...8).contains(zone),seed.isFinite,abs(seed)<1_000_000,
                  s.kind != "signal" || (s.delay != nil && s.across != nil)else{throw CityStreetVisualError.unsupportedSource}
            // Actual JS atlas.hash uses ToInt32 truncation before xor and
            // Math.imul wrapping. The palette is a source instance color.
            let n=UInt32(truncatingIfNeeded:Int64((seed+345).rounded(.towardZero)))
            let h1=(n ^ (n>>16)) &* 0x7feb352d,h2=(h1 ^ (h1>>15)) &* 0x846ca68b
            let hue=Self.pigments[(zone+(Double(h2 ^ (h2>>16))/4294967296 > 0.65 ? 2:0))%Self.pigments.count]
            let palette=SIMD3(Float(Double(hue>>16)/255),Float(Double((hue>>8)&255)/255),Float(Double(hue&255)/255))
            rows.append(.init(key:.init(id:s.id,ownerTile:tile,kind:s.kind),collider:s,palette:palette))
        }
        guard rows.count==140 else{throw CityStreetVisualError.unsupportedSource}
        self.scope=scope;sites=rows;byID=Dictionary(uniqueKeysWithValues:rows.map{($0.key.id,$0)});sourceRecords=all
    }
    func key(id:Int,ownerTile:Int,kind:String)throws->CityStreetVisualKey {
        guard let s=byID[id],s.key.ownerTile==ownerTile,s.key.kind==kind else{throw CityStreetVisualError.unsupportedSource}
        return s.key
    }
    fileprivate func site(_ key:CityStreetVisualKey)throws->CityStreetVisualSite {
        guard let s=byID[key.id],s.key==key else{throw CityStreetVisualError.unsupportedSource};return s
    }
    /// One-time exact source projection: fixed binary order and little
    /// endian numerical bits, JSON's signed-zero normalization only. This
    /// also rejects a legacy archive with internally consistent but altered
    /// physical metadata or palette/placement fields. No per-frame hashing.
    private static func digest(_ owned:[(Int,CityStreetCollider)])->String {
        var data=Data()
        func word(_ w:UInt64){var v=w.littleEndian;withUnsafeBytes(of:&v){data.append(contentsOf:$0)}}
        func number(_ x:Double){word((x==0 ? 0.0:x).bitPattern)}
        func optional(_ x:Double?){data.append(x==nil ? 0:1);if let x{number(x)}}
        func string(_ s:String){word(UInt64(s.utf8.count));data.append(contentsOf:s.utf8)}
        for (tile,s) in owned {
            word(UInt64(s.id));word(UInt64(tile));string(s.kind);string(s.sound)
            for v in [s.x,s.y,s.z,s.w,s.d,s.h,s.mass,s.sn,s.cs,s.queryRange]{number(v)}
            let fields:[Double?]=[s.yaw,s.radius,s.gx,s.gz,s.zone.map{Double($0)},s.seed,s.delay,s.across.map{$0 ? 1.0:0.0}]
            for v in fields{optional(v)}
        }
        return CityArchiveDigest.hex(data)
    }
    fileprivate func events(_ history:CityStreetHistory,time:Double)throws->[Int:CityStreetHit] {
        guard history.active.count<=CityStreetResponseKernel.activeLimit,history.revision==history.total,
              history.time.map({$0==time}) ?? (time==0 && history.active.isEmpty && history.total==0)else{throw CityStreetVisualError.invalidHistory}
        var hits=[Int:CityStreetHit](),last=0
        for h in history.active {
            guard let site=sourceRecords[h.id],site.kind != "post",site.sound==h.sound,
                  h.at.isFinite,h.at>=0,h.at<=time,h.seq>last,h.seq<=history.revision,
                  [h.vx,h.vz].allSatisfy({$0.isFinite && abs($0)<=200 && $0.rounded(.towardZero)==$0}),hits.updateValue(h,forKey:h.id)==nil else{throw CityStreetVisualError.invalidHistory}
            last=h.seq
        }
        return hits
    }
}

struct CityStreetVisualEye:Equatable {
    let x,y,z:Double
}
struct CityStreetVisualInput {
    let eye:CityStreetVisualEye
    let reach:Double // actual accepted City material reach; not independent quality policy
    let eco,reduced:Bool
}
struct CityStreetVisualBody {
    let x,z,altitude:Double
}
enum CityStreetVisualPhase:Equatable {
    case intact,brokenHidden,fragments,regrowing
}
struct CityStreetVisualGlow:Equatable {
    /// Canonical source point buffer coordinates. Source GLSL wraps XYZ
    /// separately; -4000 is its extinguished lamp/kiosk sentinel, not a
    /// changed floor or a moved physical prop.
    let position:SIMD3<Float>
    let tint:SIMD3<UInt8>
    let extent:Float
    let extinguished:Bool
}
/// Fixed-width source columns, no heap matrix per site per frame. A later
/// GPU uploader still writes a defined ABI instead of assuming Swift's
/// aggregate stride for the complete row.
struct CityStreetVisualMatrix:Equatable {
    let c0,c1,c2,c3:SIMD4<Float>
    var words:[Float]{[c0.x,c0.y,c0.z,c0.w,c1.x,c1.y,c1.z,c1.w,c2.x,c2.y,c2.z,c2.w,c3.x,c3.y,c3.z,c3.w]}
}
struct CityStreetVisualRow:Equatable {
    let batch:String // original farLamp is a visual LOD, never a new site ID
    /// Exact 16 source instanceMatrix words in column order. Its fourth
    /// row is NOT affine: [gx,id*.039,gz,1] is shader metadata.
    let matrix:CityStreetVisualMatrix
    let palette:SIMD3<Float>
    /// Original event.xyzw = age or -1, signal/impact vx, impact vz, cover.
    /// A zero-alpha row is retained at the exact fade boundary.
    let event:SIMD4<Float>
}
struct CityStreetVisualState:Equatable {
    let key:CityStreetVisualKey
    let phase:CityStreetVisualPhase
    let hitSequence:Int?
    let collisionSuppressed:Bool  // current authoritative StreetState lifetime, NOT visual coverage
    let glow:CityStreetVisualGlow?
    /// Per-site source row candidate AFTER distance/near-car fade only.
    /// Larger renderer must also apply original district AABB, per-site
    /// sphere/frustum, traversal and per-batch capacity before submission.
    let row:CityStreetVisualRow?
    let sphereRadius:Double
}

/// Pure source projection used by the live binding below and independent
/// host oracle. Does not advance time and does not own collision history.
enum CityStreetVisualProjection {
    private static func smooth(_ a:Double,_ b:Double,_ x:Double)->Double{let t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
    private static func nearby(_ d:Double)->Double{d>=1-CityTileGrid.half && d<CityTileGrid.half-1 ? d:CityTileGrid.wrap(d)}
    private static func positiveZero(_ v:Double)->Double{v==0 ? 0:v} // source event?.vx || 0
    private static func valid(_ input:CityStreetVisualInput,_ body:CityStreetVisualBody,time:Double,trafficClock:Double)throws{
        guard [input.eye.x,input.eye.y,input.eye.z,body.x,body.z,body.altitude].allSatisfy({$0.isFinite && abs($0)<=CityTileGrid.maxCoordinate}),
              input.reach.isFinite,(1...2000).contains(input.reach),time.isFinite,(0...1_000_000_000).contains(time),
              trafficClock.isFinite,(0...1_000_000_000).contains(trafficClock) else{throw CityStreetVisualError.invalidSample}
    }
    static func project(catalogue:CityStreetVisualCatalogue,keys:[CityStreetVisualKey],history:CityStreetHistory,time:Double,trafficClock:Double,
                        input:CityStreetVisualInput,body:CityStreetVisualBody)throws->[CityStreetVisualState] {
        try valid(input,body,time:time,trafficClock:trafficClock)
        guard keys.count<=catalogue.sites.count,Set(keys).count==keys.count else{throw CityStreetVisualError.invalidSample}
        let events=try catalogue.events(history,time:time)
        return try keys.map{key in try project(site:catalogue.site(key),hit:events[key.id],time:time,trafficClock:trafficClock,input:input,body:body)}
    }
    private static func project(site:CityStreetVisualSite,hit:CityStreetHit?,time:Double,trafficClock:Double,input:CityStreetVisualInput,body:CityStreetVisualBody)throws->CityStreetVisualState {
        let o=site.collider,kind=o.kind,p=input.eye,regrow=16.0,age=hit.map{time-$0.at} ?? regrow+3
        guard let gx=o.gx,let gz=o.gz,let radius=o.radius else{throw CityStreetVisualError.unsupportedSource}
        let broken=age>=0 && age<regrow,hidden=broken && (input.reduced || age>2.65)
        let phase:CityStreetVisualPhase=hidden ? .brokenHidden:broken ? .fragments:hit != nil && age<regrow+0.56 ? .regrowing:.intact
        let collision=hit != nil && age>=0 && age<CityStreetResponseKernel.restore
        let sphere=broken ? 16.0:kind=="signal" ? 7.8:kind=="lamp" ? 4.1:3.14
        let glow:CityStreetVisualGlow?
        if kind=="lamp" || kind=="kiosk" {
            let lamp=kind=="lamp",l=lamp ? 1.4:0.59
            glow = .init(position:SIMD3(Float(o.x+o.sn*l),Float(broken ? -4000:o.y+(lamp ? 4.8:1.75)),Float(o.z+o.cs*l)),tint:lamp ? SIMD3(255,190,97):SIMD3(255,102,148),extent:lamp ? 5.8:2.79,extinguished:broken)
        }else{glow=nil}
        func value(_ row:CityStreetVisualRow?)->CityStreetVisualState {
            .init(key:site.key,phase:phase,hitSequence:hit?.seq,collisionSuppressed:collision,glow:glow,row:row,sphereRadius:sphere)
        }
        if hidden{return value(nil)}
        let range=input.reach*(input.eco ? 0.33:0.456),large=range*1.31,small=range*0.76
        let reach2=kind=="lamp" || kind=="signal" ? large*large:kind=="bin" || kind=="cone" ? small*small:range*range
        let x=nearby(o.x-p.x),z=nearby(o.z-p.z),d2=x*x+z*z
        if d2>=reach2{return value(nil)}
        let ax=CityTileGrid.wrap(body.x-p.x),az=CityTileGrid.wrap(body.z-p.z),radius2=ax*ax+az*az
        var opacity=min(1,(1-d2/reach2)*1.95)
        if !broken && d2<radius2+25 {
            let q=radius2>0.5 ? (x*ax+z*az)/radius2:-1
            let height=p.y+(body.altitude+0.9-p.y)*q-o.y,limit=kind=="table" ? 3.32:o.h
            if q>0 && q<1 && height > -0.55 && height<limit+0.72 {
                let r=kind=="table" ? 2.46:kind=="lamp" ? 1.61:radius+0.46
                let dx=x-q*ax,dz=z-q*az,gap=dx*dx+dz*dz
                let faded=smooth(r*r*0.62,r*r*1.41,gap),cx=x-ax,cz=z-az
                opacity *= cx*cx+cz*cz<5.3*5.3 ? max(0.5,faded):faded
            }
        }
        if opacity<0.001{return value(nil)}
        if broken{opacity *= 1-smooth(1.74,2.65,age)}
        else if hit != nil{opacity *= smooth(regrow,regrow+0.56,age)}
        let far=input.eco ? 52.0:82.0,dist=kind=="lamp" && !broken && d2>far*far
        let wx=Float(p.x+x),wz=Float(p.z+z),riseX=gx*o.cs-gz*o.sn,riseZ=gx*o.sn+gz*o.cs
        let matrix=CityStreetVisualMatrix(c0:SIMD4(Float(o.cs),Float(riseX),Float(-o.sn),Float(gx)),c1:SIMD4(0,1,0,Float(Double(o.id)*0.039)),
                    c2:SIMD4(Float(o.sn),Float(riseZ),Float(o.cs),Float(gz)),c3:SIMD4(wx,Float(o.y),wz,1))
        let vx:Double
        if kind=="signal" && !broken {
            guard let delay=o.delay,let across=o.across else{throw CityStreetVisualError.unsupportedSource}
            vx=Double(CityGreenStartKernel.signalAt(trafficClock,delay:delay,across:across).rawValue)
        }else{vx=positiveZero(hit?.vx ?? 0)}
        return value(.init(batch:dist ? "farLamp":kind,matrix:matrix,palette:site.palette,event:SIMD4(broken ? Float(age):-1,Float(vx),Float(positiveZero(hit?.vz ?? 0)),Float(opacity))))
    }
}

/// Opaque receipt of the actual committed session, not a fabricated
/// CitySessionSnapshot or a replay event. A renderer joins this receipt to
/// its own already-authenticated shared Chase camera/world stage epoch.
struct CityStreetVisualFrame {
    let tick:Int
    let time:Double
    let trafficClock:Double
    /// Current PHYSICAL session window for staleness checks, not render ownership.
    let tileIDs:[Int]
    let visualScopeIDs=CityTileGrid.scopeIDs
    let states:[CityStreetVisualState]
    fileprivate let owner:UUID,serial:UUID,lease:CityTileLease
    fileprivate let snapshot:CitySessionSnapshot,paused:Bool
}
@MainActor final class CityStreetVisualBinding {
    private weak var session:CityVehicleSession?
    private let catalogue:CityStreetVisualCatalogue,lease:CityTileLease,owner=UUID()
    private var current:CityStreetVisualFrame?,retired=false,reading=false
    /// Supply the SAME source-locked physical archive used by the existing
    /// session. Authoritative four-tile metadata is hashed at catalogue load.
    /// No secondary mutable physics cache, no caller clock or damage map.
    init(session:CityVehicleSession,lease:CityTileLease,catalogue:CityStreetVisualCatalogue)throws {
        guard session.lease==lease,(try? session.streetHistory(lease:lease))==session.snapshot.streetHistory else{throw CityStreetVisualError.unavailableOwner}
        self.session=session;self.lease=lease;self.catalogue=catalogue
    }
    private func live(_ request:CityTileLease,_ wanted:CitySessionSnapshot)throws->CityVehicleSession {
        guard !retired,request==lease,let session,session.lease==request,
              let history=try? session.streetHistory(lease:request)else{throw CityStreetVisualError.unavailableOwner}
        guard session.snapshot==wanted,history==wanted.streetHistory else{throw CityStreetVisualError.staleSnapshot}
        if let traffic=wanted.trafficHistory {
            guard (try? session.trafficHistory(lease:request))==traffic else{throw CityStreetVisualError.staleSnapshot}
        }
        guard session.tileIDs.allSatisfy({(catalogue.scope == .legacyFour ? CityTileGrid.scopeIDs:CityTileGrid.qualifiedWestIDs).contains($0)}),
              session.tileIDs.contains(try CityTileGrid.owner(wanted.pose.body.x,wanted.pose.body.z)) else{throw CityStreetVisualError.unavailableOwner}
        return session
    }
    func sample(_ snapshot:CitySessionSnapshot,lease request:CityTileLease,input:CityStreetVisualInput)throws->CityStreetVisualFrame {
        guard !reading else{throw CityStreetVisualError.nestedRead}
        let session=try live(request,snapshot),b=snapshot.pose.body,time=snapshot.pose.time,tiles=session.tileIDs
        // The visual scope deliberately excludes western art; do not make
        // missing visuals into an empty scene or synthesize new placements.
        guard CityTileGrid.scopeIDs.contains(try CityTileGrid.owner(b.x,b.z))else{throw CityStreetVisualError.unsupportedSource}
        let clock=snapshot.trafficHistory?.clock ?? time
        let keys=catalogue.sites.map(\.key)
        // Static visual source keys are independent of rolling PHYSICAL
        // cache admission; the actual visual world gate owns draw tiles.
        let states=try CityStreetVisualProjection.project(catalogue:catalogue,keys:keys,history:snapshot.streetHistory,time:time,trafficClock:clock,input:input,body:.init(x:b.x,z:b.z,altitude:b.altitude))
        let frame=CityStreetVisualFrame(tick:snapshot.ticks,time:time,trafficClock:clock,tileIDs:tiles,states:states,owner:owner,serial:UUID(),lease:lease,snapshot:snapshot,paused:session.paused)
        current=frame;return frame
    }
    func withAccepted<T>(_ frame:CityStreetVisualFrame,_ read:(CityStreetVisualFrame)throws->T)throws->T? {
        guard !reading else{throw CityStreetVisualError.nestedRead}
        guard frame.owner==owner,frame.lease==lease,let current,current.serial==frame.serial,
              let session=try? live(lease,current.snapshot),session.paused==current.paused,session.tileIDs==current.tileIDs else{return nil}
        reading=true;defer{reading=false};return try read(current)
    }
    /// Stage must revoke on EVERY lifecycle/window/view change, including
    /// same-tick pause→resume or A→B→A tile admission (those transitions
    /// have no public session revision). A receipt is not a GPU fence.
    func invalidate()throws {guard !reading else{throw CityStreetVisualError.nestedRead};current=nil}
    func retire()throws {try invalidate();retired=true;session=nil}
}
