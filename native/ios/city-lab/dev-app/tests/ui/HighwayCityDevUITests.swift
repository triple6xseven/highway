import Foundation
import CoreGraphics
import XCTest

/// Black-box runtime gate. No launch args, accessibility activation, fake
/// Metal, fabricated dt/pose, or app-owned physics/input test entry point.
final class HighwayCityDevUITests: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "io.github.triple6xseven.highway.city-dev-lab")
    private var status: XCUIElement { app.descendants(matching: .any).matching(identifier: "city.dev.status").firstMatch }
    private var resume: XCUIElement { item("city.dev.run") }
    private var restart: XCUIElement { item("city.dev.restart") }
    private func item(_ id: String) -> XCUIElement { app.descendants(matching: .any).matching(identifier: id).firstMatch }
    private func drive(_ id: String) -> XCUIElement { item("native.drive.\(id)") }
    private func evidence() -> CityDevRuntimeEvidence? {
        guard status.exists, let raw = status.value as? String, let data = raw.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(CityDevRuntimeEvidence.self, from: data)
    }
    private struct Failure: Error {}
    private func fail(_ why: String) throws -> Never {
        let facts = status.exists ? String(describing: status.value) : "missing status"
        let info = XCTAttachment(string: why+"\n"+facts+"\n"+app.debugDescription)
        info.name = "City runtime failure"; info.lifetime = .keepAlways; add(info)
        XCTFail(why+"\n"+facts); throw Failure()
    }
    private func require(_ value: Bool, _ why: String) throws {
        if !value { try fail(why) }
    }
    private func waitFor(_ why: String, timeout: TimeInterval = 10,
                         where accepts: @escaping (CityDevRuntimeEvidence)->Bool) throws -> CityDevRuntimeEvidence {
        var result: CityDevRuntimeEvidence?
        let condition = NSPredicate { _, _ in
            guard let row = self.evidence(), accepts(row) else { return false }
            result = row; return true
        }
        let wait = XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: condition, object: nil)], timeout: timeout)
        guard wait == .completed, let result else { try fail(why+" (\(wait))") }
        return result
    }
    private func record(_ row: CityDevRuntimeEvidence, _ title: String) throws {
        let encoder = JSONEncoder(); encoder.outputFormatting = [.prettyPrinted,.sortedKeys]
        let payload = try encoder.encode(row)
        let a = XCTAttachment(data: payload, uniformTypeIdentifier: "public.json")
        a.name = title; a.lifetime = .keepAlways; add(a)
    }
    private func ready(_ why: String) throws -> CityDevRuntimeEvidence {
        let row = try waitFor(why+" actual prepared owner + matching layer/depth unavailable") {
            $0.phase == "paused" && $0.owner != nil && $0.width > $0.height && $0.height >= 128 && $0.issue == nil
        }
        try require(resume.isEnabled && resume.isHittable && resume.label == "Resume", "Actual paused Resume unavailable")
        return row
    }
    private func coordinate(_ element: XCUIElement) throws -> XCUICoordinate {
        let screen = app.frame, box = element.frame
        try require(screen.width > screen.height && element.exists && screen.contains(box) && box.width >= 44 && box.height >= 44,
                    "Missing/clipped physical target \(element.identifier) \(box)")
        return app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx:box.midX-screen.minX,dy:box.midY-screen.minY))
    }
    private func coldPrefix(from initial: CityDevRuntimeEvidence, label: String) throws -> CityDevRuntimeEvidence {
        // Strictly retain ordinal 0..2; no warm-frame search or averaging.
        resume.tap()
        let row = try waitFor(label+" missing actual terminal + positive CAMetalDrawable.presentedTime for ordinal 0,1,2 (unavailable Simulator is a FAILURE)", timeout: 10) {
            $0.run == initial.run + 1 && $0.coldPrefixShown
        }
        try require(row.phase == "running" && row.issue == nil, label+" unexpectedly stopped")
        let f = row.first
        try require(f[0].key.tick == initial.tick && f[0].pose == initial.pose, label+" first zero-elapsed pose differs from prepared pose")
        try require(initial.owner != nil && f.allSatisfy { $0.key.owner == initial.owner }, label+" wrong prepared renderer owner")
        try require(Set(f.map{$0.key.command}).count == 3 && Set(f.compactMap{$0.key.view}).count == 3 &&
                    Set(f.compactMap{$0.key.material}).count == 3 && Set(f.map{$0.key.stage}).count == 1,
                    label+" identity was reused/missing")
        try require(f[1].key.tick >= f[0].key.tick && f[2].key.tick >= f[1].key.tick &&
                    f[1].presentedTime! >= f[0].presentedTime! && f[2].presentedTime! >= f[1].presentedTime!,
                    label+" reordered ticks/presentations")
        try record(row,label)
        return row
    }
    private func compareMatchingColdTicks(_ a: CityDevRuntimeEvidence, _ b: CityDevRuntimeEvidence) throws {
        for left in a.first {
            for right in b.first where left.key.tick == right.key.tick {
                try require(left.pose == right.pose, "Independent neutral cold samples disagree at fixed tick \(left.key.tick)")
            }
        }
        // Later ordinals may occur at different real display elapsed times;
        // never retime the clock to fabricate matched ticks/camera matrices.
    }
    private func pause() throws -> CityDevRuntimeEvidence {
        try require(resume.label == "Pause" && resume.isHittable, "Actual Pause missing"); resume.tap()
        let row = try ready("Explicit Pause")
        try require(status.label.contains("Paused: user"), "Native pause reason was not the actual user action")
        return row
    }
    private func assertFresh(_ row: CityDevRuntimeEvidence) throws {
        try require(status.label.contains("Paused: initial"), "Native fresh pause reason is not initial")
        try require(row.tick == 0 && row.submissions == 0 && row.first.isEmpty && row.latestShownTick == nil &&
                    row.firstBoostTick == nil && row.firstSteerTick == nil && row.pose != nil,
                    "Fresh paused native stage is not neutral, no-present tick zero")
    }
    private func frozen(_ previous: CityDevRuntimeEvidence, why: String) throws {
        RunLoop.current.run(until: Date().addingTimeInterval(0.35))
        guard let next = evidence() else { try fail("No pause evidence") }
        try require(next.phase == "paused" && next.tick == previous.tick && next.pose == previous.pose && next.submissions == previous.submissions, why)
    }
    func testColdPresentationTouchesAndLifecycle() throws {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
        defer { app.terminate() }
        let first = try ready("Fresh process A")
        try assertFresh(first)
        let original = try coldPrefix(from:first,label:"A first actual 0-1-2")
        _ = try pause()

        // Stock Restart genuinely retires/replaces the renderer owner at
        // tick zero without replacing the retained layer. No promise that
        // CAMetalLayer's recyclable underlying memory has a new address.
        restart.tap()
        let recreated = try ready("Recreated native GPU owner")
        try assertFresh(recreated)
        try require(recreated.owner != first.owner && recreated.process == first.process,
                    "Stock Restart reused the old renderer owner")
        try require(recreated.pose == first.pose && recreated.width == first.width && recreated.height == first.height,
                    "Recreated cold start pose/extent differs")
        let gas = try coordinate(drive("gas")), steer = try coordinate(drive("right"))
        try require(!drive("gas").frame.intersects(drive("right").frame), "Drive touch targets overlap")
        let second = try coldPrefix(from:recreated,label:"Recreated owner actual 0-1-2")
        try compareMatchingColdTicks(original,second)
        try require(second.firstBoostTick == nil && second.firstSteerTick == nil,"Non-neutral before physical touch")

        // Two independent real coordinate presses; public XCUITest does not
        // guarantee two simultaneous disjoint finger holds. No AX activation.
        gas.press(forDuration: 0.40)
        let throttle = try waitFor("Real gas touch never reached committed 120Hz state") {
            ($0.firstBoostTick ?? -1) > second.tick && ($0.pose?.v ?? 0) > 0
        }
        try require(throttle.phase == "running" && throttle.firstSteerTick == nil,"Unexpected stop/steering after gas")
        try record(throttle,"Physical gas committed tick")
        steer.press(forDuration: 0.30)
        let steering = try waitFor("Real steering touch never reached committed 120Hz state") {
            ($0.firstSteerTick ?? -1) > throttle.tick
        }
        try require(steering.phase == "running" && steering.run == throttle.run,"Steer failed to remain in same actual run")
        try record(steering,"Physical steering committed tick")

        // Home/background stops the actual scheduler. Activate is not
        // Resume; check a frozen native pose before obtaining a new run.
        XCUIDevice.shared.press(.home)
        app.activate()
        let background = try ready("Background/foreground paused")
        try require(background.tick >= steering.tick && background.run == steering.run,"Foreground auto-resumed or rewound")
        try require(status.label.contains("Paused: focusLost"), "Background did not cause actual focus-loss pause (gap/other stop is not a pass)")
        try frozen(background,why:"Hidden/returned stage advanced without Resume")
        let after = try coldPrefix(from:background,label:"Foreground new-run actual 0-1-2")
        try require(after.process == first.process && after.first[0].key.command != second.first[0].key.command,
                    "Foreground reused an old run presentation")
        _ = try pause()

        // Process B cold launch recreates the actual layer and drawable
        // owner; receipt/pose evidence is recorded again at each ordinal.
        app.terminate(); app.launch()
        let fresh = try ready("Fresh process B")
        try assertFresh(fresh)
        try require(fresh.process != first.process && fresh.processID != first.processID && fresh.owner != first.owner,
                    "Second launch did not create an independent native surface/owner")
        try require(fresh.pose == first.pose && fresh.width == first.width && fresh.height == first.height,
                    "Second cold start pose/extent differs")
        let other = try coldPrefix(from:fresh,label:"B first actual 0-1-2")
        try compareMatchingColdTicks(original,other)
        _ = try pause()
        // The separate actual GPU pixel/first-readback gate remains required.
        // UUIDs/times and pose do not certify rendered pixel/camera parity.
    }
}

