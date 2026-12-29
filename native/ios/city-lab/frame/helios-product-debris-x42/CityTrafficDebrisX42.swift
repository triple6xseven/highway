import Foundation

/// Original source fragments only, with an explicit same-session receipt.
/// This leaf cannot make a body-only traffic capture complete, advance the
/// physics or substitute a player's physical world.
enum CityTrafficDebrisErrorX42:Error,Equatable {case source,history,query,stale,retired,allocation,incompatible,unsupportedFog}

final class CityTrafficDebrisArchiveX42 {
    static let sourceSHA="38a0f021b18be3689392db7e8ca2535fc89dc7be237d6dc64a02d5468817e1d2"
    static let byteCount=113272,vertexCount=60,capacity=60,sourceIDs=351
    private let sealed:Data
    let vertices:Data
    init(data:Data)throws{
        guard data.count==Self.byteCount else{throw CityTrafficDebrisErrorX42.source}
        let copy=data.withUnsafeBytes{Data(bytes:$0.baseAddress!,count:$0.count)}
        guard CityArchiveDigest.hex(copy)==Self.sourceSHA,
            String(bytes:copy.prefix(8),encoding:.ascii)=="HWDEBR1\u{0}",
            String(bytes:copy[32..<72],encoding:.ascii)==CityTileGrid.sourceRevision,
            String(bytes:copy[72..<112],encoding:.ascii)==CityTileGrid.sourceTree else{throw CityTrafficDebrisErrorX42.source}
        try copy.withUnsafeBytes{raw in
            for (i,n) in [1,Self.vertexCount,Self.capacity,Self.sourceIDs,10,4].enumerated(){
                guard UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:8+i*4,as:UInt32.self))==UInt32(n)else{throw CityTrafficDebrisErrorX42.source}
            }
            for i in 0..<Self.vertexCount*3 {
                let p=Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:112+i*4,as:UInt32.self)))
                guard p.isFinite,abs(p)<=0.271 else{throw CityTrafficDebrisErrorX42.source}
            }
            for i in 0..<30 {
                let c=Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:832+i*4,as:UInt32.self)))
                guard c.isFinite,(0...1).contains(c)else{throw CityTrafficDebrisErrorX42.source}
            }
            for i in 0..<Self.sourceIDs*10*4 {
                let c=Double(bitPattern:UInt64(littleEndian:raw.loadUnaligned(fromByteOffset:952+i*8,as:UInt64.self)))
                guard c.isFinite,abs(c)<=1 else{throw CityTrafficDebrisErrorX42.source}
            }
        }
        sealed=copy;vertices=copy.subdata(in:112..<832)
    }
    fileprivate func angles(_ id:Int,_ i:Int)->SIMD4<Double>{
        sealed.withUnsafeBytes{raw in
            let base=952+8*4*(id*10+i)
            func d(_ j:Int)->Double{Double(bitPattern:UInt64(littleEndian:raw.loadUnaligned(fromByteOffset:base+j*8,as:UInt64.self)))}
            return SIMD4(d(0),d(1),d(2),d(3))
        }
    }
    fileprivate func tint(_ i:Int)->SIMD4<Float>{
        sealed.withUnsafeBytes{raw in
            let base=832+12*i
            func f(_ j:Int)->Float{Float(bitPattern:UInt32(littleEndian:raw.loadUnaligned(fromByteOffset:base+j*4,as:UInt32.self)))}
            return SIMD4(f(0),f(1),f(2),1)
        }
    }
}

