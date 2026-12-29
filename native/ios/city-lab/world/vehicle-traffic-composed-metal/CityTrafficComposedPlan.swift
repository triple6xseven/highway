import Foundation

/// Current terrain material and GL-frustum identity are checked before
/// translating to Metal depth convention. The outer coordinator owns
/// material/eye/quality/attachment provenance; a copied uniform array
/// alone is not a source-frame permit.
enum CityTrafficComposedError:Error {case stale, incompatible, allocation}
@MainActor struct CityTrafficComposedPlan {
    let width,height:Int
    let frame:CityTrafficFullContextAuthority.Frame
    let uniforms:CityTrafficMaterialUniforms
    private let authority:CityTrafficFullContextAuthority
    private let run:CityTrafficFullContextAuthority.Run
    private let query:CityTrafficVisualQuery
    init(authority:CityTrafficFullContextAuthority,run:CityTrafficFullContextAuthority.Run,
         query:CityTrafficVisualQuery,frame:CityTrafficFullContextAuthority.Frame,
         glClipColumns:[SIMD4<Double>],material:CityStockTerrainUniforms,width:Int,height:Int,
         archive:CityTrafficMeshArchive)throws {
        guard authority.matchesCurrent(frame,run:run,query:query) else{throw CityTrafficComposedError.stale}
        guard (128...16384).contains(width),(128...16384).contains(height),material.vectors.count==16,
              material.vectors[13].x==Float(query.reach) else{throw CityTrafficComposedError.incompatible}
        let m=material.vectors
        let p=try CityTerrainContextClip.pack(glClipColumns,planes:query.planes.map{[$0.x,$0.y,$0.z,$0.c]})
        // Keep the original GL clip columns. The X30 pinned shader
        // converts clip Z after projection, exactly as the terrain lane.
        let u=try CityTrafficMaterialUniforms(clip:p,eyeReach:.init(m[0].x,m[0].y,m[0].z,m[13].x),
                    zenithStorm:.init(m[1].x,m[1].y,m[1].z,m[10].z),hazeAbyss:.init(m[2].x,m[2].y,m[2].z,m[12].w),accent:m[3],archive:archive)
        self.width=width;self.height=height;self.authority=authority;self.run=run;self.query=query;self.frame=frame;uniforms=u
    }
    func isCurrent()->Bool {authority.matchesCurrent(frame,run:run,query:query)}
}
