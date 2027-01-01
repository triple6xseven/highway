import Foundation

/// Source-only original Reef suspended plankton and sun shafts. No GPU,
/// active renderer, presentation permit, collision, physics or networking.
enum CityReefParticulateError:Error {case source,coordinate,uniform,scope,gpu}

struct CityReefParticulatePack {
    static let sourceSHA="a03361d65fe9db859e2e20c0d78f287aa9bc8395a791c279f91de12632322f5a"
    static let byteCount=23_120,pointCount=1400,pointStride=12,shaftVertices=272,shaftStride=20,shaftIndices=408
    let points,shaftVertices,shaftIndices:Data
    let shaftMin,shaftMax:SIMD3<Double>
    let offsets:SIMD2<Double>
    let pointSphere,shaftSphere:SIMD4<Double>
    private init(points:Data,shaftVertices:Data,shaftIndices:Data,shaftMin:SIMD3<Double>,shaftMax:SIMD3<Double>,offsets:SIMD2<Double>,pointSphere:SIMD4<Double>,shaftSphere:SIMD4<Double>){
        self.points=points;self.shaftVertices=shaftVertices;self.shaftIndices=shaftIndices;self.shaftMin=shaftMin;self.shaftMax=shaftMax;self.offsets=offsets;self.pointSphere=pointSphere;self.shaftSphere=shaftSphere
    }
    private static func random(_ n:Int)->Double{
        var q=UInt32(truncatingIfNeeded:n)
        q=(q^(q>>16))&*0x7feb352d
        q=(q^(q>>15))&*0x846ca68b
        return Double(q^(q>>16))/4_294_967_296
    }
    static func original(_ bytes:Data)throws->Self{
        guard bytes.count==byteCount,CityArchiveDigest.hex(bytes)==sourceSHA,bytes.prefix(8)==Data([72,87,84,73,68,69,49,0])
        else{throw CityReefParticulateError.source}
        func u(_ p:Int)->Int{bytes.withUnsafeBytes{Int(UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:p,as:UInt32.self)))}}
        let header:[Int]=[u(8),u(12),u(16),u(20),u(24),u(28),u(32),u(36)]
        let expected:[Int]=[1,1400,272,408,64,16_864,22_304,23_120]
        guard header==expected,bytes[40..<64].allSatisfy({$0==0})else{throw CityReefParticulateError.source}
        let points=bytes.subdata(in:64..<16_864),sv=bytes.subdata(in:16_864..<22_304),si=bytes.subdata(in:22_304..<23_120)
        guard CityArchiveDigest.hex(points)=="0f6466fde209039117ba52c14bd291c63335b391a4a1578a50c167da02b5d7cd",
              CityArchiveDigest.hex(sv)=="88ad6d09f39543f5c7ce4b4172f50f7419eb3acdb3d99e0d2f3066b3a049dc17",
              CityArchiveDigest.hex(si)=="00b14648039f4616ba88d6e62cb4ceeb4da5d9580dfdc1b45b93d15e5c455375"
        else{throw CityReefParticulateError.source}
        func f(_ d:Data,_ i:Int)->UInt32{d.withUnsafeBytes{UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:i*4,as:UInt32.self))}}
        for i in 0..<4200{guard f(points,i)==Float(random(1403+i*37)).bitPattern else{throw CityReefParticulateError.source}}
        // Verify exact original generated quads, UVs and index order. Keep
        // original GLSL gl_VertexID/4 phase instead of rebasing a subset.
        var offMin=0.0,offMax=0.0
        let quad:[(Double,Double)]=[(-1,0),(1,0),(1,1),(-1,1)]
        for i in 0..<68{
            let z = -244.0-7*Double(i),side=i%2==0 ? -1.0:1.0
            let x=side*(8+random(i+81)*54),w=2.3+random(i+673)*6,h=34+7*random(i+7)
            for (j,p) in quad.enumerated(){
                let a=p.0,b=p.1,extent=w*(1-0.42*b),off=a*extent*0.3-b*8
                offMin=min(offMin,off);offMax=max(offMax,off)
                let v=[x+a*extent+b*16,h*b-0.9,z+a*extent*0.3-b*8,a,b]
                for n in 0..<5{guard f(sv,(i*4+j)*5+n)==Float(v[n]).bitPattern else{throw CityReefParticulateError.source}}
            }
            for (j,n) in [0,1,2,0,2,3].enumerated(){
                let actual=si.withUnsafeBytes{UInt16(littleEndian:$0.loadUnaligned(fromByteOffset:(i*6+j)*2,as:UInt16.self))}
                guard actual==UInt16(4*i+n)else{throw CityReefParticulateError.source}
            }
        }
        func stats(_ data:Data,_ stride:Int,_ count:Int)->(SIMD3<Double>,SIMD3<Double>,SIMD4<Double>){
            var lo=SIMD3<Double>(repeating:.infinity),hi=SIMD3<Double>(repeating: -.infinity)
            func pos(_ i:Int)->SIMD3<Double>{.init(Double(Float(bitPattern:f(data,i*stride))),Double(Float(bitPattern:f(data,i*stride+1))),Double(Float(bitPattern:f(data,i*stride+2))))}
            for i in 0..<count{let v=pos(i);for j in 0..<3{lo[j]=min(lo[j],v[j]);hi[j]=max(hi[j],v[j])}}
            let c=(lo+hi)*0.5
            var maxSq=0.0
            for i in 0..<count{let r=pos(i)-c;maxSq=max(maxSq,r.x*r.x+r.y*r.y+r.z*r.z)}
            return(lo,hi,.init(c.x,c.y,c.z,sqrt(maxSq)))
        }
        let (_,_,ps)=stats(points,3,1400),(lo,hi,ss)=stats(sv,5,272)
        guard ps==SIMD4(0.4997148554539308,0.49988462240435183,0.5004175780341029,0.8315127756701337),
              ss==SIMD4(6.21307373046875,19.538876354694366,-482.33507537841797,245.44651866857242),
              lo==SIMD3(-65.51200866699219,-0.8999999761581421,-721.7726440429688),
              hi==SIMD3(77.93815612792969,39.977752685546875,-242.8975067138672),
              offMin == -9.429786885903962,offMax==2.465149803282693
        else{throw CityReefParticulateError.source}
        return .init(points:points,shaftVertices:sv,shaftIndices:si,shaftMin:lo,shaftMax:hi,offsets:.init(offMin,offMax),pointSphere:ps,shaftSphere:ss)
    }
    #if HIGHWAY_CITY_REEF_PARTICULATE_SOURCE_QUALIFICATION
    func sourcePoint(_ i:Int)throws->SIMD3<Double>{
        guard (0..<1400).contains(i)else{throw CityReefParticulateError.coordinate}
        return points.withUnsafeBytes{q in .init((0..<3).map{Double(Float(bitPattern:UInt32(littleEndian:q.loadUnaligned(fromByteOffset:(i*3+$0)*4,as:UInt32.self))))})}
    }
    func sourceShaft(_ i:Int)throws->(SIMD3<Double>,SIMD2<Double>){
        guard (0..<272).contains(i)else{throw CityReefParticulateError.coordinate}
        let v=shaftVertices.withUnsafeBytes{q in (0..<5).map{Double(Float(bitPattern:UInt32(littleEndian:q.loadUnaligned(fromByteOffset:(i*5+$0)*4,as:UInt32.self))))}}
        return (.init(v[0],v[1],v[2]),.init(v[3],v[4]))
    }
    #endif
}