struct CityTrafficDebrisSelectionX42:Equatable {
    struct Row:Equatable {
        let id,fragment:Int,words,colors:[UInt32]
    }
    let rows:[Row],columns:[SIMD4<Float>]
    /// Source-only geometry witness. This function never mints a live
    /// receipt. The live authority below supplies its actual immutable
    /// source burst FIFO, not a caller's fabricated pose or ledger.
    static func select(archive:CityTrafficDebrisArchiveX42,bursts:[CityTrafficBurst],x:Double,z:Double,
                       clock:Double,eco:Bool,quiet:Bool)throws->Self{
        guard bursts.count<=6,x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,
              clock.isFinite,(0...10_000_000).contains(clock),
              bursts.allSatisfy({ (0..<CityTrafficDebrisArchiveX42.sourceIDs).contains($0.id) &&
                [$0.x,$0.y,$0.z,$0.at,$0.speed].allSatisfy(\.isFinite) &&
                abs($0.x)<=CityTileGrid.maxCoordinate && abs($0.z)<=CityTileGrid.maxCoordinate &&
                abs($0.y)<=1000 && abs($0.speed)<=200 && (0...10_000_000).contains($0.at) })else{throw CityTrafficDebrisErrorX42.history}
        if quiet{return .init(rows:[],columns:[])}
        var rows=[Row](),columns=[SIMD4<Float>]()
        let fragments=eco ? 5:10,trig=PassReferenceTrig.node24LinuxX64
        rows.reserveCapacity(bursts.count*fragments);columns.reserveCapacity(5*bursts.count*fragments)
        for b in bursts{
            let age=clock-b.at
            // EXACT original draw lifetime (physical ledger expires later).
            if age<0 || age>1.25{continue}
            let bx=x+CityTileGrid.wrap(b.x-x),bz=z+CityTileGrid.wrap(b.z-z)
            for i in 0..<fragments{
                let angle=archive.angles(b.id,i),reach=age*(3.1+Double(i%4)*2)
                let height=max(0.08,0.58+age*(4.4+Double(i%4))-4.9*age*age)
                let px=bx+angle.x*reach,py=b.y+height,pz=bz+angle.y*reach+b.speed*age*0.40
                let ex=age*9+Double(i),ez=age*7
                let c1=trig.cos(ex/2),c2=angle.z,c3=trig.cos(ez/2)
                let s1=trig.sin(ex/2),s2=angle.w,s3=trig.sin(ez/2)
                // Three r187 Quaternion.setFromEuler (default XYZ), then
                // Matrix4.compose, same Double expression order. Discrete
                // Y trig can exceed the physical reference's ±128 range:
                // the source-locked table carries exact original V8 words.
                let qx=s1*c2*c3+c1*s2*s3,qy=c1*s2*c3-s1*c2*s3
                let qz=c1*c2*s3+s1*s2*c3,qw=c1*c2*c3-s1*s2*s3
                let x2=qx+qx,y2=qy+qy,z2=qz+qz
                let xx=qx*x2,xy=qx*y2,xz=qx*z2,yy=qy*y2,yz=qy*z2,zz=qz*z2
                let wx=qw*x2,wy=qw*y2,wz=qw*z2
                let scale=max(0.02,1-age/1.25)*(i==0 ? 2.45:0.73+Double(i%4)*0.21)
                let m=[(1-(yy+zz))*scale,(xy+wz)*scale,(xz-wy)*scale,0,
                       (xy-wz)*scale,(1-(xx+zz))*scale,(yz+wx)*scale,0,
                       (xz+wy)*scale,(yz-wx)*scale,(1-(xx+yy))*scale,0,px,py,pz,1].map(Float.init)
                guard m.allSatisfy(\.isFinite)else{throw CityTrafficDebrisErrorX42.history}
                let color=archive.tint(i)
                for j in stride(from:0,to:16,by:4){columns.append(SIMD4(m[j],m[j+1],m[j+2],m[j+3]))}
                columns.append(color)
                rows.append(.init(id:b.id,fragment:i,words:m.map(\.bitPattern),colors:[color.x.bitPattern,color.y.bitPattern,color.z.bitPattern]))
            }
        }
        guard rows.count<=CityTrafficDebrisArchiveX42.capacity,columns.count==5*rows.count else{throw CityTrafficDebrisErrorX42.history}
        return .init(rows:rows,columns:columns)
    }
}

/// Separate source layer, NO permission to bypass the existing X41
/// unavailableDebris guard. A future combined stage must validate body
/// AND debris in the same live epoch/camera/render command.
@MainActor final class CityTrafficDebrisAuthorityX42{
    struct Run:Equatable {fileprivate let token:UUID}
    struct Stamp:Equatable {let session:ObjectIdentifier,ticks:Int,clock:Double,warp:Int,windowRevision:UInt64,x,z:Double}
    struct Frame {
        let stamp:Stamp,query:CityTrafficVisualQuery,selection:CityTrafficDebrisSelectionX42
        fileprivate let owner:UUID,run:Run,sequence:UUID,ledger:CityTrafficHistory
        fileprivate init(stamp:Stamp,query:CityTrafficVisualQuery,selection:CityTrafficDebrisSelectionX42,owner:UUID,run:Run,sequence:UUID,ledger:CityTrafficHistory){
            self.stamp=stamp;self.query=query;self.selection=selection;self.owner=owner;self.run=run;self.sequence=sequence;self.ledger=ledger
        }
    }
    private weak var session:CityVehicleSession?
    private let lease:CityTileLease,id=UUID(),archive:CityTrafficDebrisArchiveX42
    private var active:Run?,current:UUID?,retired=false
    init(session:CityVehicleSession,archive:CityTrafficDebrisArchiveX42)throws{
        self.session=session;self.lease=session.lease;self.archive=archive
        _=try live()
    }
    private func live()throws->(Stamp,CityTrafficHistory){
        guard !retired,let session,session.lease==lease,!session.paused else{throw CityTrafficDebrisErrorX42.retired}
        guard let revision=session.trafficWindowRevisionX41,
              let h=try session.trafficHistory(lease:lease),let warp=session.snapshot.recoveryWarp else{throw CityTrafficDebrisErrorX42.history}
        let n=session.snapshot,p=n.pose.body
        guard h==n.trafficHistory,h.clock==n.pose.time,h.clock.isFinite,h.clock>=0,h.bursts.count<=6,
              h.bursts.allSatisfy({$0.at<=h.clock}),session.tileIDs.contains(try CityTileGrid.owner(p.x,p.z)) else{throw CityTrafficDebrisErrorX42.history}
        return (.init(session:ObjectIdentifier(session),ticks:n.ticks,clock:h.clock,warp:warp,windowRevision:revision,x:p.x,z:p.z),h)
    }
    func begin()throws->Run{
        _=try live();guard active==nil else{throw CityTrafficDebrisErrorX42.stale}
        let r=Run(token:UUID());active=r;current=nil;return r
    }
    func invalidate(){active=nil;current=nil}
    func retire(){invalidate();retired=true;session=nil}
    func capture(_ query:CityTrafficVisualQuery,run:Run)throws->Frame{
        guard active==run else{throw CityTrafficDebrisErrorX42.stale}
        // Retire prior current receipt before validating a new same-owner
        // attempt, including an invalid camera or a failed source read.
        current=nil
        guard (1...2160).contains(query.reach),query.reach.isFinite,query.planes.count==6,
              query.planes.allSatisfy({p in [p.x,p.y,p.z,p.c].allSatisfy(\.isFinite) && abs(p.c)<=1e8 && abs(p.x*p.x+p.y*p.y+p.z*p.z-1)<=1e-9})else{throw CityTrafficDebrisErrorX42.query}
        let (stamp,h)=try live()
        let selection=try CityTrafficDebrisSelectionX42.select(archive:archive,bursts:h.bursts,x:stamp.x,z:stamp.z,clock:h.clock,eco:query.eco,quiet:query.quiet)
        let sequence=UUID();current=sequence
        return .init(stamp:stamp,query:query,selection:selection,owner:id,run:run,sequence:sequence,ledger:h)
    }
    func matchesCurrent(_ f:Frame,run:Run,query:CityTrafficVisualQuery)->Bool{
        guard active==run,f.owner==id,f.run==run,current==f.sequence,f.query==query,let (stamp,ledger)=try? live()else{return false}
        return stamp==f.stamp && ledger==f.ledger
    }
}

