import Foundation

/// Authenticated immutable original source geometry/resource data only.
/// No GPU, collision, renderer submission or session authority is created.
enum CityStreetMeshError:Error,Equatable {case unsupportedSource,invalidManifest,invalidPayload,invalidModel,invalidMaterial,invalidVisualCatalogue,invalidVisualKey,invalidRange}
struct CityStreetMeshAttributes:Decodable,Equatable {let position,hinge,tint,index:String}
struct CityStreetMeshModel:Decodable,Equatable {
    let assetID,kind,siteKind:String
    let capacity,firstVertex,vertexCount,firstIndex,indexCount:Int
    let bounds:[Float] // source mesh bounds, NEVER physical collider geometry
    let hingeParts,mastVertices:Int
    let tintModes:[Int]
    let sourceAttributes:CityStreetMeshAttributes
    var vertexRange:Range<Int>{firstVertex..<(firstVertex+vertexCount)}
    var indexRange:Range<Int>{firstIndex..<(firstIndex+indexCount)}
}
struct CityStreetMeshGeometry:Decodable,Equatable {
    let vertexStride,indexStride,vertexCount,indexCount,vertexByteCount,indexByteOffset,indexByteCount,byteCount:Int
    let sha256:String
}
struct CityStreetMeshShader:Decodable,Equatable {let name:String,byteOffset,byteCount:Int,sha256:String}
struct CityStreetMeshSourceFlags:Decodable,Equatable {
    let type:String,side:Int,transparent,depthWrite,depthTest:Bool,blending:Int,vertexColors,toneMapped:Bool,alphaTest:Double
    let premultipliedAlpha,wireframe,polygonOffset,fog,lights:Bool,glslVersion:String?
}
struct CityStreetMeshMaterial:Decodable,Equatable {
    let byteCount:Int,sha256:String,shaders:[CityStreetMeshShader],streetFlags,glowFlags:CityStreetMeshSourceFlags
    let geometryTintNormalized,glowTintNormalized:Bool
    let sourceDeclaredTextures:[String],advertSource:String,vertexLayout:[String],indexLayout,materialBinding:String
}
struct CityStreetMeshVisualScope:Decodable,Equatable {
    let tileIDs:[Int],ownedStreetIDs,visualPropIDs,palmIDs,invisiblePostIDs:Int,paletteSHA256:String,glowPointIDs:Int,glowPointSHA256:String
}
struct CityStreetMeshManifest:Decodable,Equatable {
    let schema:Int,sourceRevision,sourceTree:String,threeRevision:Int,sourceFiles:[String:String],visualScope:CityStreetMeshVisualScope
    let geometry:CityStreetMeshGeometry,material:CityStreetMeshMaterial,models:[CityStreetMeshModel]
}
struct CityStreetMeshVertex:Equatable {
    let position:SIMD3<Float>
    let hinge:SIMD4<Float>
    let tint:SIMD4<UInt8> // original unnormalized bytes, w is material kind
}

/// The exact source export is admitted once. Data stays private and uses
/// value semantics; no public memberwise constructor for a fake resource.
/// A future GPU owner can upload the two bounded views once, keeping UInt16
/// indices local, setting baseVertex to firstVertex (always multiple of 4).
final class CityStreetMeshPack {
    static let sourceManifestSHA256="bfd01d17c572ccdcbd2b3ef10c0affcd1495a96419eec43afa9932c2826ab27e"
    static let manifestByteCount=21161,geometryByteCount=310800,materialByteCount=7786
    static let geometrySHA256="2aa88fbf684a26f8e40b99bfa295e912d21ba474fc5575769abc6bc676ee4078"
    static let materialSHA256="4eb21234d8f515d545e2592dfddebab91ea6eec23f1a9672c074e5cce03f7c00"
    static let originalKinds=["shelter","phone","fountain","hedge","railing","timber","bench","bin","pot","kiosk","table","board","lamp","urn","cone","bollard","crates","signal","farLamp"]
    let manifest:CityStreetMeshManifest
    private let meshBytes,materialBytes:Data
    private let models:[String:CityStreetMeshModel],shaders:[String:CityStreetMeshShader],keys:Set<CityStreetVisualKey>

