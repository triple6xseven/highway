import Foundation

/// Source-only original small fish shoals. Separate original group from
/// fixed whales, manta, Garden and wraiths. No physics or presentation grant.
enum CityReefShoalError:Error {case source,coordinate,uniform,scope,gpu}

struct CityReefShoalPack {
    static let sourceSHA="f395cd961b345b83f75431812d4b58e80b7b7ab07a508591f25aeeb5d439479a"
    static let byteCount=1660,vertexCount=42,vertexStride=32,indexCount=126
    let vertices,indices:Data
    struct Sphere:Equatable {
        var center:SIMD3<Double>
        var radius:Double
        fileprivate func len2(_ v:SIMD3<Double>)->Double{v.x*v.x+v.y*v.y+v.z*v.z}
        fileprivate mutating func expand(_ p:SIMD3<Double>){
            let v=p-center,d2=len2(v)
            if d2>radius*radius{let l=sqrt(d2),delta=(l-radius)*0.5;center+=v*(delta/l);radius+=delta}
        }
        fileprivate mutating func union(_ s:Self){
            if radius<0{self=s;return}
            if center==s.center{radius=max(radius,s.radius);return}
            let v=s.center-center,l=sqrt(len2(v)),q=v*(l==0 ? 1:1/l)*s.radius
            expand(s.center+q);expand(s.center-q)
        }
    }
    let sphere:Sphere
    private init(vertices:Data,indices:Data,sphere:Sphere){self.vertices=vertices;self.indices=indices;self.sphere=sphere}
    static func original(_ bytes:Data)throws->Self{
        guard bytes.count==byteCount,CityArchiveDigest.hex(bytes)==sourceSHA,bytes.prefix(8)==Data([72,87,83,72,79,65,76,49]) else{throw CityReefShoalError.source}
        func u(_ p:Int)->Int{bytes.withUnsafeBytes{Int(UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:p,as:UInt32.self)))}}
        let header:[Int]=[u(8),u(12),u(16),u(20),u(24),u(28),u(32)]
        let expected:[Int]=[1,42,126,32,64,1408,1660]
        guard header==expected,bytes[36..<64].allSatisfy({$0==0})else{throw CityReefShoalError.source}
        let v=bytes.subdata(in:64..<1408),ix=bytes.subdata(in:1408..<1660)
        guard CityArchiveDigest.hex(v)=="ceb8e3f27909877e9bb9ff00ae274e67030736c10f46688c5f729f018e5fda42",
              CityArchiveDigest.hex(ix)=="f6aee82a115e414cde1a8c744fcac0c3255ed5b30bef308c3bc8279000ab6802"
        else{throw CityReefShoalError.source}
        func f(_ p:Int)->Double{v.withUnsafeBytes{Double(Float(bitPattern:UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:p*4,as:UInt32.self))))}}
        func pos(_ i:Int)->SIMD3<Double>{.init(f(i*8),f(i*8+1),f(i*8+2))}
        var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating: -.infinity)
        for i in 0..<42{
            let p=pos(i)
            guard (0..<8).allSatisfy({f(i*8+$0).isFinite}),(3..<8).allSatisfy({(0...1).contains(f(i*8+$0))})else{throw CityReefShoalError.source}
            for j in 0..<3{lo[j]=min(lo[j],p[j]);hi[j]=max(hi[j],p[j])}
        }
        // Exactly original source hull/fin index order, not arbitrary proxy.
        var expectedIndices=[UInt16]()
        func quad(_ a:Int,_ b:Int,_ c:Int,_ d:Int){expectedIndices.append(contentsOf:[a,b,d,b,c,d].map{UInt16($0)})}
        for row in 1..<4{for j in 1...6{quad((row-1)*7+j-1,(row-1)*7+j,row*7+j,row*7+j-1)}}
        for a in [28,35]{quad(a,a+1,a+2,a+3);expectedIndices.append(contentsOf:[UInt16(a+4),UInt16(a+5),UInt16(a+6)])}
        guard expectedIndices.count==126 else{throw CityReefShoalError.source}
        for (i,n) in expectedIndices.enumerated(){guard ix.withUnsafeBytes({UInt16(littleEndian:$0.loadUnaligned(fromByteOffset:i*2,as:UInt16.self))})==n else{throw CityReefShoalError.source}}
        let center=(lo+hi)*0.5
        var maxSquared=0.0
        for i in 0..<42{let d=pos(i)-center;maxSquared=max(maxSquared,d.x*d.x+d.y*d.y+d.z*d.z)}
        let s=Sphere(center:center,radius:sqrt(maxSquared))
        guard s.center==SIMD3(-0.08499997854232788,0,0),s.radius==0.8142788202838257 else{throw CityReefShoalError.source}
        return .init(vertices:v,indices:ix,sphere:s)
    }
}

