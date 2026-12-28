// The same decision controls display ticks and the sparse HUD timer.
// System lifecycle changes must never override an intentional user pause.
struct PlaybackGate {
    var sceneActive = false
    var processActive = false
    var visible = false
    var prepared = false
    var wantsPlayback = true
    private(set) var closed = false

    var canDraw: Bool {
        !closed && sceneActive && processActive && visible && prepared && wantsPlayback
    }

    mutating func close() {
        closed = true
    }
}