    static func load(manifestURL:URL,geometryURL:URL,materialURL:URL,catalogue:CityStreetVisualCatalogue)throws->CityStreetMeshPack {
        // Bounded exact reads. No unknown/default asset discovery or
        // caller-supplied digest can authorize different bytes.
        func read(_ url:URL,_ count:Int)throws->Data {
            let handle=try FileHandle(forReadingFrom:url);defer{try? handle.close()}
            var data=Data();data.reserveCapacity(count+1)
            while data.count<=count{
                let size=min(32768,count+1-data.count)
                guard let part=try handle.read(upToCount:size),!part.isEmpty else{break};data.append(part)
            }
            guard data.count==count else{throw CityStreetMeshError.invalidPayload};return data
        }
        return try CityStreetMeshPack(manifest:read(manifestURL,manifestByteCount),geometry:read(geometryURL,geometryByteCount),material:read(materialURL,materialByteCount),catalogue:catalogue)
    }
    init(manifest manifestBytes:Data,geometry:Data,material:Data,catalogue:CityStreetVisualCatalogue)throws {
        guard manifestBytes.count==Self.manifestByteCount else{throw CityStreetMeshError.unsupportedSource}
        guard geometry.count==Self.geometryByteCount,material.count==Self.materialByteCount else{throw CityStreetMeshError.invalidPayload}
        // Take an owned, zero-based copy BEFORE hashing. Data can be a
        // nonzero-index slice or have caller-owned bytesNoCopy storage.
        // Subsequent caller mutation must never affect the admitted pack.
        let manifestBytes=manifestBytes.withUnsafeBytes{Data($0)},geometry=geometry.withUnsafeBytes{Data($0)},material=material.withUnsafeBytes{Data($0)}
        guard CityArchiveDigest.hex(manifestBytes)==Self.sourceManifestSHA256 else{throw CityStreetMeshError.unsupportedSource}
        guard CityArchiveDigest.hex(geometry)==Self.geometrySHA256,CityArchiveDigest.hex(material)==Self.materialSHA256 else{throw CityStreetMeshError.invalidPayload}
        let manifest:CityStreetMeshManifest
        do{manifest=try JSONDecoder().decode(CityStreetMeshManifest.self,from:manifestBytes)}catch{throw CityStreetMeshError.invalidManifest}
        try Self.verify(manifest:manifest,geometry:geometry,material:material,catalogue:catalogue)
        self.manifest=manifest;meshBytes=geometry;materialBytes=material
        models=Dictionary(uniqueKeysWithValues:manifest.models.map{($0.assetID,$0)})
        shaders=Dictionary(uniqueKeysWithValues:manifest.material.shaders.map{($0.name,$0)})
        keys=Set(catalogue.sites.map(\.key))
    }
    private static func f32(_ p:UnsafeRawBufferPointer,_ off:Int)->Float {Float(bitPattern:UInt32(littleEndian:p.loadUnaligned(fromByteOffset:off,as:UInt32.self)))}
    private static func u16(_ p:UnsafeRawBufferPointer,_ off:Int)->UInt16 {UInt16(littleEndian:p.loadUnaligned(fromByteOffset:off,as:UInt16.self))}
    private static func verify(manifest m:CityStreetMeshManifest,geometry:Data,material:Data,catalogue:CityStreetVisualCatalogue)throws {
        let g=m.geometry,s=m.material,v=m.visualScope
        guard m.schema==1,m.sourceRevision==CityTileGrid.sourceRevision,m.sourceTree==CityTileGrid.sourceTree,m.threeRevision==187,
              m.sourceFiles.count==11,m.models.map(\.kind)==originalKinds,v.tileIDs==CityTileGrid.scopeIDs,
              v.ownedStreetIDs==157,v.visualPropIDs==140,v.palmIDs==12,v.invisiblePostIDs==5,v.glowPointIDs==40 else{throw CityStreetMeshError.invalidManifest}
        guard g.vertexStride==32,g.indexStride==2,g.vertexCount==8880,g.indexCount==13320,g.vertexByteCount==284160,
              g.indexByteOffset==g.vertexByteCount,g.indexByteCount==26640,g.byteCount==geometryByteCount,g.sha256==geometrySHA256,
              s.byteCount==materialByteCount,s.sha256==materialSHA256 else{throw CityStreetMeshError.invalidManifest}
        var vertex=0,index=0
        for r in m.models {
            guard r.assetID=="city.street."+r.kind,r.siteKind==(r.kind=="farLamp" ? "lamp":r.kind),
                  r.capacity==(["lamp","farLamp","pot"].contains(r.kind) ? 130:70),
                  r.firstVertex==vertex,r.firstVertex%4==0,r.vertexCount>0,r.vertexCount<=g.vertexCount-vertex,r.vertexCount%4==0,
                  r.firstIndex==index,r.indexCount==r.vertexCount*3/2,r.indexCount<=g.indexCount-index,
                  r.bounds.count==6,r.bounds.allSatisfy(\.isFinite),r.hingeParts>0,r.hingeParts<=r.vertexCount,
                  r.mastVertices>=0,r.mastVertices<=r.vertexCount,r.tintModes==Array(Set(r.tintModes)).sorted(),
                  r.tintModes.allSatisfy({[0,1,2,3,5,6,7,8,9].contains($0)})else{throw CityStreetMeshError.invalidModel}
            // Intrinsic layout checks plus independent source component
            // digests. These are one-time bounded deinterleaving scratch,
            // not per-frame copies or GPU-native Swift struct assumptions.
            try geometry.withUnsafeBytes{ (p:UnsafeRawBufferPointer) in
                var position=Data(),hinge=Data(),tint=Data(),bounds:[Float]=[.infinity,.infinity,.infinity,-.infinity,-.infinity,-.infinity]
                position.reserveCapacity(r.vertexCount*12);hinge.reserveCapacity(r.vertexCount*16);tint.reserveCapacity(r.vertexCount*4)
                var parts=Set<Float>(),modes=Set<Int>(),mast=0
                for i in 0..<r.vertexCount {
                    let off=(r.firstVertex+i)*32
                    position.append(contentsOf:p[off..<(off+12)]);hinge.append(contentsOf:p[(off+12)..<(off+28)]);tint.append(contentsOf:p[(off+28)..<(off+32)])
                    for j in 0..<3 {let x=f32(p,off+j*4);guard x.isFinite else{throw CityStreetMeshError.invalidModel};bounds[j]=min(bounds[j],x);bounds[j+3]=max(bounds[j+3],x)}
                    for j in 0..<4{guard f32(p,off+12+j*4).isFinite else{throw CityStreetMeshError.invalidModel}}
                    let part=f32(p,off+24);guard part.rounded(.towardZero)==part else{throw CityStreetMeshError.invalidModel}
                    parts.insert(part);if part<0{mast+=1};modes.insert(Int(p[off+31]))
                    if i%4==0 {
                        let offset=g.indexByteOffset+(r.firstIndex+i/4*6)*2,words=(0..<6).map{Int(u16(p,offset+$0*2))}
                        guard words==[i,i+1,i+2,i,i+2,i+3],words.allSatisfy({$0<r.vertexCount})else{throw CityStreetMeshError.invalidModel}
                    }
                }
                let first=g.indexByteOffset+r.firstIndex*2,last=first+r.indexCount*2
                guard bounds==r.bounds,parts.count==r.hingeParts,mast==r.mastVertices,modes.sorted()==r.tintModes,
                      CityArchiveDigest.hex(position)==r.sourceAttributes.position,CityArchiveDigest.hex(hinge)==r.sourceAttributes.hinge,
                      CityArchiveDigest.hex(tint)==r.sourceAttributes.tint,CityArchiveDigest.hex(Data(p[first..<last]))==r.sourceAttributes.index else{throw CityStreetMeshError.invalidModel}
            }
            vertex+=r.vertexCount;index+=r.indexCount
        }
        guard vertex==g.vertexCount,index==g.indexCount else{throw CityStreetMeshError.invalidModel}
        guard s.shaders.map(\.name)==["streetVertex","streetFragment","glowVertex","glowFragment"],
              !s.geometryTintNormalized,s.glowTintNormalized,s.sourceDeclaredTextures==["adverts","rough","tideMap"],
              s.vertexLayout==["position.float32x3@0","hinge.float32x4@12","tint.rawUInt8x4@28"],
              s.indexLayout=="local.uint16le; baseVertex multiple of4",
              flags(s.streetFlags,side:2,transparent:false,write:true,blend:1),flags(s.glowFlags,side:0,transparent:true,write:false,blend:2)else{throw CityStreetMeshError.invalidMaterial}
        var next=0
        for shader in s.shaders {
            guard shader.byteOffset==next,shader.byteCount>0,shader.byteCount<=s.byteCount-next else{throw CityStreetMeshError.invalidMaterial}
            let b=material.subdata(in:next..<(next+shader.byteCount))
            guard CityArchiveDigest.hex(b)==shader.sha256,String(data:b,encoding:.utf8) != nil else{throw CityStreetMeshError.invalidMaterial}
            next+=shader.byteCount
        }
        guard next==material.count else{throw CityStreetMeshError.invalidMaterial}
        try verifyCatalogue(catalogue,v)
    }
    private static func flags(_ f:CityStreetMeshSourceFlags,side:Int,transparent:Bool,write:Bool,blend:Int)->Bool {
        f.type=="ShaderMaterial" && f.side==side && f.transparent==transparent && f.depthWrite==write && f.depthTest && f.blending==blend &&
        !f.vertexColors && f.toneMapped && f.alphaTest==0 && !f.premultipliedAlpha && !f.wireframe && !f.polygonOffset && !f.fog && !f.lights && f.glslVersion==nil
    }
    private static func verifyCatalogue(_ catalogue:CityStreetVisualCatalogue,_ v:CityStreetMeshVisualScope)throws {
        // The pack never allocates a model per site. Prove the existing
        // X27 palette and initial Glow output link exactly to the source
        // material/identity receipt; no duplicate runtime palette table.
        let sites=catalogue.sites,keys=sites.map(\.key)
        guard sites.count==v.visualPropIDs,Set(keys).count==keys.count else{throw CityStreetMeshError.invalidVisualCatalogue}
        var palette=Data(),glow=Data(),glowCount=0
        func word(_ x:UInt32,_ data:inout Data){var le=x.littleEndian;withUnsafeBytes(of:&le){data.append(contentsOf:$0)}}
        func key(_ k:CityStreetVisualKey,_ data:inout Data){word(UInt32(k.id),&data);word(UInt32(k.ownerTile),&data)}
        for site in sites {key(site.key,&palette);for n in [site.palette.x,site.palette.y,site.palette.z]{word(n.bitPattern,&palette)}}
        let input=CityStreetVisualInput(eye:.init(x:0,y:2.32,z:133.14),reach:305.76,eco:true,reduced:true)
        let states=try CityStreetVisualProjection.project(catalogue:catalogue,keys:keys,history:.init(),time:0,trafficClock:0,input:input,body:.init(x:0,z:127,altitude:0))
        for state in states {if let g=state.glow {
            guard !g.extinguished else{throw CityStreetMeshError.invalidVisualCatalogue}
            key(state.key,&glow);for x in [g.position.x,g.position.y,g.position.z]{word(x.bitPattern,&glow)}
            glow.append(contentsOf:[g.tint.x,g.tint.y,g.tint.z]);word(g.extent.bitPattern,&glow);glowCount+=1
        }}
        guard CityArchiveDigest.hex(palette)==v.paletteSHA256,glowCount==v.glowPointIDs,CityArchiveDigest.hex(glow)==v.glowPointSHA256 else{throw CityStreetMeshError.invalidVisualCatalogue}
    }