@MainActor struct CityTrafficDebrisDrawPlanX42{
    let width,height:Int,clip,projection,view:[SIMD4<Float>],frame:CityTrafficDebrisAuthorityX42.Frame
    private let authority:CityTrafficDebrisAuthorityX42,run:CityTrafficDebrisAuthorityX42.Run,query:CityTrafficVisualQuery
    init(authority:CityTrafficDebrisAuthorityX42,run:CityTrafficDebrisAuthorityX42.Run,query:CityTrafficVisualQuery,
         frame:CityTrafficDebrisAuthorityX42.Frame,glClip:[SIMD4<Double>],glProjection:[SIMD4<Double>],view:[SIMD4<Double>],width:Int,height:Int)throws{
        guard authority.matchesCurrent(frame,run:run,query:query)else{throw CityTrafficDebrisErrorX42.stale}
        guard (128...16384).contains(width),(128...16384).contains(height)else{throw CityTrafficDebrisErrorX42.incompatible}
        // Original MeshBasicMaterial has fog enabled; the stock City fog
        // starts at 1600m. Prove that the actual GL projection clips every
        // fragment strictly before the first fog sample. Do not silently
        // approximate a longer camera, or accept an unrelated projection.
        guard glProjection.count==4,view.count==4,glClip.count==4 else{throw CityTrafficDebrisErrorX42.incompatible}
        let p=glProjection,v=view
        guard (p+v).allSatisfy({c in (0..<4).allSatisfy{c[$0].isFinite}}),
              p[0].z==0,p[1].z==0,p[0].w==0,p[1].w==0,v[0].w==0,v[1].w==0,v[2].w==0,v[3].w==1 else{throw CityTrafficDebrisErrorX42.incompatible}
        let near:Double,far:Double
        if p[2].w == -1 && p[3].w == 0{near=p[3].z/(p[2].z-1);far=p[3].z/(p[2].z+1)}
        else if p[2].w==0 && p[3].w==1{near=(p[3].z+1)/p[2].z;far=(p[3].z-1)/p[2].z}
        else{throw CityTrafficDebrisErrorX42.unsupportedFog}
        guard near.isFinite,far.isFinite,near>0,far>near,far<1600 else{throw CityTrafficDebrisErrorX42.unsupportedFog}
        for j in 0..<4 {
            for i in 0..<4 {
                let b=v[j],actual=p[0][i]*b.x+p[1][i]*b.y+p[2][i]*b.z+p[3][i]*b.w,expected=glClip[j][i]
                guard actual.isFinite,expected.isFinite,abs(actual-expected)<=32*Double.ulpOfOne*max(1,abs(expected))else{throw CityTrafficDebrisErrorX42.incompatible}
            }
        }
        self.clip=try CityTerrainContextClip.pack(glClip,planes:query.planes.map{[$0.x,$0.y,$0.z,$0.c]})
        // Keep the original two separately packed GL matrices for this
        // standard Three vertex path, rather than a precomposed Float32
        // approximation near the very small fragment's pixel boundaries.
        self.projection=p.map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}
        self.view=v.map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}
        self.width=width;self.height=height;self.authority=authority;self.run=run;self.query=query;self.frame=frame
    }
    func isCurrent()->Bool{authority.matchesCurrent(frame,run:run,query:query)}
}
