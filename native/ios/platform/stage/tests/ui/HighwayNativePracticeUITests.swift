import XCTest
import CoreGraphics
import Foundation

/// Black-box touch acceptance for the explicitly feature-flagged iOS target.
/// Never imported by the application target; no private app API or test launch
/// argument can activate driving or modify its physics/clock/input.
final class HighwayNativePracticeUITests: XCTestCase {
    private let app = XCUIApplication()
    private static let controlIDs = ["left", "right", "gas", "brake", "handbrake", "nitro", "gasLock"]
    private static let recorded = "Offline · recorded playback"
    private static let paused = "Offline · practice paused"
    private static let driving = "Offline · practice driving"
    private static let grid = Telemetry(deciseconds: 0, kmh: 0)

    private struct Telemetry: Equatable, CustomStringConvertible {
        let deciseconds, kmh: Int
        var description: String { "\(deciseconds) ds, \(kmh) km/h" }

        // The real HUD has one decimal place and integer absolute km/h.
        // Missing/malformed labels cannot silently become a zero sample.
        init(deciseconds: Int, kmh: Int) {
            self.deciseconds = deciseconds; self.kmh = kmh
        }
        init?(_ label: String) {
            let fields = label.components(separatedBy: "·")
            guard fields.count == 2 else { return nil }
            let time = fields[0].trimmingCharacters(in: .whitespacesAndNewlines).components(separatedBy: ":")
            let speed = fields[1].trimmingCharacters(in: .whitespacesAndNewlines)
            guard time.count == 2, speed.hasSuffix(" km/h"),
                  let m = Int(time[0]), (0...1440).contains(m),
                  let kmh = Int(speed.dropLast(5)), (0...3600).contains(kmh) else { return nil }
            let seconds = time[1].components(separatedBy: ".")
            guard seconds.count == 2, seconds[0].count == 2, seconds[1].count == 1,
                  let s = Int(seconds[0]), (0...59).contains(s),
                  let d = Int(seconds[1]), (0...9).contains(d) else { return nil }
            self.deciseconds = m * 600 + s * 10 + d; self.kmh = kmh
        }
    }

    private struct GateFailure: Error, CustomStringConvertible {
        let description: String
    }

    override func setUpWithError() throws {
        continueAfterFailure = false
        // Supported landscape app orientation, not a simulator-side touch
        // override or a way of forcing the practice controller to be active.
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
    }

    override func tearDownWithError() throws {
        app.terminate()
    }

