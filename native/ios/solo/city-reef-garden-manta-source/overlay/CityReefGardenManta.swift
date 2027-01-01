import Foundation

/// Source-only original City opaque Reef garden and fixed-pocket Manta layer.
/// No physical collider, road topology, source stage, texture upload or
/// presentation authority. Exact native mesh/bed pack comes from original
/// Three and authenticated GLB, not reconstruction from a partial map.
enum CityReefGardenMantaError:Error {case source,coordinate,scope,uniform,gpu}

struct CityReefGardenMantaPack {
    struct Bed {
        let x,z,y,h,r,sn,cs:Double
        let type,owner:Int
    }
    struct Group {
        let first,count:Int
        let x,z:Double
        let lo,hi:SIMD3<Double>
    }
    struct Sphere:Equatable {
        var center:SIMD3<Double>
        var radius:Double
    }
    struct Mesh {
        let vertices,indices:Data
        let vertexCount,indexCount,stride:Int
        let sphere:Sphere
    }
    static let sourceSHA="0dc1f1348d919f6636640f1aed771dabea88b305bb83a546f100961e05ed247a"
    static let sourceBytes=660_071,coreBytes=380_616,brushDeltaCount=55_891
    static let baseInkSHA="9ca358007a06222b6d6d1a3042f94d54b0891b2420ce0ab94cf8b3cebc8dd227"
    static let inkAfterGardenSHA="628f6120225dd3aa303fc76f7407706a4359131ad1b1319cb03addf8c62073f2"
    let groups:[Group],beds:[Bed],meshes:[Mesh]
    private init(groups:[Group],beds:[Bed],meshes:[Mesh]){self.groups=groups;self.beds=beds;self.meshes=meshes}
    static func original(_ bytes:Data)throws->Self {
        guard bytes.count==sourceBytes,CityArchiveDigest.hex(bytes)==sourceSHA,bytes.prefix(8)==Data([72,87,71,65,82,77,49,0])
        else{throw CityReefGardenMantaError.source}
        func u(_ p:Int)->Int{bytes.withUnsafeBytes{Int(UInt32(littleEndian:$0.loadUnaligned(fromByteOffset:p,as:UInt32.self)))}}
        func d(_ p:Int)->Double{bytes.withUnsafeBytes{Double(bitPattern:UInt64(littleEndian:$0.loadUnaligned(fromByteOffset:p,as:UInt64.self)))}}
        let gc=324,bc=3307,go=64,bo=64+gc*64,mo=bo+bc*64
        let actualHeader:[Int]=[u(8),u(12),u(16),u(20),u(24),u(28),u(32),u(36),u(40),u(44)]
        let expectedHeader:[Int]=[1,gc,bc,7,go,bo,mo,coreBytes,brushDeltaCount,sourceBytes]
        guard actualHeader==expectedHeader,
              bytes[48..<64].allSatisfy({$0==0}),coreBytes+brushDeltaCount*5==sourceBytes
        else{throw CityReefGardenMantaError.source}
        var beds=[Bed]();beds.reserveCapacity(bc)
        for i in 0..<bc{
            let p=bo+i*64
            let bed=Bed(x:d(p),z:d(p+8),y:d(p+16),h:d(p+24),r:d(p+32),sn:d(p+40),cs:d(p+48),type:u(p+56),owner:u(p+60))
            guard [bed.x,bed.z,bed.y,bed.h,bed.r,bed.sn,bed.cs].allSatisfy(\.isFinite),
                  (0...2).contains(bed.type),(0..<gc).contains(bed.owner),bed.h>0,bed.r>0,
                  (try CityTileGrid.owner(bed.x,bed.z))==bed.owner else{throw CityReefGardenMantaError.source}
            beds.append(bed)
        }
        var groups=[Group]();groups.reserveCapacity(gc);var next=0,nonempty=0
        for i in 0..<gc{
            let p=go+i*64,first=u(p),count=u(p+4)
            let x=Double(i%18)*120-1020,z=Double(i/18)*120-1020
            let lo=SIMD3(d(p+8),d(p+16),d(p+24)),hi=SIMD3(d(p+32),d(p+40),d(p+48))
            guard u(p+56)==i,u(p+60)==0,first==next,first+count<=bc else{throw CityReefGardenMantaError.source}
            if count==0{
                guard lo == .zero,hi == .zero else{throw CityReefGardenMantaError.source}
            }else{
                nonempty+=1
                var a=SIMD3<Double>(repeating:.infinity),b=SIMD3<Double>(repeating: -.infinity),radius=0.0
                for j in first..<first+count{
                    let bed=beds[j]
                    guard bed.owner==i else{throw CityReefGardenMantaError.source}
                    let q=SIMD3(bed.x,bed.y+0.5*bed.h,CityTileGrid.wrap(bed.z-z))
                    for axis in 0..<3{a[axis]=min(a[axis],q[axis]);b[axis]=max(b[axis],q[axis])}
                    radius=max(radius,bed.h*0.81+2)
                }
                let pad=radius+0.001
                guard a-SIMD3(repeating:pad)==lo,b+SIMD3(repeating:pad)==hi else{throw CityReefGardenMantaError.source}
            }
            groups.append(.init(first:first,count:count,x:x,z:z,lo:lo,hi:hi));next+=count
        }
        guard next==bc,nonempty==48 else{throw CityReefGardenMantaError.source}
        let specs:[(Int,Int,Int,String,String,SIMD4<Double>)]=[
            (416,624,16,"585ba11f52b73085f0f11e02f949055eaef0d6197da978fea0679dff7de715b5","94b6be8a1cb2d84f62a59735d91967a3e6a21b4424a50d0ee1a5eb4ce8a6f4e3",.init(-0.21146750450134277,4.30250303260982,0.14941853284835815,4.958464802026658)),
            (744,1116,16,"a3d8c77bceaf817b2dfe13ba0023fdf49131df55d956ac712ce155745a0f9b3c","c891acd27e2f6e04f5db501b226552f71fea8e875719fa6e7782c9dbb3edafdf",.init(-0.013030767440795898,2.027296982705593,-0.0674891471862793,3.14906258990681)),
            (576,864,16,"065c3d9a53ee02c423a5a9f21b02ead5de6d0468f27200b367747e31c98b21c4","76ad13a47b3543576c8c20c76948ddd638e4888a34ae418702c98a93838697a8",.init(0.009706974029541016,0.6652006264775991,-0.032519757747650146,1.8063839371043082)),
            (144,216,16,"ef67dd0eed113224e70b18d7b29635b1c9ff4c5d4a2940cdfc76f6953f3f52c9","ef79b3ef2fdd7e9151b97ed1d7597049d77f5c9ace8316da009f2f32cbad9b6c",.init(0.15942829847335815,4.30250303260982,0.10891848802566528,4.833167932238345)),
            (168,252,16,"899658dcc2fe8cdd12587d2be697315f90554968c72e3506bbedcd8fc2ab74f5","ed2b2f2f8b8d4dd2970485e0170bea69174a5e2655c34bec6d1cf42f7698063b",.init(-0.05798065662384033,1.9157945737242699,-0.02629704773426056,2.9082890769446155)),
            (240,360,16,"5b9b43e3e17b687ffb217e07d069c2a821126a89f68333350c5a24788ea74e35","43a1ccaab11a1f63bef212ac25b3be675525244e418ac26ebd189aacad031847",.init(0.020176798105239868,0.586254870519042,-0.2832808792591095,1.2034506054636582)),
            (4552,6828,20,"c5f0e43535649723d52d07dabef342499a1a4302e6c333098bf3a5a565ecb160","33d9b0b036bf7790a096cfa7087ab6ddc15ddc1ffe20b58dfeb1e7161981fc1c",.init(0,-0.024022921919822693,2.120000123977661,5.765195383715053))]
        var cursor=mo,meshes=[Mesh]();meshes.reserveCapacity(7)
        for (vc,ic,stride,vSHA,iSHA,s) in specs{
            let v=bytes.subdata(in:cursor..<cursor+vc*stride);cursor+=vc*stride
            let ix=bytes.subdata(in:cursor..<cursor+ic*2);cursor+=ic*2
            guard CityArchiveDigest.hex(v)==vSHA,CityArchiveDigest.hex(ix)==iSHA else{throw CityReefGardenMantaError.source}
            meshes.append(.init(vertices:v,indices:ix,vertexCount:vc,indexCount:ic,stride:stride,sphere:.init(center:.init(s.x,s.y,s.z),radius:s.w)))
        }
        // Source-only cityInk delta is included for later build-time shared
        // atlas composition, not retained/uploaded by the runtime layer.
        guard cursor==coreBytes,CityArchiveDigest.hex(bytes.subdata(in:coreBytes..<sourceBytes))=="3df2020961861dd7a8a102c9eb4f32c677f653084fa2956e02eb2e941221b59d"
        else{throw CityReefGardenMantaError.source}
        var last = -1
        for i in 0..<brushDeltaCount{
            let p=coreBytes+i*5,j=u(p)
            guard j>last,j<4_194_304,bytes[p+4]>0 else{throw CityReefGardenMantaError.source};last=j
        }
        return .init(groups:groups,beds:beds,meshes:meshes)
    }
}

