import Foundation
#if canImport(CryptoKit)
import CryptoKit
#endif

enum NativeHeliosPoolError: Error, Equatable { case incompatible(String), integrity, invalidPlacement }

/// One verified authored presentation placement. The original shallow pool
/// and mast/lamp collision IDs are explicitly external to this geometry;
/// nothing here queries or constructs a collider or owns world streaming.
struct NativeHeliosPoolPlacement {
    static let sourceRevision = "9c9b6057e748332cb172de3b7a96a4158debb9c6"
    static let sourceTree = "b6ee798ba74c022ec92094864d083bbe56fb7cd1"
    static let primarySourceSHA = "079ae41c778d148edabbb573a4c3092631a914e1045c6bc71a54729700c9b276"
    static let manifestSHA = "55310075bf383dc2602a854c05ba0a5080682df21d87402138a055d2f844d8a7"
    static let assetID = "city.structure.helios-pool-west"
    static let placementID = "city.placement.helios-pool-west"
    static let collisionReference = "city.helios-pools.pool-west"
    static let sourceIndexSHA = "1f931eff901a3e7d8b5aae48a50145fc5381fadb931b6831e6af7096f7c17e51"
    static let sourceOrdinalSHA = "75d7ac1d8742284cbdeebe6d556f86935f6d541e2733359e47fe97febf0eeeac"
    static let sourceIndexStart=1248, sourceIndexEnd=2112, vertexCount=276, indexCount=864

    struct CollisionReference: Decodable, Equatable {
        let reference:String
        let poolIndex:Int
        let postSerials:[Int]
    }
    struct Glow: Decodable, Equatable {
        let position:[Double]
        let tint:[UInt8]
        let extent:Double
    }
    struct DeferredEffects: Decodable, Equatable {
        let glows:[Glow]
        let groundBrushes:[[Double]]
    }
    struct SourceGeometry: Decodable {
        let indexStart,indexEnd:Int
        let indexSHA256:String
        let sourceVertexOrdinals:[UInt32]
        let ordinalSHA256:String
        let vertexCount,indexCount:Int
        let materialModes:[UInt8]
    }
    private struct Manifest: Decodable {
        let schemaVersion:Int
        let sourceRevision,sourceTree,primarySourceSHA256,assetID,id:String
        let tileID:Int
        let tileOrigin,tileCenter:[Double]
        let worldSize:Double
        let poolIndex:Int
        let canonicalRoot:[Double]
        let canonicalPositionsAreWorldSpace:Bool
        let collision:CollisionReference
        let sourceGeometry:SourceGeometry
        let deferredEffects:DeferredEffects
    }
    private let manifest:Manifest
    private init(manifest:Manifest){self.manifest=manifest}
    var id:String {manifest.id}
    var tileID:Int {manifest.tileID}
    var canonicalRoot:SIMD3<Float> {SIMD3(Float(manifest.canonicalRoot[0]),Float(manifest.canonicalRoot[1]),Float(manifest.canonicalRoot[2]))}
    var collision:CollisionReference {manifest.collision}
    var sourceGeometry:SourceGeometry {manifest.sourceGeometry}
    var deferredEffects:DeferredEffects {manifest.deferredEffects}

    // Positions are already authored in canonical City coordinates. Apply
    // only the original makeBlocks nearest tile image translation; do not
    // add the pool root again or replace world coordinates with local UV.
    func translation(playerX:Double,playerZ:Double)throws->SIMD3<Float> {
        guard playerX.isFinite,playerZ.isFinite,abs(playerX)<=1_000_000_000,abs(playerZ)<=1_000_000_000 else{throw NativeHeliosPoolError.invalidPlacement}
        func nearest(_ p:Double,_ c:Double)->Float {
            let q=(p-c)/manifest.worldSize
            // JavaScript Math.round ties toward +infinity, unlike the
            // default Swift rounding for negative halves.
            return Float(floor(q+0.5)*manifest.worldSize)
        }
        return SIMD3(nearest(playerX,manifest.tileCenter[0]),0,nearest(playerZ,manifest.tileCenter[1]))
    }

    #if canImport(CryptoKit)
    static func verify(_ data:Data)throws->Self {
        try verify(data,hash:{ SHA256.hash(data:$0).map{String(format:"%02x",$0)}.joined() })
    }
    #endif
    #if HIGHWAY_HELIOS_POOL_HOST_ONLY
    static func verifyForHost(_ data:Data,hash:(Data)throws->String)throws->Self {try verify(data,hash:hash)}
    static func decodeForHost(_ data:Data,hash:(Data)throws->String)throws->Self {try decode(data,hash:hash)}
    #endif
    private static func verify(_ data:Data,hash:(Data)throws->String)throws->Self {
        guard data.count>0,data.count<=32*1024,try hash(data)==manifestSHA else{throw NativeHeliosPoolError.integrity}
        return try decode(data,hash:hash)
    }
    private static func decode(_ data:Data,hash:(Data)throws->String)throws->Self {
        guard data.count>0,data.count<=32*1024 else{throw NativeHeliosPoolError.invalidPlacement}
        let m=try JSONDecoder().decode(Manifest.self,from:data),g=m.sourceGeometry,c=m.collision
        guard m.schemaVersion==1,m.sourceRevision==sourceRevision,m.sourceTree==sourceTree,m.primarySourceSHA256==primarySourceSHA,
              m.assetID==assetID,m.id==placementID,m.tileID==170,m.tileOrigin==[-120,0],m.tileCenter==[-60,60],m.worldSize==2160,
              m.poolIndex==0,m.canonicalRoot==[-52,0,76],m.canonicalPositionsAreWorldSpace,
              c.reference==collisionReference,c.poolIndex==0,c.postSerials==[1242,1243,1244,1245,1246],
              g.indexStart==sourceIndexStart,g.indexEnd==sourceIndexEnd,g.vertexCount==vertexCount,g.indexCount==indexCount,
              g.indexSHA256==sourceIndexSHA,g.ordinalSHA256==sourceOrdinalSHA,g.materialModes==[0,2,4,7],
              g.sourceVertexOrdinals.count==vertexCount,Set(g.sourceVertexOrdinals).count==vertexCount,g.sourceVertexOrdinals.allSatisfy({$0<65536}),
              try hash(heliosLittleEndianWords(g.sourceVertexOrdinals))==sourceOrdinalSHA else{throw NativeHeliosPoolError.invalidPlacement}
        let effects=m.deferredEffects
        guard effects.glows.count==5,effects.glows.allSatisfy({ glow in
            glow.position.count==3 && glow.position.allSatisfy{ $0.isFinite } && glow.tint.count==3 && glow.extent.isFinite && glow.extent>0 && glow.extent<=16
        }),effects.groundBrushes==[[-52,76,12,12,2,0.77]] else{throw NativeHeliosPoolError.incompatible("deferred effects")}
        return .init(manifest:m)
    }
}

// Setup-time source ordinal proof (little-endian UInt32). Not a GPU buffer
// or frame-time CPU transform.
func heliosLittleEndianWords(_ words:[UInt32])->Data {
    var data=Data();data.reserveCapacity(words.count*4)
    for value in words{var w=value.littleEndian;withUnsafeBytes(of:&w){data.append(contentsOf:$0)}}
    return data
}
