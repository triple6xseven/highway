import Foundation

enum X44StreetError:Error,Equatable {case layout,source,scope,stale,foreign,duplicate,missingGeometry,dynamicContact,unsupportedMaterial,gpu,nested}

/// New immutable visual-only full original street district catalogue. This
/// grants neither player tile admission nor a StreetState collision/hit ID.
/// Existing X27 physical catalogue and original mesh/texture pack stay
/// unchanged. Double position and source precomputed Float32 static model
/// columns retain exactly the original instanceMatrix words.
final class CityX44StreetPlacements {
    static let count=9807,glowCount=2497,byteCount=705752,manifestCount=985
    static let payloadSHA="e099dac426bc7603a6d7c693281d238563be43ccf229d3385e86697e4a7d1960"
    static let manifestSHA="5c9db23cac319d4165d5f766d2f84726d8a6e13ea3050a45f0b66460bf342cd7"
    static let kinds=Array(CityStreetMeshPack.originalKinds.dropLast())
    private static let header=32,districtStride=56,rowStride=64,glowStride=24
    private static let rowStart=32+324*56,glowStart=rowStart+count*rowStride
    struct District {let first,count:Int;let lo,hi:SIMD3<Double>}
    struct Row {let id,kind:Int;let across:Bool;let x,y,z,delay:Double;let c0,c2,palette:SIMD4<Float>}
    struct Glow {let id:Int;let positionExtent,tint:SIMD4<Float>}
    private struct Wire:Decodable {
        let schema,three,payloadBytes,rows,districts,glows,rowStride,districtStride,glowStride,sourceSiteCount:Int
        let kind,sourceRevision,sourceTree,payloadSHA256:String
        let activation,visualOnly:Bool
        let kinds:[String],heights,radii,threeSphere:[Double]
    }
    private let sealed:Data
    let districts:[District],heights,radii:[Double]
    private static func read(_ root:URL,_ name:String,_ count:Int)throws->Data{
        let p=root.appendingPathComponent(name).standardizedFileURL
        guard p.resolvingSymlinksInPath()==p,
              let v=try? p.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey]),v.isRegularFile==true,v.fileSize==count else{throw X44StreetError.layout}
        let f=try FileHandle(forReadingFrom:p);defer{try? f.close()}
        var b=Data();b.reserveCapacity(count)
        while b.count<=count{guard let x=try f.read(upToCount:min(32768,count+1-b.count)),!x.isEmpty else{break};b.append(x)}
        guard b.count==count else{throw X44StreetError.layout};return b
    }
    static func load(root:URL)throws->CityX44StreetPlacements{
        let r=root.standardizedFileURL
        guard r.isFileURL,r.resolvingSymlinksInPath()==r else{throw X44StreetError.layout}
        return try .init(manifest:read(r,"StreetPlacementsManifest.v1.json",manifestCount),payload:read(r,"StreetPlacements.native.bin",byteCount))
    }
    init(manifest:Data,payload:Data)throws{
        guard manifest.count==Self.manifestCount,payload.count==Self.byteCount else{throw X44StreetError.layout}
        let mdata=manifest.withUnsafeBytes{(r:UnsafeRawBufferPointer)->Data in Data(r)}
        let owned=payload.withUnsafeBytes{(r:UnsafeRawBufferPointer)->Data in Data(r)}
        guard CityArchiveDigest.hex(mdata)==Self.manifestSHA,CityArchiveDigest.hex(owned)==Self.payloadSHA else{throw X44StreetError.source}
        let m=try JSONDecoder().decode(Wire.self,from:mdata)
        guard m.schema==1,m.kind=="city.street.static.original.placements.x44",m.sourceRevision==CityTileGrid.sourceRevision,m.sourceTree==CityTileGrid.sourceTree,m.three==187,
              !m.activation,m.visualOnly,m.payloadBytes==Self.byteCount,m.payloadSHA256==Self.payloadSHA,
              m.rows==Self.count,m.districts==324,m.glows==Self.glowCount,m.rowStride==Self.rowStride,m.districtStride==Self.districtStride,m.glowStride==Self.glowStride,
              m.sourceSiteCount==11310,m.kinds==Self.kinds,m.heights.count==18,m.radii.count==18,
              (m.heights+m.radii).allSatisfy({$0.isFinite&&$0>0}),m.threeSphere==[-0.01300048828125,30.118191719055176,0.00048828125] else{throw X44StreetError.source}
        var parsed=[District](),siteKinds=[Int:Int](),last=0
        try owned.withUnsafeBytes{(raw:UnsafeRawBufferPointer) in
            guard String(bytes:raw.prefix(8),encoding:.ascii)=="HWSTX44\u{0}" else{throw X44StreetError.layout}
            for (i,v) in [1,Self.count,324,Self.glowCount,64,56].enumerated(){guard Self.u32(raw,8+i*4)==v else{throw X44StreetError.layout}}
            for tile in 0..<324{
                let o=Self.header+tile*Self.districtStride,start=Self.u32(raw,o),n=Self.u32(raw,o+4)
                guard start==last,n>=0,n<=Self.count-last else{throw X44StreetError.layout}
                let lo=SIMD3(Self.f64(raw,o+8),Self.f64(raw,o+16),Self.f64(raw,o+24))
                let hi=SIMD3(Self.f64(raw,o+32),Self.f64(raw,o+40),Self.f64(raw,o+48))
                guard (0..<3).allSatisfy({lo[$0].isFinite&&hi[$0].isFinite&&lo[$0]<=hi[$0]}) else{throw X44StreetError.layout}
                if n==0{guard lo == .zero,hi == .zero else{throw X44StreetError.layout}}
                var previous = -1
                for index in start..<start+n{
                    let r=Self.row(raw,index),at=Self.rowStart+index*Self.rowStride
                    guard r.id>previous,r.id<11310,r.kind<18,siteKinds.updateValue(r.kind,forKey:r.id)==nil,raw[at+3]<2,raw[at+7]==0,
                          [r.x,r.y,r.z,r.delay].allSatisfy({$0.isFinite&&abs($0)<1e4}),try CityTileGrid.owner(r.x,r.z)==tile,
                          r.kind==17 || (!r.across && r.delay==0),
                          (0..<4).allSatisfy({r.c0[$0].isFinite&&r.c2[$0].isFinite&&r.palette[$0].isFinite}) else{throw X44StreetError.layout}
                    previous=r.id
                }
                parsed.append(.init(first:start,count:n,lo:lo,hi:hi));last+=n
            }
            guard last==Self.count else{throw X44StreetError.layout}
            var previous = -1
            var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating: -.infinity)
            for i in 0..<Self.glowCount{
                let g=Self.glow(raw,i),p=g.positionExtent,at=Self.glowStart+i*Self.glowStride
                guard g.id>previous,let k=siteKinds[g.id],k==9 || k==12,raw[at+2]==0,raw[at+3]==0,raw[at+23]==0,
                      (0..<4).allSatisfy({p[$0].isFinite}),p.w>0 else{throw X44StreetError.layout}
                previous=g.id
                for j in 0..<3{lo[j]=min(lo[j],Double(p[j]));hi[j]=max(hi[j],Double(p[j]))}
            }
            let center=(lo+hi)*0.5
            guard [center.x,center.y,center.z]==m.threeSphere else{throw X44StreetError.source}
        }
        sealed=owned;districts=parsed;heights=m.heights;radii=m.radii
    }
    private static func u32(_ r:UnsafeRawBufferPointer,_ o:Int)->Int{Int(UInt32(littleEndian:r.loadUnaligned(fromByteOffset:o,as:UInt32.self)))}
    private static func u16(_ r:UnsafeRawBufferPointer,_ o:Int)->Int{Int(UInt16(littleEndian:r.loadUnaligned(fromByteOffset:o,as:UInt16.self)))}
    private static func f64(_ r:UnsafeRawBufferPointer,_ o:Int)->Double{Double(bitPattern:UInt64(littleEndian:r.loadUnaligned(fromByteOffset:o,as:UInt64.self)))}
    private static func f32(_ r:UnsafeRawBufferPointer,_ o:Int)->Float{Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:o,as:UInt32.self)))}
    private static func color(_ r:UnsafeRawBufferPointer,_ o:Int)->SIMD4<Float>{
        .init(Float(Double(r[o])/255),Float(Double(r[o+1])/255),Float(Double(r[o+2])/255),0)
    }
    fileprivate static func row(_ r:UnsafeRawBufferPointer,_ i:Int)->Row{
        let o=rowStart+i*rowStride,cs=f32(r,o+40),sn=f32(r,o+48)
        let c0=SIMD4<Float>(cs,f32(r,o+44),-sn,f32(r,o+52))
        let c2=SIMD4<Float>(sn,f32(r,o+56),cs,f32(r,o+60))
        let x=f64(r,o+8),y=f64(r,o+16),z=f64(r,o+24),delay=f64(r,o+32)
        return Row(id:u16(r,o),kind:Int(r[o+2]),across:r[o+3]==1,x:x,y:y,z:z,delay:delay,c0:c0,c2:c2,palette:color(r,o+4))
    }
    // The sealed full Row above still qualifies every original field once.
    // Per-frame cull reads only the prefix needed to decide visibility. Draw
    // attributes are decoded from that same immutable row only on acceptance.
    fileprivate struct CullRow {let id,kind:Int;let x,y,z:Double}
    fileprivate struct DrawAttributes {let across:Bool;let delay:Double;let c0,c2,palette:SIMD4<Float>}
    fileprivate static func cullRow(_ r:UnsafeRawBufferPointer,_ i:Int)->CullRow {
        let o=rowStart+i*rowStride
        return .init(id:u16(r,o),kind:Int(r[o+2]),x:f64(r,o+8),y:f64(r,o+16),z:f64(r,o+24))
    }
    fileprivate static func drawAttributes(_ r:UnsafeRawBufferPointer,_ i:Int)->DrawAttributes {
        let o=rowStart+i*rowStride,cs=f32(r,o+40),sn=f32(r,o+48)
        let c0=SIMD4<Float>(cs,f32(r,o+44),-sn,f32(r,o+52))
        let c2=SIMD4<Float>(sn,f32(r,o+56),cs,f32(r,o+60))
        return .init(across:r[o+3]==1,delay:f64(r,o+32),c0:c0,c2:c2,palette:color(r,o+4))
    }
    fileprivate static func glow(_ r:UnsafeRawBufferPointer,_ i:Int)->Glow{
        let o=glowStart+i*glowStride
        return .init(id:u16(r,o),positionExtent:SIMD4(f32(r,o+4),f32(r,o+8),f32(r,o+12),f32(r,o+16)),tint:color(r,o+20))
    }
    fileprivate func withBytes<T>(_ f:(UnsafeRawBufferPointer)throws->T)rethrows->T{try sealed.withUnsafeBytes(f)}
}