/// Pure source coordinate, quality and authored environment. Only existing
/// real Stage receipt (below) can supply observed91 host-only authority.
struct CityReefParticulateInput {
    let eye:SIMD3<Double>,view,projection,clip:[SIMD4<Double>]
    let width,height:Int
    let depth,time,choir:Double
    let sonar:SIMD4<Double>
    let eco,reduced:Bool
    var tideTime:Double{time*(reduced ? 0.31:1)}
    fileprivate func validate()throws{
        guard [eye.x,eye.y,eye.z,depth,time,choir,sonar.x,sonar.y,sonar.z,sonar.w].allSatisfy(\.isFinite),
              (0...1).contains(depth),(0...1).contains(choir),(0...1).contains(sonar.w),
              abs(eye.x)<=10_000_000,abs(eye.y)<=10_000_000,abs(eye.z)<=10_000_000,
              (0...1_000_000).contains(tideTime),(1...8192).contains(width),(1...8192).contains(height),
              view.count==4,projection.count==4,clip.count==4,
              (view+projection+clip).allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite&&abs(v[$0])<=1e8}}),
              projection[1].y>0 else{throw CityReefParticulateError.coordinate}
    }
}
struct CityReefParticulateSelection {
    struct ShaftRange:Equatable {let first,count:Int;var byteOffset:Int{first*2}}
    struct Order:Equatable {
        enum Layer:String {case plankton,shafts}
        let layer:Layer,rank,count:Int,clipZ:Double,sphere:SIMD4<Double>
    }
    let visible:Bool,pointCount:Int
    let shaft:ShaftRange?
    let order:[Order]
    var drawCalls:Int{order.count}
    static func source(_ pack:CityReefParticulatePack,_ i:CityReefParticulateInput)throws->Self{
        try i.validate()
        let visible=i.depth>0.003
        guard visible else{return .init(visible:false,pointCount:0,shaft:nil,order:[])}
        let count=i.reduced ? 118:i.eco ? 304:1400
        let range:ShaftRange?
        if i.eco{range=nil}else{
            // Original conservative source beam select. Only skip quads
            // all of whose actual animated shader vertices are beyond 147 m.
            let lo=pack.shaftMin,hi=pack.shaftMax,e=i.eye
            let dx=max(0,lo.x-e.x-1.44,e.x-hi.x-1.44),dy=max(0,lo.y-e.y,e.y-hi.y)
            let left=147.02*147.02-dx*dx-dy*dy
            if left<0{range=nil}else{
                let middle = -244.0-7.0*67.0/2.0
                let d=e.z-middle,wrapped=d-2160*floor((d+1080)/2160)
                let z=middle+wrapped,r=sqrt(left)
                let first=max(0,Int(ceil((-244.0+pack.offsets.x-z-r)/7))),last=min(67,Int(floor((-244.0+pack.offsets.y-z+r)/7)))
                range=first>last ? nil:.init(first:first*6,count:(last-first+1)*6)
            }
        }
        func z(_ v:SIMD4<Double>)->Double{i.clip[0].z*v.x+i.clip[1].z*v.y+i.clip[2].z*v.z+i.clip[3].z}
        var order=[Order]();order.reserveCapacity(2)
        if let range{order.append(.init(layer:.shafts,rank:0,count:range.count,clipZ:z(pack.shaftSphere),sphere:pack.shaftSphere))}
        order.append(.init(layer:.plankton,rank:12,count:count,clipZ:z(pack.pointSphere),sphere:pack.pointSphere))
        return .init(visible:true,pointCount:count,shaft:range,order:order)
    }
}

