import Foundation
@main @MainActor enum CameraBoundChecks {
    enum Failure:Error {case unexpected}
    static func main()throws {
        let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true),cr=root.appendingPathComponent("CityComposedVisualAssetsV1"),composed=try CityComposedVisualResources.load(root:cr)
        let world=try CityAdvancedChaseWorld.load(terrain:composed.terrain,obstacleBytes:Data(contentsOf:root.appendingPathComponent("CityAdvancedChaseObstacles.json")))
        let base=try CityBuildingsVisualPack.load(root:root.appendingPathComponent("CityPopulationAssetsV1/Buildings")),facades=try CityHeliosFacadeSupplement.loadProductAsterion(base:base,bundleRoot:root)
        // Actual current camera kernel at the existing clear Orbital spawn,
        // with real source terrain/obstacles and no invented scene geometry.
        let view=try CityAdvancedChaseMath.project(world:world,x:0,z:127,bearing:0,base:0,grade:0,dt:0,reset:true,priorBoom:nil,width:986,height:455,reach:305.76,tick:0)
        let distance=hypot(view.terrainInput.x-view.terrainInput.eye[0],view.terrainInput.z-view.terrainInput.eye[2])
        try preconditionOrThrow(distance>6.14 && distance<=NativeRideChaseProfile.cityMaximumQualifiedRay+1e-8)
        let mode=CommandLine.arguments[2]
        if mode=="before"{
            do{_=try CityHeliosFacadeHostPlan(pack:facades,input:view.terrainInput,clip:view.view.glClip,asterion:true);throw Failure.unexpected}catch CityHeliosFacadeError.view{}
            print("ACTUAL_COMMON_CHASE_BASELINE_FACADE_REFUSED distance=\(distance) oldBound=6.14")
        }else{
            guard mode=="after" else{throw Failure.unexpected}
            let plan=try CityHeliosFacadeHostPlan(pack:facades,input:view.terrainInput,clip:view.view.glClip,asterion:true);try preconditionOrThrow(!plan.rows.isEmpty)
            // Same valid FOV/clip geometry, out-of-range eye exactly follows
            // our independent over-limit camera construction; not admitted.
            let eye=SIMD3<Double>(0,view.view.eye.y,127+7.54)
            let input=CityTerrainVisualInput(x:0,z:127,eye:[eye.x,eye.y,eye.z],planes:view.view.planes,reach:305.76,width:986,height:455,tick:0)
            do{_=try CityHeliosFacadeHostPlan(pack:facades,input:input,clip:view.view.glClip,asterion:true);throw Failure.unexpected}catch CityHeliosFacadeError.view{}
            print("ACTUAL_COMMON_CHASE_FACADE_BOUND_PASS distance=\(distance) rows=\(plan.rows.count) beyond7.53Refused=true")
        }
    }
    static func preconditionOrThrow(_ ok:Bool)throws{if !ok{throw Failure.unexpected}}
}
