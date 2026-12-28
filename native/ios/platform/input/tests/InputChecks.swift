import Foundation

// Host parity fixture, not an app-module entry point.
@main
enum InputChecks {
    struct Failure: Error, CustomStringConvertible {
        let description: String
        init(_ text: String) { description = text }
    }
    struct Oracle: Decodable {
        let schemaVersion: Int
        let sourceRevision: String
        let scenarios: [Scenario]
        let layouts: [Layout]
    }
    struct Scenario: Decodable {
        let label, handling: String
        let steps: [Event]
    }
    struct Event: Decodable {
        let kind: String
        let id: Int?
        let control, over: NativeArrowControl?
        let point: NativeInputPoint?
        let primary, park, success, invalidated: Bool?
        let terminal: NativeTouchTerminal?
        let command: NativeArrowCommand?
        let expected: Snapshot
    }
    struct Snapshot: Decodable {
        let phase: NativeArrowPhase
        let gasLocked, manual, arming: Bool
        let liveCount: Int
        let progress: Double
    }
    struct Layout: Decodable {
        let width, height, buttonWidth, buttonHeight: Double
        let safe: NativeTouchSafeRect
        let control: NativeArrowControl
        let center: NativeInputPoint
    }
    static func require(_ yes: @autoclosure () -> Bool, _ why: String) throws {
        if !yes() { throw Failure(why) }
    }
    static func same(_ a: Double, _ b: Double) -> Bool { a.isFinite && b.isFinite && abs(a - b) <= 1e-12 }
    static func compare(_ got: NativeArrowCommand, _ expected: NativeArrowCommand, _ at: String) throws {
        try require(same(got.steer,expected.steer) && same(got.throttle,expected.throttle) &&
                    same(got.brake,expected.brake) && same(got.handbrake,expected.handbrake) &&
                    got.nitro == expected.nitro, "\(at): native \(got), JS \(expected)")
    }

    static func main() throws {
        try require(CommandLine.arguments.count == 2, "usage: input-checks oracle.json")
        let path = URL(fileURLWithPath: CommandLine.arguments[1])
        let byteCount = try path.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0
        try require(byteCount > 0 && byteCount <= 2_000_000, "oracle byte bound")
        let oracle = try JSONDecoder().decode(Oracle.self, from: Data(contentsOf: path))
        try require(oracle.schemaVersion == 1 && oracle.sourceRevision == LandscapeArrowData.sourceRevision &&
                    oracle.scenarios.count == 27 && oracle.layouts.count == 12, "oracle revision/coverage")
        var events = 0, samples = 0, visited = Set<String>()
        for scenario in oracle.scenarios {
            let key = scenario.handling + "/" + scenario.label
            try require(visited.insert(key).inserted, "duplicate scenario")
            var driver = LandscapeArrowInput()
            driver.beginRide()
            // The future UIKit adapter holds one receipt per actual touch.
            // Keeping cleared receipts here verifies late-event rejection.
            var receipts: [Int: NativeTouchReceipt] = [:]
            for (i,e) in scenario.steps.enumerated() {
                let at = "\(key)#\(i):\(e.kind)"
                switch e.kind {
                case "begin":
                    guard let id = e.id, let control = e.control, let point = e.point else { throw Failure(at) }
                    receipts[id] = driver.begin(control, at: point, startsNewSequence: e.primary ?? false)
                case "move":
                    if let id = e.id, let receipt = receipts[id], let point = e.point {
                        driver.move(receipt, to: point, over: e.over)
                    }
                case "end":
                    if let id = e.id, let terminal = e.terminal, let receipt = receipts.removeValue(forKey: id) {
                        driver.end(receipt, terminal: terminal, at: e.point)
                    }
                case "newPrimary": driver.newPrimarySequence()
                case "allEnded":
                    guard let terminal = e.terminal else { throw Failure(at) }
                    driver.allTouchesEnded(terminal: terminal); receipts.removeAll()
                case "sample":
                    guard let expected = e.command else { throw Failure(at) }
                    try compare(driver.sample(), expected, at)
                    samples += 1
                case "pause": driver.pause(parkHeldGas: e.park ?? false)
                case "resume": try require(driver.resume(), at)
                case "retry":
                    guard let success = e.success else { throw Failure(at) }
                    try require(driver.retryPaused(resetSucceeded: success) == success, at)
                case "restart": driver.restart()
                case "recover": driver.recover()
                case "blur": driver.focusLost()
                case "background": driver.backgrounded()
                case "resize": driver.layoutChanged(coordinatesInvalidated: e.invalidated ?? false)
                case "leave": driver.leaveRide()
                case "ride": driver.beginRide()
                default: throw Failure("Unknown event " + at)
                }
                let s = e.expected
                try require(driver.phase == s.phase && driver.gasLocked == s.gasLocked &&
                            driver.liveCount == s.liveCount && driver.manualDriveActive == s.manual &&
                            driver.gasLockArming == s.arming && same(driver.gasLockProgress,s.progress),
                            "\(at): state differs from JS fixture: \(s)")
                events += 1
            }
        }
        try require(events == 735 && samples == 264, "event coverage changed")
        for l in oracle.layouts {
            guard let c = LandscapeArrowLayout.preferredCenter(l.control,width:l.width,height:l.height,
                    buttonWidth:l.buttonWidth,buttonHeight:l.buttonHeight,safe:l.safe) else { throw Failure("missing anchor") }
            try require(same(c.x,l.center.x) && same(c.y,l.center.y), "layout source centre mismatch")
        }
        try negativeChecks()
        print("Native Arrows parity: \(visited.count) scenarios, \(events) events, \(samples) commands, \(oracle.layouts.count) safe centre checks")
    }

