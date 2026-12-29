import Foundation

/// Read-only visual ownership. No hunt mutation, collection/collision,
/// persistence, gameplay or renderer activation in this source leaf.
enum CityRelicLayerErrorX44:Error,Equatable {case source,unknownHunt,hunt,view,scope,stale,allocation,incompatible}
struct CityRelicHuntViewX44:Equatable {
    let found:[Int],left:Int
    static let count=70
    init(found:[Int]?,left:Int?)throws {
        guard let found,let left else{throw CityRelicLayerErrorX44.unknownHunt}
        guard found.count<=Self.count,found==Array(Set(found)).sorted(),found.allSatisfy({(0..<Self.count).contains($0)}),left==Self.count-found.count else{throw CityRelicLayerErrorX44.hunt}
        self.found=found;self.left=left
    }
}
struct CityRelicReadStateX44:Equatable {
    let x,z,time:Double,prototype,reduced:Bool,hunt:CityRelicHuntViewX44
    init(x:Double,z:Double,time:Double,prototype:Bool,reduced:Bool,hunt:CityRelicHuntViewX44)throws {
        // Bounded one-hour original visual clock, no unqualified large V8
        // argument reduction or platform-math fallback. No game clock change.
        guard x.isFinite,z.isFinite,abs(x)<=1080,abs(z)<=1080,time.isFinite,(0..<3600).contains(time)else{throw CityRelicLayerErrorX44.scope}
        self.x=x;self.z=z;self.time=time;self.prototype=prototype;self.reduced=reduced;self.hunt=hunt
    }
}
struct CityRelicMeshX44 {
    let assets:CityHeliosRailRelicAssets
    static let vertices=636,capacity=70
    init(_ assets:CityHeliosRailRelicAssets)throws {
        let mesh=assets.relic
        guard mesh.id=="landmark.relics",mesh.capacity==Self.capacity,mesh.vertexCount==Self.vertices,mesh.drawCount==Self.vertices,mesh.indices==nil,
              mesh.attributes["position"]?.bytes.count==Self.vertices*12,mesh.attributes["color"]?.bytes.count==Self.vertices*12,
              mesh.attributes["normal"]?.bytes.count==Self.vertices*12,mesh.attributes["uv"]?.bytes.count==Self.vertices*8,
              assets.shaders["relic"]?.material=="MeshBasicMaterial(vertexColors:true)",assets.shaders["relic"]?.side==0,
              assets.shaders["relic"]?.vertexSHA=="405cbca99b610dfca1437b07a5463934dd7dd08fdd39403fcee918a90889d5dd",
              assets.shaders["relic"]?.fragmentSHA=="dffb0590521202bc3aee87ec745f0e58571f733ed03d5cdcfa80ae0554e4e2ab",assets.relics.map(\.id)==Array(0..<Self.capacity)
        else{throw CityRelicLayerErrorX44.source}
        self.assets=assets
    }
}
struct CityRelicSelectionX44 {
    struct Row {let id:Int,matrix:[Float]}
    let rows:[Row]
    static func select(mesh:CityRelicMeshX44,state:CityRelicReadStateX44,planes:[[Double]])throws->Self {
        guard planes.count==6,planes.allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)&&abs($0[0]*$0[0]+$0[1]*$0[1]+$0[2]*$0[2]-1)<1e-8})else{throw CityRelicLayerErrorX44.view}
        if state.prototype||state.hunt.left==0{return .init(rows:[])}
        let found=Set(state.hunt.found),trig=PassReferenceTrig.node24LinuxX64
        var rows=[Row]();rows.reserveCapacity(CityRelicMeshX44.capacity)
        for r in mesh.assets.relics {
            let dx=CityTileGrid.wrap(r.x-state.x),dz=CityTileGrid.wrap(r.z-state.z),d=dx*dx+dz*dz
            if d>22500||found.contains(r.id){continue}
            let t=state.time*2+Double(r.id)
            let x=state.x+dx,y=r.y+1.24+(state.reduced ? 0:0.14*CityRelicSpinTrigX44.sin(t)),z=state.z+dz
            guard [x,y,z].allSatisfy(\.isFinite)else{throw CityRelicLayerErrorX44.view}
            if planes.contains(where:{$0[0]*x+$0[1]*y+$0[2]*z+$0[3] < -1.7}){continue}
            // Exactly inclusive d==22500: original still selects a zero
            // scale matrix (no visible triangle). Do not cull earlier.
            let s=min(1,(22500-d)/6500)*(r.jump ? 1.32:1)
            let angle=state.reduced ? trig.atan2(-dx,-dz):t
            let sn=CityRelicSpinTrigX44.sin(angle),c=CityRelicSpinTrigX44.cos(angle)
            let a:[Double]=[c*s,0*s,-sn*s,0*s, 0*s,s,0*s,0*s, sn*s,0*s,c*s,0*s, x,y,z,1]
            guard a.allSatisfy(\.isFinite)else{throw CityRelicLayerErrorX44.view}
            rows.append(.init(id:r.id,matrix:a.map(Float.init)))
        }
        guard rows.count<=CityRelicMeshX44.capacity else{throw CityRelicLayerErrorX44.scope}
        return .init(rows:rows)
    }
    var matrixBytes:Data{CityHeliosSkyRailSelection.bytes(rows.flatMap(\.matrix))}
}

