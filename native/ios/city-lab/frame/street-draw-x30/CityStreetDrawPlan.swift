import Foundation

enum CityStreetDrawError: Error { case unsupported, invalidRows, stale, gpu }

/// Validated CPU packet. The coordinator must own the source frame, not infer
/// live epoch authority from matching scalar or array values here.
struct CityStreetDrawUniforms {
    let words:[SIMD4<Float>]
    let eye:CityStreetVisualEye
    let planes:[[Double]]
    let eco:Bool
    let reach:Double
    let width,height:Int
    init(glClipColumns c:[SIMD4<Double>],glViewColumns v:[SIMD4<Double>],glProjectionColumns p:[SIMD4<Double>],
         material:CityStockTerrainUniforms,width:Int,height:Int,eye exactEye:CityStreetVisualEye?=nil,eco:Bool=true,sourceReach:Double?=nil)throws {
        guard width>0,width<=16384,height>0,height<=16384,c.count==4,v.count==4,p.count==4,
              (c+v+p).allSatisfy({ q in (0..<4).allSatisfy { q[$0].isFinite && abs(q[$0])<=1e8 } }) else{throw CityStreetDrawError.unsupported}
        func mul(_ a:[SIMD4<Double>],_ x:SIMD4<Double>)->SIMD4<Double>{a[0]*x.x+a[1]*x.y+a[2]*x.z+a[3]*x.w}
        // Source Chase is a centred finite perspective and rigid view. No
        // off-centre projection, reflection, arbitrary affine view or shadow pass.
        guard p[0].x>0,p[1].y>0,p[0].y==0,p[0].z==0,p[0].w==0,p[1].x==0,p[1].z==0,p[1].w==0,
              p[2].x==0,p[2].y==0,p[2].z < -1,p[2].w == -1,p[3].x==0,p[3].y==0,p[3].z < 0,p[3].w==0,
              abs(v[0].w)<1e-12,abs(v[1].w)<1e-12,abs(v[2].w)<1e-12,abs(v[3].w-1)<1e-12 else{throw CityStreetDrawError.unsupported}
        func dot3(_ a:SIMD4<Double>,_ b:SIMD4<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        for i in 0..<3 {for j in 0..<3 {guard abs(dot3(v[i],v[j])-(i==j ? 1:0))<1e-10 else{throw CityStreetDrawError.unsupported}}}
        let det=v[0].x*(v[1].y*v[2].z-v[1].z*v[2].y)-v[1].x*(v[0].y*v[2].z-v[0].z*v[2].y)+v[2].x*(v[0].y*v[1].z-v[0].z*v[1].y)
        guard abs(det-1)<1e-10 else{throw CityStreetDrawError.unsupported}
        for i in 0..<4 {let t=mul(p,v[i]);for j in 0..<4 {guard abs(t[j]-c[i][j])<=64*Double.ulpOfOne*max(1,abs(t[j])) else{throw CityStreetDrawError.unsupported}}}
        let e=exactEye ?? CityStreetVisualEye(x:-dot3(v[0],v[3]),y:-dot3(v[1],v[3]),z:-dot3(v[2],v[3]))
        let m=material.vectors,zero=mul(v,SIMD4(e.x,e.y,e.z,1))
        guard [e.x,e.y,e.z].allSatisfy({$0.isFinite && abs($0)<=CityTileGrid.maxCoordinate}),
              (0..<3).allSatisfy({abs(zero[$0])<=1e-7}),
              [Float(e.x),Float(e.y),Float(e.z)]==[m[0].x,m[0].y,m[0].z] else{throw CityStreetDrawError.unsupported}
        // Current source lane is Eco 305.76 m. Other admitted reach/quality
        // may be used for source fixture testing, not as release authority.
        let combinations:[(Int,Double)]=[(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]
        var planes=[[Double]]()
        for (i,s) in combinations {let q=c.map{$0.w+s*$0[i]},n=sqrt(q[0]*q[0]+q[1]*q[1]+q[2]*q[2]);guard n.isFinite && n>0 else{throw CityStreetDrawError.unsupported};planes.append(q.map{$0/n})}
        let reach=sourceReach ?? (m[13].x==Float(305.76) ? 305.76 : Double(m[13].x))
        guard reach.isFinite,(1...2000).contains(reach),Float(reach)==m[13].x else{throw CityStreetDrawError.unsupported}
        self.words=(c+v+p).map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))} + [m[0],m[2],m[3],SIMD4(m[12].x,m[13].x,Float(width),Float(height)),SIMD4(m[10].z,m[12].w,0,0)]
        self.eye=e;self.planes=planes;self.eco=eco;self.reach=reach;self.width=width;self.height=height
    }
}

