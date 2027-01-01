import Foundation

/// Source-only original Reef medusa/wraith/dust layer. Geometry and motion
/// are purely visual and independent of physics, networking and player input.
enum CityReefWraithError:Error {case source,coordinate,uniform,scope,gpu}

struct CityReefWraithGeometry {
    struct Batch {let vertices,indices:Data;let vertexCount,indexCount:Int}
    let near,far:Batch
    let dust:Data
    static let vertexStride=20,dustStride=12,dustCount=178
    static let byteCount=100_444
    private static let cached:Self?=try? build()
    static func original()throws->Self{guard let x=cached else{throw CityReefWraithError.source};return x}
    fileprivate static func random(_ n:Int)->Double {
        let q=UInt32(truncatingIfNeeded:n)
        var x=(q^(q>>16))&*0x7feb352d
        x=(x^(x>>15))&*0x846ca68b
        return Double(x^(x>>16))/4_294_967_296
    }
    private static func makeBatch(far:Bool)throws->Batch {
        var words=[UInt32](),elements=[UInt16]()
        func grid(_ n:Int,_ m:Int,_ kind:Int,_ phase:Double=0,_ length:Double=0){
            for i in 0...m{for j in 0...n{
                let a=words.count/5,b=a+n+1
                for d in [2*Double(j)/Double(n)-1,Double(i)/Double(m),Double(kind),phase,length]{
                    words.append(Float(d).bitPattern.littleEndian)
                }
                if i<m&&j<n{for q in [a,b,a+1,b,b+1,a+1]{elements.append(UInt16(q).littleEndian)}}
            }}
        }
        grid(1,1,0)
        for i in 0..<24{
            let t=Double(i)*Double.pi/12
            grid(1,far ? 9:20,i%4==0 ? 2:1,t,i%4==0 ? 1.69+0.38*cos(3*t):2.19+0.57*sin(t*7))
        }
        grid(far ? 40:80,far ? 8:16,3);grid(1,1,4);grid(10,far ? 3:6,5)
        for i in 0..<12{grid(1,1,6,Double(i)*Double.pi/6,1.3+0.64*cos(Double(i)*13.8))}
        let v=words.withUnsafeBytes{Data($0)},e=elements.withUnsafeBytes{Data($0)}
        let vc=far ? 949:2518,ic=far ? 3480:11004
        let vSHA=far ? "872834c4ffcf01d23d90dde0398d2493bfae197d3e100a6a581aed2efca213cb":"2698b58b9c4c573771c0cba4670e7e5afdb89036989f89e565c1da414c4477ee"
        let iSHA=far ? "a844566866b0aa3f98805c0fd6ffd516155866a357e20693c8104700c0cfeb0c":"6e1a2cf1771203730acc50b552f3ba4dc8eee73956777f7b20a4a8f89d267f94"
        guard v.count==vc*Self.vertexStride,e.count==ic*2,CityArchiveDigest.hex(v)==vSHA,CityArchiveDigest.hex(e)==iSHA else{throw CityReefWraithError.source}
        return .init(vertices:v,indices:e,vertexCount:vc,indexCount:ic)
    }
    private static func build()throws->Self {
        let near=try makeBatch(far:false),far=try makeBatch(far:true)
        var words=[UInt32]();words.reserveCapacity(Self.dustCount*3)
        for i in 0..<Self.dustCount{
            let x=(i%2==0 ? 1.0:-1.0)*(2.2+16*random(i*37))
            let y=0.9+18*random(i*67+23),z=92*random(i*119+41)
            for d in [x,y,z]{words.append(Float(d).bitPattern.littleEndian)}
        }
        let dust=words.withUnsafeBytes{Data($0)}
        guard dust.count==Self.dustCount*Self.dustStride,
              CityArchiveDigest.hex(dust)=="a898353314d732a003fc348fcbae9dba64c3d3e85beb14e61d6b21873412c814",
              near.vertices.count+near.indices.count+far.vertices.count+far.indices.count+dust.count==Self.byteCount
        else{throw CityReefWraithError.source}
        return .init(near:near,far:far,dust:dust)
    }
}

