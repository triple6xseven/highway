import XCTest

/// Integrate into the existing unified Native Lab target only when the real
/// garage routes and actual presentation receipt are installed. Run against
/// a fresh disposable install; never against a player's garage. This test
/// requires actual shown receipts, not an unavailable Simulator observer.
final class GarageFinishBoardUITests: XCTestCase {
    @MainActor
    func testRealFinishCancelApplyRelaunchAndFactoryReset() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let open = app.buttons["garage.finish.open"]
        let apply = app.buttons["garage.finish.apply"], cancel = app.buttons["garage.finish.cancel"]
        let reset = app.buttons["garage.finish.reset"]
        let flare = app.buttons["garage.finish.paint.0"], silver = app.buttons["garage.finish.rim.0"]
        let gold = app.buttons["garage.finish.rim.2"]
        let hex = app.textFields["garage.finish.custom.hex"]
        let status = app.staticTexts["garage.finish.status"]
        let sample = app.staticTexts["garage.finish.paint.sample"]
        let scroll = app.scrollViews["garage.finish.rows"]

        func tap(_ b: XCUIElement, scrollDown: Bool = false) throws {
            XCTAssertTrue(b.waitForExistence(timeout: 10), "Missing control: \(b)")
            // Physical scroll gestures, bounded: don't bypass hit-testing.
            for _ in 0..<4 where !b.isHittable && scroll.exists {
                if scrollDown { scroll.swipeUp() } else { scroll.swipeDown() }
            }
            XCTAssertTrue(b.isHittable && b.isEnabled, "Not a usable control: \(b)")
            XCTAssertGreaterThanOrEqual(b.frame.width, 44)
            XCTAssertGreaterThanOrEqual(b.frame.height, 44)
            b.tap()
        }
        func enter(_ string: String) throws {
            try tap(hex, scrollDown: true)
            // English test target; UIKit's real editing clear affordance.
            let clear = hex.buttons["Clear text"]
            XCTAssertTrue(clear.waitForExistence(timeout: 3) && clear.isHittable, "Can't clear the old code")
            clear.tap()
            hex.typeText(string)
        }
        func awaitShownThenApply() throws {
            // The test fails closed if the exact real receipt is unavailable.
            let shown = NSPredicate(format: "label == %@", "Preview · Not saved")
            XCTAssertEqual(XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: shown, object: status)], timeout: 10),
                           .completed, "No confirmed displayed finish; refusing to save")
            try tap(apply)
            XCTAssertTrue(open.waitForExistence(timeout: 10) && open.isHittable && !cancel.exists)
        }
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
        defer { app.terminate() }
        try tap(open)
        XCTAssertTrue(silver.isSelected && !apply.isEnabled && status.label == "Equipped")
        try tap(flare)
        try tap(gold)
        XCTAssertTrue(flare.isSelected && gold.isSelected && apply.isEnabled)
        try enter("#GGGGGG")
        XCTAssertFalse(apply.isEnabled, "Unsubmitted invalid field must block Apply")
        try tap(cancel)
        try tap(open)
        XCTAssertTrue(silver.isSelected && !apply.isEnabled && !flare.isSelected)

        try tap(gold)
        try enter("#A14AFF")
        XCTAssertFalse(apply.isEnabled, "Unsubmitted custom input must block Apply")
        hex.typeText("\n") // Real Done sends the custom form for preview.
        XCTAssertTrue(gold.isSelected && apply.isEnabled && sample.label.contains("#A14AFF"))
        try awaitShownThenApply()
        app.terminate()
        XCUIDevice.shared.orientation = .landscapeRight
        app.launch()
        try tap(open)
        try tap(hex, scrollDown: true)
        XCTAssertEqual(hex.value as? String, "#A14AFF")
        XCTAssertTrue(gold.isSelected && !apply.isEnabled)
        hex.typeText("\n") // Existing color no-op restores editor and keyboard.
        try tap(reset, scrollDown: true)
        XCTAssertTrue(silver.isSelected && sample.label.contains("#C2CBD8") && apply.isEnabled)
        let screenshot = XCTAttachment(screenshot: app.screenshot())
        screenshot.name = "Unified Lab – ZXC finish board, opposite landscape (UI surface only)"
        screenshot.lifetime = .keepAlways; add(screenshot)
        try awaitShownThenApply()
        try tap(open)
        XCTAssertTrue(silver.isSelected && !apply.isEnabled && status.label == "Equipped")
        try tap(cancel)
    }
}