    func model(assetID:String)throws->CityStreetMeshModel {
        guard let r=models[assetID]else{throw CityStreetMeshError.invalidModel};return r
    }
    /// Resource lookup, NOT current-frame authority. Only the existing
    /// X27 live owner can accept a state for a later renderer. A visual
    /// LOD change maps to another shared model without changing site key.
    func model(for key:CityStreetVisualKey,batch:String)throws->CityStreetMeshModel {
        guard keys.contains(key),let r=models["city.street."+batch],r.siteKind==key.kind else{throw CityStreetMeshError.invalidVisualKey};return r
    }
    func sourceShader(_ name:String)throws->Data {
        guard let s=shaders[name]else{throw CityStreetMeshError.invalidMaterial}
        return materialBytes.subdata(in:s.byteOffset..<(s.byteOffset+s.byteCount))
    }
    /// Canonical immutable contiguous vertex/index views for a future
    /// uploader. Valid only during callback; no buffer is allocated here.
    func withGeometryBytes<T>(_ read:(UnsafeRawBufferPointer,UnsafeRawBufferPointer)throws->T)rethrows->T {
        try meshBytes.withUnsafeBytes{(all:UnsafeRawBufferPointer) in
            let g=manifest.geometry
            return try read(UnsafeRawBufferPointer(rebasing:all[0..<g.vertexByteCount]),UnsafeRawBufferPointer(rebasing:all[g.indexByteOffset..<g.byteCount]))
        }
    }
    func vertex(assetID:String,localIndex:Int)throws->CityStreetMeshVertex {
        let r=try model(assetID:assetID);guard (0..<r.vertexCount).contains(localIndex)else{throw CityStreetMeshError.invalidRange}
        return meshBytes.withUnsafeBytes{(p:UnsafeRawBufferPointer) in
            let i=(r.firstVertex+localIndex)*32
            return .init(position:SIMD3(Self.f32(p,i),Self.f32(p,i+4),Self.f32(p,i+8)),hinge:SIMD4(Self.f32(p,i+12),Self.f32(p,i+16),Self.f32(p,i+20),Self.f32(p,i+24)),tint:SIMD4(p[i+28],p[i+29],p[i+30],p[i+31]))
        }
    }
    func index(assetID:String,localIndex:Int)throws->UInt16 {
        let r=try model(assetID:assetID);guard (0..<r.indexCount).contains(localIndex)else{throw CityStreetMeshError.invalidRange}
        return meshBytes.withUnsafeBytes{Self.u16($0,manifest.geometry.indexByteOffset+(r.firstIndex+localIndex)*2)}
    }
}