/// Exactly original source values, with full Double tide time. Pure values
/// do not carry Stage admission. Flow/nitro/air and clock are not guessed.
struct CityReefShoalInput {
    let x,z,time,depth,nitro,airY,flow:Double
    let eco:Bool
    let view,projection,clip:[SIMD4<Double>]
    var outer:Bool{depth>0.002}
    var depthMix:Double{depth*0.88}
    fileprivate static func wrap(_ n:Double)->Double{n-2160*floor((n+1080)/2160)}
    var group:SIMD3<Double>{outer ? .init(x-Self.wrap(x),0,z):.zero}
    fileprivate func validate()throws{
        guard [x,z,time,depth,nitro,airY,flow].allSatisfy(\.isFinite),
              abs(x)<=10_000_000,abs(z)<=10_000_000,(0...1_000_000).contains(time),
              (0...1).contains(depth),(0...1).contains(nitro),(0...140).contains(airY),(0...1).contains(flow),
              view.count==4,projection.count==4,clip.count==4,
              (view+projection+clip).allSatisfy({q in (0..<4).allSatisfy{q[$0].isFinite&&abs(q[$0])<=1e8}}),projection[1].y>0
        else{throw CityReefShoalError.coordinate}
    }
}
/// Source makeFauna private state: outer hidden means no call to this
/// closure; inner shallow resets scatter but still advances lastTime.
/// Preserve exact original Three r187 damp lerp operation/order.
struct CityReefShoalHistory:Equatable {
    private(set) var scatter=0.0,lastTime=0.0,dt=0.0
    private(set) var inner=false
    static let fresh=Self()
    fileprivate func next(_ i:CityReefShoalInput)->Self{
        guard i.outer else{return self}
        var h=self
        let delta=i.time-lastTime
        h.dt=min(0.1,max(0,delta))
        if i.time<lastTime||delta>0.5{h.scatter=0}
        h.lastTime=i.time
        h.inner=i.depthMix>0.05
        guard h.inner else{h.scatter=0;return h}
        let action=min(1,i.nitro+0.56*i.airY),lambda=action>h.scatter ? 6.0:1.75,t=1-exp(-lambda*h.dt)
        h.scatter=(1-t)*h.scatter+t*action
        return h
    }
}
/// Exactly one original Float32 row, same original YXZ Quaternion compose.
struct CityReefShoalRow {
    let c0,c1,c2,c3:SIMD4<Float>
    static let zero=Self(c0:.zero,c1:.zero,c2:.zero,c3:.zero)
    fileprivate static func source(x:Double,y:Double,z:Double,yaw:Double,roll:Double,scale r:Double)->Self{
        let c1=cos(0.0),s1=sin(0.0),c2=cos(yaw/2),s2=sin(yaw/2),c3=cos(roll/2),s3=sin(roll/2)
        let qx=s1*c2*c3+c1*s2*s3,qy=c1*s2*c3-s1*c2*s3,qz=c1*c2*s3-s1*s2*c3,qw=c1*c2*c3+s1*s2*s3
        let x2=qx+qx,y2=qy+qy,z2=qz+qz
        let xx=qx*x2,xy=qx*y2,xz=qx*z2,yy=qy*y2,yz=qy*z2,zz=qz*z2,wx=qw*x2,wy=qw*y2,wz=qw*z2
        return .init(c0:.init(Float((1-(yy+zz))*r),Float((xy+wz)*r),Float((xz-wy)*r),0),
                     c1:.init(Float((xy-wz)*r),Float((1-(xx+zz))*r),Float((yz+wx)*r),0),
                     c2:.init(Float((xz+wy)*r),Float((yz-wx)*r),Float((1-(xx+yy))*r),0),
                     c3:.init(Float(x),Float(y),Float(z),1))
    }
    fileprivate func transform(_ s:CityReefShoalPack.Sphere)->CityReefShoalPack.Sphere{
        let a=SIMD4<Double>(c0),b=SIMD4<Double>(c1),c=SIMD4<Double>(c2),d=SIMD4<Double>(c3),q=s.center
        let v=a*q.x+b*q.y+c*q.z+d,w=1/v.w
        let r0=a.x*a.x+a.y*a.y+a.z*a.z,r1=b.x*b.x+b.y*b.y+b.z*b.z,r2=c.x*c.x+c.y*c.y+c.z*c.z
        return .init(center:.init(v.x*w,v.y*w,v.z*w),radius:s.radius*sqrt(max(r0,max(r1,r2))))
    }
}