/// One original Float32 instance matrix. Manta c0.w is original pocket ID,
/// deliberately non-affine (vertex shader consumes XYZ and ID separately).
struct CityReefGardenMantaRow {
    let c0,c1,c2,c3:SIMD4<Float>
    static let zero=Self(c0:.zero,c1:.zero,c2:.zero,c3:.zero)
    fileprivate static func garden(_ b:CityReefGardenMantaPack.Bed,z:Float,scale:Float)->Self{
        .init(c0:.init(Float(b.cs),0,Float(-b.sn),0),c1:.init(0,scale,0,0),c2:.init(Float(b.sn),0,Float(b.cs),0),c3:.init(Float(b.x),Float(b.y),z,1))
    }
    fileprivate static func manta(x:Double,y:Double,z:Double,rx:Double,ry:Double,rz:Double,scale r:Double,id:Int)->Self{
        let c1=cos(rx/2),c2=cos(ry/2),c3=cos(rz/2),s1=sin(rx/2),s2=sin(ry/2),s3=sin(rz/2)
        let qx=s1*c2*c3+c1*s2*s3,qy=c1*s2*c3-s1*c2*s3,qz=c1*c2*s3-s1*s2*c3,qw=c1*c2*c3+s1*s2*s3
        let x2=qx+qx,y2=qy+qy,z2=qz+qz
        let xx=qx*x2,xy=qx*y2,xz=qx*z2,yy=qy*y2,yz=qy*z2,zz=qz*z2,wx=qw*x2,wy=qw*y2,wz=qw*z2
        return .init(c0:.init(Float((1-(yy+zz))*r),Float((xy+wz)*r),Float((xz-wy)*r),Float(id)),
                     c1:.init(Float((xy-wz)*r),Float((1-(xx+zz))*r),Float((yz+wx)*r),0),
                     c2:.init(Float((xz+wy)*r),Float((yz-wx)*r),Float((1-(xx+yy))*r),0),
                     c3:.init(Float(x),Float(y),Float(z),1))
    }
    fileprivate func transform(_ s:CityReefGardenMantaPack.Sphere)->CityReefGardenMantaPack.Sphere{
        let a=SIMD4(Double(c0.x),Double(c0.y),Double(c0.z),Double(c0.w))
        let b=SIMD4(Double(c1.x),Double(c1.y),Double(c1.z),Double(c1.w))
        let c=SIMD4(Double(c2.x),Double(c2.y),Double(c2.z),Double(c2.w))
        let d=SIMD4(Double(c3.x),Double(c3.y),Double(c3.z),Double(c3.w)),q=s.center
        let v=a*q.x+b*q.y+c*q.z+d
        let w=1/v.w
        let r0=a.x*a.x+a.y*a.y+a.z*a.z,r1=b.x*b.x+b.y*b.y+b.z*b.z,r2=c.x*c.x+c.y*c.y+c.z*c.z
        return .init(center:.init(v.x*w,v.y*w,v.z*w),radius:s.radius*sqrt(max(r0,max(r1,r2))))
    }
}

