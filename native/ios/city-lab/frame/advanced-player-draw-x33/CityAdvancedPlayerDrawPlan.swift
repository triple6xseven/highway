import Foundation

#if HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK
/// Only the actual current X32 material owner can join a player plan.
/// It already validates the same physical advanced pose, Chase frame and
/// actual effective Ashley stock look. This is source-only preparation;
/// no mesh loading, GPU state, simulation or display sample.
@MainActor struct CityAdvancedPlayerDrawPlan {
    let draw:CityVehicleDrawPlan
    let materialID,cameraID,poseID:UUID
    let physicalOwner:ObjectIdentifier
    let displaySeconds:Double
    fileprivate let source:CityAdvancedClearMaterialFrame
    private weak var materialOwner:CityAdvancedClearMaterialOwner?
    private init(draw:CityVehicleDrawPlan,source:CityAdvancedClearMaterialFrame,owner:CityAdvancedClearMaterialOwner){
        self.draw=draw;self.source=source;materialOwner=owner
        materialID=source.id;cameraID=source.camera.id;poseID=source.camera.pose.id
        physicalOwner=source.camera.pose.physicalOwner;displaySeconds=source.camera.displaySeconds
    }
    static func prepare(materialOwner:CityAdvancedClearMaterialOwner,
                        frame:CityAdvancedClearMaterialFrame)throws->Self? {
        // Do not invoke the outer Stage supplier while the material/pose/
        // appearance owner holds its own synchronous read guard.
        try materialOwner.withAccepted(frame){actual in
            let camera=actual.camera,pose=camera.pose
            guard actual.id==frame.id,camera.id==frame.camera.id,
                  materialOwner.acceptsLook(actual.look),
                  actual.look.prepared.descriptor.vehicleID==CityVehicleDrawResource.stock.vehicleID,
                  actual.look.prepared.descriptor.equipped == .stock,
                  pose.displaySeconds==camera.displaySeconds,
                  pose.pose.snapshot.recoveryWarp != nil,pose.pose.snapshot.trafficHistory != nil,
                  pose.pose.snapshot.ticks==camera.terrainInput.tick,
                  camera.terrainInput.width==camera.width,camera.terrainInput.height==camera.height,
                  actual.sky.eye==SIMD3(Float(camera.view.eye.x),Float(camera.view.eye.y),Float(camera.view.eye.z))
            else{throw CityVehicleDrawError.invalidView}
            let draw=try CityVehicleDrawPlan.makeAdvancedStock(actual)
            guard draw.view.chaseViewID==camera.id,draw.resource == .stock,draw.resource.bufferBytes==1_415_328,
                  draw.uniformBytes==1_056,draw.snapshot==pose.pose.snapshot else{throw CityVehicleDrawError.invalidResource}
            return .init(draw:draw,source:actual,owner:materialOwner)
        }
    }
    func matches(materialOwner owner:CityAdvancedClearMaterialOwner)->Bool {
        guard materialOwner===owner else{return false}
        let result=try? owner.withAccepted(source){current in
            current.id==materialID && current.camera.id==cameraID && current.camera.pose.id==poseID &&
            current.camera.pose.physicalOwner==physicalOwner && current.camera.pose.pose.snapshot==draw.snapshot &&
            current.camera.displaySeconds==displaySeconds && owner.acceptsLook(current.look)
        }
        return result==true
    }
    var opaqueRanges:[Range<Int>] {draw.opaque.map(\.indices)}
    var opticalRange:Range<Int> {draw.optical.indices}
}
#endif