    static func negativeChecks() throws {
        let p = NativeInputPoint(x:100,y:100)
        let bad = NativeInputPoint(x:.nan,y:100)
        var r = LandscapeArrowInput()
        try require(r.begin(.gas,at:p) == nil && r.sample() == .neutral, "inactive touch")
        r.beginRide()
        try require(r.begin(.gas,at:bad) == nil, "invalid position")
        var tokens:[NativeTouchReceipt] = []
        for _ in 0..<LandscapeArrowInput.contactLimit {
            guard let token = r.begin(.gas,at:p) else { throw Failure("premature capacity") }
            tokens.append(token)
        }
        try require(r.begin(.right,at:p) == nil && r.liveCount == LandscapeArrowInput.contactLimit, "bounded contacts")
        try require(r.sample().throttle == 1, "held pressure")
        let old = tokens[0]
        let new = r.begin(.brake,at:p,startsNewSequence:true)!
        r.move(old,to:NativeInputPoint(x:100,y:70),over:.nitro)
        r.end(old,terminal:.ended,at:p)
        try require(r.sample() == NativeArrowCommand(steer:0,throttle:0,brake:1,handbrake:0,nitro:false),"stale receipt")
        r.end(new,terminal:.cancelled)
        r.end(new,terminal:.ended,at:p)
        try require(r.sample() == .neutral,"duplicate cancelled receipt")

        // Invalid movement cannot transfer a valid control. A malformed
        // terminal must still retire that control, without a buffered tap.
        let gas = r.begin(.gas,at:p)!
        r.move(gas,to:bad,over:.brake)
        try require(r.holding(.gas) && !r.holding(.brake), "bad move mutated")
        r.end(gas,terminal:.ended,at:bad)
        try require(r.sample() == .neutral,"bad terminal generated tap")

        // A Gas Lock swipe is never inferred from ordinary pedals, stale
        // capture or incomplete terminal coordinates.
        let pedal = r.begin(.gas,at:p)!
        r.move(pedal,to:NativeInputPoint(x:100,y:180))
        r.end(pedal,terminal:.ended,at:NativeInputPoint(x:100,y:180))
        try require(!r.gasLocked && r.sample().throttle == 1,"ordinary tap or swipe falsely latches")
        try require(r.sample() == .neutral, "ordinary tap remains")
        let lost = r.begin(.gasLock,at:p)!
        r.move(lost,to:NativeInputPoint(x:100,y:160))
        r.newPrimarySequence()
        r.end(lost,terminal:.ended,at:NativeInputPoint(x:100,y:160))
        try require(!r.gasLocked && !r.gasLockArming, "stale Gas Lock")
        let incomplete = r.begin(.gasLock,at:p)!
        r.move(incomplete,to:NativeInputPoint(x:100,y:160))
        r.allTouchesEnded(terminal:.ended)
        try require(!r.gasLocked, "unknown final point latched Gas Lock")

        let latch = r.begin(.gasLock,at:p)!
        r.end(latch,terminal:.ended,at:NativeInputPoint(x:100,y:142))
        try require(r.gasLocked && r.sample().throttle == 1,"exact lock threshold")
        let g = r.begin(.gas,at:p)!
        r.pause(parkHeldGas:true)
        try require(r.parkedGasCount == 1 && r.sample() == .neutral, "parked contact driving")
        r.backgrounded() // background while already paused revokes parked Gas
        try require(r.parkedGasCount == 0 && r.sample() == .neutral && r.gasLocked,"parked background state")
        try require(r.retryPaused(resetSucceeded:true), "retry after interruption")
        try require(r.sample() == .neutral && !r.gasLocked,"retry revived expired contact or latch")
        r.end(g,terminal:.ended,at:p)
        try require(r.sample() == .neutral,"old release after retry")
        r.leaveRide()
        try require(!r.resume() && !r.retryPaused(resetSucceeded:true) && r.sample() == .neutral,"old scene revived")

        let safe = NativeTouchSafeRect(left:0,top:0,right:896,bottom:414)
        try require(LandscapeArrowLayout.preferredCenter(.gasLock,width:896,height:414,
                    buttonWidth:80,buttonHeight:44,safe:safe) == nil,"invented lock position")
        try require(LandscapeArrowLayout.preferredCenter(.gas,width:568,height:320,
                    buttonWidth:70,buttonHeight:70,safe:NativeTouchSafeRect(left:0,top:0,right:568,bottom:320)) == nil,
                    "invented compact layout")
        try require(LandscapeArrowLayout.preferredCenter(.left,width:896,height:414,
                    buttonWidth:40,buttonHeight:70,safe:safe) == nil,"sub-44pt target accepted")
        try require(LandscapeArrowLayout.preferredCenter(.left,width:896,height:414,
                    buttonWidth:200,buttonHeight:70,safe:NativeTouchSafeRect(left:0,top:0,right:100,bottom:414)) == nil,
                    "impossible target fitted")
    }
}
