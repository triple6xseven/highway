import Foundation

/// Numeric candidate only; the actual Stage remains the sole camera and frame
/// authority. Preserve the stock pose, eye, target, depth and viewport. A
/// changed capture projection must produce a matching new frustum, not reuse
/// the narrow selection. The private lens initializer binds strength/extent.
enum CityWideCaptureProjection {
    static func make(stock:CityAdvancedChaseProjection, lens:NativeWideLensPlan)throws->CityAdvancedChaseProjection {
        let aspect=Double(lens.width)/Double(lens.height),base=aspect<1 ? 64.0:53.0
        guard (128...4096).contains(lens.width),(128...4096).contains(lens.height),
              stock.aspect==aspect,stock.fov==base,lens.baseFOV==base,
              stock.near==0.23,stock.far==915,stock.view.count==4,
              stock.projection.count==4,stock.clip.count==4,stock.planes.count==6 else{throw CityChaseError.invalidView}
        // Recreate with the actual original Three projection routine in the
        // overlay. Reject even same-size foreign matrices or stale planes.
        let original=try CityAdvancedChaseProjection.captureCandidate(eye:stock.eye,target:stock.target,fov:base,aspect:aspect)
        guard original.view==stock.view,original.projection==stock.projection,original.clip==stock.clip,
              original.planes==stock.planes else{throw CityChaseError.invalidView}
        return try CityAdvancedChaseProjection.captureCandidate(eye:stock.eye,target:stock.target,fov:lens.captureFOV,aspect:aspect)
    }
    struct Candidate {
        let view:CityAdvancedChaseProjection
        let terrain:CityTerrainVisualInput
    }
    static func prepare(stock:CityAdvancedChaseMath.Result,lens:NativeWideLensPlan)throws->Candidate {
        let view=try make(stock:stock.view,lens:lens)
        let input=stock.terrainInput
        guard input.planes==stock.view.planes else{throw CityChaseError.invalidView}
        return .init(view:view,terrain:try terrain(stock:input,view:view,lens:lens))
    }
    private static func terrain(stock:CityTerrainVisualInput,view:CityAdvancedChaseProjection,lens:NativeWideLensPlan)throws->CityTerrainVisualInput {
        guard stock.width==lens.width,stock.height==lens.height,
              stock.eye==[view.eye.x,view.eye.y,view.eye.z],view.fov==lens.captureFOV,
              view.aspect==Double(stock.width)/Double(stock.height) else{throw CityChaseError.invalidView}
        let result=CityTerrainVisualInput(x:stock.x,z:stock.z,eye:stock.eye,planes:view.planes,reach:stock.reach,width:stock.width,height:stock.height,tick:stock.tick)
        try CityTerrainVisualContext.validate(result)
        return result
    }
}
