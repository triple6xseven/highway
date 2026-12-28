import Foundation

/// Time-indexed presentation of exported world poses, not a physics solver.
/// Stateless lookup permits repeatable seeking and variable render cadence.
struct Playback {
    private let frames: [DriveFrame]
    var duration: Double { frames[frames.count - 1].t }

    init(asset: SliceAsset) {
        frames = asset.frames // immutable copy-on-write storage
    }

    func frame(at seconds: Double) -> DriveFrame {
        let first = frames[0], last = frames[frames.count - 1]
        if seconds.isNaN || seconds <= first.t { return first }
        if seconds >= last.t { return last }
        var lo = 0, hi = frames.count - 1
        while hi - lo > 1 {
            let mid = lo + (hi - lo) / 2
            let t = frames[mid].t
            if t == seconds { return frames[mid] }
            if t < seconds { lo = mid } else { hi = mid }
        }
        let a = frames[lo], b = frames[hi]
        let u = (seconds - a.t) / (b.t - a.t)
        func mix(_ left: Double, _ right: Double) -> Double { left + (right - left) * u }
        // Keep the visual heading continuous across the -pi/pi seam. Exact
        // sampled times above preserve the exported angle representation.
        let delta = b.yaw - a.yaw
        let shortest = atan2(sin(delta), cos(delta))
        return DriveFrame(t: seconds, s: mix(a.s, b.s), x: mix(a.x, b.x),
                          y: mix(a.y, b.y), z: mix(a.z, b.z),
                          yaw: a.yaw + shortest * u, speed: mix(a.speed, b.speed))
    }
}