/// Separate narrowly typed original camera proof. This does not grant an
/// accepted physical pose or establish that a native Hunt owner exists.
struct CityRelicViewX44:Equatable {
    enum Lane:Equatable {case stockChase,sourceControl}
    let lane:Lane,eye:[Double],projection,view:[Double],planes:[[Double]],width,height:Int
    init(lane:Lane,eye:[Double],projection:[Double],view:[Double],planes:[[Double]],width:Int,height:Int)throws {
        guard width==896,height==414,eye.count==3,eye.allSatisfy({$0.isFinite&&abs($0)<2048}),projection.count==16,view.count==16,
              projection.allSatisfy({$0.isFinite&&abs($0)<1e7}),view.allSatisfy({$0.isFinite&&abs($0)<1e7})else{throw CityRelicLayerErrorX44.view}
        let p=Self.cols(projection),v=Self.cols(view)
        let expected=lane == .stockChase ? [0.9267360928786098,2.00568970825902,-1.000502858642063,-0.4601156574876745] : [0.478470479809482,1.0355303137905696,-1.0002000200020003,-0.20002000200020004]
        guard zip([p[0].x,p[1].y,p[2].z,p[3].z],expected).allSatisfy({abs($0.0-$0.1)<1e-12}),
              p[0].y==0,p[0].z==0,p[0].w==0,p[1].x==0,p[1].z==0,p[1].w==0,abs(p[2].x)<1e-12,abs(p[2].y)<1e-12,p[2].w == -1,p[3].x==0,p[3].y==0,p[3].w==0,
              v[0].w==0,v[1].w==0,v[2].w==0,abs(v[3].w-1)<1e-12 else{throw CityRelicLayerErrorX44.scope}
        // Source City fog near=1600 / far=2000. Both allowed projections
        // have far <=1000, so no visible fragment ever enters that fog.
        let far=p[3].z/(p[2].z+1)
        guard far>0,far<1600 else{throw CityRelicLayerErrorX44.scope}
        let local=v[0]*eye[0]+v[1]*eye[1]+v[2]*eye[2]+v[3]
        guard abs(local.x)<1e-8,abs(local.y)<1e-8,abs(local.z)<1e-8 else{throw CityRelicLayerErrorX44.view}
        let rot=v.prefix(3).map{SIMD3($0.x,$0.y,$0.z)}
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        let a=rot[0],b=rot[1],c=rot[2],cross=SIMD3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x)
        guard rot.allSatisfy({abs(dot($0,$0)-1)<1e-10}),abs(dot(a,b))<1e-10,abs(dot(a,c))<1e-10,abs(dot(b,c))<1e-10,abs(dot(cross,c)-1)<1e-10 else{throw CityRelicLayerErrorX44.view}
        let clip=v.map{p[0]*$0.x+p[1]*$0.y+p[2]*$0.z+p[3]*$0.w},sides:[(Int,Double)]=[(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]
        guard planes.count==6 else{throw CityRelicLayerErrorX44.view};var checked=[[Double]]()
        for (i,s) in sides {
            let raw=clip.map{$0.w+s*$0[i]},len=sqrt(raw[0]*raw[0]+raw[1]*raw[1]+raw[2]*raw[2])
            guard len.isFinite,len>1e-12 else{throw CityRelicLayerErrorX44.view}
            let q=raw.map{$0/len},given=planes[checked.count]
            guard given.count==4,zip(q,given).allSatisfy({$0.1.isFinite&&abs($0.0-$0.1)<1e-8})else{throw CityRelicLayerErrorX44.view}
            checked.append(q)
        }
        self.lane=lane;self.eye=eye;self.view=view;self.projection=projection;self.planes=checked;self.width=width;self.height=height
    }
    private static func cols(_ a:[Double])->[SIMD4<Double>]{stride(from:0,to:16,by:4).map{SIMD4(a[$0],a[$0+1],a[$0+2],a[$0+3])}}
    private static func fcols(_ a:[Double])->[SIMD4<Float>]{cols(a).map{SIMD4(Float($0.x),Float($0.y),Float($0.z),Float($0.w))}}
    var projectionWords:[SIMD4<Float>]{Self.fcols(projection)}
    var viewWords:[SIMD4<Float>]{Self.fcols(view)}
}

