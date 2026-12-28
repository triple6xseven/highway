import Foundation
import simd

// One read-only presentation of the actual committed ZXC Sport grounded
// state. No contact solving, replay interpolation, extrapolation or timer.
// Local model coordinates are metres, forward -Z; yaw/pitch/roll radians.
struct GroundedSceneFrame {
    let phase: GroundedRideFramePhase
    let committedTick: Int
    let time, station, lateral, speed: Double // s, m, m, m/s
    let worldYaw: Float
    let position: SIMD3<Float> // actual ground contact origin in route world
    let camera: NativeRendererMath.Camera
    let chassisModel, sprungModel: simd_float4x4
    let shadowAxes: SIMD4<Float>
    let braking: Float // actual committed filtered pedal [0,1], not raw touch
    var frozen: Bool { phase != .driving }
}

enum GroundedSceneProjectionError: Error, Equatable {
    case incompatibleOwnerOrAsset, invalidCommittedPose, invalidDrawable
}

/// The renderer must use the SAME frame lease/owner as the controller and
/// invoke this pull on that synchronous owner thread after its admitted
/// frame callback. Binding does not give the renderer a command method.
/// The weak reference forbids retaining abandoned sessions. No snapshot from
/// an old queued render callback can be passed in or retagged here.
final class GroundedSceneProjection {
    static let vehicleID = 31
    // Pinned ZxcMobile.materials.json structural parts: one sprung body draw
    // plus one contiguous four-wheel draw using the existing immutable mesh.
    static let bodyIndices = 0..<45_948
    static let wheelIndices = 45_948..<56_796
    private weak var owner: GroundedRideFrameAdapter?
    private let coverage: CanyonLiveCoverage

    init(owner: GroundedRideFrameAdapter, sceneAsset: SliceAsset) throws {
        let snapshot = owner.snapshot
        guard owner.vehicleID == Self.vehicleID, snapshot.ride.ground.handling == "sport",
              snapshot.phase != .inactive, sceneAsset.vehicle.id == Self.vehicleID,
              sceneAsset.sourceRevision == CanyonLiveCoverage.sourceRevision,
              CanyonPassRoute.sourceRevision == CanyonLiveCoverage.sourceRevision,
              GroundedPassConfiguration.sourceRevision == CanyonLiveCoverage.sourceRevision,
              CanyonSceneryData.sourceRevision == CanyonLiveCoverage.sourceRevision,
              CanyonSceneryData.manifestSHA == CanyonLiveCoverage.sceneryManifestSHA else {
            throw GroundedSceneProjectionError.incompatibleOwnerOrAsset
        }
        self.owner = owner
        // NativeRenderer must already have validated/bound this exact scene
        // asset. Do not reload geometry, start a replay or mutate route.
        coverage = try CanyonLiveCoverage(route:sceneAsset.route)
    }

