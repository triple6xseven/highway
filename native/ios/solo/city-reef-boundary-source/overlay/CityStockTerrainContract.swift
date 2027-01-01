import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum CityStockTerrainError:Error,Equatable {case source,texture,uniform,selection,unsupported,gpu}

/// Shared source texture bytes for the one stock-opaque ground resource
/// owner. Never one texture per patch. Height is already baked in the mesh.
struct CityStockTerrainTextures {
    struct Field {let descriptor:CityTerrainManifest.Material.Texture;let bytes:Data}
    let fields:[Field]
    static let ids=["bendField","gardens","rough","cityInk","tideMap"]
    static let payloadBytes=5_430_080
    // Stock material at the pinned web revision, independently regenerated
    // by stock-source-oracle.mjs. A self-consistent caller's manifest/bytes
    // are not sufficient to change this source-qualified material identity.
    private static let sourceSHA256=[
        "2a7c98b6301460c2a99492e48219496c6d7f6f7e949a9bf2372a2d96897afbc8",
        "59790a051863bedef15a2a70223479bac5169ed77722017b94e3944d8c1adff0",
        "23940103852036df4b3c0099387fe7ec05746a5d7fe527518bd8ff1b40dba0d3",
        "9ca358007a06222b6d6d1a3042f94d54b0891b2420ce0ab94cf8b3cebc8dd227",
        "50a4dddd69ce81eaa17fcd3c855b8c6f210fc46eaade0c4a9735efedd9401d06"
    ]
    // Seal the certificate: immutable value-owned bytes can only enter
    // through the file length and cryptographic verification below.
    private init(fields:[Field]) {self.fields=fields}
    func field(_ id:String)throws->Field {guard let f=fields.first(where:{$0.descriptor.id==id})else{throw CityStockTerrainError.texture};return f}
    #if canImport(CryptoKit)
    static func load(_ pack:CityTerrainPack,folder:URL)throws->Self {
        try verify(pack,folder:folder){SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
    }
    #endif
    #if HIGHWAY_STOCK_TERRAIN_HOST_ONLY && !canImport(CryptoKit)
    static func loadForHost(_ pack:CityTerrainPack,folder:URL,digest:(Data)throws->String)throws->Self {try verify(pack,folder:folder,digest:digest)}
    #endif
    private static func sourceDescriptors(_ pack:CityTerrainPack)throws->[CityTerrainManifest.Material.Texture] {
        let descriptors=pack.manifest.material.textures.filter{$0.id != "heightField"}
        guard pack.manifest.sourceRevision==CityTileGrid.sourceRevision,pack.manifest.sourceTree==CityTileGrid.sourceTree,
              pack.manifest.material.id=="city.paving.stock",descriptors.map(\.id)==ids,descriptors.map(\.sha256)==sourceSHA256,
              descriptors.reduce(0,{$0+$1.byteCount})==payloadBytes else{throw CityStockTerrainError.source}
        return descriptors
    }
    private static func verify(_ pack:CityTerrainPack,folder:URL,digest:(Data)throws->String)throws->Self {
        let descriptors=try sourceDescriptors(pack)
        var fields=[Field]()
        let root=folder.standardizedFileURL.resolvingSymlinksInPath()
        for t in descriptors {
            let url=root.appendingPathComponent(t.id+".bin").standardizedFileURL
            guard url.resolvingSymlinksInPath().path==url.path,let info=try? url.resourceValues(forKeys:[.isRegularFileKey,.fileSizeKey]),info.isRegularFile==true,info.fileSize==t.byteCount else{throw CityStockTerrainError.texture}
            let bytes=try Data(contentsOf:url)
            guard bytes.count==t.byteCount,try digest(bytes)==t.sha256 else{throw CityStockTerrainError.texture}
            fields.append(.init(descriptor:t,bytes:bytes))
        }
        return .init(fields:fields)
    }
    /// One cheap, fail-closed admission before any native GPU allocation.
    /// The private initializer has already authenticated immutable content;
    /// compare the full ordered descriptors and actual byte lengths to the
    /// specific pack here, without hashing again or touching a live frame.
    func verifiedFields(for pack:CityTerrainPack)throws->[Field] {
        guard fields.map(\.descriptor)==(try Self.sourceDescriptors(pack)),
              fields.allSatisfy({$0.bytes.count==$0.descriptor.byteCount}) else{throw CityStockTerrainError.texture}
        return fields
    }
    /// Original normalized repeat/linear texture LOD0 witness. Texture
    /// channels are linear UNORM inputs (noise/ink), never sRGB conversions.
    func baseSample(_ id:String,u:Double,v:Double)throws->SIMD4<Double> {
        guard u.isFinite,v.isFinite,abs(u)<1_000_000,abs(v)<1_000_000 else{throw CityStockTerrainError.texture}
        let f=try field(id),t=f.descriptor
        guard t.format=="rgba8-linear" else{throw CityStockTerrainError.texture}
        let x=u*Double(t.width)-0.5,y=v*Double(t.height)-0.5,i=Int(floor(x)),j=Int(floor(y)),fx=x-floor(x),fy=y-floor(y)
        func wrap(_ x:Int,_ period:Int)->Int{(x%period+period)%period}
        func at(_ i:Int,_ j:Int,_ c:Int)->Double{Double(f.bytes[(wrap(j,t.height)*t.width+wrap(i,t.width))*4+c])/255}
        func mix(_ a:Double,_ b:Double,_ t:Double)->Double{a+(b-a)*t}
        return SIMD4<Double>((0..<4).map{c in mix(mix(at(i,j,c),at(i+1,j,c),fx),mix(at(i,j+1,c),at(i+1,j+1,c),fx),fy)})
    }
}

/// Sixteen aligned float4's are the exact MSL stock uniform layout, not a
/// Swift/Metal struct with accidental SIMD3 padding. This lane explicitly
/// refuses unqualified underwater, squall, desktop and outer-dissolve modes.
struct CityStockTerrainUniforms {
    static let vectorCount=16,byteCount=256
    // Largest exact uploaded Float32 original clear Helios Chase source
    // atmosphere sample (raw source Double: 0.017502776179873857). Not an
    // underwater/caustic/weather expansion and not a rounded-up limit.
    static let maximumClearHeliosChaseSubmerged=Float(bitPattern:0x3c8f61fb)
    // The pinned original canonical four-tile palette has continuous
    // upper < .1217: exact 3m source lattice < .089 plus outward rational
    // coordinate derivative bounds .0051/m and .0058/m. The chosen Float32
    // .122 admission is still strictly below the stock .15 caustic branch.
    // This is a conservative envelope, NOT the observed source maximum.
    static let maximumClearHeliosFourTileSubmerged:Float=0.122
    let vectors:[SIMD4<Float>]
    init(_ values:[[Float]])throws {try self.init(values,maximumSubmerged:0.01,requiresClear:false)}
    /// Explicit separately qualified source lane. The stage must already
    /// own the genuine current clear atmosphere and camera receipt; this
    /// constructor only checks the bounded stock material ABI. No clamping,
    /// new field, state or implicit widening of the legacy initializer.
    static func clearHeliosChase(_ values:[[Float]])throws->Self {try .init(values,maximumSubmerged:maximumClearHeliosChaseSubmerged,requiresClear:true)}
    /// Additional explicitly named qualification for the canonical four
    /// tiles, genuine current clear fixed mobile Eco reduced-motion Chase.
    /// The caller must own the live source pose/material capability; raw
    /// ABI data is not itself authority. No wrapping foreign coordinates,
    /// other quality, climate, water/abyss effects, or arbitrary widening.
    static func clearHeliosFourTileChase(_ values:[[Float]],sourceX x:Double,sourceZ z:Double)throws->Self {
        guard x.isFinite,z.isFinite,x>=(-120),x<120,z>=0,z<240 else{throw CityStockTerrainError.unsupported}
        let admitted=try Self(values,maximumSubmerged:maximumClearHeliosFourTileSubmerged,requiresClear:true),w=admitted.vectors
        guard w[0].w==0,(1...5).allSatisfy({w[$0].w==0}),w[4] == .zero,
              w[7]==SIMD4<Float>(0.64,10.6,0,0),w[8] == .zero,
              (0...1).contains(w[9].x),w[9].y==0,w[9].z==0,w[9].w==0,
              w[13].x==Float(292+172*0.08),w[13].y==Float(660.04),
              w[14]==SIMD4<Float>(0,0,0,38),w[15] == .zero else{throw CityStockTerrainError.unsupported}
        return admitted
    }
    /// Only actual typed Asterion scene source, not a new raw initializer
    /// or permission to present. The old four-tile material gate is intact.
    /// Full original wet-land shader is used unmodified in the candidate;
    /// its separate strict cross-driver color gate remains FAILED.
    static func asterionSceneCandidate(_ f:CityAsterionSourceFrame)throws->Self {
        try asterionMaterial(f,observed91Source:false)
    }
    #if HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE
    /// Source-only material receipt. Must be used inside the current actual
    /// Stage's withObserved91ReefSource; never accepted by the compositor.
    static func observed91ReefSourceCandidate(_ f:CityAsterionSourceFrame)throws->Self {
        guard f.observed91ReefSourceQualified,!f.productionAvailable else{throw CityStockTerrainError.unsupported}
        return try asterionMaterial(f,observed91Source:true)
    }
    #endif
    private static func asterionMaterial(_ f:CityAsterionSourceFrame,observed91Source:Bool)throws->Self {
        #if !(HIGHWAY_CITY_STAGE_HOST_ONLY && HIGHWAY_CITY_OBSERVED91_REEF_SOURCE_QUALIFICATION && HIGHWAY_CITY_MATCHED_COLLISION_CANDIDATE)
        guard !observed91Source else{throw CityStockTerrainError.unsupported}
        #endif
        let w=f.materialWords,p=f.palette.words,c=f.camera,source=f.sourceReadout
        let t=c.terrainInput,b=source.snapshot.pose.body
        let sourceOwner=try CityTileGrid.owner(b.x,b.z)
        guard w.count==16,p.count==16,source.snapshot==c.pose.pose.snapshot,
              t.tick==source.snapshot.ticks,t.x==b.x,t.z==b.z,t.reach==305.76,
              source.physicsTileIDs.contains(try CityTileGrid.owner(b.x,b.z)),
              observed91Source || CityTileGrid.asterionSceneIDs.contains(sourceOwner),
              f.palette.owner == sourceOwner,
              w[0]==SIMD4(Float(c.view.eye.x),Float(c.view.eye.y),Float(c.view.eye.z),0),
              w[1]==SIMD4(p[0],p[1],p[2],0),w[2]==SIMD4(p[3],p[4],p[5],0),
              w[3]==SIMD4(p[6],p[7],p[8],0),w[4] == .zero,w[5]==SIMD4(p[9],p[10],p[11],0),
              w[7]==SIMD4(0.64,10.6,0,0),w[8] == .zero,w[9]==SIMD4(Float(c.pose.pose.braking),0,0,0),
              w[10] == .zero,w[11] == .zero,w[12].y==Float(source.snapshot.pose.time*0.31),
              w[12].z==p[12],w[12].w==p[13],(observed91Source ? ((0...1).contains(p[13]) && p[12]>=p[13]):p[13]==0),w[13]==SIMD4(305.76,660.04,p[14],0),
              w[14]==SIMD4(0,0,0,38),w[15] == .zero else{throw CityStockTerrainError.unsupported}
        return try .init(w.map{[$0.x,$0.y,$0.z,$0.w]},maximumSubmerged:1,requiresClear:true,maximumAbyss:observed91Source ? 1:0)
    }
    private init(_ values:[[Float]],maximumSubmerged:Float,requiresClear:Bool,maximumAbyss:Float=0)throws {
        guard values.count==Self.vectorCount,values.allSatisfy({$0.count==4 && $0.allSatisfy{$0.isFinite}})else{throw CityStockTerrainError.uniform}
        let w=values.map{SIMD4<Float>($0)}
        guard w[0].x.magnitude<=10_000_000,w[0].z.magnitude<=10_000_000,w[0].y.magnitude<=100_000,
              (1...5).allSatisfy({i in (0..<3).allSatisfy{(0...1).contains(w[i][$0])}}),
              (0..<4).allSatisfy({(0...1).contains(w[10][$0])}),w[11] == .zero,
              (0...1_000_000).contains(w[12].x),(0...1_000_000).contains(w[12].y),
              (0...maximumSubmerged).contains(w[12].z),(0...maximumAbyss).contains(w[12].w),w[12].z>=w[12].w,
              !requiresClear || w[10] == .zero,
              (1...2160).contains(w[13].x),(1...2160).contains(w[13].y),(0...1).contains(w[13].z),w[13].w==0,
              (0...1).contains(w[14].x),(0...100).contains(w[14].y),(0...1).contains(w[14].z),(0...2160).contains(w[14].w),
              (0...1).contains(w[15].x),(0...1).contains(w[15].y),w[15].z==0,w[15].w==0,
              (6...9).allSatisfy({i in (0..<4).allSatisfy{abs(w[i][$0])<=10_000_000}}) else{throw CityStockTerrainError.unsupported}
        vectors=w
    }
}

/// Immutable draw selection from already accepted world owners. No cache
/// lease or mode authority; caller must use the existing frame gate.
struct CityStockTerrainDrawPlan {
    struct Entry {let patch:CityTerrainManifest.Patch,template:CityTerrainManifest.Template,constants:[SIMD4<Float>]}
    let entries:[Entry]
    let meshIdentity:[String]
    let clip:[SIMD4<Float>]
    let uniform:CityStockTerrainUniforms
    init(pack:CityTerrainPack,ownerTiles:[Int],nearX:Double,nearZ:Double,clip:[[Float]],uniform:CityStockTerrainUniforms)throws {
        guard !ownerTiles.isEmpty,ownerTiles.count<=4,Set(ownerTiles).count==ownerTiles.count,
              ownerTiles.allSatisfy(CityTileGrid.scopeIDs.contains),clip.count==4,clip.allSatisfy({$0.count==4 && $0.allSatisfy{$0.isFinite && abs($0)<=10_000_000}}),
              ownerTiles.contains(try CityTileGrid.owner(nearX,nearZ)) else{throw CityStockTerrainError.selection}
        self.clip=clip.map{SIMD4<Float>($0)};self.uniform=uniform
        meshIdentity=[pack.manifest.vertexSHA256,pack.manifest.indexSHA256,pack.manifest.material.fragmentShaderSHA256]
        var entries=[Entry]()
        for owner in ownerTiles.sorted(){for p in try pack.patches(owner:owner){
            let origin=try p.nearestImage(x:nearX,z:nearZ),t=try pack.template(for:p)
            entries.append(.init(patch:p,template:t,constants:self.clip+[SIMD4<Float>(origin.0,origin.1,0,0)]))
        }}
        guard entries.count==4*ownerTiles.count,Set(entries.map{$0.patch.id}).count==entries.count else{throw CityStockTerrainError.selection}
        self.entries=entries
    }
    var patchIDs:[Int]{entries.map{$0.patch.id}}
    var indexCount:Int{entries.reduce(0,{$0+$1.template.indexCount})}
    var drawConstantBytes:Int{entries.count*80}
}

/// Independent bounded numeric source-stage witness; not a CPU renderer or
/// fallback for the actual source-derived Metal fragment program.
enum CityStockTerrainProbe {
    static func evaluate(_ p:SIMD4<Float>,uniform:CityStockTerrainUniforms,textures:CityStockTerrainTextures)throws->[Float] {
        let x=Double(p.x),y=Double(p.y),z=Double(p.z),w=uniform.vectors
        func mod(_ a:Double,_ b:Double)->Double{a-b*floor(a/b)}
        func smooth(_ a:Double,_ b:Double,_ x:Double)->Double{let t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
        func mix(_ a:Double,_ b:Double,_ t:Double)->Double{a+(b-a)*t}
        func linear(_ x:Double)->Double{x<=0.04045 ? x*0.0773993808:pow(x*0.9478672986+0.0521327014,2.4)}
        let lx=abs(mod(x+60,120)-60),lz=abs(mod(z+60,120)-60),a=min(lx,lz)
        let road=1-smooth(10.47,10.64,a),plaza=1-smooth(72,73,hypot(CityTileGrid.wrap(x),CityTileGrid.wrap(z)))
        let neon=mod(lx<lz ? x:z,120)>=60 ? SIMD3<Double>(0.078,0.93,1):SIMD3<Double>(0.98,0.093,0.48)
        let n=try textures.baseSample("rough",u:x/30,v:z/30),wet=try textures.baseSample("rough",u:x/80+0.003*Double(w[12].x),v:z/160).y
        let ink=try textures.baseSample("cityInk",u:x/2160+0.5,v:z/2160+0.5)
        let range=hypot(hypot(x-Double(w[0].x),y-Double(w[0].y)),z-Double(w[0].z)),r=Double(w[13].x)*(1-0.44*Double(w[10].z))
        let fog=smooth(r*0.23,r*0.91,range)*0.85+smooth(r*0.68,r,range)*0.15
        return [a,road,plaza,wet,neon.x,neon.y,neon.z,range,n.x,n.y,n.z,ink.x,linear(mix(neon.x,Double(w[2].x),fog)),linear(mix(neon.y,Double(w[2].y),fog)),linear(mix(neon.z,Double(w[2].z),fog)),1].map(Float.init)
    }
}
