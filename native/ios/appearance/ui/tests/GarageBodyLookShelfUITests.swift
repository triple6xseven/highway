import XCTest

/// Pending existing-app UI test. Run only on a fresh disposable install
/// with an actual supported display-receipt observer; no fake or skip.
final class GarageBodyLookShelfUITests: XCTestCase {
    @MainActor
    func testEquippedNamedPreviewRestoreApplyAndCapturedDelete() throws {
        continueAfterFailure = false
        let app = XCUIApplication()
        let open = app.buttons["garage.body.open"], apply = app.buttons["garage.body.apply"], cancel = app.buttons["garage.body.cancel"]
        let stockFront = app.buttons["garage.body.31.0.0"], blade = app.buttons["garage.body.31.0.2"]
        let toggle = app.buttons["garage.body.looks"], name = app.textFields["garage.body.look.name"]
        let row0 = app.buttons["garage.body.look.row.0"], row1 = app.buttons["garage.body.look.row.1"]
        let end = app.buttons["garage.body.look.end"], remove = app.buttons["garage.body.look.delete"]
        let keep = app.buttons["garage.body.look.keep"], confirm = app.buttons["garage.body.look.confirmDelete"]
        let status = app.staticTexts["garage.body.status"]
        let scroll = app.scrollViews["garage.body.rows"]
        func tap(_ b: XCUIElement, lower: Bool = false) throws {
            XCTAssertTrue(b.waitForExistence(timeout: 10), "Missing control: \(b)")
            for _ in 0..<8 where !b.isHittable && scroll.exists {
                if lower { scroll.swipeUp() } else { scroll.swipeDown() }
            }
            XCTAssertTrue(b.isHittable && b.isEnabled, "Unavailable control: \(b)")
            XCTAssertGreaterThanOrEqual(b.frame.width, 44)
            XCTAssertGreaterThanOrEqual(b.frame.height, 44)
            b.tap()
        }
        func saveEquipped(_ label: String) throws {
            try tap(name, lower: true); name.typeText(label+"\n")
        }
        func awaitShownThenApply() throws {
            let shown = NSPredicate(format: "label == %@", "Preview · Not saved")
            XCTAssertEqual(XCTWaiter.wait(for: [XCTNSPredicateExpectation(predicate: shown, object: status)], timeout: 10),
                           .completed, "No actual matching preview receipt; refusing to save")
            try tap(apply)
            XCTAssertTrue(open.waitForExistence(timeout: 10) && open.isHittable && !cancel.exists)
        }
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
        defer { app.terminate() }
        try tap(open)
        XCTAssertTrue(stockFront.isSelected && !apply.isEnabled)
        try tap(blade)
        try tap(toggle, lower: true)
        XCTAssertFalse(row0.exists, "This test requires an empty disposable shelf")
        try saveEquipped("Stock witness")
        XCTAssertTrue(row0.waitForExistence(timeout: 10) && row0.label == "Stock witness")
        // The current unconfirmed/unapplied Blade draft was NOT what Save
        // equipped wrote. Selecting the saved row must show factory Stock.
        try tap(row0, lower: true)
        XCTAssertTrue(stockFront.isSelected && row0.isSelected)
        try tap(end, lower: true)
        XCTAssertTrue(blade.isSelected && apply.isEnabled, "End preview lost previous manual draft")
        try awaitShownThenApply()
        try tap(open)
        XCTAssertTrue(blade.isSelected && !apply.isEnabled)
        try tap(toggle, lower: true)
        try saveEquipped("Blade witness")
        XCTAssertTrue(row1.waitForExistence(timeout: 10) && row1.label == "Blade witness")
        try tap(row0, lower: true)
        try tap(cancel)
        try tap(open)
        XCTAssertTrue(blade.isSelected && !apply.isEnabled, "Cancel altered equipped kit")
        try tap(toggle, lower: true)
        try tap(row0, lower: true)
        try tap(remove, lower: true)
        try tap(keep, lower: true)
        XCTAssertFalse(confirm.exists)
        try tap(remove, lower: true)
        // Selecting another row replaces the exact delete intention. The
        // old confirm control must disappear instead of target the new row.
        try tap(row1)
        XCTAssertFalse(confirm.exists, "Stale delete confirmation is still active")
        try tap(row0)
        XCTAssertTrue(stockFront.isSelected)
        try awaitShownThenApply() // Ordinary Apply, now named-look validator.
        app.terminate()
        XCUIDevice.shared.orientation = .landscapeRight
        app.launch()
        try tap(open)
        XCTAssertTrue(stockFront.isSelected && !apply.isEnabled)
        try tap(toggle, lower: true)
        try tap(row1, lower: true)
        XCTAssertTrue(blade.isSelected)
        try tap(remove, lower: true)
        try tap(confirm, lower: true)
        XCTAssertTrue(row0.waitForExistence(timeout: 10) && row0.label == "Stock witness")
        XCTAssertFalse(row1.exists)
        XCTAssertTrue(stockFront.isSelected, "Delete changed equipped body")
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = "Unified Lab named body shelf – opposite landscape (UI surface only)"
        attachment.lifetime = .keepAlways; add(attachment)
        try tap(cancel)
    }
}
