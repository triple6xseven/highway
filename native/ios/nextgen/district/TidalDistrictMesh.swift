import Foundation

/// A render resource compiler, not a second application/world simulation.
/// Native 48-byte GPU vertex: position.xyz/metalness, normal.xyz/roughness,
/// linear base color.rgb/(AO + 2 × material style). Geometry from one authored district graph and
/// the exact same road-space surface contract intended for future contact.
struct TidalDistrictMesh {
    struct Vertex {
        let positionMetal, normalRough, albedoAO: SIMD4<Float>
    }
    struct Section {
        let id:String, firstIndex,indexCount:Int
    }
    /// Physical intent is authored at the geometry emission site. Decoration
    /// stays visual-only; an authored platform supplies top support, not a
    /// solid lot-sized invisible wall above the rendered surface.
    struct Obstacle: Equatable {
        enum Kind: String {case building,platform,streetFurniture,treeTrunk}
        enum Shape: Equatable {
            case box(right: SIMD3<Double>, forward: SIMD3<Double>, width:Double, length:Double)
            case taperedPolygon(radius:Double,topRadius:Double,sides:Int)
        }
        let id:String, kind:Kind, center:SIMD3<Double>, height:Double, shape:Shape
        let firstIndex,indexCount:Int
    }
    let obstacles:[Obstacle]
    enum Failure:Error {case topology,surface,geometry,capacity}
    let vertices:[Vertex], indices:[UInt32], sections:[Section]
    let roadSurfaces:[String:AfterglowRoadSurface], roadLengths:[String:Double]
    let junctionVertices:Int, frontageCount:Int, defectCount:Int, fabricCount:Int, treeCount:Int
    let contactInterpolationMax:Double,contactProbes:Int
    static let maxVertices=240_000, maxIndices=1_200_000
}

private typealias P=SIMD3<Double>
private typealias C=SIMD3<Float>
private func cross(_ a:P,_ b:P)->P {P(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)}
private func dot(_ a:P,_ b:P)->Double {a.x*b.x+a.y*b.y+a.z*b.z}
private func unit(_ p:P)->P {let l=sqrt(dot(p,p));return l>1e-12 ? p/l:P(0,1,0)}
private func hashID(_ s:String)->UInt32 {s.utf8.reduce(UInt32(2166136261)){($0 ^ UInt32($1)) &* 16777619}}