/// Exact original Three source cached InstancedMesh bounding-sphere union.
/// Used only as source sort-control evidence at the first active planned
/// source draw, not a physical bound or product live-sort grant.
private extension CityReefGardenMantaPack.Sphere {
    func lengthSq(_ v:SIMD3<Double>)->Double{v.x*v.x+v.y*v.y+v.z*v.z}
    mutating func expand(_ point:SIMD3<Double>){
        let v=point-center,l2=lengthSq(v)
        if l2>radius*radius{
            let l=sqrt(l2),delta=(l-radius)*0.5
            center+=v*(delta/l);radius+=delta
        }
    }
    mutating func union(_ s:Self){
        if radius<0{self=s;return}
        if center==s.center{radius=max(radius,s.radius);return}
        let v=s.center-center,l=sqrt(lengthSq(v))
        let q=(v*(l==0 ? 1:1/l))*s.radius
        expand(s.center+q);expand(s.center-q)
    }
}

/// Pure source coordinate/camera input; not Stage authority.
struct CityReefGardenMantaInput {
    let x,z,depth,committedSeconds:Double
    let eye:SIMD3<Double>
    let planes:[[Double]],clip:[SIMD4<Double>]
    let eco:Bool
    fileprivate func validate()throws{
        guard [x,z,eye.x,eye.y,eye.z,depth,committedSeconds].allSatisfy(\.isFinite),
              abs(x)<=CityTileGrid.maxCoordinate,abs(z)<=CityTileGrid.maxCoordinate,
              abs(eye.x)<=CityTileGrid.maxCoordinate,abs(eye.z)<=CityTileGrid.maxCoordinate,
              (0...1).contains(depth),(0...1_000_000).contains(committedSeconds*0.31),
              planes.count==6,planes.allSatisfy({$0.count==4&&$0.allSatisfy{$0.isFinite}}),
              clip.count==4,clip.allSatisfy({v in (0..<4).allSatisfy{v[$0].isFinite}})
        else{throw CityReefGardenMantaError.coordinate}
    }
    fileprivate func box(_ lo:SIMD3<Double>,_ hi:SIMD3<Double>)->Bool {
        for p in planes {
            let x=p[0]>0 ? hi.x:lo.x,y=p[1]>0 ? hi.y:lo.y,z=p[2]>0 ? hi.z:lo.z
            if p[0]*x+p[1]*y+p[2]*z+p[3]<0{return false}
        }
        return true
    }
    fileprivate func sphere(_ c:SIMD3<Double>,_ r:Double)->Bool {
        for p in planes{if p[0]*c.x+p[1]*c.y+p[2]*c.z+p[3] < -r{return false}}
        return true
    }
}