/// One private source selection state, fixed original 160-row capacity.
/// No per-fish GPU upload or mutable shared in-flight buffer authority.
@MainActor final class CityReefShoalSelector {
    struct Pending:Equatable {let start,count:Int}
    struct Order:Equatable {let rank,count,variant:Int,clipZ:Double,sphere:CityReefShoalPack.Sphere}
    struct ID:Equatable {let n,i,slot:Int}
    struct Receipt {
        fileprivate let owner:UUID,generation:UInt64
        let history:CityReefShoalHistory
        let outer:Bool,count:Int,group:SIMD3<Double>,range:Pending?,order:Order?
        var draws:Int{count>0 ? 1:0}
    }
    private let id=UUID(),pack:CityReefShoalPack
    private var generation:UInt64=0,history=CityReefShoalHistory.fresh,current:Receipt?,cachedSphere:CityReefShoalPack.Sphere?
    private var rows=[CityReefShoalRow](repeating:.zero,count:160),ids=[ID](repeating:.init(n:0,i:0,slot:0),count:160)
    init(_ p:CityReefShoalPack)throws{
        guard MemoryLayout<CityReefShoalRow>.size==64,MemoryLayout<CityReefShoalRow>.stride==64,MemoryLayout<CityReefShoalRow>.alignment==16 else{throw CityReefShoalError.source}
        pack=p
    }
    fileprivate func smooth(_ x:Double,_ lo:Double,_ hi:Double)->Double{
        if x<=lo{return 0};if x>=hi{return 1}
        let t=(x-lo)/(hi-lo);return t*t*(3-2*t)
    }
    func prepare(_ i:CityReefShoalInput)throws->Receipt{
        try i.validate();guard generation<UInt64.max else{throw CityReefShoalError.scope}
        let h=history.next(i)
        current=nil // validated mutation invalidates prior row lease
        var count=0
        if i.outer&&h.inner{
            let s=175.0+840.0-CityReefShoalInput.wrap(i.z+840),px=CityReefShoalInput.wrap(i.x),members=i.eco ? 13:24,t=i.time
            var n=Int(floor((s-27)/43))
            while Double(n)*43<s+174{
                let d=Double(n)*43-s
                defer{n+=1}
                if d < -19 || d>166{continue}
                let side=n%2==0 ? 1.0:-1.0,wave=t*0.62+Double(n)*2.36,x=side*(11+4.4*cos(wave)),dx=x*1.52-px
                if dx*dx+d*d>190*190{continue}
                let y=6.9+1.9*sin(wave),burst=h.scatter*(1-smooth(d,5,74))
                for k in 0..<members{
                    let phase=Double(k)*2.4+Double(n)*1.77,spread=(0.16+0.84*Double(k)/Double(members))*(1+burst*0.8),drift=sin(wave+phase*0.57)
                    let fx=side*(spread*3.43*sin(phase)+burst*6.2)+x,fy=y+spread*1.77*cos(phase)+drift*0.56+burst*(2.3+drift)
                    let yaw=1.57+side*(0.8*sin(wave)-burst*0.8)+drift*0.16,roll=cos(phase+t*2)*0.18+burst*0.52,size=0.66+0.26*cos(Double(k)*13.47+Double(n))+i.flow*0.15
                    // Source original place(at local coast adapter) coordinates
                    // and source slot order. gl_InstanceID is slot, not n/i.
                    guard count<rows.count else{throw CityReefShoalError.scope}
                    rows[count] = .source(x:fx*1.52,y:5+fy,z: -(d+spread*5.2*drift),yaw:yaw,roll:roll,scale:size)
                    ids[count] = .init(n:n,i:k,slot:count);count+=1
                }
            }
        }
        guard count<=(i.eco ? 65:120)else{throw CityReefShoalError.scope}
        // Same first-active original Three InstancedMesh cached local sphere
        // on this source-planned sparse render sequence. The eventual common
        // live compositor owns actual presentation/sort-history evidence.
        var order:Order?
        if count>0{
            if cachedSphere==nil{
                var s=CityReefShoalPack.Sphere(center:.zero,radius:-1)
                for k in 0..<count{s.union(rows[k].transform(pack.sphere))}
                cachedSphere=s
            }
            let s=cachedSphere!,p=s.center+i.group,z=i.clip[0].z*p.x+i.clip[1].z*p.y+i.clip[2].z*p.z+i.clip[3].z
            order = .init(rank:-5,count:count,variant:2,clipZ:z,sphere:s)
        }
        generation+=1;history=h
        let r=Receipt(owner:id,generation:generation,history:h,outer:i.outer,count:count,group:i.group,range:count>0 ? .init(start:0,count:count*16):nil,order:order)
        current=r;return r
    }
    func accepts(_ r:Receipt)->Bool{r.owner==id&&r.generation==current?.generation}
    func withActiveBytes<T>(_ r:Receipt,_ body:(UnsafeRawBufferPointer)throws->T)throws->T?{
        guard accepts(r),r.count>0 else{return nil}
        return try rows.withUnsafeBytes{q in try body(.init(start:q.baseAddress,count:r.count*64))}
    }
    #if HIGHWAY_CITY_REEF_SHOAL_SOURCE_QUALIFICATION
    func idsForHost(_ r:Receipt)->[ID]?{accepts(r) ? Array(ids.prefix(r.count)):nil}
    #endif
}

