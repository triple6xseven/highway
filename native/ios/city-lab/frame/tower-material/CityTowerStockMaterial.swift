import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

// Host-qualified source resource/finish contract only. This is not a Metal
// pipeline, not a visual admission owner and cannot authorize native driving.
enum CityTowerMaterialError:Error,Equatable {case invalidPayload,invalidSource,invalidProbe,unqualifiedDraw,unqualifiedEnvironment,unqualifiedKind(Int),unqualifiedTexture}
enum CityTowerMaterialPurpose {case sourceWitness,nativeDraw}
enum CityTowerMaterialTexture:String,CaseIterable {case rough,adverts,stores}
struct CityTowerMaterialReceipt:Decodable {
    struct Texture:Decodable {
        let id:String,width,height,byteCount:Int,canonicalSHA256,rawSourceSHA256:String,sourceFlipY:Bool,encoding,wrap,mag,min:String,mipmaps:Bool,anisotropy,commandCount:Int,commandSHA256:String?
    }
    struct Profile:Decodable {let canvasPackage,canvasVersion,platform,arch,node,fontsFamilyListSHA256,qualification:String}
    let schema:Int,sourceRevision,sourceTree,threeRevision,vertexShaderSHA256,fragmentShaderSHA256:String
    let sourceFiles:[String:String],colorChunkSHA256,threeWebGLProgramSHA256,threePrefixSHA256:String,profile:Profile,textures:[Texture],canonicalRows:String,kinds:[Int],unqualified:[String]
}
struct CityTowerMaterialTextureSet {
    // The full atlases remain independent. Cropping a sign slot would change
    // source filtering near a slot boundary or a coarser mip; no duplicate
    // rough texture allocation is required by this API (same Data owner).
    static let receiptSHA="5ff08e776d79f3b65021bf301b0da20a086e2d1368a8db35dc86fe9a1882cbea"
    static let totalBytes=7_340_032
    static let textureDigests:[CityTowerMaterialTexture:String]=[
        .rough:"23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3",
        .adverts:"9f0358ef7580db38460db5ae6cf2203e6f4b6bb6d43b758cdde847a7d7feccc2",
        .stores:"14e5057b96b6c7b0af4e8c39d3423ea18cc289ea939786fe42c41ce7c1cdba37"]
    let receipt:CityTowerMaterialReceipt
    private let payload:[CityTowerMaterialTexture:Data]
    #if canImport(CryptoKit)
    static func decodeForSourceWitness(receipt:Data,rough:Data,adverts:Data,stores:Data)throws->Self {
        try checked(receipt:receipt,rough:rough,adverts:adverts,stores:stores){SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
    }
    #endif
    #if HIGHWAY_TOWER_MATERIAL_HOST
    static func decodeForHost(receipt:Data,rough:Data,adverts:Data,stores:Data,digest:(Data)throws->String)throws->Self {
        try checked(receipt:receipt,rough:rough,adverts:adverts,stores:stores,digest:digest)
    }
    // Structural mutant probe only. No ordinary caller may bypass the exact
    // named profile and immutable payload SHA pins.
    static func structureForHost(receipt:Data,rough:Data,adverts:Data,stores:Data,digest:(Data)throws->String)throws->Self {
        try bounded(receipt,rough,adverts,stores)
        return try structure(receipt,rough,adverts,stores,digest:digest)
    }
    #endif
    private static func bounded(_ receipt:Data,_ rough:Data,_ adverts:Data,_ stores:Data)throws {
        guard (1...8192).contains(receipt.count),rough.count==1_048_576,adverts.count==2_097_152,stores.count==4_194_304 else{throw CityTowerMaterialError.invalidPayload}
    }
    private static func checked(receipt:Data,rough:Data,adverts:Data,stores:Data,digest:(Data)throws->String)throws->Self {
        try bounded(receipt,rough,adverts,stores)
        guard try digest(receipt)==receiptSHA else{throw CityTowerMaterialError.invalidPayload}
        return try structure(receipt,rough,adverts,stores,digest:digest)
    }
    private static func structure(_ data:Data,_ rough:Data,_ adverts:Data,_ stores:Data,digest:(Data)throws->String)throws->Self {
        let r=try JSONDecoder().decode(CityTowerMaterialReceipt.self,from:data)
        guard r.schema==1,r.sourceRevision=="9c9b6057e748332cb172de3b7a96a4158debb9c6",r.sourceTree=="b6ee798ba74c022ec92094864d083bbe56fb7cd1",r.threeRevision=="187",
              r.vertexShaderSHA256=="94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db",r.fragmentShaderSHA256=="a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7",
              r.sourceFiles==["src/asphalt.js":"a23ac54f005390cc02018083fe51216d86ece0a4","src/city/nightlife.js":"397ca689d5d2bc3951376877f2e4b552393d05a1","src/city/shopfronts.js":"e1d522a79ca817a7c9b47874ee210d75d9fe9914","src/city/blocks-view.js":"13f1f577af3be3db578db3b2a90fa849d1b2e3a5"],
              r.colorChunkSHA256=="d04a499add70b59ba722840e0d826dfa0c294a166ef57e8036c76049b7f0aab5",
              r.threeWebGLProgramSHA256=="9695b99f36f850499ee1f622da5a0e86e4920bef8bc20882bf8eea31430b8890",r.threePrefixSHA256=="17bf0510e241ac9a9be6967ea2f200ff13a7b1529042f3e30ef60bd5bfd5798e",
              r.kinds==[0,1,2,4,15,19,22],r.canonicalRows=="source GL upload order; Canvas flipped exactly once; DataTexture not flipped",
              r.unqualified==["browser canvas/font pixels","implicit mipmap/anisotropic filtering","derivative/raster/dissolve in native Metal","wet/mist/water/weather","PC facade relief/lighting","render-stage authority"],
              r.profile.canvasPackage=="@napi-rs/canvas",r.profile.canvasVersion=="0.1.100",r.profile.platform=="linux",r.profile.arch=="x64",r.profile.node=="v24.24.0",r.profile.fontsFamilyListSHA256=="d489001ff88ed206b56f44bd0789a8332510f33bf40a312a7b2e5d60c3fe3e03",r.profile.qualification=="named-host-skia-canvas-source-raster-only; not browser pixels",
              r.textures.map(\.id)==CityTowerMaterialTexture.allCases.map(\.rawValue) else{throw CityTowerMaterialError.invalidSource}
        let bytes:[CityTowerMaterialTexture:Data]=[.rough:rough,.adverts:adverts,.stores:stores]
        for (i,key) in CityTowerMaterialTexture.allCases.enumerated() {
            let t=r.textures[i],p=bytes[key]!,canvas=key != .rough
            guard t.width==(key == .stores ? 1024:512),t.height==(canvas ? 1024:512),t.byteCount==p.count,t.sourceFlipY==canvas,
                  t.encoding=="rgba8-unorm-no-srgb-decode",t.wrap==(canvas ? "clamp-to-edge":"repeat"),t.mag=="linear",t.min=="linear-mipmap-linear",t.mipmaps,t.anisotropy==(canvas ? 2:1),
                  t.canonicalSHA256==textureDigests[key],try digest(p)==t.canonicalSHA256 else{throw CityTowerMaterialError.invalidPayload}
            let raw=[textureDigests[.rough]!,"2ee7136585ff9015aff70c4f97cab4fa992420486642e6f8dc3cb8cde949416a","bec2b7151c0c90cd4efc97d8d7669fef3b1b55f3ecbf1a8b6ad1b3b95d831050"]
            let commands:[String?]=[nil,"1af46bf108688994c0a4e183d9a7a8deb2341db4b8d333e4b301cd0e940f7a64","9bbb07ea322edd88374bff1f041bbf31da1514b6d95d6b2f1c360f313efc92e6"]
            guard t.rawSourceSHA256==raw[i],t.commandCount==[0,288,9408][i],t.commandSHA256==commands[i] else{throw CityTowerMaterialError.invalidSource}
            if canvas {guard p.withUnsafeBytes({(b:UnsafeRawBufferPointer) in stride(from:3,to:b.count,by:4).allSatisfy{b[$0]==255}})else{throw CityTowerMaterialError.invalidPayload}}
        }
        return .init(receipt:r,payload:bytes)
    }
    var payloadByteCount:Int {payload.values.reduce(0){$0+$1.count}}
    /// Independent fixed-LOD0 bilinear oracle. Does not advertise mip or
    /// hardware filter precision. Canvas row orientation already matches GL.
    func sampleLOD0(_ texture:CityTowerMaterialTexture,uv:SIMD2<Float>,purpose:CityTowerMaterialPurpose)throws->SIMD4<Float> {
        return try sample(texture,uv:uv,purpose:purpose,quantizedFractions:false)
    }
    #if HIGHWAY_TOWER_MATERIAL_HOST
    // Independent named GLES witness for an 8-bit fractional sampler grid;
    // NOT a native GPU sampling implementation or a platform assumption.
    func sampleQuantizedFractionsForHost(_ texture:CityTowerMaterialTexture,uv:SIMD2<Float>)throws->SIMD4<Float> {
        try sample(texture,uv:uv,purpose:.sourceWitness,quantizedFractions:true)
    }
    #endif
    private func sample(_ texture:CityTowerMaterialTexture,uv:SIMD2<Float>,purpose:CityTowerMaterialPurpose,quantizedFractions:Bool)throws->SIMD4<Float> {
        guard purpose == .sourceWitness else{throw CityTowerMaterialError.unqualifiedDraw}
        guard uv.x.isFinite,uv.y.isFinite,abs(uv.x)<=1024,abs(uv.y)<=1024,let data=payload[texture],let info=receipt.textures.first(where:{$0.id==texture.rawValue})else{throw CityTowerMaterialError.invalidProbe}
        let x=uv.x*Float(info.width)-0.5,y=uv.y*Float(info.height)-0.5,ix=Int(floor(x)),iy=Int(floor(y)),rawFX=x-Float(ix),rawFY=y-Float(iy)
        let fx=quantizedFractions ? (rawFX*256).rounded()/256:rawFX,fy=quantizedFractions ? (rawFY*256).rounded()/256:rawFY
        func wrap(_ n:Int,_ size:Int)->Int {texture == .rough ? (n%size+size)%size : min(size-1,max(0,n))}
        return data.withUnsafeBytes { (bytes:UnsafeRawBufferPointer) in
            func at(_ u:Int,_ v:Int)->SIMD4<Float>{let i=(wrap(v,info.height)*info.width+wrap(u,info.width))*4;return SIMD4(Float(bytes[i]),Float(bytes[i+1]),Float(bytes[i+2]),Float(bytes[i+3]))/255}
            func mix(_ a:SIMD4<Float>,_ b:SIMD4<Float>,_ t:Float)->SIMD4<Float>{a+(b-a)*t}
            return mix(mix(at(ix,iy),at(ix+1,iy),fx),mix(at(ix,iy+1),at(ix+1,iy+1),fx),fy)
        }
    }
}
struct CityTowerStockMaterialInput {
    let kind:Int,position,normal,paint,camera:SIMD3<Float>,tile,wall,wallAA,inkAA:SIMD2<Float>,distance,rim:Float
    let zenith,haze,accent:SIMD3<Float>,clock,reach,abyss,rain,mist,squall:Float
}
struct CityTowerMaterialAddress:Equatable {let texture:CityTowerMaterialTexture,uv:SIMD2<Float>}
enum CityTowerStockMaterial {
    static let kinds:Set<Int>=[0,1,2,4,15,19,22]
    static func authorize(_ p:CityTowerMaterialPurpose,input v:CityTowerStockMaterialInput)throws {
        guard p == .sourceWitness else{throw CityTowerMaterialError.unqualifiedDraw}
        guard kinds.contains(v.kind) else{throw CityTowerMaterialError.unqualifiedKind(v.kind)}
        let finite=[v.position,v.normal,v.paint,v.camera,v.zenith,v.haze,v.accent].allSatisfy{$0.x.isFinite&&$0.y.isFinite&&$0.z.isFinite} && [v.tile,v.wall,v.wallAA,v.inkAA].allSatisfy{$0.x.isFinite&&$0.y.isFinite} && [v.distance,v.rim,v.clock,v.reach,v.abyss,v.rain,v.mist,v.squall].allSatisfy{$0.isFinite}
        guard finite,v.reach>0,v.reach<=1000,v.distance>0,v.rim >= -0.0001,v.rim<=1.0001,v.tile.x>=0,v.tile.x<=1,v.tile.y>=0,v.tile.y<=1,v.wallAA.x>=0,v.wallAA.y>=0,v.inkAA.x>=0,v.inkAA.y>=0,
              abs(v.normal.x*v.normal.x+v.normal.y*v.normal.y+v.normal.z*v.normal.z-1)<0.001,v.paint.x>=0,v.paint.x<=1,v.paint.y>=0,v.paint.y<=1,v.paint.z>=0,v.paint.z<=1 else{throw CityTowerMaterialError.invalidProbe}
        // A near dry scalar witness cannot silently provide environmental,
        // dissolve, PC relief or a native raster result.
        guard v.abyss==0,v.rain==0,v.mist==0,v.squall==0,v.distance<=v.reach*0.22 else{throw CityTowerMaterialError.unqualifiedEnvironment}
    }
    static func address(_ v:CityTowerStockMaterialInput,purpose:CityTowerMaterialPurpose)throws->CityTowerMaterialAddress? {
        try authorize(purpose,input:v)
        switch v.kind {
        case 0,1,2:return nil
        case 4:return .init(texture:.rough,uv:v.wall/24)
        case 15,19:return .init(texture:.adverts,uv:SIMD2(v.tile.x,1-(Float(v.kind)-12+(1-v.tile.y))*0.125))
        case 22:return .init(texture:.stores,uv:SIMD2(v.tile.x,1-(Float(v.kind)-20+0.015+0.97*(1-v.tile.y))*0.25))
        default:throw CityTowerMaterialError.unqualifiedKind(v.kind)
        }
    }
    /// Exact source base finish arithmetic at real source derivatives and
    /// a measured LOD0 texture sample. Tests independently bind the sample
    /// to the admitted byte payload. No derivative/texture GPU claim here.
    static func evaluate(_ v:CityTowerStockMaterialInput,sourceSample:SIMD4<Float>?,purpose:CityTowerMaterialPurpose)throws->SIMD4<Float> {
        let binding=try address(v,purpose:purpose)
        guard (binding == nil)==(sourceSample == nil) else{throw CityTowerMaterialError.unqualifiedTexture}
        if let t=sourceSample {guard [t.x,t.y,t.z,t.w].allSatisfy({$0.isFinite && $0>=0 && $0<=1})else{throw CityTowerMaterialError.invalidProbe}}
        func clamp(_ x:Float)->Float{min(1,max(0,x))}
        func mix(_ a:Float,_ b:Float,_ t:Float)->Float{a+(b-a)*t}
        func mix3(_ a:SIMD3<Float>,_ b:SIMD3<Float>,_ t:Float)->SIMD3<Float>{a+(b-a)*t}
        func ss(_ a:Float,_ b:Float,_ x:Float)->Float{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
        func step(_ a:Float,_ b:Float)->Float{b<a ? 0:1}
        func fract(_ x:Float)->Float{x-floor(x)}
        func mod(_ a:Float,_ b:Float)->Float{a-b*floor(a/b)}
        func line(_ d:Float,_ w:Float,_ aa:Float)->Float{let e=0.001+0.62*aa;return 1-ss(w-e,w+e,abs(d))}
        func dash(_ a:Float,_ period:Float,_ width:Float,_ aa:Float)->Float{let c=abs(mod(a+0.5*period,period)-0.5*period);return (1-ss(width-aa,width+aa,c))*min(1,width*2/aa)}
        func stripe(_ a:Float,_ period:Float,_ width:Float,_ aa:Float)->Float{dash(a,period,width,0.001+0.51*aa)}
        var c=v.paint;let n=v.normal,light:Float=0.54+0.3*n.y+0.18*n.z-0.12*n.x
        switch v.kind {
        case 0:c *= light
        case 1:
            c=c*light+0.12*v.zenith+0.16*v.haze*v.rim
            if abs(n.y)<0.5 {
                let style=fract(v.paint.x*3.1+v.paint.y*7.3+v.paint.z*9.7)
                let bay=SIMD2<Float>(1.7+style*2.15,3.1+fract(style*5)*1.5)
                let uv=v.wall/bay+SIMD2(repeating:style*14)
                let door=step(0.16,v.position.y)*(1-step(4.32,v.position.y))
                if door>0 {
                    let glass:Float=0.34+0.24*sin(floor(v.wall.x/5)*3)
                    c=mix3(v.zenith*0.18,v.accent*0.68+0.24*v.paint,glass)
                    c *= 1-0.88*max(stripe(v.wall.x,2.4,0.079,v.wallAA.x),stripe(v.position.y,3.52,0.066,v.wallAA.y))
                    c += v.accent*0.32*line(v.position.y-1.6,0.044,v.wallAA.y)
                } else {
                    let tenant=fract(52.982*fract(floor(uv.x)*0.06711056+floor(uv.y)*0.00583715))
                    guard v.inkAA.x>0,v.inkAA.y>0 else{throw CityTowerMaterialError.invalidProbe}
                    let glass=dash(uv.x,1,0.21+0.21*style,v.inkAA.x)*dash(uv.y,1,0.34-0.18*style,v.inkAA.y)
                    c += mix3(v.accent,SIMD3(1,0.51,0.77),step(0.74,tenant))*glass*(0.055+0.42*step(0.61,tenant))
                    c += v.paint*dash(uv.y,1,0.033,v.inkAA.y)*0.57
                }
                c += v.accent*0.77*line(v.position.y-4.39,0.077,v.wallAA.y)
            }
        case 2:c *= 1.22
        case 4:c *= light+0.19*sourceSample!.y
        case 15,19:
            let t=sourceSample!;c=SIMD3(t.x,t.y,t.z)
            let scan:Float=0.91+0.09*sin(v.tile.y*104+v.clock*3)
            c *= mix(scan,1,ss(20,100,v.distance))
        case 22:
            let t=sourceSample!;c=SIMD3(t.x,t.y,t.z)
            let eye=(v.position-v.camera)/v.distance
            let angle=v.tile.x*18+v.tile.y*1.5+eye.x*4+eye.z*2
            let gleam=pow(max(0,cos(angle)),12)
            c=c*(1-v.rim*0.37)+0.23*v.haze*(v.rim+gleam)
        default:throw CityTowerMaterialError.unqualifiedKind(v.kind)
        }
        func eotf(_ x:Float)->Float{x<=0.04045 ? x*0.0773993808:pow(x*0.9478672986+0.0521327014,2.4)}
        return SIMD4(eotf(c.x),eotf(c.y),eotf(c.z),1)
    }
}