/// One persistent CPU source owner, fixed-capacity arrays allocated at init.
/// No per-frame heap matrix arrays, mesh construction, brush or texture
/// upload. Active bytes are scoped and valid only under a current receipt.
@MainActor final class CityReefGardenMantaSelector {
    struct Pending:Equatable {let start,count:Int} // source Float32 element units
    struct Ordered {let id,count:Int;let z:Double;let sphere:CityReefGardenMantaPack.Sphere}
    struct Receipt {
        fileprivate let owner:UUID,generation:UInt64
        let counts:[Int],ranges:[Pending?],order:[Ordered]
        let visible:Bool
        var drawCalls:Int{order.count}
    }
    private final class Batch {
        let cap:Int
        var rows:[CityReefGardenMantaRow]
        var ids:[Int]
        var count=0,pending:ClosedRange<Int>?
        var cached:CityReefGardenMantaPack.Sphere?
        init(_ cap:Int){self.cap=cap;rows=[CityReefGardenMantaRow](repeating:.zero,count:cap);ids=[Int](repeating:-1,count:cap)}
        func mark(_ n:Int){if let p=pending{pending=min(p.lowerBound,n)...max(p.upperBound,n)}else{pending=n...n}}
        func appendBed(id:Int,bed:CityReefGardenMantaPack.Bed,z:Float,scale:Float){
            let row=count;count+=1
            if ids[row]==id&&rows[row].c1.y==scale&&rows[row].c3.z==z{return}
            rows[row] = .garden(bed,z:z,scale:scale);ids[row]=id;mark(row)
        }
        func appendManta(id:Int,row:CityReefGardenMantaRow){rows[count]=row;ids[count]=id;count+=1}
        var updateRange:Pending?{pending.map{.init(start:$0.lowerBound*16,count:($0.upperBound-$0.lowerBound+1)*16)}}
        func sourceSphere(_ geometry:CityReefGardenMantaPack.Sphere)->CityReefGardenMantaPack.Sphere{
            if let cached{return cached}
            var result=CityReefGardenMantaPack.Sphere(center:.zero,radius:-1)
            for i in 0..<count{result.union(rows[i].transform(geometry))}
            cached=result;return result
        }
    }
    private let id=UUID(),pack:CityReefGardenMantaPack
    private var generation:UInt64=0,current:Receipt?
    private let batches:[Batch]=(0..<6).map{_ in Batch(130)}+[Batch(7)]
    init(_ pack:CityReefGardenMantaPack)throws{
        guard MemoryLayout<CityReefGardenMantaRow>.size==64,MemoryLayout<CityReefGardenMantaRow>.stride==64,MemoryLayout<CityReefGardenMantaRow>.alignment==16 else{throw CityReefGardenMantaError.source}
        self.pack=pack
    }
    private static let pockets:[[Double]]=[
        [60,-1020,19,3,11,10,1.6,46],[-60,-1020,28,1.86,12,11,3.9,39],[180,-1020,18,1.26,13,12,2.8,40],
        [-180,-780,27,1.86,12,10,0.5,39],[60,-780,27,1.55,11,10,4.9,43],[-60,-540,31,1.26,13,10,1.3,40],[180,-780,26,2.82,11,10,5.6,48]]
    private func clamp(_ a:Double)->Double{max(0,min(1,a))}
    private func smooth(_ a:Double,_ b:Double,_ n:Double)->Double{let t=clamp((n-a)/(b-a));return t*t*(3-2*t)}
    /// Source-only source-plan generation. Local opaque sort is original
    /// sparse controlled first-active cache, NOT global product order.
    func prepare(_ i:CityReefGardenMantaInput)throws->Receipt {
        try i.validate();guard generation<UInt64.max else{throw CityReefGardenMantaError.scope}
        generation+=1
        let visible=i.depth>0.003
        if visible {
            for b in batches{b.count=0}
            let range=i.eco ? 76.0:136.0,r2=range*range,eye=i.eye
            let cellX=Int(floor((eye.x+1080)/120)),cellZ=Int(floor((eye.z+1080)/120)),r=Int(ceil(range/120+0.5)),end=min(r+1,18-r)
            func wrapCell(_ a:Int)->Int{(a%18+18)%18}
            for j in -r..<end{
                let row=wrapCell(cellZ+j)*18
                for k in -r..<end{
                    let g=pack.groups[row+wrapCell(cellX+k)]
                    if g.count==0{continue}
                    let offset=CityTileGrid.wrap(g.z-eye.z)
                    let dx=max(0,abs(g.x-eye.x)-60),dz=max(0,abs(offset)-60)
                    if dx*dx+dz*dz>r2+0.001{continue}
                    let image=eye.z+offset,shift=SIMD3(0,0,image)
                    if !i.box(g.lo+shift,g.hi+shift){continue}
                    for id in g.first..<g.first+g.count{
                        let b=pack.beds[id],dx=b.x-eye.x,dz=CityTileGrid.wrap(b.z-eye.z),d2=dx*dx+dz*dz
                        if d2>r2{continue}
                        let z=eye.z+dz
                        if !i.sphere(.init(b.x,b.y+0.5*b.h,z),b.h*0.81+2){continue}
                        let reach=(i.eco ? 25.0:44.0)+b.h,batch=batches[b.type+(d2>reach*reach ? 3:0)]
                        if batch.count>=batch.cap{continue}
                        let f=clamp((1-d2/r2)*2.41)*clamp(i.depth*2.57)
                        batch.appendBed(id:id,bed:b,z:Float(z),scale:Float(b.r*f))
                    }
                }
            }
            let manta=batches[6],time=i.committedSeconds*0.31
            for (id,p) in Self.pockets.enumerated(){
                if i.eco&&id%2 != 0{continue}
                let turn=p[6]+(2*Double.pi)*time.truncatingRemainder(dividingBy:p[7])/p[7]
                let c=cos(turn),s=sin(turn),x=p[0]+p[4]*c,y=p[2]+1.25*sin(2*turn),z=p[1]+p[5]*s
                let yaw=atan2(-p[5]*c,-p[4]*s),roll=0.058*c,pitch=0.052*s
                let dx=CityTileGrid.wrap(x-i.x),dz=CityTileGrid.wrap(z-i.z)
                let fade=1-smooth(88,164,hypot(dx,dz))
                if fade<0.005{continue}
                let scale=p[3]*fade*smooth(0,0.64,i.depth)
                manta.appendManta(id:id,row:.manta(x:i.x+dx,y:y,z:i.z+dz,rx:pitch,ry:yaw-Double.pi/2,rz:roll,scale:scale,id:id))
            }
            if manta.count>0{manta.pending=0...(manta.count-1)}
        }
        let counts=visible ? batches.map(\.count):[0,0,0,0,0,0,0]
        var order=[Ordered]();order.reserveCapacity(7)
        if visible {
            for (n,b) in batches.enumerated() where b.count>0{
                let s=b.sourceSphere(pack.meshes[n].sphere),c=s.center
                let z=i.clip[0].z*c.x+i.clip[1].z*c.y+i.clip[2].z*c.z+i.clip[3].z
                guard z.isFinite else{throw CityReefGardenMantaError.source}
                order.append(.init(id:n,count:b.count,z:z,sphere:s))
            }
            // Source local classes: material Garden before Manta; all
            // renderOrder=0, groupOrder=0, variant instanced=2. Within
            // same garden material use ascending undivided clip Z then
            // source child creation ID. Never sorts plant rows themselves.
            order.sort{a,b in
                let am=a.id==6 ? 1:0,bm=b.id==6 ? 1:0
                if am != bm{return am<bm}
                if a.z != b.z{return a.z<b.z};return a.id<b.id
            }
        }
        let ranges=visible ? batches.map(\.updateRange):[Pending?](repeating:nil,count:7)
        let r=Receipt(owner:id,generation:generation,counts:counts,ranges:ranges,order:order,visible:visible)
        current=r;return r
    }
    func accepts(_ r:Receipt)->Bool{r.owner==id&&r.generation==current?.generation}
    /// No copying of active rows or new heap allocations; scope is current
    /// source selection only. Future GPU ring/lease ownership is separate.
    func withActiveBytes<T>(_ r:Receipt,batch:Int,_ body:(UnsafeRawBufferPointer)throws->T)throws->T?{
        guard accepts(r),batches.indices.contains(batch),r.counts[batch]>0 else{return nil}
        return try batches[batch].rows.withUnsafeBytes{raw in try body(.init(start:raw.baseAddress,count:r.counts[batch]*64))}
    }
    #if HIGHWAY_CITY_REEF_GARDEN_SOURCE_QUALIFICATION
    func idsForHost(_ r:Receipt,batch:Int)->[Int]?{
        guard accepts(r),batches.indices.contains(batch) else{return nil}
        return Array(batches[batch].ids.prefix(r.counts[batch]))
    }
    /// Simulates only original source update-range consumption at a planned
    /// visible draw. NOT a GPU upload acknowledgement or production cache.
    func consumeForHost(_ r:Receipt)->Bool{
        guard accepts(r)else{return false}
        for (i,b) in batches.enumerated() where r.counts[i]>0{b.pending=nil}
        return true
    }
    #endif
}

