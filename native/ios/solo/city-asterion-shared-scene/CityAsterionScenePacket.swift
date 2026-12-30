import Foundation

/// A typed packet for the existing expanded physical Stage, not a second
/// mode or renderer admission. The Stage owns the one synchronous attempt.
struct CityAsterionScenePacket {
    let source:CityAsterionSourceFrame
    let material:CityStockTerrainUniforms
    let input:CityTerrainVisualInput
    let clip:[SIMD4<Float>]
    let terrain:CityTerrainContextDrawPlan
    let facadeRows:[CityHeliosFacadeHostPlan.Row]
    let street:CityStreetDrawUniforms
    let skyline:CitySkylineDrawPacket
    var omittedDynamicIndices:Int {facadeRows.reduce(0){$0+$1.omitted}}
    var expectedFacadeDraws:Int {facadeRows.reduce(0){$0+$1.runs.count}}
    init(source f:CityAsterionSourceFrame,mesh:CityTerrainVisualResource)throws {
        guard let pop=f.population else{throw CityHeliosRenderFailureX43.scope}
        let input=f.camera.terrainInput, view=f.camera.view
        let mat=try CityStockTerrainUniforms.asterionSceneCandidate(f)
        self.source=f;self.input=input;material=mat
        clip=try CityTerrainContextClip.pack(view.glClip,planes:input.planes)
        terrain=try CityTerrainContextDrawPlan(f.terrain,mesh:mesh)
        facadeRows=pop.facades.rows.sorted{a,b in
            if a.inner != b.inner{return a.inner}
            if a.clipZ != b.clipZ{return a.clipZ<b.clipZ}
            return a.mesh.id<b.mesh.id
        }
        street=try CityStreetDrawUniforms(glClipColumns:view.glClip,glViewColumns:view.view,
            glProjectionColumns:view.glProjection,material:mat,width:input.width,height:input.height,
            eye:.init(x:input.eye[0],y:input.eye[1],z:input.eye[2]),eco:true,sourceReach:input.reach)
        skyline=try CitySkylineDrawPacket.prepare(query:.init(eye:view.eye,planes:view.planes,reach:input.reach,horizon:660.04),
            view:view.view,projection:view.glProjection,clip:view.glClip,material:mat.vectors,width:input.width,height:input.height)
    }
}
