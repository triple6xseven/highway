#if canImport(Metal) && HIGHWAY_CITY_ADVANCED_ASHLEY_LOOK && HIGHWAY_CITY_ADVANCED_VIEW_X32_CANDIDATE
import Foundation
import Metal

/// Optional qualification-only extension of the existing Stage Metal owner.
/// No second command, pass, camera, clock or visibility authority.
@MainActor final class CityBuildingGlowFrameMetal {
    struct Assets {
        let pack:CityBuildingGlowPack,library:MTLLibrary
    }
    struct Prepared {
        fileprivate let owner:CityBuildingGlowFrameMetal,stamp:CityStageComposedStamp,command:MTLCommandBuffer
        fileprivate let points:CityBuildingGlowMetal.Prepared
        let order:[CityBuildingGlowLayer],count:Int
    }
    private let selector:CityBuildingGlowSelector,metal:CityBuildingGlowMetal,center:SIMD3<Double>,device:MTLDevice
    init(device:MTLDevice,assets:Assets)throws{
        self.device=device
        center=try CityBuildingGlowOrder.center(assets.pack)
        selector=CityBuildingGlowSelector(pack:assets.pack)
        metal=try CityBuildingGlowMetal(device:device,library:assets.library,pack:assets.pack)
    }
    func prepare(accepted:CityAdvancedViewAdmission.Candidate,legacy:CityX33TransparentOrder,current:@MainActor ()->Bool,command:MTLCommandBuffer)throws->Prepared {
        let frame=accepted.materialFrameForPlayer.camera,input=accepted.frame.terrain.input,stamp=accepted.stamp
        // At this boundary only original stock optics are qualified. No
        // promise about arbitrary body kits or an expanded physical world.
        guard current(),command.commandQueue.device===device,command.status == .notEnqueued,
              stamp.viewID==frame.id,stamp.snapshot==frame.pose.pose.snapshot,
              accepted.look.prepared.descriptor.vehicleID==31,accepted.look.prepared.descriptor.equipped == .stock,
              frame.width==input.width,frame.height==input.height,input.eye==[frame.view.eye.x,frame.view.eye.y,frame.view.eye.z]
        else{throw CityBuildingGlowError.identity}
        let m=frame.pose.pose.sprung
        let model=[SIMD4(m.right.x,m.right.y,m.right.z,0),SIMD4(m.up.x,m.up.y,m.up.z,0),SIMD4(m.back.x,m.back.y,m.back.z,0),SIMD4(m.position.x,m.position.y,m.position.z,1)]
        let order=try CityBuildingGlowOrder.project(clip:frame.view.glClip,model:model,building:center)
        try CityBuildingGlowOrder.validate(order,legacy:legacy)
        let flat:([SIMD4<Double>])->[Double]={$0.flatMap{[$0.x,$0.y,$0.z,$0.w]}}
        let u=try CityBuildingGlowUniforms(eye:frame.view.eye,reach:input.reach,view:flat(frame.view.view),glProjection:flat(frame.view.glProjection),resolution:.init(input.width,input.height))
        let s=try selector.select(eye:frame.view.eye,reach:input.reach)
        let p=try metal.prepare(selection:s,uniforms:u)
        guard current(),command.status == .notEnqueued else{throw CityBuildingGlowError.identity}
        return .init(owner:self,stamp:stamp,command:command,points:p,order:order,count:s.ids.count)
    }
    func validate(_ p:Prepared,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,command:MTLCommandBuffer)throws{
        guard p.owner===self,p.stamp==accepted.stamp,p.command===command,command.status == .notEnqueued,current()
        else{throw CityBuildingGlowError.identity}
    }
    func encode(_ p:Prepared,on encoder:MTLRenderCommandEncoder,accepted:CityAdvancedViewAdmission.Candidate,current:@MainActor ()->Bool,command:MTLCommandBuffer)throws->Int{
        try validate(p,accepted:accepted,current:current,command:command)
        return try metal.encode(p.points,on:encoder)
    }
}
#endif
