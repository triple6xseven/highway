@main
struct PlaybackGateTests {
    static func main() {
        var g = PlaybackGate()
        precondition(!g.canDraw)
        g.prepared = true
        g.sceneActive = true
        g.processActive = true
        precondition(!g.canDraw) // off-screen
        g.visible = true
        precondition(g.canDraw)
        g.processActive = false
        precondition(!g.canDraw) // process resigns before SwiftUI updates
        g.sceneActive = false
        g.processActive = true
        precondition(!g.canDraw) // stale scene after process resume
        g.sceneActive = true
        precondition(g.canDraw)
        g.wantsPlayback = false
        g.sceneActive = false
        g.sceneActive = true
        precondition(!g.canDraw) // backgrounding never cancels manual pause
        g.wantsPlayback = true
        precondition(g.canDraw)
        g.visible = false
        precondition(!g.canDraw)
        g.visible = true
        g.prepared = false
        precondition(!g.canDraw) // no scene or recoverable renderer failure
        g.prepared = true
        g.close()
        precondition(!g.canDraw)
        g.sceneActive = true
        g.visible = true
        precondition(!g.canDraw) // late resume after teardown
        print("Native platform playback lifecycle: passed")
    }
}