/// Fixed original row ABI: 6 float4 (96 bytes); point ABI: 2 float4.
/// Exact canonical source geometry stays in CityStreetMeshPack. No new bounds,
/// synthetic walls, generated mesh, palette or per-prop buffers.
struct CityStreetDrawPlan {
    struct Batch { let model:CityStreetMeshModel; let keys:[CityStreetVisualKey]; let words:[SIMD4<Float>] }
    let batches:[Batch],glows:[SIMD4<Float>],glowKeys:[CityStreetVisualKey]
    let uniforms:CityStreetDrawUniforms
    init(mesh:CityStreetMeshPack,catalogue:CityStreetVisualCatalogue,states:[CityStreetVisualState],uniforms u:CityStreetDrawUniforms)throws {
        guard states.count==140,catalogue.sites.count==140,Set(states.map(\.key)).count==140 else{throw CityStreetDrawError.invalidRows}
        self.uniforms=u
        let sites=Dictionary(uniqueKeysWithValues:catalogue.sites.map{($0.key,$0)}),p=u.eye
        func nearby(_ d:Double)->Double{d>=1-CityTileGrid.half && d<CityTileGrid.half-1 ? d:CityTileGrid.wrap(d)}
        let range=u.reach*(u.eco ? 0.33:0.456),extent=60+range*1.33
        let col=Int(floor((p.x+1080)/120)),row=Int(floor((p.z+1080)/120)),r=Int(ceil(extent/120+0.5)),end=min(r+1,18-r)
        guard r>=0,end>=(-r) else{throw CityStreetDrawError.unsupported}
        func mod(_ n:Int)->Int{(n%18+18)%18}
        let order=(-r..<end).flatMap{j in (-r..<end).map{i in mod(row+j)*18+mod(col+i)}}
        let orderedTiles=order.filter{CityTileGrid.scopeIDs.contains($0)}
        var words=[String:[SIMD4<Float>]](),keys=[String:[CityStreetVisualKey]](),glows=[SIMD4<Float>](),glowKeys=[CityStreetVisualKey](),rows=[CityStreetVisualKey:CityStreetVisualRow]()
        // Validate every exact catalogue row and glow—even off-screen. No
        // foreign ids, altered metadata, palette, unsupported geometry or
        // silently discarded malformed point can reach the renderer.
        for s in states.sorted(by:{$0.key.id<$1.key.id}) {
            guard let site=sites[s.key],let gx=site.collider.gx,let gz=site.collider.gz else{throw CityStreetDrawError.invalidRows}
            // Stock reduced-motion hides all damaged fragments. The source
            // fract(sin(...)*4712.83) hash differs materially across drivers;
            // non-reduced fragments are NOT qualified by this renderer.
            guard s.phase != .fragments else{throw CityStreetDrawError.unsupported}
            let o=site.collider,kind=s.key.kind,broken=s.phase == .fragments || s.phase == .brokenHidden
            let sphere=broken ? 16.0 : kind=="signal" ? 7.8:kind=="lamp" ? 4.1:3.14
            guard s.sphereRadius==sphere else{throw CityStreetDrawError.invalidRows}
            _=try mesh.model(for:s.key,batch:kind)
            if kind=="lamp" || kind=="kiosk" {
                let lamp=kind=="lamp",l=lamp ? 1.4:0.59
                let expected=CityStreetVisualGlow(position:SIMD3(Float(o.x+o.sn*l),Float(broken ? -4000:o.y+(lamp ? 4.8:1.75)),Float(o.z+o.cs*l)),tint:lamp ? SIMD3(255,190,97):SIMD3(255,102,148),extent:lamp ? 5.8:2.79,extinguished:broken)
                guard let g=s.glow,g==expected else{throw CityStreetDrawError.invalidRows}
                glows += [SIMD4(g.position.x,g.position.y,g.position.z,g.extent),SIMD4(Float(g.tint.x)/255,Float(g.tint.y)/255,Float(g.tint.z)/255,0)]
                glowKeys.append(s.key)
            }else if s.glow != nil {throw CityStreetDrawError.invalidRows}
            guard let q=s.row else{continue}
            let x=nearby(o.x-p.x),z=nearby(o.z-p.z),d2=x*x+z*z,far=u.eco ? 52.0:82.0
            let expectedBatch=kind=="lamp" && !broken && d2>far*far ? "farLamp":kind
            let original=CityStreetVisualMatrix(c0:SIMD4(Float(o.cs),Float(gx*o.cs-gz*o.sn),Float(-o.sn),Float(gx)),c1:SIMD4(0,1,0,Float(Double(o.id)*0.039)),c2:SIMD4(Float(o.sn),Float(gx*o.sn+gz*o.cs),Float(o.cs),Float(gz)),c3:SIMD4(Float(p.x+x),Float(o.y),Float(p.z+z),1))
            guard q.batch==expectedBatch,q.matrix==original,q.palette==site.palette,s.phase != .brokenHidden,
                  (0...1).contains(q.event.w),q.event.x.isFinite,q.event.y.isFinite,q.event.z.isFinite,
                  broken ? (0...2.65).contains(q.event.x) : q.event.x == -1 else{throw CityStreetDrawError.invalidRows}
            if kind=="signal" && !broken {guard [6,7,8].contains(q.event.y) else{throw CityStreetDrawError.invalidRows}}
            else {guard abs(q.event.y)<=200,abs(q.event.z)<=200,q.event.y.rounded(.towardZero)==q.event.y,q.event.z.rounded(.towardZero)==q.event.z else{throw CityStreetDrawError.invalidRows}}
            _=try mesh.model(for:s.key,batch:q.batch)
            rows[s.key]=q
        }
        // Original nearbyCells row-major district order and source site order.
        // Source district AABB is expanded 16 m in every axis around every
        // centre, enclosing every sphere. Its plane reject therefore cannot
        // pass a sphere rejected here (within these four canonical tiles and
        // their common periodic image). Source per-site sphere is retained.
        let stateMap=Dictionary(uniqueKeysWithValues:states.map{($0.key,$0)})
        let groups=Dictionary(grouping:catalogue.sites,by:{$0.key.ownerTile})
        for tile in orderedTiles {
            let (tx,tz)=CityTileGrid.origin(tile)
            if abs(nearby(tx+60-p.x))>extent || abs(nearby(tz+60-p.z))>extent {continue}
            for site in groups[tile,default:[]].sorted(by:{$0.key.id<$1.key.id}) {
                guard let q=rows[site.key],let s=stateMap[site.key]else{continue}
                let o=site.collider,x=p.x+nearby(o.x-p.x),y=o.y+o.h*0.5,z=p.z+nearby(o.z-p.z)
                if u.planes.contains(where:{$0[0]*x+$0[1]*y+$0[2]*z+$0[3] < -s.sphereRadius}){continue}
                let model=try mesh.model(for:site.key,batch:q.batch)
                guard keys[q.batch,default:[]].count<model.capacity else{continue}
                keys[q.batch,default:[]].append(site.key)
                words[q.batch,default:[]] += [q.matrix.c0,q.matrix.c1,q.matrix.c2,q.matrix.c3,SIMD4(q.palette.x,q.palette.y,q.palette.z,0),q.event]
            }
        }
        guard glowKeys.count==40 else{throw CityStreetDrawError.invalidRows}
        self.batches=mesh.manifest.models.compactMap{m in guard let k=keys[m.kind],let w=words[m.kind]else{return nil};return Batch(model:m,keys:k,words:w)}
        self.glowKeys=glowKeys;self.glows=glows
    }
}