    private func item(_ identifier: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: identifier).firstMatch
    }
    private func drive(_ name: String) -> XCUIElement { item("native.drive.\(name)") }
    private var mode: XCUIElement { item("native.mode") }
    private var telemetry: XCUIElement { item("native.telemetry") }
    private var play: XCUIElement { item("native.playPause") }
    private var restart: XCUIElement { item("native.restart") }
    private var selector: XCUIElement { item("native.modeSelector") }
    private var vehicle: XCUIElement { item("native.vehicle") }
    private var route: XCUIElement { item("native.route") }
    private var error: XCUIElement { item("native.error") }

    private func label(_ element: XCUIElement) -> String {
        element.exists ? element.label : "<missing>"
    }
    private func context(_ why: String) -> String {
        let controls = Self.controlIDs.map { id in
            let element = drive(id)
            return "\(id)=\(element.exists ? (element.isEnabled ? "enabled" : "disabled") : "missing")"
        }.joined(separator: ", ")
        return "\(why)\nmode=\(label(mode)); telemetry=\(label(telemetry)); vehicle=\(label(vehicle)); route=\(label(route))\n" +
            "selector=\(label(selector)); play=\(label(play)); restart=\(label(restart)); error=\(label(error))\n\(controls)"
    }
    private func fail(_ why: String, file: StaticString = #filePath, line: UInt = #line) throws -> Never {
        let details = context(why)
        let attachment = XCTAttachment(string: app.debugDescription)
        attachment.name = "Native practice AX tree · failure"
        attachment.lifetime = .keepAlways
        add(attachment)
        XCTFail(details, file: file, line: line)
        throw GateFailure(description: details)
    }
    private func require(_ condition: @autoclosure () -> Bool, _ why: String,
                         file: StaticString = #filePath, line: UInt = #line) throws {
        if !condition() { try fail(why, file: file, line: line) }
    }
    private func waitFor(_ why: String, timeout: TimeInterval = 10,
                         file: StaticString = #filePath, line: UInt = #line,
                         condition: @escaping () -> Bool) throws {
        // Only a finite UI observation wait. No changing test settings to
        // skip animations/idle checks, nor retrying failed actuation.
        if condition() { return }
        let predicate = NSPredicate { _, _ in condition() }
        let result = XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: predicate, object: nil)], timeout: timeout)
        guard result == .completed else { try fail("\(why) (\(result))", file: file, line: line) }
    }
    private func readTelemetry() throws -> Telemetry {
        guard let point = Telemetry(label(telemetry)) else { try fail("Expected a real numeric HUD sample, not a missing/loading result") }
        return point
    }
    private func hasReadyAction(_ element: XCUIElement, _ expectedLabel: String) -> Bool {
        element.exists && element.label == expectedLabel && element.isEnabled && element.isHittable
    }
    private func requireNoError(_ why: String) throws {
        try require(!error.exists, "Unexpected unavailable/error HUD: \(why)")
    }
    private func requireRoute(_ practice: Bool) throws {
        try require(label(route) == "Midnight Touge", "Wrong bundled practice/recorded route")
        try require(label(vehicle) == (practice ? "ZXC mobile · Sport" : "ZXC mobile"), "Wrong vehicle or Sport admission")
        try requireNoError("route identification")
    }
    private func noDriveControls() throws {
        for id in Self.controlIDs {
            try require(!drive(id).exists, "Recorded mode exposed stale practice control \(id)")
        }
    }

    // Actual view is a UIView with button traits and accessibilityActivate
    // returns false. Use real physical XCUICoordinate presses at its visible
    // center; never call an app-owned action, reducer or synthetic AX activate.
    // Capture certified frames while not driving to avoid excessive AX work
    // between physical throttle, steering and Pause dispatch.
    private func coordinate(at center: CGPoint, in viewport: CGRect) -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: center.x - viewport.minX, dy: center.y - viewport.minY))
    }
    private struct PracticeTouches {
        let gas, steer, pause: XCUICoordinate
    }
    private func practiceTargets() throws -> PracticeTouches {
        let viewport = app.frame
        try require(viewport.width > viewport.height && viewport.height > 0, "The test must run in actual landscape")
        var boxes: [String: CGRect] = [:]
        for id in Self.controlIDs {
            let element = drive(id), count = app.descendants(matching: .any).matching(identifier: "native.drive.\(id)").count
            try require(count == 1 && element.exists && !element.isEnabled,
                        "Expected one visible, disabled control on paused grid: \(id)")
            let frame = element.frame
            try require(!frame.isNull && frame.width >= 44 && frame.height >= 44 && viewport.contains(frame),
                        "Invalid or clipped touch target \(id): \(frame)")
            boxes[id] = frame
        }
        // These are independently observed AX target rectangles, not values
        // from the production layout calculator. Do not cover primary HUD.
        for element in [play, restart, selector, telemetry, route, vehicle, mode] {
            try require(element.exists, "HUD element missing during target certification")
            let frame = element.frame
            for (id, box) in boxes {
                try require(!box.intersects(frame), "Drive \(id) covers observed HUD \(element.identifier)")
            }
        }
        for i in Self.controlIDs.indices {
            for j in Self.controlIDs.indices where j > i {
                let a = Self.controlIDs[i], b = Self.controlIDs[j]
                try require(!boxes[a]!.intersects(boxes[b]!), "Drive targets overlap: \(a) / \(b)")
            }
        }
        func point(_ id: String) -> XCUICoordinate {
            let box = boxes[id]!
            return coordinate(at: CGPoint(x: box.midX, y: box.midY), in: viewport)
        }
        let pauseBox = play.frame
        return PracticeTouches(gas: point("gas"), steer: point("right"),
                               pause: coordinate(at: CGPoint(x: pauseBox.midX, y: pauseBox.midY), in: viewport))
    }

    private func readyRecorded() throws {
        try waitFor("Expected the real recorded stage, not a fallback or unavailable screen") {
            self.label(self.mode) == Self.recorded &&
            self.hasReadyAction(self.selector, "Select ZXC Sport offline practice") &&
            (Telemetry(self.label(self.telemetry))?.deciseconds ?? 0) > 0
        }
        try requireRoute(false)
        try noDriveControls()
    }
    private func readyPausedGrid() throws -> PracticeTouches {
        try waitFor("Practice did not certify layout and explicit Resume (no fallback accepted)") {
            self.label(self.mode) == Self.paused &&
            self.hasReadyAction(self.play, "Resume offline practice") &&
            self.hasReadyAction(self.restart, "Restart selected mode") &&
            self.hasReadyAction(self.selector, "Select recorded preview") &&
            self.drive("gas").exists && Telemetry(self.label(self.telemetry)) == Self.grid
        }
        try requireRoute(true)
        let positions = try practiceTargets()
        try require(label(drive("gasLock")) == "Gas Lock" && (drive("gasLock").value as? String) == "Off", "Gas Lock retained from another run")
        try require(tryGrid(), "Paused grid must not start by itself")
        return positions
    }
    private func tryGrid() -> Bool { Telemetry(label(telemetry)) == Self.grid }
    private func requireFrozen(_ point: Telemetry, inMode expectedMode: String, why: String) throws {
        // Two separate observations spanning multiple 4 Hz HUD updates.
        // Waiting here is the assertion, not an arbitrary setup sleep.
        for _ in 0..<2 {
            Thread.sleep(forTimeInterval: 0.6)
            try require(label(mode) == expectedMode, "\(why): mode changed without user selection")
            let actual = try readTelemetry()
            try require(actual == point, "\(why): telemetry changed \(point) → \(actual)")
        }
    }
    private func recordEvidence(_ points: [(String, Telemetry)]) {
        let text = points.map { "\($0.0): \($0.1)" }.joined(separator: "\n")
        let log = XCTAttachment(string: text)
        log.name = "Native practice real HUD samples"
        log.lifetime = .keepAlways
        add(log)
    }

    func testRestrictedPracticeUsesRealTouchAndExplicitModeTransitions() throws {
        try readyRecorded()
        let beforeSelection = try readTelemetry()
        selector.tap()
        let touches = try readyPausedGrid()
        try requireFrozen(Self.grid, inMode: Self.paused, why: "Fresh practice before Resume")
        play.tap()
        try waitFor("Explicit practice Resume did not enable real steering and accelerator", timeout: 5) {
            self.label(self.mode) == Self.driving &&
            self.hasReadyAction(self.play, "Pause offline practice") &&
            self.drive("gas").isEnabled && self.drive("gas").isHittable &&
            self.drive("right").isEnabled && self.drive("right").isHittable
        }
        // Steering without gas must NOT launch this starting grid. A hidden
        // recorded timeline or auto-throttle would fail this negative gate.
        touches.steer.press(forDuration: 0.18)
        try requireFrozen(Self.grid, inMode: Self.driving, why: "Resumed grid with no throttle")

        // Pinned current ZXC Sport source at 120 Hz: .6 s full gas is ~30
        // km/h; a one-tick tap coasting for 5 s is under 3 km/h. Require
        // material speed/time within a short launch window, not precise
        // wall-clock parity or hardware FPS from XCTest scheduling.
        touches.gas.press(forDuration: 0.6)
        try waitFor("Held real accelerator produced no meaningful committed drive sample", timeout: 4) {
            guard self.label(self.mode) == Self.driving, let t = Telemetry(self.label(self.telemetry)) else { return false }
            return (2...80).contains(t.deciseconds) && t.kmh >= 10
        }
        let afterGas = try readTelemetry()
        try require((2...80).contains(afterGas.deciseconds) && afterGas.kmh >= 10, "Short grounded accelerator witness missing")
        // Exercise the real right-arrow while moving, with a short hold
        // to stay inside the grounded route. The HUD has no yaw or lateral
        // channel: this asserts input dispatch and continued committed
        // time/speed, not a fabricated numeric steering-angle witness.
        touches.steer.press(forDuration: 0.28)
        try waitFor("Moving steer did not leave the live session advancing", timeout: 2) {
            guard self.label(self.mode) == Self.driving, let t = Telemetry(self.label(self.telemetry)) else { return false }
            return t.deciseconds > afterGas.deciseconds && t.kmh > 0
        }
        let afterSteer = try readTelemetry()
        touches.pause.tap()
        try waitFor("Explicit Pause did not freeze the live session", timeout: 5) {
            self.label(self.mode) == Self.paused && self.hasReadyAction(self.play, "Resume offline practice")
        }
        let frozen = try readTelemetry()
        try require(frozen.deciseconds >= afterSteer.deciseconds && frozen.kmh > 0, "Pause reverted or replaced live committed telemetry")
        try requireFrozen(frozen, inMode: Self.paused, why: "User-paused driving")
        try require(!drive("gas").isEnabled && !drive("right").isEnabled, "Momentary driving controls stayed enabled while paused")
        try requireRoute(true)
        recordEvidence([("recorded before selection", beforeSelection), ("practice fresh and neutral", Self.grid),
                        ("held accelerator", afterGas), ("moving steering", afterSteer), ("frozen HUD", frozen)])

        // Deliberate Restart returns to a new paused grid, never silently
        // resumes or resurrects old physical touches or the replay timeline.
        restart.tap()
        _ = try readyPausedGrid()
        try requireFrozen(Self.grid, inMode: Self.paused, why: "Explicit Restart")

        // Recorded is selected only by the user's button. Old drive
        // controls must disappear; another Practice entry is fresh and paused.
        selector.tap()
        try readyRecorded()
        selector.tap()
        _ = try readyPausedGrid()
        try requireFrozen(Self.grid, inMode: Self.paused, why: "Second explicit practice entry")
        try requireNoError("round-trip mode teardown")
    }

    // Independent local diagnostic UX witness. No synthetic diagnostic
    // payload, network upload, share recipient or weakening of drive gate.
    func testNativeDiagnosticsStartsStopsAndExports() throws {
        try readyRecorded()
        selector.tap()
        _=try readyPausedGrid()
        let logs=app.buttons.matching(identifier:"native.diagnostics").firstMatch
        try waitFor("Logs must be reachable on the actual paused landscape HUD") {
            self.hasReadyAction(logs,"Diagnostics and logs") && logs.frame.width>=44 && logs.frame.height>=44
        }
        for id in Self.controlIDs {
            try require(!logs.frame.intersects(drive(id).frame),"Logs overlaps actual driving target \(id)")
        }
        func selectLogAction(_ title:String) throws {
            try waitFor("Logs menu button must remain reachable") {
                self.hasReadyAction(logs,"Diagnostics and logs")
            }
            logs.tap()
            let action=app.buttons[title].firstMatch
            try require(action.waitForExistence(timeout:5) && action.isHittable,"Actual local diagnostics action unavailable: \(title)")
            action.tap()
            try waitFor("Diagnostics action sheet must dismiss: \(title)",timeout:5) { !action.exists }
        }
        var priorDigest:String?
        for ordinal in 1...2 {
            // Real separate captures (not two cached action flags). The
            // second archive retains the previous AND current stopped log.
            try selectLogAction("Start diagnostics")
            try waitFor("Start changed the actual accessible recording state") {
                (logs.value as? String) == "Recording local diagnostics"
            }
            try selectLogAction("Stop diagnostics")
            try waitFor("Stop changed the actual accessible recording state") {
                (logs.value as? String) == "Diagnostics off"
            }
            try require(label(mode)==Self.paused && tryGrid() && !drive("gas").isEnabled,
                        "Local diagnostics cannot resume or drive paused practice")
            try selectLogAction("Export local logs")
            var observedDigest:String?,observedMarker:String?
            try waitFor("Actual atomic Documents JSON export and typed readback receipt \(ordinal)",timeout:20) {
                guard self.hasReadyAction(logs,"Diagnostics and logs"),let value=logs.value as? String else{return false}
                let f=value.components(separatedBy:" · ")
                guard f.count==6,f[0]=="Verified local export \(ordinal)",f[1]=="Highway-Native-Logs.json",
                      let reports=Int(f[2].replacingOccurrences(of:" reports",with:"")),
                      (1...2).contains(reports),ordinal==1 || reports==2,
                      let stopped=Int(f[3].replacingOccurrences(of:" stopped",with:"")),stopped>=ordinal,stopped<=reports,
                      let size=Int(f[4].replacingOccurrences(of:" bytes",with:"")),size>0,size<=257*1024,
                      f[5].hasPrefix("SHA-256 ") else{return false}
                let hash=String(f[5].dropFirst(8))
                guard hash.utf8.count==64,hash.utf8.allSatisfy({(48...57).contains($0)||(97...102).contains($0)}),
                      hash != priorDigest else{return false}
                observedDigest=hash
                observedMarker="NATIVE_DIAGNOSTIC_UI_RECEIPT ordinal=\(ordinal) reports=\(reports) stopped=\(stopped) bytes=\(size) sha256=\(hash)"
                return true
            }
            guard let observedDigest,let observedMarker else{try fail("No actual reopened archive SHA-256 receipt")}
            priorDigest=observedDigest
            // Synthetic Simulator only: aggregate verified receipt, never
            // raw reports or user data. Independent container check compares
            // the actual file's SHA-256 to these real app/test witnesses.
            print(observedMarker)
            let attachment=XCTAttachment(string:observedMarker)
            attachment.name="Native Documents export receipt \(ordinal)"
            attachment.lifetime = .keepAlways;add(attachment)
            // The same ordinary Logs menu shows the user where to find
            // the verified JSON and the independently incremented receipt.
            logs.tap()
            let marker="Last verified export \(ordinal): Highway-Native-Logs.json"
            let detail=app.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS %@ OR value CONTAINS %@",marker,marker)).firstMatch
            try require(detail.waitForExistence(timeout:5),"User-visible receipt must describe the actual verified Documents file")
            let done=app.buttons["Done"].firstMatch
            try require(done.waitForExistence(timeout:5) && done.isHittable,"Actual visible in-app diagnostics Done action")
            done.tap()
            try waitFor("Done dismisses the actual diagnostics receipt menu",timeout:5) { !done.exists && !detail.exists }
            try waitFor("Return to frozen native HUD after viewing receipt") {
                self.hasReadyAction(logs,"Diagnostics and logs") && self.label(self.mode)==Self.paused
            }
            try require(tryGrid() && !drive("gas").isEnabled,
                        "Verified local export cannot resume or drive paused practice")
        }

    }
}