/// Actual source Three Object3D YXZ Euler->quaternion->Matrix4.compose.
/// Native representation is exactly four Float32 matrix columns (64 B).
struct CityReefWraithInstance {
    let c0,c1,c2,c3:SIMD4<Float>
    static let zero=Self(c0:.zero,c1:.zero,c2:.zero,c3:.zero)
    fileprivate static func source(x:Double,y:Double,z:Double,rx:Double,ry:Double,rz:Double,scale r:Double)->Self {
        let c1=cos(rx/2),c2=cos(ry/2),c3=cos(rz/2)
        let s1=sin(rx/2),s2=sin(ry/2),s3=sin(rz/2)
        let qx=s1*c2*c3+c1*s2*s3
        let qy=c1*s2*c3-s1*c2*s3
        let qz=c1*c2*s3-s1*s2*c3
        let qw=c1*c2*c3+s1*s2*s3
        let x2=qx+qx,y2=qy+qy,z2=qz+qz
        let xx=qx*x2,xy=qx*y2,xz=qx*z2
        let yy=qy*y2,yz=qy*z2,zz=qz*z2
        let wx=qw*x2,wy=qw*y2,wz=qw*z2
        return .init(c0:SIMD4(Float((1-(yy+zz))*r),Float((xy+wz)*r),Float((xz-wy)*r),0),
                     c1:SIMD4(Float((xy-wz)*r),Float((1-(xx+zz))*r),Float((yz+wx)*r),0),
                     c2:SIMD4(Float((xz+wy)*r),Float((yz-wx)*r),Float((1-(xx+yy))*r),0),
                     c3:SIMD4(Float(x),Float(y),Float(z),1))
    }
    #if HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION
    var wordsForHost:[SIMD4<Float>]{[c0,c1,c2,c3]}
    #endif
}

/// Fixed-capacity native active rows. No heap-backed dynamic matrix array,
/// no per-frame mesh/buffer construction. The combined count is capped by
/// the original source at twelve, each active row is 64 bytes.
struct CityReefWraithRows {
    private struct Storage {
        var r0=CityReefWraithInstance.zero,r1=CityReefWraithInstance.zero,r2=CityReefWraithInstance.zero
        var r3=CityReefWraithInstance.zero,r4=CityReefWraithInstance.zero,r5=CityReefWraithInstance.zero
        var r6=CityReefWraithInstance.zero,r7=CityReefWraithInstance.zero,r8=CityReefWraithInstance.zero
        var r9=CityReefWraithInstance.zero,r10=CityReefWraithInstance.zero,r11=CityReefWraithInstance.zero
    }
    private var storage=Storage()
    private(set) var count=0
    static let capacity=12,rowBytes=64
    static var validLayout:Bool{MemoryLayout<CityReefWraithInstance>.size==rowBytes&&MemoryLayout<CityReefWraithInstance>.stride==rowBytes&&MemoryLayout<Storage>.size==capacity*rowBytes&&MemoryLayout<Storage>.stride==capacity*rowBytes&&MemoryLayout<Storage>.alignment==16}
    mutating fileprivate func append(_ value:CityReefWraithInstance)throws{
        guard count<Self.capacity,Self.validLayout else{throw CityReefWraithError.source}
        switch count{
        case 0:storage.r0=value;case 1:storage.r1=value;case 2:storage.r2=value
        case 3:storage.r3=value;case 4:storage.r4=value;case 5:storage.r5=value
        case 6:storage.r6=value;case 7:storage.r7=value;case 8:storage.r8=value
        case 9:storage.r9=value;case 10:storage.r10=value;case 11:storage.r11=value
        default:throw CityReefWraithError.source
        }
        count+=1
    }
    /// Synchronous scoped pointer. Metal setVertexBytes copies only active
    /// words (maximum 768 B combined) into its existing shared command.
    func withActiveBytes<T>(_ body:(UnsafeRawBufferPointer)throws->T) rethrows->T {
        try withUnsafeBytes(of:storage){raw in
            try body(.init(start:raw.baseAddress,count:count*Self.rowBytes))
        }
    }
}

