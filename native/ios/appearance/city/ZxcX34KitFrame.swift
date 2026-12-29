import Foundation

/// One immutable finish from the owner-accepted snapshot. Both the actual
/// X34 opaque and optical encoders call this same boundary. A color change
/// touches only the existing 176-byte uniform; it neither changes the
/// pose/geometry nor creates an alternate PSO. Nil keeps the exact stock
/// helper and original material bytes (including a visual no-op edit).
@MainActor enum ZxcX34FinishBinding {
    static func override(_ accepted:ZxcAppearanceSelectionOwner.Snapshot,
                         stockPaint:SIMD4<Float>,stockRim:SIMD4<Float>)->NativeVehicleFinish.UniformColors? {
        let c=accepted.colors
        return c.paint==stockPaint && c.rim==stockRim ? nil : c
    }
}

#if HIGHWAY_CITY_ADVANCED_PLAYER_DRAW_X33 && HIGHWAY_CITY_CHASE_VIEW && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Metal
import simd

/// The acquisition boundary belongs INSIDE the real materialOwner.withAccepted
/// scope, not at a menu/global kit integer. Entire frame strongly retains the
/// exact sealed Snapshot. Stage's existing flight retains it through drain.
@MainActor struct ZxcX34KitFrame {
    let look:ZxcAppearanceSelectionOwner.Snapshot
    let materialID,viewID,poseID:UUID
    let wheels:ZxcCityOpaqueKit.Wheels
    let kit:ZxcAccessoryKitStore.Prepared
    var expectedOpaque:Int {ZxcCityOpaqueKit.expectedDraws(kit)}
    static func supports(_ look:ZxcAppearanceSelectionOwner.Snapshot)->Bool {
        // The X34 product ships this exact catalog, no host B/foreign catalog
        // substitution. Store initialization already verified the full payload.
        look.catalogSHA256=="ffb7e2f0ce846666646cec5eecec50fa1e44b368950b50899912c059e202be81" &&
        look.prepared.descriptor.vehicleID==31
    }
    init(accepted:CityAdvancedClearMaterialFrame,stock:CityVehicleDrawPlan)throws {
        let c=accepted.camera,pose=c.pose.pose
        look=accepted.look;kit=accepted.look.prepared
        guard Self.supports(look),stock.view.chaseViewID==c.id,stock.snapshot==pose.snapshot,
              stock.resource == .stock,stock.opaque.count==5,stock.opaque[0].model==pose.sprung
        else{throw CityVehicleDrawError.invalidResource}
        materialID=accepted.id;viewID=c.id;poseID=c.pose.id
        if let local=try ZxcBodyPresentation.widenedLocalWheels(stance:kit.wheelStanceMetres,rack:pose.rack,
                                                                  frontSpin:pose.frontSpin,rearSpin:pose.rearSpin) {
            func world(_ w:ZxcNativeWheelTransform)->simd_float4x4 {pose.chassis.then(.rack(w)).metalMatrix}
            wheels = .init(fl:world(local.frontLeft),fr:world(local.frontRight),rl:world(local.rearLeft),rr:world(local.rearRight))
        }else{
            wheels = .init(fl:stock.opaque[1].model.metalMatrix,fr:stock.opaque[2].model.metalMatrix,
                           rl:stock.opaque[3].model.metalMatrix,rr:stock.opaque[4].model.metalMatrix)
        }
    }
}
#endif
