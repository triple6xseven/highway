import Foundation

/// CPU-only packet for the existing Street Metal owner. The enclosing
/// accepted Stage transaction supplies the camera and current snapshot.
/// Geometry is authenticated against the exact shared mesh, never copied.
struct CityStreetSharedPacket {
    static let opaqueChunk=42,pointChunk=128
    let plan:X44StreetPlan
    let uniforms:CityStreetDrawUniforms
    init(plan:X44StreetPlan,uniforms:CityStreetDrawUniforms,mesh:CityStreetMeshPack)throws {
        guard uniforms.eco,uniforms.reach==305.76,uniforms.words.count==17,
              plan.batches.count<=CityStreetMeshPack.originalKinds.count,
              plan.glowIDs.count<=CityX44StreetPlacements.glowCount,
              plan.glowWords.count==2*plan.glowIDs.count else{throw X44StreetError.scope}
        var previous = -1
        var sites=Set<Int>()
        for b in plan.batches {
            guard let kind=CityStreetMeshPack.originalKinds.firstIndex(of:b.model.kind),kind>previous,
                  b.model == (try mesh.model(assetID:b.model.assetID)),
                  !b.ids.isEmpty,b.ids.count<=b.model.capacity,b.words.count==b.ids.count*6,
                  b.ids.allSatisfy({(0..<11310).contains($0) && sites.insert($0).inserted}),
                  b.words.allSatisfy(Self.finite) else{throw X44StreetError.missingGeometry}
            previous=kind
        }
        var last = -1
        for id in plan.glowIDs {
            guard id>last,id<11310 else{throw X44StreetError.duplicate}
            last=id
        }
        guard plan.glowWords.allSatisfy(Self.finite) else{throw X44StreetError.scope}
        self.plan=plan;self.uniforms=uniforms
    }
    private static func finite(_ q:SIMD4<Float>)->Bool {
        q.x.isFinite && q.y.isFinite && q.z.isFinite && q.w.isFinite
    }
    static func chunk(_ offset:Int,count:Int,limit:Int)->Range<Int> {
        precondition(offset>=0 && offset<count && count<=CityX44StreetPlacements.count && (limit==opaqueChunk || limit==pointChunk))
        return offset..<min(count,offset+limit)
    }
    var opaqueDraws:Int {plan.opaqueDraws}
    var pointDraws:Int {(plan.glowIDs.count+Self.pointChunk-1)/Self.pointChunk}
}
