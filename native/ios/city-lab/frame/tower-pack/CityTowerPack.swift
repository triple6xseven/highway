import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

/// Authenticated original stock detailed visual geometry for two towers.
/// No collision solver, terrain height, material fallback or stage authority.
enum CityTowerPackError:Error,Equatable {case invalidPayload,invalidSource,invalidGeometry,invalidCollision(Int),invalidPlacement}
struct CityTowerManifest:Decodable {
    struct Bounds:Decodable,Equatable {let min,max:[Double]}
    struct Material:Decodable {
        let id:String,sourceFiles:[String:String],vertexShaderSHA256,fragmentShaderSHA256,defines:String
        let doubleSided:Bool,colorPipeline:String,unqualified:[String]
    }
    struct Glow:Decodable,Equatable {let position:[Float],tint:[UInt8],extent:Float}
    struct Deferred:Decodable,Equatable {let glows:[Glow],groundBrushes:[[Double]]}
    struct Tower:Decodable {
        let serial,owner:Int,assetID:String,ownerCenter:[Double],collider:CityStaticCollider
        let restBounds,bodyBounds:Bounds,bodyTint:[UInt8]
        let vertexOffset,vertexCount,indexOffset,indexCount,bodyIndexCount,obstacleIndexCount,storefrontIndexCount:Int
        let sourceIndexStart,sourceIndexEnd,sourceTileIndexCount:Int,sourceVertexOrdinals:[Int],sourceIndexSHA256,sourceOrdinalSHA256:String
        let modeQuadCounts:[String:Int],materialModes:[Int],boxCount,quadCount:Int,deferredEffects:Deferred
        var vertexRange:Range<Int> {vertexOffset..<(vertexOffset+vertexCount*CityTowerPack.vertexStride)}
        var indexRange:Range<Int> {indexOffset..<(indexOffset+indexCount*CityTowerPack.indexStride)}
    }
    let schema,cityVersion:Int,sourceRevision,sourceTree,sourceBase,collisionWitnessRevision,physicalArchiveBlob,threeRevision:String
    let worldSize:Double,units,axes,positions,vertexLayout,indexLayout:String
    let vertexBytes,indexBytes:Int,vertexSHA256,indexSHA256:String,material:Material,towers:[Tower]
}
struct CityTowerVertex:Equatable {
    let position:SIMD3<Float>,tint:SIMD4<UInt8>,uv:SIMD2<Float>
    var positionWords:[UInt32] {[position.x.bitPattern,position.y.bitPattern,position.z.bitPattern]}
    var uvWords:[UInt32] {[uv.x.bitPattern,uv.y.bitPattern]}
}
/// Stable physical namespace separate from asset bytes, LOD, tile image or
/// render slot. A source change must be independently qualified.
struct CityTowerPlacementID:Hashable {
    let sourceRevision:String,cityVersion:Int,staticSerial:Int
}
struct CityTowerPlacement {
    let id:CityTowerPlacementID
    let tower:CityTowerManifest.Tower
    /// Original source modelMatrix translation, not a local mesh rebase.
    /// Packed positions/streetUV stay in canonical world metres.
    let translationXZ:SIMD2<Float>
}

/// The two exact original vertex and local-index buffers stay immutable.
/// A future GPU owner can bind one vertex offset and one index offset per
/// tower. The existing physical archive remains the collision authority.
struct CityTowerPack {
    static let vertexStride=24,indexStride=2,vertexBytes=19008,indexBytes=6468
    static let manifestSHA="9e3b1293338d74196cb073b233b5991b65f2373a8268f1c9ccb62b96832b442c"
    static let vertexSHA="f484d61cb2c6d262197d72a3c96739729c5951543a7ff05a2ec308c29860b00b"
    static let indexSHA="3a8cda237c5640d7bad82145fa0b4ae2024ab42b29ab7ed8f95ef65f50aecd54"
    static let shaderVSHA="94383cf344dd804044f18e1d36519fc87bda3907c04b33606c6a57855694c2db"
    static let shaderFSHA="a794120c8a33f5eeb08413ba7feec07ee1c2568b1b64810735d7bd5f1f3225a7"
    let manifest:CityTowerManifest
    let sourceVertexShader,sourceFragmentShader:Data // provenance; not MSL
    private let vertices,indices:Data
    private let records:[Int:CityTowerManifest.Tower]
    private let archive:CityTileArchive
    var meshPayloadBytes:Int {vertices.count+indices.count}