/// Exactly 11 float4s, 176 B: original GL matrices + camera/tide and
/// resolution/abyss/choir + original sonar. No per-particle matrices.
struct CityReefParticulateUniform {
    let v0,v1,v2,v3,p0,p1,p2,p3:SIMD4<Float>
    let eyeTide,resolutionDepthChoir,sonar:SIMD4<Float>
    static let byteCount=176
    static func source(_ i:CityReefParticulateInput)throws->Self{
        try i.validate()
        guard MemoryLayout<Self>.size==byteCount,MemoryLayout<Self>.stride==byteCount,MemoryLayout<Self>.alignment==16 else{throw CityReefParticulateError.uniform}
        func f(_ q:SIMD4<Double>)->SIMD4<Float>{.init(Float(q.x),Float(q.y),Float(q.z),Float(q.w))}
        return .init(v0:f(i.view[0]),v1:f(i.view[1]),v2:f(i.view[2]),v3:f(i.view[3]),p0:f(i.projection[0]),p1:f(i.projection[1]),p2:f(i.projection[2]),p3:f(i.projection[3]),eyeTide:.init(Float(i.eye.x),Float(i.eye.y),Float(i.eye.z),Float(i.tideTime)),resolutionDepthChoir:.init(Float(i.width),Float(i.height),Float(i.depth),Float(i.choir)),sonar:f(i.sonar))
    }
    #if HIGHWAY_CITY_REEF_PARTICULATE_SOURCE_QUALIFICATION
    var wordsForHost:[SIMD4<Float>]{[v0,v1,v2,v3,p0,p1,p2,p3,eyeTide,resolutionDepthChoir,sonar]}
    #endif
}
#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_PARTICULATE_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Current genuine observed91 source frame only; invoke inside private
/// session.withObserved91ReefSource (owner/stale validation). No draw permit.
struct CityReefParticulateDrawPlan {
    let sourceID,cameraID:UUID
    let tick,owner,width,height:Int
    let selection:CityReefParticulateSelection
    let uniform:CityReefParticulateUniform?
    private init(sourceID:UUID,cameraID:UUID,tick:Int,owner:Int,width:Int,height:Int,selection:CityReefParticulateSelection,uniform:CityReefParticulateUniform?){self.sourceID=sourceID;self.cameraID=cameraID;self.tick=tick;self.owner=owner;self.width=width;self.height=height;self.selection=selection;self.uniform=uniform}
    static func prepare(_ f:CityAsterionSourceFrame,pack:CityReefParticulatePack)throws->Self{
        let s=f.sourceReadout,snapshot=s.snapshot,b=snapshot.pose.body,c=f.camera,v=c.view,i=c.terrainInput,m=f.materialWords,p=f.palette.words
        guard f.observed91ReefSourceQualified,!f.productionAvailable,
              f.population==nil,s.phase == .running,snapshot==c.pose.pose.snapshot,
              i.tick==snapshot.ticks,i.x==b.x,i.z==b.z,i.width==c.width,i.height==c.height,i.reach==305.76,
              v.planes==i.planes,i.eye==[v.eye.x,v.eye.y,v.eye.z],
              m.count==16,p.count==16,f.palette.masks.count==9,let depth=f.palette.masks.last,Float(depth).bitPattern==p[13].bitPattern,
              m[0]==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0),m[8] == .zero,m[10] == .zero,m[11] == .zero,m[15] == .zero,
              m[12].y==Float(snapshot.pose.time*0.31),m[12].w==p[13],m[12].z==p[12],
              (0...1).contains(p[13]),p[12]>=p[13],
              s.physicsTileIDs.contains(f.palette.owner),f.palette.owner==(try CityTileGrid.owner(b.x,b.z))
        else{throw CityReefParticulateError.scope}
        _=try CityTerrainContextClip.pack(v.glClip,planes:i.planes)
        // Current authenticated clear reduced Eco source. Synthetic high,
        // full-rate or event controls never grant product admission.
        let input=CityReefParticulateInput(eye:v.eye,view:v.view,projection:v.glProjection,clip:v.glClip,width:i.width,height:i.height,depth:depth,time:snapshot.pose.time,choir:0,sonar:.zero,eco:true,reduced:true)
        let selection=try CityReefParticulateSelection.source(pack,input)
        let u=try CityReefParticulateUniform.source(input)
        return .init(sourceID:f.sourceID,cameraID:c.id,tick:f.tick,owner:f.palette.owner,width:i.width,height:i.height,selection:selection,uniform:selection.visible ? u:nil)
    }
}
#endif