/// Source GL view/projection, authored atmosphere/tide/choir/sonar. Exact
/// 13 float4s, 208B. Geometry wind and Manta swim deformation remain
/// original per-vertex shader behavior; no CPU mesh rebuild.
struct CityReefGardenMantaUniform {
    let v0,v1,v2,v3:SIMD4<Float>
    let p0,p1,p2,p3:SIMD4<Float>
    let eyeTide,hazeAbyss,accentChoir,sonar,reachStorm:SIMD4<Float>
    static let byteCount=208
    fileprivate static func make(view:[SIMD4<Double>],projection:[SIMD4<Double>],source m:[SIMD4<Float>])throws->Self {
        guard view.count==4,projection.count==4,m.count==16,
              (view+projection).allSatisfy({q in (0..<4).allSatisfy{q[$0].isFinite&&abs(q[$0])<=1e8}}),
              m.allSatisfy({q in (0..<4).allSatisfy{q[$0].isFinite}}),
              m[8] == .zero,m[10] == .zero,m[11] == .zero,m[15] == .zero,
              (0...1_000_000).contains(m[12].y),(0...1).contains(m[12].w),m[13].x==305.76,
              MemoryLayout<Self>.size==byteCount,MemoryLayout<Self>.stride==byteCount,MemoryLayout<Self>.alignment==16
        else{throw CityReefGardenMantaError.uniform}
        func f(_ q:SIMD4<Double>)->SIMD4<Float>{.init(Float(q.x),Float(q.y),Float(q.z),Float(q.w))}
        return .init(v0:f(view[0]),v1:f(view[1]),v2:f(view[2]),v3:f(view[3]),
            p0:f(projection[0]),p1:f(projection[1]),p2:f(projection[2]),p3:f(projection[3]),
            eyeTide:.init(m[0].x,m[0].y,m[0].z,m[12].y),hazeAbyss:.init(m[2].x,m[2].y,m[2].z,m[12].w),
            accentChoir:.init(m[3].x,m[3].y,m[3].z,m[15].y),sonar:m[8],reachStorm:.init(m[13].x,m[10].z,0,0))
    }
    #if HIGHWAY_CITY_REEF_GARDEN_SOURCE_QUALIFICATION
    var wordsForHost:[SIMD4<Float>]{[v0,v1,v2,v3,p0,p1,p2,p3,eyeTide,hazeAbyss,accentChoir,sonar,reachStorm]}
    #endif
}
#if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_REEF_GARDEN_SOURCE_QUALIFICATION && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
/// Source-only CPU staging from the current real observed91 Stage frame.
/// Use inside withObserved91ReefSource. No global scene or GPU permission.
struct CityReefGardenMantaDrawPlan {
    let sourceID,cameraID:UUID
    let tick,owner,width,height:Int
    let receipt:CityReefGardenMantaSelector.Receipt
    let uniform:CityReefGardenMantaUniform?
    let depth,committedSeconds:Double
    fileprivate init(sourceID:UUID,cameraID:UUID,tick:Int,owner:Int,width:Int,height:Int,receipt:CityReefGardenMantaSelector.Receipt,uniform:CityReefGardenMantaUniform?,depth:Double,committedSeconds:Double){
        self.sourceID=sourceID;self.cameraID=cameraID;self.tick=tick;self.owner=owner;self.width=width;self.height=height
        self.receipt=receipt;self.uniform=uniform;self.depth=depth;self.committedSeconds=committedSeconds
    }
}
extension CityReefGardenMantaSelector {
    func prepare(_ f:CityAsterionSourceFrame)throws->CityReefGardenMantaDrawPlan {
        let s=f.sourceReadout,snapshot=s.snapshot,b=snapshot.pose.body,c=f.camera,v=c.view,i=c.terrainInput,m=f.materialWords,p=f.palette.words
        // Actual current source scope and raw source depth, not a caller
        // camera or fabricated visual owner. Old palette and terrain gates
        // are unchanged; this scope is source-only original clear reduced.
        guard f.observed91ReefSourceQualified,!f.productionAvailable,
              f.population==nil,s.phase == .running,snapshot==c.pose.pose.snapshot,
              i.tick==snapshot.ticks,i.x==b.x,i.z==b.z,i.width==c.width,i.height==c.height,i.reach==305.76,
              v.planes==i.planes,i.eye==[v.eye.x,v.eye.y,v.eye.z],
              m.count==16,p.count==16,f.palette.masks.count==9,let depth=f.palette.masks.last,Float(depth).bitPattern==p[13].bitPattern,
              m[0]==SIMD4(Float(v.eye.x),Float(v.eye.y),Float(v.eye.z),0),
              m[12].y==Float(snapshot.pose.time*0.31),m[12].w==p[13],m[12].z==p[12],
              (0...1).contains(p[13]),p[12]>=p[13],
              s.physicsTileIDs.contains(f.palette.owner),f.palette.owner==(try CityTileGrid.owner(b.x,b.z))
        else{throw CityReefGardenMantaError.scope}
        _=try CityTerrainContextClip.pack(v.glClip,planes:i.planes)
        // Validate material and shader ABI before committing local source cache.
        let u=try CityReefGardenMantaUniform.make(view:v.view,projection:v.glProjection,source:m)
        let r=try prepare(.init(x:b.x,z:b.z,depth:depth,committedSeconds:snapshot.pose.time,eye:v.eye,planes:i.planes,clip:v.glClip,eco:true))
        return .init(sourceID:f.sourceID,cameraID:c.id,tick:f.tick,owner:f.palette.owner,width:i.width,height:i.height,
                     receipt:r,uniform:r.drawCalls>0 ? u:nil,depth:depth,committedSeconds:snapshot.pose.time)
    }
}
#endif