    // Call once for the admitted drawable; the entire render pass consumes
    // this same value. Paused/interrupted/terminal yield the last committed
    // pose unchanged. Caller may present once then stop drawing; no repeat
    // frame advances or synthetic restart even after a long timestamp gap.
    // New ride owner requires a new projection; explicit owner reset is the
    // only way the same projection can sample a fresh grid.
    func sample(drawableWidth: Int, drawableHeight: Int) throws -> GroundedSceneFrame? {
        guard let owner else { return nil }
        let state = owner.snapshot
        guard state.phase != .inactive else { return nil }
        guard drawableWidth>0, drawableHeight>0, drawableWidth<=16_384, drawableHeight<=16_384 else {
            throw GroundedSceneProjectionError.invalidDrawable
        }
        let aspect=Float(drawableWidth)/Float(drawableHeight)
        // The coverage contract was validated at 2.4 max aperture, preserve
        // actual admitted dimensions without resizing or narrowing the lens.
        guard (0.4...2.4).contains(aspect) else { throw GroundedSceneProjectionError.invalidDrawable }
        let p = state.pose, q = state.ride.ground, history = state.ride.history
        let roll = q.suspension.roll, pitch = q.suspension.pitch, travel = q.suspension.deflection, brake = q.assists.brake
        // Read only identity/commit witness and the three authentic optical
        // cues absent from the standalone pose. Nothing can write the owner.
        guard q.vehicleID == Self.vehicleID, q.handling == "sport",
              q.tick == history.ticks, history.time == p.t, p.s == q.motion.s, p.lateral == q.motion.x,
              roll == p.relativeRoll, pitch == p.relativePitch,
              q.suspension.airPitch == 0, q.suspension.tumbleRoll == 0, q.suspension.tumblePitch == 0,
              p.x.isFinite, p.y.isFinite, p.z.isFinite, p.yaw.isFinite, p.roadHeading.isFinite, p.roadGrade.isFinite,
              p.speed.isFinite, p.t.isFinite, p.s.isFinite, p.lateral.isFinite, roll.isFinite, pitch.isFinite,
              travel.isFinite, brake.isFinite,
              (0...1).contains(brake), (-0.131...0.081).contains(travel), p.t>=0, p.speed>=0,
              abs(p.lateral)<=CanyonPassRoute.halfWidth,
              abs(p.x)<100_000, abs(p.y)<100_000, abs(p.z)<100_000 else {
            throw GroundedSceneProjectionError.invalidCommittedPose
        }
        try CanyonLiveCoverage.validateStation(p.s)
        let position = SIMD3<Float>(Float(p.x),Float(p.y),Float(p.z)), yaw=Float(p.yaw)
        // Existing native road-aligned root and chase convention. Use exact
        // committed analytical road heading/grade, not the sampled replay
        // attitude approximation. Spring roll/pitch must not shake camera or
        // lift/tilt wheels and contact shadow with the sprung shell.
        let ground = NativeRendererMath.vehicleAxes(yaw:yaw,
            road:.init(heading:Float(p.roadHeading),grade:Float(p.roadGrade),bank:0))
        let camera=NativeRendererMath.chase(position:position,vehicle:ground,aspect:aspect)
        try coverage.validate(station:p.s,camera:camera)
        let chassis=NativeRendererMath.model(position:position,axes:ground)
        let model=Self.sprung(chassis:chassis,pitch:Float(pitch),roll:Float(roll),travel:Float(travel))
        return GroundedSceneFrame(phase:state.phase,committedTick:q.tick,time:p.t,station:p.s,lateral:p.lateral,
            speed:p.speed,worldYaw:yaw,position:position,camera:camera,chassisModel:chassis,sprungModel:model,
            shadowAxes:SIMD4(cos(yaw),sin(yaw),sin(yaw),-cos(yaw)),braking:Float(brake))
    }

    // Source cars.js suspension Group: y=.347+deflection, child mesh y=-.347,
    // tilt Euler XYZ = Rx(pitch) * Rz(roll) (zero Y). The exported neutral
    // body/optical mesh already cancelled the .347 offsets. Reintroduce the
    // pivot, NOT a global rotation of the wheels or camera. No visual-only
    // browser shock animation, wheel rack/spin, tyre flex, flight or tumbles.
    static func sprung(chassis: simd_float4x4, pitch: Float, roll: Float, travel: Float) -> simd_float4x4 {
        let cp=cos(pitch), sp=sin(pitch), cr=cos(roll), sr=sin(roll)
        let right=SIMD3(cr,cp*sr,sp*sr)
        let up=SIMD3(-sr,cp*cr,sp*cr)
        let back=SIMD3<Float>(0,-sp,cp)
        let t=SIMD3<Float>(0,0.347+travel,0)-up*0.347
        let local=simd_float4x4(columns:(NativeRendererMath.vector4(right),NativeRendererMath.vector4(up),
                                              NativeRendererMath.vector4(back),NativeRendererMath.vector4(t,1)))
        return chassis*local
    }
}
