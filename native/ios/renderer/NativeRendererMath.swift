import Foundation
import simd

// Shared by the road pose, the camera and the shader uniforms. Source units
// are metres, radians, +X right, +Y up, -Z forward; Metal clip z is [0,1].
enum NativeRendererMath {
    struct RoadAttitude {
        let heading: Float
        let grade: Float
        let bank: Float
    }

    struct Axes {
        let right: SIMD3<Float>
        let up: SIMD3<Float>
        let forward: SIMD3<Float>
    }

    struct Camera {
        let viewProjection: simd_float4x4
        let eye: SIMD3<Float>
        let axes: Axes
        let halfTan: SIMD2<Float>
    }

    static func unit(_ v: SIMD3<Float>, fallback: SIMD3<Float>) -> SIMD3<Float> {
        let squared = simd_length_squared(v)
        return squared.isFinite && squared > 1e-12 ? v / sqrt(squared) : fallback
    }

    static func vector4(_ v: SIMD3<Float>, _ w: Float = 0) -> SIMD4<Float> {
        SIMD4(v.x, v.y, v.z, w)
    }

    // Presentation orientation only. The recorded position and yaw remain
    // authoritative; road slope supplies an approximately aligned chassis.
    static func vehicleAxes(yaw: Float, road: RoadAttitude) -> Axes {
        let delta = yaw - road.heading
        let longitudinal = road.grade * cos(delta) + tan(road.bank) * sin(delta)
        let transverse = tan(road.bank) * cos(delta) - road.grade * sin(delta)
        let horizontalRight = SIMD3<Float>(cos(yaw), 0, sin(yaw))
        let forward = unit(SIMD3(sin(yaw), longitudinal, -cos(yaw)),
                           fallback: SIMD3(0, 0, -1))
        let bankedRight = SIMD3(horizontalRight.x, transverse, horizontalRight.z)
        let right = unit(bankedRight - simd_dot(bankedRight, forward) * forward,
                         fallback: horizontalRight)
        let up = unit(simd_cross(right, forward), fallback: SIMD3(0, 1, 0))
        return Axes(right: right, up: up, forward: forward)
    }

    static func model(position: SIMD3<Float>, axes: Axes) -> simd_float4x4 {
        simd_float4x4(columns: (vector4(axes.right), vector4(axes.up),
                                vector4(-axes.forward), vector4(position, 1)))
    }

    static func view(eye: SIMD3<Float>, axes: Axes) -> simd_float4x4 {
        let r = axes.right, u = axes.up, back = -axes.forward
        return simd_float4x4(columns: (
            SIMD4(r.x, u.x, back.x, 0), SIMD4(r.y, u.y, back.y, 0),
            SIMD4(r.z, u.z, back.z, 0),
            SIMD4(-simd_dot(r, eye), -simd_dot(u, eye), -simd_dot(back, eye), 1)
        ))
    }

    static func projection(halfTan: SIMD2<Float>, near: Float, far: Float) -> simd_float4x4 {
        let z = far / (near - far)
        return simd_float4x4(columns: (
            SIMD4(1 / halfTan.x, 0, 0, 0), SIMD4(0, 1 / halfTan.y, 0, 0),
            SIMD4(0, 0, z, -1), SIMD4(0, 0, near * z, 0)
        ))
    }

    static func chase(position: SIMD3<Float>, vehicle: Axes, aspect: Float) -> Camera {
        let vertical = SIMD3<Float>(0, 1, 0)
        let eye = position - vehicle.forward * 7.8 + vertical * 2.85
        let aim = position + vehicle.forward * 6 + vertical * 0.80
        let forward = unit(aim - eye, fallback: vehicle.forward)
        let right = unit(simd_cross(forward, vertical), fallback: vehicle.right)
        let up = unit(simd_cross(right, forward), fallback: vertical)
        let axes = Axes(right: right, up: up, forward: forward)
        let halfFov = Float(34.0 * Double.pi / 180.0)
        let halfTan = SIMD2(aspect * tan(halfFov), tan(halfFov))
        let clip = projection(halfTan: halfTan, near: 0.10, far: 720)
        return Camera(viewProjection: clip * view(eye: eye, axes: axes),
                      eye: eye, axes: axes, halfTan: halfTan)
    }
}

// A deterministic monotonic presentation clock; native screen/app suspension
// does not become recorded drive time. Keep this independent of Metal.
struct NativeReplayClock {
    private var cursor: Double = 0
    private var epoch: Double = 0
    private(set) var active = false
    private(set) var finished = false
    var shouldRender: Bool { active && !finished }

    func seconds(at time: Double, duration: Double) -> Double {
        shouldRender ? min(duration, cursor + max(0, time-epoch)) : cursor
    }

    @discardableResult
    mutating func setActive(_ next: Bool, now: Double, duration: Double) -> Bool {
        guard next != active else { return false }
        if active { cursor = seconds(at: now, duration: duration) }
        epoch = now
        active = next
        return true
    }

    mutating func reset(now: Double) {
        cursor = 0; epoch = now; finished = false
    }

    mutating func finish(duration: Double) {
        cursor = duration; finished = true
    }
}