/// The renderer requires a separately signed current session/collection
/// read. Signing here is an unforgeable in-process owner receipt, NOT new
/// crypto or persistence. No provider creates native Hunt state in X44.
/// The app must eventually implement this protocol using its actual
/// accepted current run + hunt ledger + camera/appearance owner, never the
/// source fixture lane. Unknown snapshots return nil/refuse, not empty hunt.
struct CityRelicSessionReadX44:Equatable {
    let run,continuity:UUID,presentation,sessionRevision,huntRevision:UInt64
    let state:CityRelicReadStateX44,view:CityRelicViewX44
}
@MainActor protocol CityRelicSessionReadSourceX44:AnyObject {
    var isSourceFixture:Bool{get}
    func currentRelicRead()throws->CityRelicSessionReadX44?
}
@MainActor final class CityRelicSessionReadAuthorityX44 {
    struct Signed {
        fileprivate let owner,signature:UUID
        fileprivate let read:CityRelicSessionReadX44
    }
    private weak var source:(any CityRelicSessionReadSourceX44)?
    private let owner=UUID(),fixtureLane:Bool
    private var current:Signed?
    init(source:any CityRelicSessionReadSourceX44){self.source=source;fixtureLane=source.isSourceFixture}
    func signCurrent()throws->Signed {
        current=nil
        guard let source,let view=try source.currentRelicRead()else{throw CityRelicLayerErrorX44.unknownHunt}
        guard source.isSourceFixture==fixtureLane,(fixtureLane||view.view.lane == .stockChase) else{throw CityRelicLayerErrorX44.scope}
        let signed=Signed(owner:owner,signature:UUID(),read:view);current=signed;return signed
    }
    func accepted(_ signed:Signed)throws->CityRelicSessionReadX44 {
        // A forged/foreign token cannot invalidate the actual lease. But a
        // current token that observes a lost, changed or invalid source is
        // retired permanently, even if the provider later returns old data.
        guard signed.owner==owner,signed.signature==current?.signature else{throw CityRelicLayerErrorX44.stale}
        do {
            guard let source,let read=try source.currentRelicRead(),read==signed.read else{throw CityRelicLayerErrorX44.stale}
            guard source.isSourceFixture==fixtureLane,(fixtureLane||read.view.lane == .stockChase) else{throw CityRelicLayerErrorX44.scope}
            return read
        }catch{current=nil;throw error}
    }
    func invalidate(){current=nil}
}
struct CityRelicDrawPlanX44 {
    let read:CityRelicSessionReadX44,selection:CityRelicSelectionX44,columns:[SIMD4<Float>]
    static let layer="landmark.relics",group="landmark.relics"
    static let batch=60 // 60 x 64B = 3840, below Metal inline 4096 cap
    static func ranges(_ n:Int)throws->[Range<Int>]{guard (0...CityRelicMeshX44.capacity).contains(n)else{throw CityRelicLayerErrorX44.scope};return stride(from:0,to:n,by:batch).map{$0..<min(n,$0+batch)}}
    @MainActor init(mesh:CityRelicMeshX44,authority:CityRelicSessionReadAuthorityX44,signed:CityRelicSessionReadAuthorityX44.Signed)throws {
        let read=try authority.accepted(signed),s=try CityRelicSelectionX44.select(mesh:mesh,state:read.state,planes:read.view.planes)
        var c=[SIMD4<Float>]();c.reserveCapacity(s.rows.count*4)
        for r in s.rows{let m=r.matrix;guard m.count==16,m.allSatisfy(\.isFinite)else{throw CityRelicLayerErrorX44.view};for i in stride(from:0,to:16,by:4){c.append(SIMD4(m[i],m[i+1],m[i+2],m[i+3]))}}
        guard c.count==s.rows.count*4,MemoryLayout<SIMD4<Float>>.stride==16 else{throw CityRelicLayerErrorX44.view}
        self.read=read;self.selection=s;self.columns=c
    }
}