    func tower(_ serial:Int)throws->CityTowerManifest.Tower {
        guard let t=records[serial]else{throw CityTowerPackError.invalidPlacement};return t
    }
    func vertex(serial:Int,index:Int)throws->CityTowerVertex {
        let t=try tower(serial);guard (0..<t.vertexCount).contains(index) else{throw CityTowerPackError.invalidGeometry}
        return Self.vertex(vertices,t.vertexOffset+index*Self.vertexStride)
    }
    func index(serial:Int,ordinal:Int)throws->UInt16 {
        let t=try tower(serial);guard (0..<t.indexCount).contains(ordinal)else{throw CityTowerPackError.invalidGeometry}
        return Self.index(indices,t.indexOffset+ordinal*Self.indexStride)
    }
    /// Exact resident CPU bytes, valid pointers only inside closure;
    /// no per-frame vertex duplication or synthetic proxy.
    func withPayload<T>(_ read:(UnsafeRawBufferPointer,UnsafeRawBufferPointer)throws->T) rethrows->T {
        try vertices.withUnsafeBytes { v in try indices.withUnsafeBytes {i in try read(v,i)} }
    }

    /// Captured owner-membership evidence only. Stage must separately prove
    /// the world window's current lease/revision, visibility and draw lifetime.
    /// Never generate another tower from contact bins or collider dimensions.
    func placements(window:CityTileWindow,playerX:Double,playerZ:Double)throws->[CityTowerPlacement] {
        _=try CityTileGrid.canonical(playerX,playerZ)
        var result=[CityTowerPlacement]()
        for t in manifest.towers where window.tileIDs.contains(t.owner) {
            let tile=try window.tile(t.owner)
            guard tile.staticOwned.contains(t.serial),archive.staticCollider(t.serial)==t.collider else{throw CityTowerPackError.invalidCollision(t.serial)}
            // Math.round chooses +infinity on half ties. Split quotient at
            // its floor to preserve one-ULP values near the positive half
            // seam (floor(q+0.5) can prematurely round nextDown(0.5)).
            func jsRound(_ q:Double)->Double{let f=floor(q);return q-f<0.5 ? f:f+1}
            let tx=CityTileGrid.world*jsRound((playerX-t.ownerCenter[0])/CityTileGrid.world)
            let tz=CityTileGrid.world*jsRound((playerZ-t.ownerCenter[1])/CityTileGrid.world)
            result.append(.init(id:.init(sourceRevision:manifest.sourceRevision,cityVersion:manifest.cityVersion,staticSerial:t.serial),
                                tower:t,translationXZ:SIMD2(Float(tx),Float(tz))))
        }
        return result
    }
    #if canImport(CryptoKit)
    static func decode(manifest:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data,archive:CityTileArchive)throws->Self {
        try validate(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vertexShader,fragmentShader:fragmentShader,archive:archive){SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined()}
    }
    #endif
    #if HIGHWAY_CITY_TOWER_PACK_HOST_ONLY
    static func decodeForHost(manifest:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data,archive:CityTileArchive,digest:(Data)throws->String)throws->Self {
        try validate(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vertexShader,fragmentShader:fragmentShader,archive:archive,digest:digest)
    }
    // Host-only structural mutation tests. The production/normal host
    // path above always authenticates every exact pinned payload first.
    static func validateStructureForHost(manifest:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data,archive:CityTileArchive,digest:(Data)throws->String)throws->Self {
        try bounded(manifest,vertices,indices,vertexShader,fragmentShader)
        return try structure(manifest:manifest,vertices:vertices,indices:indices,vertexShader:vertexShader,fragmentShader:fragmentShader,archive:archive,digest:digest)
    }
    #endif
    private static func bounded(_ manifest:Data,_ vertices:Data,_ indices:Data,_ vertexShader:Data,_ fragmentShader:Data)throws {
        guard (1...24*1024).contains(manifest.count),vertices.count==vertexBytes,indices.count==indexBytes,
              vertexShader.count==960,fragmentShader.count==16924 else{throw CityTowerPackError.invalidPayload}
    }
    private static func validate(manifest bytes:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data,archive:CityTileArchive,digest:(Data)throws->String)throws->Self {
        try bounded(bytes,vertices,indices,vertexShader,fragmentShader)
        guard try digest(bytes)==manifestSHA,try digest(vertices)==vertexSHA,try digest(indices)==indexSHA,
              try digest(vertexShader)==shaderVSHA,try digest(fragmentShader)==shaderFSHA else{throw CityTowerPackError.invalidPayload}
        return try structure(manifest:bytes,vertices:vertices,indices:indices,vertexShader:vertexShader,fragmentShader:fragmentShader,archive:archive,digest:digest)
    }
    private static func structure(manifest bytes:Data,vertices:Data,indices:Data,vertexShader:Data,fragmentShader:Data,archive:CityTileArchive,digest:(Data)throws->String)throws->Self {
        let m=try JSONDecoder().decode(CityTowerManifest.self,from:bytes)
        guard m.schema==1,m.cityVersion==4,m.sourceRevision==CityTileGrid.sourceRevision,m.sourceTree==CityTileGrid.sourceTree,
              m.sourceBase=="c94a2cb67cb54f9b38466fac56eca0e5f9c08927",m.collisionWitnessRevision=="12b3e1cf9b3b1c668ecad4d4f75c4ec5a4f54a11",
              m.physicalArchiveBlob=="09e2481ca7660c9a091b7ee6c3e6318502def616",m.threeRevision=="187",m.worldSize==CityTileGrid.world,
              m.units=="metres",m.axes=="right-handed +x east +y up +z south",m.positions=="canonical world space; owner tile periodic translation only",
              m.vertexLayout=="float32-le xyz + raw rgba8 tint/kind + float32-le cornerUV",m.indexLayout=="uint16-le local triangle-list",
              m.vertexBytes==vertexBytes,m.indexBytes==indexBytes,m.vertexSHA256==vertexSHA,m.indexSHA256==indexSHA else{throw CityTowerPackError.invalidSource}
        guard m.material.id=="city.facade.stock",m.material.defines=="none",m.material.doubleSided,
              m.material.vertexShaderSHA256==shaderVSHA,m.material.fragmentShaderSHA256==shaderFSHA,
              m.material.colorPipeline=="tint.rgb/255; tint.w integer kind (not opacity); source EOTF; explicit original corner UV",
              m.material.sourceFiles.count==12,m.material.unqualified.count==5 else{throw CityTowerPackError.invalidSource}
        let expectedSerials=[428,477],owners=[170,188],countsV=[410,382],countsI=[1674,1560],sourceStarts=[3324,5958],modes=[[0,1,2,4,15,22],[0,1,2,4,19,22]]
        guard m.towers.map(\.serial)==expectedSerials else{throw CityTowerPackError.invalidGeometry}
        var vo=0,io=0,records=[Int:CityTowerManifest.Tower]()
        for (i,t) in m.towers.enumerated() {
            let c=t.collider,(x,z)=CityTileGrid.origin(t.owner)
            guard t.owner==owners[i],c.serial==t.serial,c.kind=="tower",c.rail==nil,archive.staticCollider(t.serial)==c,
                  try CityTileGrid.owner(c.x,c.z)==t.owner,t.ownerCenter==[x+60,z+60] else{throw CityTowerPackError.invalidCollision(t.serial)}
            guard t.assetID=="city.structure.tower.\(t.serial)",t.vertexOffset==vo,t.indexOffset==io,
                  t.vertexCount==countsV[i],t.indexCount==countsI[i],t.bodyIndexCount==36,t.storefrontIndexCount==78,
                  t.obstacleIndexCount==t.indexCount-t.storefrontIndexCount,t.sourceIndexStart==sourceStarts[i],t.sourceIndexEnd==t.sourceIndexStart+t.indexCount,
                  t.sourceTileIndexCount>=t.sourceIndexEnd,t.sourceTileIndexCount<=65536*6,t.sourceIndexStart%6==0,
                  t.sourceVertexOrdinals.count==t.vertexCount,Set(t.sourceVertexOrdinals).count==t.vertexCount,
                  t.sourceVertexOrdinals.allSatisfy({(0..<65536).contains($0)}),t.materialModes==modes[i],
                  t.boxCount==(i==0 ? 44:41),t.quadCount==(i==0 ? 15:14),t.boxCount*36+t.quadCount*6==t.indexCount,
                  t.bodyTint.count==4,t.bodyTint[3]==1,t.deferredEffects.glows.count==3,t.deferredEffects.groundBrushes.count==1 else{throw CityTowerPackError.invalidGeometry}
            guard t.deferredEffects.glows.allSatisfy({$0.position.count==3&&$0.position.allSatisfy{$0.isFinite}&&$0.tint.count==3&&$0.extent.isFinite&&$0.extent>0&&$0.extent<=16}) &&
                  t.deferredEffects.groundBrushes.allSatisfy({$0.count==6&&$0.allSatisfy{$0.isFinite}})else{throw CityTowerPackError.invalidGeometry}
            var points=[CityTowerVertex](),lo=SIMD3<Float>(repeating:.infinity),hi=SIMD3<Float>(repeating:-.infinity)
            for k in 0..<t.vertexCount {
                let a=vertex(vertices,vo+k*vertexStride),lane=t.sourceVertexOrdinals[k]&3,p=a.position
                let u:Float=(lane==1||lane==2) ? 1:0,v:Float=lane>=2 ? 1:0
                guard p.x.isFinite,p.y.isFinite,p.z.isFinite,(-1080...1080).contains(p.x),(-100...400).contains(p.y),(-1080...1080).contains(p.z),
                      t.materialModes.contains(Int(a.tint.w)),a.uv.x.bitPattern==u.bitPattern,a.uv.y.bitPattern==v.bitPattern else{throw CityTowerPackError.invalidGeometry}
                points.append(a);lo=minimum(lo,p);hi=maximum(hi,p)
            }
            guard t.restBounds==bounds(lo,hi)else{throw CityTowerPackError.invalidGeometry}
            var indicesLocal=[Int](),unique=Set<Int>(),firstUse=0,sourceIndices=[Int](),counts=[String:Int]()
            for j in 0..<t.indexCount {
                let id=Int(index(indices,io+j*indexStride));guard points.indices.contains(id)else{throw CityTowerPackError.invalidGeometry}
                if unique.insert(id).inserted{guard id==firstUse else{throw CityTowerPackError.invalidGeometry};firstUse+=1}
                indicesLocal.append(id);sourceIndices.append(t.sourceVertexOrdinals[id])
            }
            guard firstUse==points.count,try digest(ordinalBytes(t.sourceVertexOrdinals))==t.sourceOrdinalSHA256,
                  try digest(ordinalBytes(sourceIndices))==t.sourceIndexSHA256 else{throw CityTowerPackError.invalidGeometry}
            // Actual original quad triangulation and UV modes. Tint alpha
            // byte is the discrete shader kind, not alpha blending.
            let expectedUV=[SIMD2<Float>(0,0),SIMD2(1,0),SIMD2(1,1),SIMD2(0,0),SIMD2(1,1),SIMD2(0,1)]
            for j in stride(from:0,to:t.indexCount,by:6) {
                let face=Array(indicesLocal[j..<j+6]),kind=points[face[0]].tint.w
                guard face[0]==face[3],face[2]==face[4],face.allSatisfy({points[$0].tint.w==kind}) else{throw CityTowerPackError.invalidGeometry}
                if kind>4 {guard zip(face,expectedUV).allSatisfy({points[$0.0].uv==$0.1})else{throw CityTowerPackError.invalidGeometry}}
                counts[String(kind),default:0]+=1
            }
            guard counts==t.modeQuadCounts,counts.keys.compactMap({Int($0)}).sorted()==t.materialModes else{throw CityTowerPackError.invalidGeometry}
            // Verify, do not synthesize, the literal first source body box
            // against its independent physical collider (no +0.21 wall SAT
            // expansion). Preserve authored roof/storefront beyond body.
            let l=Float(c.x-c.w*0.5),r=Float(c.x+c.w*0.5),a=Float(c.z-c.d*0.5),b=Float(c.z+c.d*0.5),y=Float(c.y),top=Float(c.top)
            let corners=[SIMD3(l,y,a),SIMD3(l,y,b),SIMD3(r,y,b),SIMD3(r,y,a),SIMD3(l,top,a),SIMD3(l,top,b),SIMD3(r,top,b),SIMD3(r,top,a)]
            let order=[0,1,5,0,5,4, 1,2,6,1,6,5, 2,3,7,2,7,6, 3,0,4,3,4,7, 4,5,6,4,6,7, 0,1,2,0,2,3]
            for j in order.indices{let p=points[indicesLocal[j]];guard p.position==corners[order[j]],Array([p.tint.x,p.tint.y,p.tint.z,p.tint.w])==t.bodyTint else{throw CityTowerPackError.invalidGeometry}}
            guard t.bodyBounds==bounds(SIMD3(l,y,a),SIMD3(r,top,b)),hi.y>top else{throw CityTowerPackError.invalidGeometry}
            records[t.serial]=t;vo+=t.vertexCount*vertexStride;io+=t.indexCount*indexStride
        }
        guard vo==vertices.count,io==indices.count else{throw CityTowerPackError.invalidGeometry}
        return .init(manifest:m,sourceVertexShader:vertexShader,sourceFragmentShader:fragmentShader,vertices:vertices,indices:indices,records:records,archive:archive)
    }
    private static func vertex(_ data:Data,_ offset:Int)->CityTowerVertex {
        data.withUnsafeBytes { (r:UnsafeRawBufferPointer) in
            func f(_ k:Int)->Float{Float(bitPattern:UInt32(littleEndian:r.loadUnaligned(fromByteOffset:offset+k,as:UInt32.self)))}
            return .init(position:SIMD3(f(0),f(4),f(8)),tint:SIMD4(r[offset+12],r[offset+13],r[offset+14],r[offset+15]),uv:SIMD2(f(16),f(20)))
        }
    }
    private static func index(_ data:Data,_ offset:Int)->UInt16 {
        data.withUnsafeBytes{UInt16(littleEndian:$0.loadUnaligned(fromByteOffset:offset,as:UInt16.self))}
    }
    private static func ordinalBytes(_ xs:[Int])->Data {
        var result=Data();result.reserveCapacity(xs.count*4)
        for x in xs{var w=UInt32(x).littleEndian;withUnsafeBytes(of:&w){result.append(contentsOf:$0)}}
        return result
    }
    private static func minimum(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->SIMD3<Float>{SIMD3(min(a.x,b.x),min(a.y,b.y),min(a.z,b.z))}
    private static func maximum(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->SIMD3<Float>{SIMD3(max(a.x,b.x),max(a.y,b.y),max(a.z,b.z))}
    private static func bounds(_ a:SIMD3<Float>,_ b:SIMD3<Float>)->CityTowerManifest.Bounds {
        .init(min:[Double(a.x),Double(a.y),Double(a.z)],max:[Double(b.x),Double(b.y),Double(b.z)])
    }
}