// Separate developer smoke for the real Simulator SDK's unavailable drawable
// observation. This does NOT replace the strict first-display XCTest above.
extension HighwayCityDevUITests {
    private func requireSimulatorNoDisplayClaim(_ row: CityDevRuntimeEvidence, label: String) throws {
        // The script checks the exact stage SDK-capability contract first:
        // targetEnvironment(simulator) has no real addPresentedHandler API.
        // Independently require the actual installed app not to fabricate it.
        try require(row.latestShownTick == nil && !row.coldPrefixShown &&
                    row.first.allSatisfy { $0.presentedTime == nil && !$0.genuinelyShown } &&
                    status.label.contains("not shown"), label+" unexpectedly claimed a displayed drawable")
    }

    private func simulatorNeutralTerminal(from initial: CityDevRuntimeEvidence, label: String, expectNeutralBeforeTouch: Bool = true) throws -> CityDevRuntimeEvidence {
        try require(resume.isHittable && resume.isEnabled && resume.label == "Resume", label+" actual Resume unavailable")
        resume.tap()
        let row = try waitFor(label+" no real native ticks / successful first command terminal (not presentation)", timeout: 15) {
            $0.phase == "running" && $0.issue == nil && $0.run == initial.run+1 && $0.tick > initial.tick &&
            $0.submissions > 0 && $0.first.first?.completed == true
        }
        guard let first = row.first.first else { try fail(label+" missing first actual submitted command") }
        try require(row.process == initial.process && row.owner == initial.owner &&
                    first.ordinal == 0 && first.key.owner == initial.owner && first.key.presentationRequested &&
                    first.key.view != nil && first.key.material != nil && first.key.tick == initial.tick && first.pose == initial.pose,
                    label+" first actual terminal does not belong to the same prepared owner / zero-elapsed committed pose")
        if expectNeutralBeforeTouch {
            try require(row.firstBoostTick == nil && row.firstSteerTick == nil, label+" non-neutral before real touch")
        }
        try requireSimulatorNoDisplayClaim(row,label:label)
        try record(row,label+" — actual command terminal only, not displayed")
        return row
    }