#if HIGHWAY_CITY_REEF_PARTICULATE_SOURCE_QUALIFICATION
// CPU reference only: original shader equations on source Float32 static
// attributes and captured source Double camera/time. It is not a GPU raster,
// not a production CPU animation or claim of Metal floating-point equality.
enum CityReefParticulateReference {
    private static func smooth(_ a:Double,_ b:Double,_ x:Double)->Double{let z=max(0,min(1,(x-a)/(b-a)));return z*z*(3-2*z)}
    private static func mul(_ m:[SIMD4<Double>],_ v:SIMD4<Double>)->SIMD4<Double>{m[0]*v.x+m[1]*v.y+m[2]*v.z+m[3]*v.w}
    private static func len(_ v:SIMD3<Double>)->Double{sqrt(v.x*v.x+v.y*v.y+v.z*v.z)}
    static func point(_ k:Int,pack:CityReefParticulatePack,input f:CityReefParticulateInput)throws->[Double]{
        let attr=try pack.sourcePoint(k),x=attr.x,id=attr.y,z=attr.z,t=f.tideTime,bubble=z>=0.73 ? 1.0:0.0
        let speed=0.018+0.043*id+0.059*bubble,a=id+t*speed,age=a-floor(a)
        var p=SIMD3(48*x+0.75*cos(t*0.72+id*325),21*age-0.3,48*z+sin(id*137+t*0.83))
        p.x+=48*floor((f.eye.x-p.x)/48+0.5);p.z+=48*floor((f.eye.z-p.z)/48+0.5)
        let mv=mul(f.view,.init(p.x,p.y,p.z,1)),clip=mul(f.projection,mv),d=len(.init(mv.x,mv.y,mv.z))
        let weight=smooth(0.71,2.4,d)*(1-smooth(12,23,d))*smooth(0,0.13,age)*(1-smooth(0.77,1,age)),r=0.01+0.018*x+bubble*(0.018+0.046*id)
        let ring=f.sonar.w*max(0,1-abs(hypot(p.x-f.sonar.x,p.z-f.sonar.y)-f.sonar.z)*0.1)
        let size=max(1,min(41,r*Double(f.height)*f.projection[1].y/max(1,-mv.z))),q=f.depth*weight*(0.4+0.22*sin(t*2.6+id*599)+0.46*ring+0.18*f.choir)
        let hue=(id>=0.95 ? SIMD3(0.87,0.41,1.0):SIMD3(0.29,0.82,1.0))*q
        return [p.x,p.y,p.z,mv.x,mv.y,mv.z,mv.w,clip.x,clip.y,clip.z,clip.w,d,age,bubble,weight,ring,size,hue.x,hue.y,hue.z]
    }
    static func beam(_ k:Int,pack:CityReefParticulatePack,input f:CityReefParticulateInput)throws->[Double]{
        let (original,tile)=try pack.sourceShaft(k),phase=Double(k/4)*51.35+f.tideTime*0.68
        var p=original
        p.z+=2160*floor((f.eye.z-p.z)/2160+0.5);p.x+=sin(phase)*(1.43-tile.y)
        let d=len(p-f.eye),strength=(0.61+0.28*cos(phase*0.86))*(1-smooth(58,147,d))*smooth(3,16,d)
        let clip=mul(f.projection,mul(f.view,.init(p.x,p.y,p.z,1)))
        return [p.x,p.y,p.z,clip.x,clip.y,clip.z,clip.w,d,strength,tile.x,tile.y]
    }
    static func alpha(_ x:Double,_ y:Double,_ bubble:Double)->Double{
        let u=x*2-1,v=y*2-1,r=hypot(u,v),glow=1-smooth(0.01,0.87,r),rim=(1-smooth(0.04,0.2,abs(r-0.73)))*0.61,sparkle=1-smooth(0,0.4,hypot(u+0.34,v+0.46))
        return glow+(0.08*glow+rim+sparkle-glow)*bubble
    }
}
#endif