/// Original modelViewMatrix = Double GL view * original group translation,
/// then Float32 upload. Preserve exact matrix multiplication order (zeros
/// included); Metal z conversion is done once by the shader wrapper.
struct CityReefShoalUniform {
    let v0,v1,v2,v3,p0,p1,p2,p3,clockDepth:SIMD4<Float>
    static let byteCount=144
    static func source(_ i:CityReefShoalInput)throws->Self{
        try i.validate()
        guard MemoryLayout<Self>.size==byteCount,MemoryLayout<Self>.stride==byteCount,MemoryLayout<Self>.alignment==16 else{throw CityReefShoalError.uniform}
        let v=i.view,g=i.group
        func col(_ x:Double,_ y:Double,_ z:Double,_ w:Double)->SIMD4<Float>{.init(v[0]*x+v[1]*y+v[2]*z+v[3]*w)}
        return .init(v0:col(1,0,0,0),v1:col(0,1,0,0),v2:col(0,0,1,0),v3:col(g.x,g.y,g.z,1),
                     p0:.init(i.projection[0]),p1:.init(i.projection[1]),p2:.init(i.projection[2]),p3:.init(i.projection[3]),clockDepth:.init(Float(i.time),Float(i.depthMix),0,0))
    }
}

#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_SHOAL_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
struct CityReefShoalDrawPlan {
    let sourceID,cameraID:UUID
    let tick,owner,width,height:Int
    let receipt:CityReefShoalSelector.Receipt
    let uniform:CityReefShoalUniform?
    fileprivate init(sourceID:UUID,cameraID:UUID,tick:Int,owner:Int,width:Int,height:Int,receipt:CityReefShoalSelector.Receipt,uniform:CityReefShoalUniform?){
        self.sourceID=sourceID;self.cameraID=cameraID;self.tick=tick;self.owner=owner;self.width=width;self.height=height;self.receipt=receipt;self.uniform=uniform
    }
}
/// New per-source owner must see genuine tick-zero baseline first and
/// every actual source presentation it owns; duplicate source receipt is
/// idempotent, hidden outer calls preserve source history. No guessed
/// late-run wake state, foreign session, stale/current mismatch, or
/// retired row is accepted. Actual presentation and GPU ring still
/// separate common renderer authority.
@MainActor final class CityReefShoalStageOwner {
    private struct Input {
        let sourceID,cameraID:UUID
        let tick,owner,width,height:Int
        let i:CityReefShoalInput
    }
    private let kernel:CityReefShoalSelector
    private var sessionID:ObjectIdentifier?,last:CityReefShoalDrawPlan?,lastTime=0.0,retired=false
    init(pack:CityReefShoalPack)throws{kernel=try CityReefShoalSelector(pack)}
    func retire(){retired=true;last=nil}
    func prepare(session:CityHeliosProductSession,requested:CityAsterionSourceFrame)throws->CityReefShoalDrawPlan?{
        let sid=ObjectIdentifier(session)
        guard !retired,sessionID==nil||sessionID==sid else{throw CityReefShoalError.scope}
        guard let a=try session.withObserved91ReefSource(requested,{f -> Input in
            let r=f.sourceReadout,s=r.snapshot,b=s.pose.body,c=f.camera,v=c.view,i=c.terrainInput,m=f.materialWords,p=f.palette.words
            guard f.observed91ReefSourceQualified,!f.productionAvailable,f.population==nil,
                  r.phase == .running,s==c.pose.pose.snapshot,i.tick==s.ticks,i.x==b.x,i.z==b.z,
                  i.width==c.width,i.height==c.height,i.reach==305.76,
                  v.planes==i.planes,i.eye==[v.eye.x,v.eye.y,v.eye.z],
                  m.count==16,p.count==16,f.palette.masks.count==9,let depth=f.palette.masks.last,Float(depth).bitPattern==p[13].bitPattern,
                  m[0]==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0),m[12].y==Float(s.pose.time*0.31),m[12].z==p[12],m[12].w==p[13],
                  (0...1).contains(p[13]),p[12]>=p[13],r.physicsTileIDs.contains(f.palette.owner),
                  f.palette.owner==(try CityTileGrid.owner(b.x,b.z)),
                  !b.airborne,b.altitude==s.ground.y
            else{throw CityReefShoalError.scope}
            _=try CityTerrainContextClip.pack(v.glClip,planes:i.planes)
            // Actual qualified ground-only physical source has airY=0;
            // current native nitro is real assist snapshot, never fabricated.
            // Original City main begin flow=0 and city drive branch returns
            // without flow updates; this private ordinary source has flow0.
            let input=CityReefShoalInput(x:b.x,z:b.z,time:s.pose.time*0.31,depth:depth,nitro:s.controls.assists.nitro,airY:0,flow:0,eco:true,view:v.view,projection:v.glProjection,clip:v.glClip)
            try input.validate()
            return Input(sourceID:f.sourceID,cameraID:c.id,tick:f.tick,owner:f.palette.owner,width:i.width,height:i.height,i:input)
        })else{return nil}
        if let old=last{
            if old.sourceID==a.sourceID&&old.cameraID==a.cameraID{return old}
            guard a.tick>=old.tick,a.i.time>=lastTime else{throw CityReefShoalError.scope}
        }else{guard a.tick==0,a.i.time==0 else{throw CityReefShoalError.scope}}
        // Source wrapper post-check succeeded, no await/action can change
        // this actor before the bounded source calculation below.
        let u=try CityReefShoalUniform.source(a.i),r=try kernel.prepare(a.i)
        let plan=CityReefShoalDrawPlan(sourceID:a.sourceID,cameraID:a.cameraID,tick:a.tick,owner:a.owner,width:a.width,height:a.height,receipt:r,uniform:r.draws>0 ? u:nil)
        sessionID=sid;last=plan;lastTime=a.i.time
        return plan
    }
    func withActiveBytes<T>(session:CityHeliosProductSession,requested:CityAsterionSourceFrame,plan:CityReefShoalDrawPlan,_ body:(UnsafeRawBufferPointer)throws->T)throws->T?{
        guard !retired,sessionID==ObjectIdentifier(session),last?.sourceID==plan.sourceID,last?.cameraID==plan.cameraID,kernel.accepts(plan.receipt)else{return nil}
        return try session.withObserved91ReefSource(requested,{current in
            guard current.sourceID==plan.sourceID,current.camera.id==plan.cameraID,current.tick==plan.tick else{return nil as T?}
            return try kernel.withActiveBytes(plan.receipt,body)
        }) ?? nil
    }
}
#endif