    func testSimulatorLaunchAndNativeTouchWithoutDisplayClaim() throws {
        continueAfterFailure = false
        #if !targetEnvironment(simulator)
        try fail("This separate non-presentation smoke requires the actual iPhone Simulator SDK; not a device test or a skip")
        #else
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
        defer { app.terminate() }
        let initial = try ready("Simulator cold launch")
        try assertFresh(initial)
        try require(initial.pose?.v == 0 && initial.pose?.steer == 0 && initial.pose?.boost == 0,
                    "Actual fresh Simulator pose must be neutral")
        try requireSimulatorNoDisplayClaim(initial,label:"Fresh actual app")
        try record(initial,"Actual prepared Simulator owner; no drawable presentation claimed")

        let neutral = try simulatorNeutralTerminal(from:initial,label:"Initial explicit running")
        let paused = try pause()
        try require(paused.run == neutral.run && paused.tick >= neutral.tick && !drive("gas").isEnabled && !drive("right").isEnabled,
                    "Actual user Pause must freeze native controls without changing run")
        try frozen(paused,why:"User-paused Simulator advanced")
        try requireSimulatorNoDisplayClaim(paused,label:"Actual paused app")
        let resumed = try simulatorNeutralTerminal(from:paused,label:"Explicit Pause→Resume")
        try require(resumed.first.first?.key.command != neutral.first.first?.key.command,
                    "Explicit Resume reused the prior actual command identity")

        // The existing certified physical touch regions, not accessibility
        // activation, app launch flags, fake dt or injected native commands.
        try require(drive("gas").isEnabled && drive("gas").isHittable && drive("right").isEnabled && drive("right").isHittable &&
                    !drive("gas").frame.intersects(drive("right").frame), "Actual separate drive targets unavailable")
        let gas = try coordinate(drive("gas")), steer = try coordinate(drive("right"))
        gas.press(forDuration: 0.40)
        let throttle = try waitFor("Physical Simulator gas touch never reached committed native 120Hz state") {
            $0.phase == "running" && $0.run == resumed.run && $0.tick > resumed.tick &&
            ($0.firstBoostTick ?? -1) > resumed.tick && ($0.pose?.v ?? 0) > 0
        }
        try require(throttle.firstSteerTick == nil && throttle.owner == resumed.owner,"Gas introduced steering or changed actual owner")
        try requireSimulatorNoDisplayClaim(throttle,label:"Actual gas committed state")
        try record(throttle,"Physical Simulator Gas committed native state; no display claim")
        steer.press(forDuration: 0.30)
        let steering = try waitFor("Physical Simulator Right touch never reached committed native 120Hz state") {
            $0.phase == "running" && $0.run == throttle.run && $0.tick > throttle.tick &&
            ($0.firstSteerTick ?? -1) > throttle.tick && $0.pose != throttle.pose
        }
        try require(steering.owner == throttle.owner,"Steering changed actual native owner")
        try requireSimulatorNoDisplayClaim(steering,label:"Actual steer committed state")
        try record(steering,"Physical Simulator Right committed native state; no display claim")
        let surface = XCTAttachment(screenshot: app.screenshot())
        surface.name = "Actual Simulator UI surface only — NOT Metal presentation/readback proof"
        surface.lifetime = .keepAlways; add(surface)

        // Observe an actual OS background state, dwell longer than a legal
        // stage callback gap, then return. Activate is not a new Resume.
        XCUIDevice.shared.press(.home)
        let hidden = NSPredicate { _, _ in
            self.app.state == .runningBackground || self.app.state == .runningBackgroundSuspended
        }
        try require(XCTWaiter.wait(for:[XCTNSPredicateExpectation(predicate:hidden,object:nil)],timeout:10) == .completed,
                    "Actual Simulator app did not enter background")
        RunLoop.current.run(until: Date().addingTimeInterval(0.75))
        try require(app.state == .runningBackground || app.state == .runningBackgroundSuspended,
                    "Actual Simulator background dwell was interrupted")
        app.activate()
        let returned = try ready("Actual Simulator background/foreground")
        try require(returned.process == steering.process && returned.owner == steering.owner && returned.run == steering.run &&
                    returned.tick >= steering.tick && status.label.contains("Paused: focusLost") &&
                    !drive("gas").isEnabled && !drive("right").isEnabled,
                    "Actual focus-loss pause missing, owner changed, or foreground implicitly resumed")
        try frozen(returned,why:"Returned Simulator advanced without explicit Resume")
        try requireSimulatorNoDisplayClaim(returned,label:"Actual focus-loss paused state")
        // Preserve actual filtered physical steering/boost state from the
        // previous ride. This is not a fresh stock reset; the first pose
        // must exactly match the pause, not erase legitimate inertia.
        let foreground = try simulatorNeutralTerminal(from:returned,label:"Explicit foreground Resume",expectNeutralBeforeTouch:false)
        // The actual first submitted zero-elapsed pose/tick above is equal
        // to the observed focus-loss paused state, not hidden catch-up.
        try require(foreground.first.first?.key.command != resumed.first.first?.key.command,
                    "Foreground overwrote old actual run identity")
        let final = try pause()
        try frozen(final,why:"Final Simulator Pause advanced")
        try requireSimulatorNoDisplayClaim(final,label:"Final actual paused state")
        let capability = XCTAttachment(string:"SIMULATOR_PRESENTATION_OBSERVATION_UNAVAILABLE: genuine Simulator SDK build + actual app nil presentedTime/latestShownTick; real successful command terminal is not display proof. Strict first-display/pixel/handset gates remain separate.")
        capability.name = "Simulator presentation capability unavailable — actual terminal only"
        capability.lifetime = .keepAlways; add(capability)
        print("CITY_DEV_SIMULATOR_NATIVE_TOUCH_PASS realLaunch=1 realPauseResume=1 realGas=1 realSteer=1 realFocusLost=1 realTerminal=1 presentationObservation=unavailable displayClaim=0")
        #endif
    }
}
