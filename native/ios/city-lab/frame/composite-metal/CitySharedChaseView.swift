import Foundation

#if HIGHWAY_CITY_CHASE_VIEW
/// Opaque current camera capability from one actual stage-owned camera,
/// pose owner and immutable visual replay. No separate projection, clock,
/// world lease, material resource or arbitrary caller view.
struct CitySharedChaseView {
    let id:UUID
    let eye:SIMD3<Float>
    let metalClip:[SIMD4<Float>]
    let width,height:Int
    let cameraFrame:CityChaseFrame
    let plan:CityVisualReplayPlan
    fileprivate let owner:UUID
    fileprivate init(id:UUID,eye:SIMD3<Float>,metalClip:[SIMD4<Float>],width:Int,height:Int,cameraFrame:CityChaseFrame,plan:CityVisualReplayPlan,owner:UUID) {
        self.id=id;self.eye=eye;self.metalClip=metalClip;self.width=width;self.height=height;self.cameraFrame=cameraFrame;self.plan=plan;self.owner=owner
    }
}

/// The enclosing actual stage pairs its own three owners and must keep its
/// own epoch active across both draws. Existing camera/replay contracts do
/// not expose their private cache identities; never pair foreign stage
/// owners merely because their numeric poses match.
@MainActor final class CitySharedChaseViewOwner {
    private let camera:CityChaseCamera,vehicle:CityVehiclePoseBinding,replay:CityVisualReplay
    private let owner=UUID()
    private var current:CitySharedChaseView?
    init(camera:CityChaseCamera,vehicle:CityVehiclePoseBinding,replay:CityVisualReplay) {
        self.camera=camera;self.vehicle=vehicle;self.replay=replay
    }
    private func joined(_ requested:CityChaseFrame,_ plan:CityVisualReplayPlan,width:Int,height:Int)throws->CityChaseFrame? {
        // Sequential nonescaping checks: camera.withAccepted itself uses
        // the vehicle gate, so do not nest the vehicle within camera read.
        guard let frame=try camera.withAccepted(requested,{$0}),
              (try vehicle.withAccepted(frame.pose,{_ in true}))==true,
              frame.width==width,frame.height==height,frame.tileIDs==plan.tileIDs,
              plan.pose.tick==UInt64(exactly:frame.pose.snapshot.ticks) else{return nil}
        let b=frame.pose.snapshot.pose.body
        guard plan.pose.x==b.x,plan.pose.y==b.altitude,plan.pose.z==b.z,plan.pose.heading==b.azimuth,
              replay.withAcceptedDraws(plan,{_,_,_ in true})==true else{return nil}
        return frame
    }
    func admit(frame:CityChaseFrame,plan:CityVisualReplayPlan,width:Int,height:Int)throws->CitySharedChaseView? {
        guard let accepted=try joined(frame,plan,width:width,height:height)else{return nil}
        let e=accepted.view.eye,eye=SIMD3(Float(e.x),Float(e.y),Float(e.z)),clip=accepted.view.metalClip
        guard [eye.x,eye.y,eye.z].allSatisfy({$0.isFinite && abs($0)<=1_000_000}),clip.count==4,
              clip.allSatisfy({[$0.x,$0.y,$0.z,$0.w].allSatisfy{$0.isFinite && abs($0)<=10_000_000}})else{throw CityCompositeError.invalidView}
        let view=CitySharedChaseView(id:UUID(),eye:eye,metalClip:clip,width:width,height:height,cameraFrame:accepted,plan:plan,owner:owner)
        current=view;return view
    }
    var generation:CityVisualGeneration {replay.generation}
    /// A captured token is never a later draw permission. Recheck actual
    /// pose/camera/replay/window before each use, inside the stage epoch.
    func withAccepted<T>(_ view:CitySharedChaseView,vehicle expectedVehicle:CityVehiclePoseBinding?=nil,replay expectedReplay:CityVisualReplay?=nil,
                         width:Int,height:Int,_ body:(CitySharedChaseView)throws->T)throws->T? {
        guard view.owner==owner,let current,current.id==view.id,current.width==width,current.height==height,
              expectedVehicle.map({$0 === vehicle}) ?? true,expectedReplay.map({$0 === replay}) ?? true,
              try joined(current.cameraFrame,current.plan,width:width,height:height) != nil else{return nil}
        return try body(current)
    }
    /// Stage epoch invalidation also retires same-tick pause/resume views.
    func invalidate(){current=nil}
    func withAcceptedDraws<T>(_ view:CitySharedChaseView,width:Int,height:Int,_ body:(CitySharedChaseView,CityReplayDraws,NativePalmPack,CityTerrainPack)throws->T)throws->T? {
        guard let accepted=try withAccepted(view,width:width,height:height,{$0})else{return nil}
        return try replay.withAcceptedDraws(accepted.plan){draws,palm,ground in try body(accepted,draws,palm,ground)}
    }
}
#endif