struct X44StreetInput{
    let eye:SIMD3<Double>,planes:[[Double]],body:SIMD3<Double>,trafficClock:Double,reach:Double
}
struct X44StreetBatch{
    let model:CityStreetMeshModel,ids:[Int],words:[SIMD4<Float>]
    var draws:Int{(ids.count+41)/42}
}
struct X44StreetPlan{
    let batches:[X44StreetBatch],glowIDs:[Int],glowWords:[SIMD4<Float>]
    var opaqueDraws:Int{batches.reduce(0){$0+$1.draws}}
    var opaqueRows:Int{batches.reduce(0){$0+$1.ids.count}}
}

/// One per actual source owner. Row-major wrapped candidate districts and
/// original AABB/sphere, range, near-car fade, capacity & palette/traffic
/// clock exact. No fixed 4/13-tile visual filtering, no physical cache query.
@MainActor final class CityX44StreetSelector {
    private let pack:CityX44StreetPlacements,models:[CityStreetMeshModel]
    private var glowCell=SIMD2<Double>(repeating:.infinity),glowUpper = -Double.infinity,glowIndices=[Int]()
    private var cellX=Int.min,cellZ=Int.min,radius = -1,nearbyTiles=[Int]()
    private(set) var glowUpdates=0,cellUpdates=0
    init(pack:CityX44StreetPlacements,mesh:CityStreetMeshPack)throws{
        self.pack=pack;models=try CityStreetMeshPack.originalKinds.map{try mesh.model(assetID:"city.street."+$0)}
        guard models.map(\.kind)==CityStreetMeshPack.originalKinds else{throw X44StreetError.missingGeometry}
    }
    private static func nearby(_ d:Double)->Double{d>=1-CityTileGrid.half && d<CityTileGrid.half-1 ? d:CityTileGrid.wrap(d)}
    private static func mod(_ i:Int)->Int{(i%18+18)%18}
    private static func smooth(_ a:Double,_ b:Double,_ x:Double)->Double{let q=max(0,min(1,(x-a)/(b-a)));return q*q*(3-2*q)}
    // Current physical snapshot is the only production source of damage,
    // simulation time, body and traffic clock. Camera must be supplied by
    // an actual accepted shared frame by the future integrator.
    func selectReduced(eye:SIMD3<Double>,planes:[[Double]],snapshot:CitySessionSnapshot,reach:Double)throws->X44StreetPlan {
        guard let traffic=snapshot.trafficHistory else{throw X44StreetError.scope}
        let b=snapshot.pose.body,h=snapshot.streetHistory,t=snapshot.pose.time
        guard h.revision==h.total,h.active.count<=CityStreetResponseKernel.activeLimit,
              h.time.map({$0==t}) ?? (t==0 && h.total==0 && h.active.isEmpty) else{throw X44StreetError.dynamicContact}
        return try select(.init(eye:eye,planes:planes,body:SIMD3(b.x,b.altitude,b.z),trafficClock:traffic.clock,reach:reach),time:t,hits:h.active)
    }
    #if HIGHWAY_STREET_DAMAGE_HOST_ONLY
    // Separate controlled source probe, never a live frame authorization.
    func qualificationReduced(_ input:X44StreetInput,time:Double,hits:[CityStreetHit])throws->X44StreetPlan{
        try select(input,time:time,hits:hits)
    }
    #endif
    func select(_ input:X44StreetInput)throws->X44StreetPlan{
        try select(input,time:0,hits:[])
    }
    private func select(_ input:X44StreetInput,time:Double,hits:[CityStreetHit])throws->X44StreetPlan{
        guard time.isFinite,time>=0,time<=1e9,hits.count<=CityStreetResponseKernel.activeLimit else{throw X44StreetError.dynamicContact}
        var damage=[Int:CityStreetHit](minimumCapacity:hits.count),last=0
        for h in hits{
            guard (0..<11310).contains(h.id),h.seq>last,h.at.isFinite,h.at>=0,h.at<=time,
                  [h.vx,h.vz].allSatisfy({$0.isFinite && abs($0)<=200 && $0.rounded(.towardZero)==$0}),
                  damage.updateValue(h,forKey:h.id)==nil else{throw X44StreetError.dynamicContact}
            last=h.seq
        }

        let p=input.eye,b=input.body,r=input.reach,clock=input.trafficClock
        guard (0..<3).allSatisfy({p[$0].isFinite&&b[$0].isFinite&&abs(p[$0])<=CityTileGrid.maxCoordinate&&abs(b[$0])<=CityTileGrid.maxCoordinate}),
              clock.isFinite,(0...1e9).contains(clock),r==305.76,input.planes.count==6,
              input.planes.allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)}) else{throw X44StreetError.scope}
        let range=r*0.33,extent=60+range*1.33,large=range*1.31,small=range*0.76
        let ax=CityTileGrid.wrap(b.x-p.x),az=CityTileGrid.wrap(b.z-p.z),radius2=ax*ax+az*az
        let cx=Int(floor((p.x+1080)/120)),cz=Int(floor((p.z+1080)/120)),n=Int(ceil(extent/120+0.5))
        if cx != cellX || cz != cellZ || n != radius {
            nearbyTiles.removeAll(keepingCapacity:true)
            let end=min(n+1,18-n)
            for j in -n..<end{for i in -n..<end{nearbyTiles.append(Self.mod(cz+j)*18+Self.mod(cx+i))}}
            cellX=cx;cellZ=cz;radius=n;cellUpdates+=1
        }
        let eyeCell=SIMD2(60*floor((CityTileGrid.wrap(p.x)+1080)/60)-1050,60*floor((CityTileGrid.wrap(p.z)+1080)/60)-1050)
        let reband=r>glowUpper || r<=glowUpper-48
        if reband || eyeCell != glowCell{
            if reband{glowUpper=24*ceil(r/24)}
            glowCell=eyeCell;glowIndices.removeAll(keepingCapacity:true)
            let limit=0.64*glowUpper+0.25,limit2=limit*limit
            // Source packet broadphase is a conservative optimization. This
            // bounded 2,497-row scan applies the exact same final predicate
            // and preserves index order; only on a cell/reach rebuild.
            pack.withBytes{raw in
                for i in 0..<CityX44StreetPlacements.glowCount{
                    let q=CityX44StreetPlacements.glow(raw,i).positionExtent
                    let dx=max(0,abs(CityTileGrid.wrap(Double(q.x)-eyeCell.x))-30)
                    let dz=max(0,abs(CityTileGrid.wrap(Double(q.z)-eyeCell.y))-30)
                    if dx<=limit&&dx*dx+dz*dz<=limit2{glowIndices.append(i)}
                }
            }
            glowUpdates+=1
        }
        var ids=Array(repeating:[Int](),count:19),words=Array(repeating:[SIMD4<Float>](),count:19)
        var glowIDs=[Int](),glowWords=[SIMD4<Float>]()
        pack.withBytes{raw in
            for tile in nearbyTiles{
                let d=pack.districts[tile]
                if d.count==0{continue}
                let (ox,oz)=CityTileGrid.origin(tile),dx=Self.nearby(ox+60-p.x),dz=Self.nearby(oz+60-p.z)
                if abs(dx)>extent||abs(dz)>extent{continue}
                let origin=SIMD3(p.x+dx,0,p.z+dz),lo=d.lo+origin,hi=d.hi+origin
                if input.planes.contains(where:{q in
                    let x=q[0]>0 ? hi.x:lo.x,y=q[1]>0 ? hi.y:lo.y,z=q[2]>0 ? hi.z:lo.z
                    return q[0]*x+q[1]*y+q[2]*z+q[3]<0
                }){continue}
                for index in d.first..<d.first+d.count{
                    let o=CityX44StreetPlacements.cullRow(raw,index),k=o.kind,h=pack.heights[k]
                    let span=k==12||k==17 ? large:k==7||k==14 ? small:range,reach2=span*span
                    let x=Self.nearby(o.x-p.x),z=Self.nearby(o.z-p.z),d2=x*x+z*z
                    if d2>=reach2{continue}
                    let hit=damage[o.id],age=hit.map{time-$0.at} ?? 19
                    // Original reduced-motion hides every broken prop for 16s.
                    // Keep original regrowth fade and event velocities.
                    if age>=0 && age<16 {continue}
                    let sphere=k==17 ? 7.8:k==12 ? 4.1:3.14
                    let wx=p.x+x,wz=p.z+z,wy=o.y+h*0.5
                    if input.planes.contains(where:{$0[0]*wx+$0[1]*wy+$0[2]*wz+$0[3] < -sphere}){continue}
                    let batch=k==12&&d2>52*52 ? 18:k
                    if ids[batch].count>=models[batch].capacity{continue}
                    var opacity=min(1,(1-d2/reach2)*1.95)
                    if d2<radius2+25{
                        let q=radius2>0.5 ? (x*ax+z*az)/radius2:-1
                        let height=p.y+(b.y+0.9-p.y)*q-o.y,limit=k==10 ? 3.32:h
                        if q>0&&q<1&&height > -0.55&&height<limit+0.72{
                            let nr=k==10 ? 2.46:k==12 ? 1.61:pack.radii[k]+0.46
                            let gx=x-q*ax,gz=z-q*az,gap=gx*gx+gz*gz,xx=x-ax,zz=z-az
                            let faded=Self.smooth(nr*nr*0.62,nr*nr*1.41,gap)
                            opacity *= xx*xx+zz*zz<5.3*5.3 ? max(0.5,faded):faded
                        }
                    }
                    if opacity<0.001{continue}
                    if hit != nil{opacity *= Self.smooth(16,16.56,age)}
                    let draw=CityX44StreetPlacements.drawAttributes(raw,index)
                    let event:Float=k==17 ? Float(CityGreenStartKernel.signalAt(clock,delay:draw.delay,across:draw.across).rawValue):Float(hit.map{$0.vx==0 ? 0:$0.vx} ?? 0)
                    let vz=Float(hit.map{$0.vz==0 ? 0:$0.vz} ?? 0)
                    ids[batch].append(o.id)
                    words[batch].append(draw.c0);words[batch].append(SIMD4(0,1,0,Float(Double(o.id)*0.039)))
                    words[batch].append(draw.c2);words[batch].append(SIMD4(Float(wx),Float(o.y),Float(wz),1));words[batch].append(draw.palette)
                    words[batch].append(SIMD4(-1,event,vz,Float(opacity)))
                }
            }
            for i in glowIndices{
                let g=CityX44StreetPlacements.glow(raw,i)
                var position=g.positionExtent
                if let hit=damage[g.id],time-hit.at<16{position.y = -4000}
                glowIDs.append(g.id);glowWords += [position,g.tint]
            }
        }
        let batches=models.indices.compactMap{i in ids[i].isEmpty ? nil:X44StreetBatch(model:models[i],ids:ids[i],words:words[i])}
        return .init(batches:batches,glowIDs:glowIDs,glowWords:glowWords)
    }
}