/// Pure original source update, no Stage/scene/draw authority. It uses
/// original raw depth only for strength/visibility, and committed physical
/// seconds * .31 (never a display delta). Both original quality selections
/// are retained; actual observed91 Stage lane is clear reduced-motion Eco.
struct CityReefWraithSelection {
    let committedSeconds,tideTime,depth,station:Double
    let origin:SIMD3<Double>?
    let eco:Bool
    let near,far:CityReefWraithRows
    let dustCount:Int
    var visible:Bool{origin != nil}
    var farLimit:Double{eco ? 139:186}
    var draws:Int{(near.count>0 ? 1:0)+(far.count>0 ? 1:0)+(dustCount>0 ? 1:0)}
    static func source(x:Double,z:Double,depth:Double,committedSeconds seconds:Double,eco:Bool)throws->Self {
        guard x.isFinite,z.isFinite,abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,
              depth.isFinite,(0...1).contains(depth),seconds.isFinite,seconds>=0,
              (0...1_000_000).contains(seconds*0.31),CityReefWraithRows.validLayout
        else{throw CityReefWraithError.coordinate}
        let time=seconds*0.31
        var near=CityReefWraithRows(),far=CityReefWraithRows()
        guard depth>0.002 else{return .init(committedSeconds:seconds,tideTime:time,depth:depth,station:0,origin:nil,eco:eco,near:near,far:far,dustCount:0)}
        let s=175.0+840.0-CityTileGrid.wrap(z+840)
        let origin=SIMD3(x-CityTileGrid.wrap(x),0,z),nearLimit=eco ? 21.0:44.0,farLimit=eco ? 139.0:186.0
        func place(_ d:Double,_ x:Double,_ h:Double,_ r:Double,_ seed:Double)throws{
            if d < -6 || d > farLimit+6 || near.count+far.count>=12{return}
            let a=seed+time*0.49
            // Exact original air.js reef adapter:
            // at(d+.97*sin(a), x+.77*cos(a*.81)) -> (x*1.52,5,-d).
            let px=(x+0.77*cos(a*0.81))*1.52
            let pz = -(d+0.97*sin(a))
            let py=5+(h+0.57*sin(a*1.48)+0.09*r*sin(time*(1.46+0.128*r)+r*7.451))
            let row=CityReefWraithInstance.source(x:px,y:py,z:pz,rx:0.16*sin(a),ry:seed+time*0.079,rz:0.174*cos(a*1.31),scale:r)
            if d>nearLimit+6*r {try far.append(row)}else{try near.append(row)}
        }
        let first=Int(ceil((s+194)/46)),last=Int(floor((s-23)/46))
        for i in stride(from:first,through:last,by:-1){
            let d=Double(i)*46+CityReefWraithGeometry.random(i*112+7)*15-s
            let side=i%2==0 ? 1.0:-1.0,r=CityReefWraithGeometry.random(i*91+2),center=i%5==3
            let x=side*(center ? 2:9.6+r*4.1)
            let h=center ? 17.8:8.4+CityReefWraithGeometry.random(i*756)*5.3
            if !eco && r>0.44{try place(d+8,x-side*4.6,h+4.4,1.16+r*0.68,Double(i)*2.79)}
            try place(d,x,h,center ? 4.71:2.32+r*1.42,Double(i)*4.76+0.15)
        }
        guard near.count+far.count<=12 else{throw CityReefWraithError.source}
        return .init(committedSeconds:seconds,tideTime:time,depth:depth,station:s.truncatingRemainder(dividingBy:92),origin:origin,eco:eco,near:near,far:far,dustCount:eco ? 87:178)
    }
}

