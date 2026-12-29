import Foundation

/// A leaf draw plan, not a product-frame authorization. The future shared
/// coordinator must lend its own accepted camera/session/appearance lease.
/// No renderer install, fallback, new geometry, or relic collection owner.
enum CitySkyRailDrawErrorX43:Error,Equatable {case source,view,material,scope,allocation,incompatible,stale}
struct CitySkyRailDrawPlanX43 {
    enum Lane {case stockDryClearReduced,referenceCameraControl,other}
    static let maxRows=72,vertices=672,indices=1008,instanceStride=80
    static let drawRows=48 // 3840 bytes, below Metal's 4096B setVertexBytes cap
    static let layer="landmark.skyrail",orderGroup="facade"
    static let width=896,height=414
    // Immutable original asset/type proof; created once by the Metal leaf.
    struct Mesh {
        let assets:CityHeliosRailRelicAssets
        init(_ assets:CityHeliosRailRelicAssets)throws{try CitySkyRailDrawPlanX43.validateMesh(assets);self.assets=assets}
    }
    let rows:[CityHeliosRailInstance],columns:[SIMD4<Float>]
    let projection,view:[SIMD4<Float>]
    // 0 eye + framebuffer height, 1 zenith, 2 haze, 3 reach/horizon, 4 accent.
    let uniforms:[SIMD4<Float>]
    let width,height:Int
    static func batches(_ count:Int)throws->[Range<Int>]{
        guard (0...maxRows).contains(count)else{throw CitySkyRailDrawErrorX43.scope}
        return stride(from:0,to:count,by:drawRows).map{$0..<min(count,$0+drawRows)}
    }
    var drawCalls:Int{(rows.count+Self.drawRows-1)/Self.drawRows}
    var indexCount:Int{rows.count*Self.indices}
    var instanceBytes:Int{rows.count*Self.instanceStride}
    static func validateMesh(_ a:CityHeliosRailRelicAssets)throws {
        guard a.rail.id==layer,a.rail.capacity==maxRows,a.rail.vertexCount==vertices,a.rail.drawCount==indices,
              a.rail.attributes["position"]?.bytes.count==vertices*12,
              let tint=a.rail.attributes["tint"]?.bytes,tint.count==vertices*4,
              a.rail.indices?.bytes.count==indices*2,
              a.shaders["rail"]?.material=="facadeMaterial(false,false)",a.shaders["rail"]?.side==2,
              a.shaders["rail"]?.vertexSHA=="94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db",
              a.shaders["rail"]?.fragmentSHA=="a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7"
        else{throw CitySkyRailDrawErrorX43.source}
        var kinds=[UInt8:Int]()
        for i in stride(from:3,to:tint.count,by:4){kinds[tint[i],default:0]+=1}
        // Specialize the exact branch of the original shared facade shader
        // only after proving the whole immutable mesh has kinds 0 and 2.
        guard kinds==[0:360,2:312] else{throw CitySkyRailDrawErrorX43.source}
        for i in stride(from:0,to:vertices*4,by:16){guard tint[i+3]==tint[i+7],tint[i+3]==tint[i+11],tint[i+3]==tint[i+15]else{throw CitySkyRailDrawErrorX43.source}}
    }
    private static func columns(_ words:[Double])throws->[SIMD4<Double>]{
        guard words.count==16,words.allSatisfy({$0.isFinite&&abs($0)<1e7})else{throw CitySkyRailDrawErrorX43.view}
        return stride(from:0,to:16,by:4).map{SIMD4(words[$0],words[$0+1],words[$0+2],words[$0+3])}
    }
    private static func float4(_ a:SIMD4<Double>)->SIMD4<Float>{SIMD4(Float(a.x),Float(a.y),Float(a.z),Float(a.w))}
    init(mesh:Mesh,x:Double,z:Double,trafficClock:Double,reach:Double,eye:SIMD3<Double>,
         glProjection:[Double],view:[Double],planes:[[Double]],material:[[Float]],width:Int,height:Int,lane:Lane)throws {
        guard lane != .other,width==Self.width,height==Self.height,reach==305.76 else{throw CitySkyRailDrawErrorX43.scope}
        let assets=mesh.assets
        guard [eye.x,eye.y,eye.z].allSatisfy({$0.isFinite&&abs($0)<2048})else{throw CitySkyRailDrawErrorX43.view}
        let pr=try Self.columns(glProjection),vw=try Self.columns(view)
        // Exact perspective matrix form (GL depth -w…w); never use a Metal
        // clip plane for the original Three sphere-frustum selection.
        guard pr[0].x>0,pr[1].y>0,pr[0].y==0,pr[0].z==0,pr[0].w==0,pr[1].x==0,pr[1].z==0,pr[1].w==0,
              abs(pr[2].x)<1e-12,abs(pr[2].y)<1e-12,pr[2].z < -1,pr[2].w == -1,pr[3].x==0,pr[3].y==0,pr[3].z<0,pr[3].w==0,
              abs(pr[1].y/pr[0].x-Double(width)/Double(height))<1e-10,
              vw[0].w==0,vw[1].w==0,vw[2].w==0,abs(vw[3].w-1)<1e-12 else{throw CitySkyRailDrawErrorX43.view}
        // Separate actual source Chase and explicit test-only X42 controls.
        let expected=lane == .stockDryClearReduced ? [0.9267360928786098,2.00568970825902,-1.000502858642063,-0.4601156574876745] : [0.478470479809482,1.0355303137905696,-1.0002000200020003,-0.20002000200020004]
        guard zip([pr[0].x,pr[1].y,pr[2].z,pr[3].z],expected).allSatisfy({abs($0.0-$0.1)<1e-12})else{throw CitySkyRailDrawErrorX43.scope}
        let local=vw[0]*eye.x+vw[1]*eye.y+vw[2]*eye.z+vw[3]
        guard abs(local.x)<1e-8,abs(local.y)<1e-8,abs(local.z)<1e-8 else{throw CitySkyRailDrawErrorX43.view}
        let rot=vw.prefix(3).map{SIMD3($0.x,$0.y,$0.z)}
        func dot(_ a:SIMD3<Double>,_ b:SIMD3<Double>)->Double{a.x*b.x+a.y*b.y+a.z*b.z}
        let cross=SIMD3(rot[0].y*rot[1].z-rot[0].z*rot[1].y,rot[0].z*rot[1].x-rot[0].x*rot[1].z,rot[0].x*rot[1].y-rot[0].y*rot[1].x)
        guard rot.allSatisfy({abs(dot($0,$0)-1)<1e-10}),abs(dot(rot[0],rot[1]))<1e-10,abs(dot(rot[0],rot[2]))<1e-10,abs(dot(rot[1],rot[2]))<1e-10,abs(dot(cross,rot[2])-1)<1e-10 else{throw CitySkyRailDrawErrorX43.view}
        let clip=vw.map{pr[0]*$0.x+pr[1]*$0.y+pr[2]*$0.z+pr[3]*$0.w}
        let sides:[(Int,Double)]=[(0,-1),(0,1),(1,1),(1,-1),(2,-1),(2,1)]
        guard planes.count==6 else{throw CitySkyRailDrawErrorX43.view}
        var checkedPlanes=[[Double]]();checkedPlanes.reserveCapacity(6)
        for (i,s) in sides {
            let raw=clip.map{$0.w+s*$0[i]},len=sqrt(raw[0]*raw[0]+raw[1]*raw[1]+raw[2]*raw[2])
            guard len.isFinite,len>1e-12 else{throw CitySkyRailDrawErrorX43.view}
            let p=raw.map{$0/len},given=planes[checkedPlanes.count]
            guard given.count==4,zip(p,given).allSatisfy({$0.1.isFinite&&abs($0.0-$0.1)<1e-8})else{throw CitySkyRailDrawErrorX43.view}
            // Derived from admitted camera, not arbitrary supplied planes.
            checkedPlanes.append(p)
        }
        // Source dry stock material. Nonzero abyss uses original tide-map
        // sampling; never silently omit that branch or the storm/PC path.
        guard material.count==16,material.allSatisfy({$0.count==4&&$0.allSatisfy(\.isFinite)}),
              material[0]==[Float(eye.x),Float(eye.y),Float(eye.z),0],
              material[10]==[0,0,0,0],material[11]==[0,0,0,0],material[12][3]==0,
              material[13][0]==Float(reach),material[13][1]==Float(660.04),material[13][3]==0,
              (0...1).contains(material[12][2]),
              [1,2,3].allSatisfy({material[$0].prefix(3).allSatisfy({(0...1).contains($0)})&&material[$0][3]==0})
        else{throw CitySkyRailDrawErrorX43.material}
        rows=try CityHeliosSkyRailSelection.sourceRows(assets:assets,x:x,z:z,trafficClock:trafficClock,reach:reach,planes:checkedPlanes)
        guard rows.count<=Self.maxRows,MemoryLayout<SIMD4<Float>>.stride==16 else{throw CitySkyRailDrawErrorX43.source}
        var packet=[SIMD4<Float>]();packet.reserveCapacity(rows.count*5)
        for r in rows{
            guard r.matrix.count==16,r.matrix.allSatisfy(\.isFinite),[r.color.x,r.color.y,r.color.z].allSatisfy({(0...1).contains($0)})else{throw CitySkyRailDrawErrorX43.view}
            for i in stride(from:0,to:16,by:4){packet.append(SIMD4(r.matrix[i],r.matrix[i+1],r.matrix[i+2],r.matrix[i+3]))}
            packet.append(SIMD4(r.color.x,r.color.y,r.color.z,0))
        }
        self.columns=packet;self.projection=pr.map(Self.float4);self.view=vw.map(Self.float4)
        self.uniforms=[SIMD4(Float(eye.x),Float(eye.y),Float(eye.z),Float(height)),SIMD4(material[1][0],material[1][1],material[1][2],0),SIMD4(material[2][0],material[2][1],material[2][2],0),SIMD4(Float(reach),material[13][1],0,0),SIMD4(material[3][0],material[3][1],material[3][2],0)]
        self.width=width;self.height=height
    }
}
