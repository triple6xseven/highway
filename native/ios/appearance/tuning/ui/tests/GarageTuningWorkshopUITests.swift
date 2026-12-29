import XCTest

/// Pending existing Native Lab UI fixture. No physical-install or display
/// receipt claims: this editor explicitly saves only a future-drive value.
final class GarageTuningWorkshopUITests: XCTestCase {
    @MainActor
    func testMechanicalDraftCancelRawParkResetAndFutureSave() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let open = app.buttons["garage.tuning.open"]
        let save = app.buttons["garage.tuning.save"], cancel = app.buttons["garage.tuning.cancel"]
        let presets = app.buttons["garage.tuning.page.presets"], parts = app.buttons["garage.tuning.page.parts"]
        let adjust = app.buttons["garage.tuning.page.adjustments"]
        let street = app.buttons["garage.tuning.preset.street"], drift = app.buttons["garage.tuning.preset.drift"]
        let raw = app.buttons["garage.tuning.preset.zxc-raw"]
        let reset = app.buttons["garage.tuning.reset"]
        let gripTyres = app.buttons["garage.tuning.compound.grip"]
        let raceEngine = app.buttons["garage.tuning.part.engine.3"], factoryEngine = app.buttons["garage.tuning.part.engine.0"]
        let powertrain = app.buttons["garage.tuning.group.powertrain"]
        let gear3 = app.buttons["garage.tuning.plus.gear3"], gearReadout = app.staticTexts["garage.tuning.value.gear3"]
        let parked = app.staticTexts["garage.tuning.rawParked"]
        let status = app.staticTexts["garage.tuning.status"], calculated = app.staticTexts["garage.tuning.calculated"]
        let scroll = app.scrollViews["garage.tuning.rows"]
        func tap(_ b: XCUIElement, lower: Bool = false) throws {
            XCTAssertTrue(b.waitForExistence(timeout: 10), "Missing control: \(b)")
            for _ in 0..<12 where !b.isHittable && scroll.exists {
                if lower { scroll.swipeUp() } else { scroll.swipeDown() }
            }
            XCTAssertTrue(b.isHittable && b.isEnabled, "Unavailable control: \(b)")
            XCTAssertGreaterThanOrEqual(b.frame.width,44)
            XCTAssertGreaterThanOrEqual(b.frame.height,44)
            b.tap()
        }
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
        defer { app.terminate() }
        try tap(open)
        XCTAssertTrue(street.isSelected && !save.isEnabled && status.label.contains("not installed"))
        let factoryReadout = calculated.label
        try tap(parts); try tap(gripTyres,lower:true); try tap(raceEngine,lower:true)
        XCTAssertTrue(gripTyres.isSelected && raceEngine.isSelected && save.isEnabled)
        XCTAssertNotEqual(calculated.label,factoryReadout,"Calculated engine preview didn't change")
        try tap(presets); try tap(drift,lower:true)
        try tap(parts); XCTAssertTrue(raceEngine.isSelected)
        try tap(presets); try tap(raw,lower:true)
        try tap(parts)
        XCTAssertTrue(parked.exists && !raceEngine.exists,"RAW parts must be detached, not interactable")
        try tap(adjust)
        XCTAssertTrue(parked.exists && !gear3.exists)
        try tap(presets); try tap(street,lower:true)
        try tap(parts); XCTAssertTrue(gripTyres.isSelected && raceEngine.isSelected)
        try tap(reset); XCTAssertTrue(factoryEngine.isSelected)
        try tap(reset); XCTAssertTrue(raceEngine.isSelected,"Undo reset failed")
        try tap(adjust); try tap(powertrain,lower:true); try tap(gear3,lower:true)
        XCTAssertTrue(gearReadout.label.contains("+1%"))
        try tap(cancel)
        try tap(open); XCTAssertTrue(street.isSelected && !save.isEnabled)
        try tap(parts); XCTAssertTrue(factoryEngine.isSelected && !gripTyres.isSelected)
        try tap(gripTyres,lower:true); try tap(raceEngine,lower:true)
        try tap(adjust); try tap(powertrain,lower:true); try tap(gear3,lower:true)
        try tap(save)
        XCTAssertTrue(open.waitForExistence(timeout:10) && open.isHittable && !cancel.exists)
        app.terminate()
        XCUIDevice.shared.orientation = .landscapeRight
        app.launch()
        try tap(open); XCTAssertTrue(!save.isEnabled && status.label.contains("not installed"))
        try tap(parts); XCTAssertTrue(gripTyres.isSelected && raceEngine.isSelected)
        try tap(adjust); try tap(powertrain,lower:true)
        XCTAssertTrue(gearReadout.label.contains("+1%"))
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "Unified Lab mechanical value editor – opposite landscape (not installed)"
        screenshot.lifetime = .keepAlways; add(screenshot)
        try tap(cancel)
    }
}