/// 176 bytes, exact Double view*source group matrix composed and then
/// uploaded as Float32 (matching original Three modelViewMatrix, not
/// multiplying separately rounded view/model matrices in the shader).
struct CityReefWraithUniform {
    let mv0,mv1,mv2,mv3:SIMD4<Float>
    let pr0,pr1,pr2,pr3:SIMD4<Float>
    let eyeClock,originStrength,parameters:SIMD4<Float>
    static let byteCount=176
    fileprivate static func make(view:[SIMD4<Double>],projection:[SIMD4<Double>],eye:SIMD3<Double>,selection:CityReefWraithSelection,width:Int,height:Int)throws->Self {
        guard let origin=selection.origin,view.count==4,projection.count==4,
              (128...16384).contains(width),(128...16384).contains(height),
              (view+projection).allSatisfy({q in (0..<4).allSatisfy{q[$0].isFinite&&abs(q[$0])<=1e8}}),
              MemoryLayout<Self>.size==byteCount,MemoryLayout<Self>.stride==byteCount,MemoryLayout<Self>.alignment==16
        else{throw CityReefWraithError.uniform}
        func f(_ q:SIMD4<Double>)->SIMD4<Float>{.init(Float(q.x),Float(q.y),Float(q.z),Float(q.w))}
        // Matrix4.multiplyMatrices(view, source pure translation), original
        // scalar operation order, including zero terms. Four source columns.
        func mul(_ b:SIMD4<Double>)->SIMD4<Float>{
            f(view[0]*b.x+view[1]*b.y+view[2]*b.z+view[3]*b.w)
        }
        return .init(mv0:mul(.init(1,0,0,0)),mv1:mul(.init(0,1,0,0)),mv2:mul(.init(0,0,1,0)),
            mv3:mul(.init(origin.x,origin.y,origin.z,1)),pr0:f(projection[0]),pr1:f(projection[1]),pr2:f(projection[2]),pr3:f(projection[3]),
            eyeClock:.init(Float(eye.x),Float(eye.y),Float(eye.z),Float(selection.tideTime)),
            originStrength:.init(Float(origin.x),Float(origin.y),Float(origin.z),Float(selection.depth)),
            parameters:.init(Float(selection.farLimit),Float(selection.station),Float(width),Float(height)))
    }
    #if HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION
    var wordsForHost:[SIMD4<Float>]{[mv0,mv1,mv2,mv3,pr0,pr1,pr2,pr3,eyeClock,originStrength,parameters]}
    #endif
}

#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_WRAITH_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Actual typed source-only packet from the current observed91 Stage.
/// Caller must use withObserved91ReefSource; no product/draw authorization.
struct CityReefWraithDrawPlan {
    let sourceID,cameraID:UUID
    let tick,owner,width,height:Int
    let selection:CityReefWraithSelection
    let uniform:CityReefWraithUniform?
    static let farRenderOrder = -5,nearRenderOrder = -4,dustRenderOrder = -2
    private init(sourceID:UUID,cameraID:UUID,tick:Int,owner:Int,width:Int,height:Int,selection:CityReefWraithSelection,uniform:CityReefWraithUniform?){
        self.sourceID=sourceID;self.cameraID=cameraID;self.tick=tick;self.owner=owner;self.width=width;self.height=height
        self.selection=selection;self.uniform=uniform
    }
    @MainActor static func prepare(_ f:CityAsterionSourceFrame)throws->Self {
        let s=f.sourceReadout,snapshot=s.snapshot,b=snapshot.pose.body,c=f.camera,v=c.view,i=c.terrainInput,m=f.materialWords,p=f.palette.words
        // Exact same actual source palette capability and source reduced
        // tide clock, never a caller-provided center, matrix or raw depth.
        guard f.observed91ReefSourceQualified,!f.productionAvailable,
              f.population==nil,s.phase == .running,snapshot==c.pose.pose.snapshot,
              i.tick==snapshot.ticks,i.x==b.x,i.z==b.z,i.width==c.width,i.height==c.height,i.reach==305.76,
              v.planes==i.planes,i.eye==[v.eye.x,v.eye.y,v.eye.z],
              m.count==16,p.count==16,f.palette.masks.count==9,let depth=f.palette.masks.last,
              Float(depth).bitPattern==p[13].bitPattern,
              m[0]==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0),
              m[12].y==Float(snapshot.pose.time*0.31),m[12].w==p[13],m[12].z==p[12],
              (0...1).contains(p[13]),p[12]>=p[13],
              s.physicsTileIDs.contains(f.palette.owner),f.palette.owner==(try CityTileGrid.owner(b.x,b.z))
        else{throw CityReefWraithError.scope}
        let selection=try CityReefWraithSelection.source(x:b.x,z:b.z,depth:depth,committedSeconds:snapshot.pose.time,eco:true)
        let uniform:CityReefWraithUniform?
        if selection.visible{
            // Exact actual source view/frustum certificate; no new camera.
            _=try CityTerrainContextClip.pack(v.glClip,planes:i.planes)
            uniform=try .make(view:v.view,projection:v.glProjection,eye:v.eye,selection:selection,width:i.width,height:i.height)
        }else{uniform=nil}
        return .init(sourceID:f.sourceID,cameraID:c.id,tick:f.tick,owner:f.palette.owner,width:i.width,height:i.height,selection:selection,uniform:uniform)
    }
}
#endif
