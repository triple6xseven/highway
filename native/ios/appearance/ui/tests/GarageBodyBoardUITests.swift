import XCTest

/// Opt into the unified Native Lab's EXISTING UI-test target after attaching
/// the real presentation owner. Run with a fresh disposable install; never a
/// user's garage. No alternate app, mocked preview or presentation claim.
final class GarageBodyBoardUITests: XCTestCase {
    @MainActor
    func testRealBodyBoardCancelApplyAndRelaunch() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let open = app.buttons["garage.body.open"]
        let apply = app.buttons["garage.body.apply"], cancel = app.buttons["garage.body.cancel"]
        let blade = app.buttons["garage.body.31.0.2"], none = app.buttons["garage.body.31.4.1"]
        let stockFront = app.buttons["garage.body.31.0.0"], stockWing = app.buttons["garage.body.31.4.0"]
        let street = app.buttons["garage.body.preset.street"], frontChin = app.buttons["garage.body.31.0.1"]
        let status = app.staticTexts["garage.body.status"]
        func tap(_ b: XCUIElement) throws {
            XCTAssertTrue(b.waitForExistence(timeout: 10), "Missing control: \(b)")
            // On smaller phones access the Wing row by scrolling the panel,
            // not by injecting a state or activating an offscreen element.
            if !b.isHittable && (b.identifier == none.identifier || b.identifier == stockWing.identifier) {
                app.scrollViews["garage.body.rows"].swipeUp()
            }
            if !b.isHittable && (b.identifier == blade.identifier || b.identifier == street.identifier) {
                app.scrollViews["garage.body.rows"].swipeDown()
            }
            XCTAssertTrue(b.isHittable && b.isEnabled, "Unavailable control: \(b)")
            XCTAssertGreaterThanOrEqual(b.frame.width, 44)
            XCTAssertGreaterThanOrEqual(b.frame.height, 44)
            b.tap()
        }
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
        defer { app.terminate() }
        try tap(open)
        XCTAssertTrue(stockFront.isSelected && stockWing.isSelected && !apply.isEnabled,
                      "This fixture requires a fresh disposable native garage")
        try tap(blade)
        XCTAssertTrue(blade.isSelected && apply.isEnabled && status.label.contains("Not saved"))
        try tap(none)
        try tap(street)
        XCTAssertTrue(frontChin.isSelected && none.isSelected, "Street must keep Wing None")
        try tap(cancel)
        try tap(open)
        XCTAssertTrue(stockFront.isSelected && stockWing.isSelected && !apply.isEnabled)
        try tap(blade)
        // The shipping scene notifies the board on actual presentation of
        // this exact selection. Do not retry Apply in a polling loop.
        let shown = NSPredicate(format: "label == %@", "Preview · Not saved")
        XCTAssertEqual(XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: shown, object: status)], timeout: 10), .completed,
                       "No confirmed displayed preview; refusing to save")
        try tap(apply)
        XCTAssertTrue(open.waitForExistence(timeout: 10) && open.isHittable && !cancel.exists)
        app.terminate()
        XCUIDevice.shared.orientation = .landscapeRight
        app.launch()
        try tap(open)
        XCTAssertTrue(blade.isSelected && !apply.isEnabled && status.label == "Equipped")
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = "Unified Lab – ZXC body board in opposite landscape orientation (UI surface only)"
        attachment.lifetime = .keepAlways; add(attachment)
        try tap(cancel)
    }
}