private struct TidalMaterial {
    let c:C;let rough,metal,ao:Float;let style:UInt8
    init(_ r:Float,_ g:Float,_ b:Float,_ rough:Float=0.8,_ metal:Float=0,_ ao:Float=1,_ style:UInt8=0){c=C(r,g,b);self.rough=rough;self.metal=metal;self.ao=ao;self.style=style}
}
private struct TidalMeshWriter {
    var vertices=[TidalDistrictMesh.Vertex](),indices=[UInt32](),sections=[TidalDistrictMesh.Section]()
    var obstacles=[TidalDistrictMesh.Obstacle]()
    func vertex(_ p:P,_ normal:P,_ m:TidalMaterial)->TidalDistrictMesh.Vertex {
        .init(positionMetal:.init(Float(p.x),Float(p.y),Float(p.z),m.metal),
              normalRough:.init(Float(normal.x),Float(normal.y),Float(normal.z),m.rough),albedoAO:.init(m.c,m.ao+2*Float(m.style)))
    }
    mutating func begin()->Int{indices.count}
    mutating func end(_ id:String,_ start:Int)throws {
        guard start<indices.count,sections.allSatisfy({$0.id != id}),vertices.count<=TidalDistrictMesh.maxVertices,indices.count<=TidalDistrictMesh.maxIndices else{throw TidalDistrictMesh.Failure.capacity}
        sections.append(.init(id:id,firstIndex:start,indexCount:indices.count-start))
    }
    mutating func append(_ v:TidalDistrictMesh.Vertex)->UInt32 {let i=UInt32(vertices.count);vertices.append(v);return i}
    mutating func tri(_ a:UInt32,_ b:UInt32,_ c:UInt32){indices += [a,b,c]}
    mutating func quad(_ a:P,_ b:P,_ c:P,_ d:P,_ m:TidalMaterial) {
        let n=unit(cross(b-a,d-a))
        let i=append(vertex(a,n,m)),j=append(vertex(b,n,m)),k=append(vertex(c,n,m)),l=append(vertex(d,n,m))
        tri(i,j,k);tri(i,k,l)
    }
    mutating func triangle(_ a:P,_ b:P,_ c:P,_ m:TidalMaterial) {
        let n=unit(cross(b-a,c-a));let i=append(vertex(a,n,m)),j=append(vertex(b,n,m)),k=append(vertex(c,n,m));tri(i,j,k)
    }
    mutating func cylinder(center:P,radius:Double,topRadius:Double,height:Double,sides:Int,material:TidalMaterial,obstacleID:String?=nil,kind:TidalDistrictMesh.Obstacle.Kind = .streetFurniture) {
        let first=indices.count
        for j in 0..<sides {
            let a=Double(j)*2*Double.pi/Double(sides),b=Double(j+1)*2*Double.pi/Double(sides)
            let da=P(cos(a),0,sin(a)),db=P(cos(b),0,sin(b)),top=center+P(0,height,0)
            let p=center+da*radius,q=center+db*radius,r=top+db*topRadius,s=top+da*topRadius
            quad(q,p,s,r,material);triangle(top,r,s,material)
        }
        if let id=obstacleID{obstacles.append(.init(id:id,kind:kind,center:center,height:height,shape:.taperedPolygon(radius:radius,topRadius:topRadius,sides:sides),firstIndex:first,indexCount:indices.count-first))}
    }
    mutating func gable(center:P,right:P,forward:P,width:Double,length:Double,rise:Double,material:TidalMaterial) {
        let r=right*(width/2), f=forward*(length/2),u=P(0,rise,0)
        let a=center-r-f,b=center+r-f,c=center+r+f,d=center-r+f,l=center-f+u,k=center+f+u
        quad(a,d,k,l,material);quad(b,l,k,c,material);triangle(b,a,l,material);triangle(d,c,k,material)
    }
    // Long arched glass roof with real curved silhouette and raised ribs,
    // a distinct authored greenhouse profile rather than a box reskin.
    mutating func vault(center:P,right:P,forward:P,width:Double,length:Double,rise:Double,glass:TidalMaterial,rib:TidalMaterial) {
        let f=forward*(length/2),sides=14
        func arch(_ t:Double)->P {center+right*(cos(t)*width/2)+P(0,sin(t)*rise,0)}
        for j in 0..<sides {
            let a=arch(Double(j)*Double.pi/Double(sides)),b=arch(Double(j+1)*Double.pi/Double(sides))
            quad(a-f,a+f,b+f,b-f,glass)
            triangle(center-f,b-f,a-f,glass);triangle(center+f,a+f,b+f,glass)
            // Six vertical structural strips sit on the curve, not a texture.
            for k in 0...5 {let q=Double(k)/5-0.5,v=forward*(q*length)
                quad(a+v-forward*0.055+P(0,0.06,0),a+v+forward*0.055+P(0,0.06,0),b+v+forward*0.055+P(0,0.06,0),b+v-forward*0.055+P(0,0.06,0),rib)
            }
        }
    }
    mutating func canopy(center:P,scale:P,material:TidalMaterial) {
        // Smooth shading, no repeated opaque billboard trees. Stable low
        // vertex count so the future asset pipeline can instance this mesh.
        let start=UInt32(vertices.count),lat=8,lon=12
        for i in 0...lat {
            let a=Double.pi*Double(i)/Double(lat)
            for j in 0...lon{
                let b=2*Double.pi*Double(j)/Double(lon),v=P(sin(a)*cos(b),cos(a),sin(a)*sin(b))
                let n=unit(v/scale)
                _=append(vertex(center+v*scale,n,material))
            }
        }
        for i in 0..<lat {for j in 0..<lon {
            let a=start+UInt32(i*(lon+1)+j),b=a+1,c=a+UInt32(lon+1),d=c+1
            if i>0{tri(a,b,c)};if i<lat-1{tri(b,d,c)}
        }}
    }
    /// Real rectangular volume, oriented with the frontage. Corners are
    /// flat-shaded on purpose: bevels/asset LOD can replace this authoring
    /// geometry without changing the frontage or surface IDs.
    mutating func box(center:P,right:P,forward:P,width:Double,length:Double,height:Double,base:TidalMaterial,roof:TidalMaterial,obstacleID:String?=nil,kind:TidalDistrictMesh.Obstacle.Kind = .building) {
        let first=indices.count
        let r=right*(width/2), f=forward*(length/2), u=P(0,height,0)
        let a=center-r-f,b=center+r-f,c=center+r+f,d=center-r+f
        quad(b,a,a+u,b+u,base);quad(c,b,b+u,c+u,base);quad(d,c,c+u,d+u,base);quad(a,d,d+u,a+u,base)
        quad(a+u,d+u,c+u,b+u,roof)
        if let id=obstacleID{obstacles.append(.init(id:id,kind:kind,center:center,height:height,shape:.box(right:right,forward:forward,width:width,length:length),firstIndex:first,indexCount:indices.count-first))}
    }
}
enum TidalDistrictCompiler {
    private static let asphalt=TidalMaterial(0.085,0.091,0.103,0.83,0,1,1)
    private static let curb=TidalMaterial(0.39,0.37,0.32,0.94,0,1,2)
    private static let path=TidalMaterial(0.23,0.24,0.235,0.87,0,1,2)
    private static let marking=TidalMaterial(0.64,0.52,0.28,0.82)
    private struct Lot {
        let id:String,p:HAPlanPoint,forward:HAPlanPoint,length,depth:Double
        var right:HAPlanPoint{.init(forward.z,-forward.x)}
        func local(_ q:HAPlanPoint)->HAPlanPoint {let d=q-p;return .init(d.dot(right),d.dot(forward))}
        var corners:[HAPlanPoint]{
            [-1.0,1.0].flatMap{x in [-1.0,1.0].map{z in p+right*(x*depth/2)+forward*(z*length/2)}}
        }
        func overlaps(_ b:Lot)->Bool{
            let d=b.p-p
            for axis in [right,forward,b.right,b.forward] {
                let r0=abs(axis.dot(right))*depth/2+abs(axis.dot(forward))*length/2
                let r1=abs(axis.dot(b.right))*b.depth/2+abs(axis.dot(b.forward))*b.length/2
                if abs(axis.dot(d))>r0+r1+1.4{return false}
            }
            return true
        }
        func distanceToSegment(_ a:HAPlanPoint,_ b:HAPlanPoint)->Double{
            let x=local(a),y=local(b),d=y-x,hx=depth/2,hz=length/2
            func pointDistance(_ p:HAPlanPoint)->Double{hypot(max(0,abs(p.x)-hx),max(0,abs(p.z)-hz))}
            var lo=0.0,hi=1.0,hit=true
            for (p,v,h) in [(x.x,d.x,hx),(x.z,d.z,hz)] {
                if abs(v)<1e-9{if abs(p)>h{hit=false};continue}
                let c=(-h-p)/v,e=(h-p)/v
                lo=max(lo,min(c,e));hi=min(hi,max(c,e))
            }
            if hit && lo<=hi{return 0}
            let len=d.dot(d)
            var result=min(pointDistance(x),pointDistance(y))
            if len>0{
                for p in [HAPlanPoint(-hx,-hz),.init(hx,-hz),.init(hx,hz),.init(-hx,hz)]{
                    let t=max(0,min(1,(p-x).dot(d)/len));result=min(result,(p-(x+d*t)).length)
                }
            }
            return result
        }
    }
    static func groundHeight(_ x:Double,_ z:Double)->Double {
        2.8+0.013*(z+40)+0.006*x+0.7*sin(x/90)*sin(z/68)
    }
    private static func tint(_ m:TidalMaterial,_ p:P,road:Bool=false)->TidalMaterial {
        guard let s=TidalBiomeField.sample(xz:SIMD2(p.x,p.z)) else{return m}
        let v=s.look.groundTintRoughness
        return TidalMaterial(m.c.x*v.x,m.c.y*v.y,m.c.z*v.z,road ? v.w:m.rough,m.metal,m.ao,m.style)
    }
    private struct Edge {
        let road:HAPlanRoad,surface:AfterglowRoadSurface,len:Double,trimA:Double,trimB:Double
        let rows:[Double], lateral:[Double]
    }
    private struct GroundLine {let a,b:HAPlanPoint,sa,sb,halfWidth:Double,surface:AfterglowRoadSurface}
    static func compile()throws->TidalDistrictMesh {
        let spec=HATidalSwitchyard.district(),map=try HAWorldTopology(spec)
        let nodes=Dictionary(uniqueKeysWithValues:spec.nodes.map{($0.id,$0.point)})
        var writer=TidalMeshWriter(),edges=[Edge](),surfaces=[String:AfterglowRoadSurface](),lengths=[String:Double]()
        var unique=Set<UInt32>(),groundLines=[GroundLine](),defects=0,probes=0,maxGap=0.0
        // Every junction shares its authored absolute anchor height. Trim
        // the road strips at the apron, then bridge exact shared endpoints.
        for road in spec.roads.sorted(by:{$0.id<$1.id}) {
            guard let len=map.length(of:road.id),let a=nodes[road.from],let b=nodes[road.to],len>38 else{throw TidalDistrictMesh.Failure.topology}
            let trim=min(11.0,len*0.17),mid=len/2,half=road.width/2
            let id=hashID(road.id);guard id != 0,unique.insert(id).inserted else{throw TidalDistrictMesh.Failure.topology}
            let y0=groundHeight(a.x,a.z),y1=groundHeight(b.x,b.z)
            let twist=(road.kind == .climb ? 0.015:0.006)
            let rise=(road.kind == .climb ? 0.65:0.15)
            let wear:[AfterglowRoadSurface.Defect]=[
                .init(id:1,style:.pothole,s:mid-5,l:half*0.30,radiusS:1.6,radiusL:0.6,amplitude:-0.032),
                .init(id:2,style:.repair,s:mid+6,l:-half*0.25,radiusS:1.5,radiusL:0.75,amplitude:0.006)]
            // Full surface spans exactly the rendered strip; the junction
            // model owns the separately authored apron outside these ends.
            let surface=try AfterglowRoadSurface(roadID:id,halfWidth:half,crown:0.012,knots:[
                .init(trim,y0),.init(mid,(y0+y1)/2+rise,bank:twist),.init(len-trim,y1)],defects:wear)
            // The profile patch itself supplies adaptive crown/defect
            // sampling. Only add the bounded plan curve lattice (no second
            // redundant lateral grid). Station samples are compiled once.
            var ss=[Double](),ll=[Double]()
            let count=Int(ceil((len-2*trim)/2.0))
            for i in 0...count {ss.append(i==count ? len-trim:trim+(len-2*trim)*Double(i)/Double(count))}
            // Merge the qualified curvature/wear-aware chart lattice with
            // the tighter horizontal curve lattice. All sections stay bounded.
            let parts=Int(ceil((len-2*trim)/96))
            for i in 0..<parts{
                let a=trim+(len-2*trim)*Double(i)/Double(parts)
                let b=i==parts-1 ? len-trim:trim+(len-2*trim)*Double(i+1)/Double(parts)
                let patch=try AfterglowRoadMeshPatch.prepare(surface,from:a,through:b)
                ss+=patch.stations;ll+=patch.laterals
            }
            func distinct(_ values:[Double])->[Double] {
                var out=[Double]()
                for v in values.sorted(){if out.last.map({abs(v-$0)>1e-7}) ?? true{out.append(v)}}
                return out
            }
            ss=distinct(ss);ll=distinct(ll)
            // Negative result is a build-time rejection, never visual-only
            // fake potholes. Probe both triangles of each chart cell.
            for i in 0..<(ss.count-1){for j in 0..<(ll.count-1){
                let coords=[(ss[i],ll[j]),(ss[i+1],ll[j]),(ss[i],ll[j+1]),(ss[i+1],ll[j+1])]
                for tri in [[0,1,2],[2,1,3]]{
                    let points=tri.map{coords[$0]}
                    let h=try points.map{p -> Double in guard let v=surface.sample(station:p.0,lateral:p.1) else{throw TidalDistrictMesh.Failure.surface};return Double(Float(v.height))}
                    for weights in [[0.23,0.26,0.51],[0.5,0.5,0.0],[0.1,0.8,0.1]]{
                        let s=zip(points,weights).reduce(0.0){$0+$1.0.0*$1.1}
                        let l=zip(points,weights).reduce(0.0){$0+$1.0.1*$1.1}
                        let mesh=zip(h,weights).reduce(0.0){$0+$1.0*$1.1}
                        guard let actual=surface.sample(station:min(len-trim,max(trim,s)),lateral:min(half,max(-half,l))) else{throw TidalDistrictMesh.Failure.surface}
                        maxGap=max(maxGap,abs(mesh-actual.height));probes+=1
                    }
                }
            }}
            edges.append(.init(road:road,surface:surface,len:len,trimA:trim,trimB:len-trim,rows:ss,lateral:ll))
            surfaces[road.id]=surface;lengths[road.id]=len;defects+=wear.count
            let steps=Int(ceil((len-2*trim)/4))
            for i in 0..<steps {
                let s0=trim+(len-2*trim)*Double(i)/Double(steps),s1=trim+(len-2*trim)*Double(i+1)/Double(steps)
                guard let p0=map.pose(on:.init(road:road.id,reverse:false),meters:s0),let p1=map.pose(on:.init(road:road.id,reverse:false),meters:s1) else{throw TidalDistrictMesh.Failure.topology}
                groundLines.append(.init(a:p0.point,b:p1.point,sa:s0,sb:s1,halfWidth:half,surface:surface))
            }
        }
        func roadPoint(_ e:Edge,_ s:Double,_ l:Double)throws->(P,P) {
            let arc=HAStreetArc(road:e.road.id,reverse:false)
            guard let pose=map.pose(on:arc,meters:s),let v=e.surface.sample(station:s,lateral:l) else{throw TidalDistrictMesh.Failure.surface}
            let forward=P(pose.forward.x,0,pose.forward.z),right=P(forward.z,0,-forward.x)
            let lo=max(0,s-0.15),hi=min(e.len,s+0.15)
            guard let p0=map.pose(on:arc,meters:lo),let p1=map.pose(on:arc,meters:hi),hi>lo else{throw TidalDistrictMesh.Failure.topology}
            let df=P(p1.forward.x-p0.forward.x,0,p1.forward.z-p0.forward.z)/(hi-lo)
            let k=dot(df,right),metric=1-k*l
            guard let n=v.roadFrameUnitNormal(stationMetric:metric)else{throw TidalDistrictMesh.Failure.geometry}
            return(P(pose.point.x,v.height,pose.point.z)+right*l,unit(right*n.x+P(0,n.y,0)+forward*n.z))
        }
        // Ground base: a single district chart, no copied empty flat tiles.
        // Near a street, interpolate the nearest *edge* height and taper into
        // natural terrain. Under the road/pedestrian apron, leave a physical
        // vertical margin (this is visual soil, never collision authority).
        func ground(_ x:Double,_ z:Double)->Double {
            let p=HAPlanPoint(x,z);var best=Double.infinity,y=groundHeight(x,z),edgeDist=Double.infinity
            for line in groundLines {
                let d=line.b-line.a,ds=d.dot(d)
                if ds<=0{continue}
                let u=max(0,min(1,(p-line.a).dot(d)/ds)),q=line.a+d*u
                let dist=(p-q).length,ed=dist-line.halfWidth
                if ed>=best || ed>15{continue}
                let st=line.sa+(line.sb-line.sa)*u
                let sign=(p-q).dot(HAPlanPoint(d.z,-d.x))>=0 ? 1.0:-1.0
                if let v=line.surface.sample(station:st,lateral:sign*min(line.halfWidth,dist)){
                    best=ed;edgeDist=ed;y=v.height-0.65
                }
            }
            for n in spec.nodes {
                let dist=(p-n.point).length
                if dist<17 && dist-12<edgeDist{edgeDist=dist-12;y=groundHeight(n.point.x,n.point.z)-0.65}
            }
            let t=max(0,min(1,(edgeDist-3)/12)),w=t*t*(3-2*t)
            return y*(1-w)+groundHeight(x,z)*w-0.18
        }
        let terrainStart=writer.begin(),dx=3.0
        // Independent local grid chunks, stable section IDs.
        let minX = -250.0,minZ = -142.0,nx=168,nz=112
        for iz in 0...nz {
            for ix in 0...nx {
                let x=minX+Double(ix)*dx,z=minZ+Double(iz)*dx,y=ground(x,z)
                let n=unit(P(ground(x-0.5,z)-ground(x+0.5,z),1,ground(x,z-0.5)-ground(x,z+0.5)))
                let p=P(x,y,z),m=tint(TidalMaterial(0.16,0.20,0.16,0.94,0,1,3),p)
                _=writer.append(writer.vertex(p,n,m))
            }
        }
        for iz in 0..<nz {for ix in 0..<nx{
            let i=UInt32(iz*(nx+1)+ix),j=i+UInt32(nx+1)
            writer.tri(i,j,i+1);writer.tri(i+1,j,j+1)
        }}
        try writer.end("terrain.tidal-soil",terrainStart)
        // Barycentric height from the actual Float32 terrain triangles.
        // Shoulder toe ends on the rendered soil, not on a parallel function.
        func soilAt(_ x:Double,_ z:Double)->Double {
            let tx=max(0,min(Double(nx)-1e-8,(x-minX)/dx)),tz=max(0,min(Double(nz)-1e-8,(z-minZ)/dx))
            let ix=Int(tx),iz=Int(tz),u=tx-Double(ix),v=tz-Double(iz)
            let i=iz*(nx+1)+ix,j=i+nx+1
            func y(_ k:Int)->Double{Double(writer.vertices[k].positionMetal.y)}
            if u+v<=1{return y(i)*(1-u-v)+y(i+1)*u+y(j)*v}
            return y(i+1)*(1-v)+y(j)*(1-u)+y(j+1)*(u+v-1)
        }
        var rings=[String:[P]]()
        for e in edges {
            let start=writer.begin(),base=UInt32(writer.vertices.count),width=e.lateral.count
            for s in e.rows {for l in e.lateral{
                let (p,n)=try roadPoint(e,s,l)
                _=writer.append(writer.vertex(p,n,tint(asphalt,p,road:true)))
            }}
            for i in 0..<(e.rows.count-1){for j in 0..<(width-1){
                let a=base+UInt32(i*width+j),b=a+1,c=a+UInt32(width),d=c+1
                writer.tri(a,c,b);writer.tri(b,c,d)
            }}
            try writer.end("road."+e.road.id,start)
            for (id,s) in [(e.road.from,e.trimA),(e.road.to,e.trimB)] {
                for l in e.lateral {rings[id,default:[]].append(try roadPoint(e,s,l).0)}
            }
            // Per-side raised curb and walkable pavement with thickness;
            // extend to the same road stations. No planar alpha decals.
            let ped=writer.begin(),half=e.road.width/2
            for i in 0..<(e.rows.count-1) {
                for side in [-1.0,1.0] {
                    let s0=e.rows[i],s1=e.rows[i+1],l=side*half
                    let (p0,_)=try roadPoint(e,s0,l),(p1,_)=try roadPoint(e,s1,l)
                    let arc=HAStreetArc(road:e.road.id,reverse:false)
                    guard let a=map.pose(on:arc,meters:s0),let b=map.pose(on:arc,meters:s1)else{throw TidalDistrictMesh.Failure.topology}
                    let r0=P(a.forward.z,0,-a.forward.x)*side,r1=P(b.forward.z,0,-b.forward.x)*side
                    let u=P(0,0.16,0),q0=p0+r0*2.35+u,q1=p1+r1*2.35+u
                    if side>0 {
                        writer.quad(p0+u,p1+u,q1,q0,tint(path,p0))
                        writer.quad(p0,p1,p1+u,p0+u,curb)
                    }else{
                        writer.quad(p1+u,p0+u,q0,q1,tint(path,p0))
                        writer.quad(p1,p0,p0+u,p1+u,curb)
                    }
                }
            }
            // Authored centre-line rhythm, narrow enough not to make every
            // street a highway. Market lanes and promenades stay unstriped.
            if e.road.kind == .boulevard || e.road.kind == .climb {
                var s=e.trimA+3
                while s+2.6<e.trimB-2 {
                    let a=try roadPoint(e,s,-0.045).0+P(0,0.009,0),b=try roadPoint(e,s,0.045).0+P(0,0.009,0)
                    let c=try roadPoint(e,s+2.6,0.045).0+P(0,0.009,0),d=try roadPoint(e,s+2.6,-0.045).0+P(0,0.009,0)
                    writer.quad(a,d,c,b,marking);s+=7.5
                }
            }
            try writer.end("walk."+e.road.id,ped)
            // The curb itself remains 16cm. Outside the walk, grade a real
            // verge down to the actual triangulated ground over 4m. Shared
            // station vertices avoid sub-centimeter cracks between strips.
            let shoulder=writer.begin(),arc=HAStreetArc(road:e.road.id,reverse:false)
            for side in [-1.0,1.0] {
                let base=UInt32(writer.vertices.count)
                for s in e.rows {
                    guard let pose=map.pose(on:arc,meters:s)else{throw TidalDistrictMesh.Failure.topology}
                    let edge=try roadPoint(e,s,side*half).0
                    let r=P(pose.forward.z,0,-pose.forward.x)*side
                    let q=edge+r*2.35+P(0,0.16,0),toe=q+r*4.0
                    let low=soilAt(toe.x,toe.z)
                    // Two intermediate bands give soft derivative changes
                    // at the pavement and soil ends. Positions and visible
                    // normals are authored from the same cross-section.
                    let drop=low-q.y
                    for t in [0.0,0.25,0.5,0.75,1.0] {
                        let w=t*t*(3-2*t),p=q+r*(4*t)+P(0,drop*w,0)
                        let normal=unit(P(-r.x*drop*6*t*(1-t)/4,1,-r.z*drop*6*t*(1-t)/4))
                        _=writer.append(writer.vertex(p,normal,tint(TidalMaterial(0.16,0.20,0.16,0.94,0,1,3),p)))
                    }
                }
                for i in 0..<(e.rows.count-1){for j in 0..<4{
                    let a=base+UInt32(i*5+j),b=a+1,c=a+5,d=c+1
                    if side>0{writer.tri(a,c,b);writer.tri(b,c,d)}
                    else{writer.tri(a,b,c);writer.tri(b,d,c)}
                }}
            }
            try writer.end("shoulder."+e.road.id,shoulder)
        }
        var junctionVertexCount=0
        for n in spec.nodes.sorted(by:{$0.id<$1.id}) {
            guard var boundary=rings[n.id],boundary.count>=4 else{throw TidalDistrictMesh.Failure.topology}
            let center=P(n.point.x,groundHeight(n.point.x,n.point.z),n.point.z)
            boundary.sort{atan2($0.z-center.z,$0.x-center.x)<atan2($1.z-center.z,$1.x-center.x)}
            // Fill angular gaps with an apron arc. Road mouth vertices must
            // be retained bit-for-bit so no cracks appear at the transition.
            var ring=[P]()
            for i in boundary.indices {
                let p=boundary[i],q=boundary[(i+1)%boundary.count]
                let a=atan2(p.z-center.z,p.x-center.x),b=atan2(q.z-center.z,q.x-center.x)
                var gap=b-a;if gap<=0 {gap+=2*Double.pi}
                ring.append(p)
                if gap>0.42 {
                    let steps=Int(ceil(gap/0.35))
                    for j in 1..<steps {let t=a+gap*Double(j)/Double(steps)
                        // interpolate radii, never erase a road mouth vertex
                        let r=(hypot(p.x-center.x,p.z-center.z)+hypot(q.x-center.x,q.z-center.z))/2
                        ring.append(center+P(cos(t)*r,0,sin(t)*r))
                    }
                }
            }
            let start=writer.begin(),c=writer.append(writer.vertex(center,P(0,1,0),tint(asphalt,center,road:true)))
            let ids=ring.map{writer.append(writer.vertex($0,P(0,1,0),tint(asphalt,$0,road:true)))}
            for i in ids.indices{writer.tri(c,ids[(i+1)%ids.count],ids[i])}
            junctionVertexCount+=ids.count;try writer.end("junction."+n.id,start)
        }
        // A handful of bespoke landmark volumes instead of duplicated
        // city blocks. Frontage placements come from the validated graph.
        for f in map.frontages.sorted(by:{$0.id<$1.id}) {
            let start=writer.begin(),c=P(f.center.x,ground(f.center.x,f.center.z)+0.18,f.center.z)
            let forward=P(f.forward.x,0,f.forward.z),right=P(forward.z,0,-forward.x)
            let brick=TidalMaterial(0.27,0.13,0.075,0.9,0,1,5),steel=TidalMaterial(0.11,0.17,0.20,0.38,0.72)
            let glass=TidalMaterial(0.10,0.26,0.28,0.22,0.25),stone=TidalMaterial(0.36,0.31,0.25,0.92)
            writer.box(center:c,right:right,forward:forward,width:f.depth,length:f.length,height:0.2,base:stone,roof:tint(path,c),obstacleID:"frontage."+f.id+".platform",kind:.platform)
            let base=c+P(0,0.2,0),height=f.id.contains("orchard") ? 8.5:f.id.contains("kiln") ? 10.0:f.id.contains("quay") ? 3.8:5.8
            let wall=f.id.contains("orchard") ? glass:f.id.contains("kiln") ? brick:stone
            // Different façade rhythm, overhang, stacked roof profile.
            writer.box(center:base,right:right,forward:forward,width:f.depth*0.68,length:f.length*0.84,height:height,base:wall,roof:steel,obstacleID:"frontage."+f.id+".body")
            let top=base+P(0,height,0)
            if f.id.contains("orchard") {
                writer.vault(center:top,right:right,forward:forward,width:f.depth*0.73,length:f.length*0.89,rise:2.9,glass:glass,rib:steel)
            }else if f.id.contains("kiln") {
                writer.gable(center:top,right:right,forward:forward,width:f.depth*0.77,length:f.length*0.90,rise:2.2,material:brick)
                let chimney=base+forward*(f.length*0.29)+right*(f.depth*0.19)
                writer.cylinder(center:chimney,radius:1.55,topRadius:1.05,height:height+7.5,sides:14,material:brick,obstacleID:"frontage."+f.id+".chimney",kind:.building)
                writer.cylinder(center:chimney+P(0,height+7.3,0),radius:1.15,topRadius:1.15,height:0.45,sides:14,material:steel)
            }else if f.id.contains("quay") {
                writer.box(center:top,right:right,forward:forward,width:f.depth*0.78,length:f.length*0.91,height:0.32,base:steel,roof:steel)
                let tower=top-forward*(f.length*0.27)
                writer.cylinder(center:tower,radius:2.05,topRadius:1.7,height:5.8,sides:16,material:stone)
                writer.cylinder(center:tower+P(0,5.8,0),radius:1.92,topRadius:0.25,height:2.3,sides:16,material:steel)
            }else{
                writer.gable(center:top,right:right,forward:forward,width:f.depth*0.79,length:f.length*0.91,rise:f.id.contains("signal") ? 1.65:2.5,material:steel)
            }
            let bays=max(2,Int(f.length/3.5))
            for j in 0..<bays {
                let v=(Double(j)+0.5)/Double(bays)-0.5
                for side in [-1.0,1.0] {
                    let p=base+forward*(v*f.length*0.84)+right*(side*f.depth*0.347)+P(0,1.2,0)
                    writer.box(center:p,right:right,forward:forward,width:0.12,length:f.length*0.56/Double(bays),height:2.55,base:glass,roof:steel)
                    let pier=p+forward*(f.length*0.38/Double(bays))
                    writer.box(center:pier-P(0,1.2,0),right:right,forward:forward,width:0.25,length:0.18,height:height*0.9,base:wall,roof:steel)
                }
            }
            // Benches, waist-height planting walls, lamp mast and canopy
            // use solid 3D meshes, each tied to this frontage.
            for side in [-1.0,1.0] {
                let q=base+right*(side*f.depth*0.42)+forward*(f.length*0.18)
                writer.box(center:q,right:right,forward:forward,width:0.42,length:2.3,height:0.48,base:steel,roof:brick,obstacleID:"frontage."+f.id+".bench."+String(Int(side)),kind:.streetFurniture)
                let p=base+right*(side*f.depth*0.42)-forward*(f.length*0.25)
                writer.box(center:p,right:right,forward:forward,width:0.28,length:0.28,height:4.1,base:steel,roof:steel,obstacleID:"frontage."+f.id+".lamp."+String(Int(side)),kind:.streetFurniture)
                writer.box(center:p+P(0,4.0,0),right:right,forward:forward,width:1.1,length:0.46,height:0.22,base:steel,roof:stone)
            }
            try writer.end("frontage."+f.id,start)
        }
        // Authoring-time urban fabric infill. Vary parcels by frontage
        // direction, local biome and stable ID. A conservative road-envelope
        // test and OBB intersection test reject lots near curves/junctions,
        // never rely on a procedural collision with the future car.
        var reserved=map.frontages.map{Lot(id:$0.id,p:$0.center,forward:$0.forward,length:$0.length,depth:$0.depth)}
        var fabric=[Lot](),treeCount=0
        for e in edges {
            var s=e.trimA+16,ordinal=0
            let arc=HAStreetArc(road:e.road.id,reverse:false)
            while s<e.trimB-14{
                guard let p=map.pose(on:arc,meters:s)else{throw TidalDistrictMesh.Failure.topology}
                let right=HAPlanPoint(p.forward.z,-p.forward.x)
                for side in [-1.0,1.0] {
                    let id=e.road.id+"."+String(ordinal)+(side<0 ? ".l":".r")
                    let seed=hashID(id),depth=11+Double(seed%6),length=15+Double((seed>>8)%9)
                    let center=p.point+right*(side*(e.road.width/2+depth/2+5.0+Double((seed>>15)%3)))
                    let lot=Lot(id:id,p:center,forward:p.forward,length:length,depth:depth)
                    guard lot.corners.allSatisfy({abs($0.x)<242 && $0.z > -134 && $0.z < 185}),
                          !reserved.contains(where:{lot.overlaps($0)}),
                          !spec.nodes.contains(where:{lot.distanceToSegment($0.point,$0.point)<13.5}),
                          !groundLines.contains(where:{lot.distanceToSegment($0.a,$0.b)<$0.halfWidth+3.1}) else{continue}
                    reserved.append(lot);fabric.append(lot)
                }
                ordinal+=1;s+=27+Double(hashID(e.road.id+String(ordinal))%7)
            }
        }
        let stone=TidalMaterial(0.31,0.29,0.24,0.92,0,1,2),brick=TidalMaterial(0.28,0.125,0.075,0.89,0,1,5)
        let plaster=TidalMaterial(0.34,0.30,0.24,0.92),steel=TidalMaterial(0.095,0.15,0.17,0.36,0.65)
        let glass=TidalMaterial(0.09,0.23,0.27,0.24,0.22),wood=TidalMaterial(0.19,0.105,0.052,0.92),leaves=TidalMaterial(0.105,0.23,0.115,0.91,0,0.83,4)
        for lot in fabric {
            let start=writer.begin(),seed=hashID(lot.id),f=P(lot.forward.x,0,lot.forward.z),r=P(lot.right.x,0,lot.right.z)
            let groundCorners=lot.corners.map{ground($0.x,$0.z)},baseY=groundCorners.min()!,level=groundCorners.max()!+0.16
            let p=P(lot.p.x,baseY,lot.p.z),base=P(lot.p.x,level,lot.p.z)
            let weights=TidalBiomeField.sample(xz:SIMD2(lot.p.x,lot.p.z))?.weights ?? SIMD3(0,1,0)
            writer.box(center:p,right:r,forward:f,width:lot.depth,length:lot.length,height:level-baseY,base:stone,roof:tint(path,base),obstacleID:"fabric."+lot.id+".platform",kind:.platform)
            // Waterfront warehouses, market terraces, orchard/public
            // gardens: distinctive silhouettes, not cloned neon cubes.
            if (weights.z>0.42 && seed%3 != 0) || seed%7==0 {
                for j in 0..<4{
                    let pos=base+r*(Double(j%2)-0.5)*lot.depth*0.58+f*(Double(j/2)-0.5)*lot.length*0.65,variation=Double((seed>>j)%5)/5
                    writer.cylinder(center:pos,radius:0.19,topRadius:0.12,height:2.7+variation,sides:10,material:wood,obstacleID:"fabric."+lot.id+".trunk."+String(j),kind:.treeTrunk)
                    writer.canopy(center:pos+P(0,3.8+variation,0),scale:P(1.65+variation,1.9,1.55),material:leaves)
                    writer.canopy(center:pos+r*0.65+P(0,4.7+variation,0),scale:P(1.05,1.2,0.95),material:tint(leaves,pos))
                    treeCount+=1
                }
                writer.box(center:base+r*(lot.depth*0.34),right:r,forward:f,width:0.45,length:lot.length*0.54,height:0.44,base:stone,roof:wood,obstacleID:"fabric."+lot.id+".bench.r",kind:.streetFurniture)
                writer.box(center:base-r*(lot.depth*0.34),right:r,forward:f,width:0.45,length:lot.length*0.42,height:0.44,base:stone,roof:wood,obstacleID:"fabric."+lot.id+".bench.l",kind:.streetFurniture)
            } else {
                let w=lot.depth*0.78,len=lot.length*0.9
                let h=weights.x>0.50 ? 4.6+Double(seed%3):5.6+Double(seed%4)*1.8
                let wall=seed%3==0 ? brick:plaster
                writer.box(center:base,right:r,forward:f,width:w,length:len,height:h,base:wall,roof:steel,obstacleID:"fabric."+lot.id+".body")
                if seed%3==0 || weights.x>0.5{
                    writer.gable(center:base+P(0,h,0),right:r,forward:f,width:w*1.12,length:len*1.05,rise:1.55+Double(seed%3)*0.3,material:steel)
                }else{
                    writer.box(center:base+P(0,h,0),right:r,forward:f,width:w*1.04,length:len*1.03,height:0.28,base:stone,roof:steel)
                    writer.box(center:base+P(0,h,0)+f*(len*0.23),right:r,forward:f,width:w*0.55,length:len*0.31,height:1.4,base:wall,roof:steel)
                }
                let bays=max(2,Int(len/3.2)),floors=max(1,Int(h/3.0))
                for j in 0..<bays{for floor in 0..<floors{
                    for side in [-1.0,1.0] {
                        let q=base+f*((Double(j)+0.5)/Double(bays)-0.5)*len+r*(side*(w/2+0.035))+P(0,1.05+Double(floor)*2.65,0)
                        writer.box(center:q,right:r,forward:f,width:0.07,length:len/Double(bays)*0.61,height:1.38,base:glass,roof:steel)
                        if floor==0 && seed%2==0{writer.box(center:q+P(0,1.66,0),right:r,forward:f,width:0.8,length:len/Double(bays)*0.78,height:0.13,base:steel,roof:steel)}
                    }
                }}
                // Loading dock / stoop into pedestrian space, covered
                // storefront support, small street-side details.
                for side in [-1.0,1.0]{
                    let q=base+r*(side*lot.depth*0.43)+f*(lot.length*0.26)
                    writer.cylinder(center:q,radius:0.105,topRadius:0.08,height:3.6,sides:8,material:steel,obstacleID:"fabric."+lot.id+".lamp."+String(Int(side)),kind:.streetFurniture)
                    writer.box(center:q+P(0,3.5,0),right:r,forward:f,width:0.65,length:0.25,height:0.19,base:steel,roof:stone)
                }
            }
            try writer.end("fabric."+lot.id,start)
        }
        guard fabric.count>=18 else{throw TidalDistrictMesh.Failure.geometry}
        guard maxGap<0.0015 else{throw TidalDistrictMesh.Failure.geometry}
        guard Set(writer.obstacles.map(\.id)).count == writer.obstacles.count else{throw TidalDistrictMesh.Failure.geometry}
        return .init(obstacles:writer.obstacles,vertices:writer.vertices,indices:writer.indices,sections:writer.sections,roadSurfaces:surfaces,roadLengths:lengths,junctionVertices:junctionVertexCount,frontageCount:map.frontages.count,defectCount:defects,fabricCount:fabric.count,treeCount:treeCount,contactInterpolationMax:maxGap,contactProbes:probes)
    }
}
