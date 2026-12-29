import XCTest

/// Owner acceptance once the existing Native Lab exposes garage.collection.open.
final class GarageCatalogUITests: XCTestCase {
    @MainActor func testLandscapeBrowseCancelAndRestorePreference() throws {
        let app = XCUIApplication()
        let open = app.buttons["garage.collection.open"]
        let list = app.tables["garage.collection.list"]
        let facts = app.staticTexts["garage.collection.specs"]
        let save = app.buttons["garage.collection.save"], cancel = app.buttons["garage.collection.cancel"]
        func tap(_ e: XCUIElement) {
            XCTAssertTrue(e.waitForExistence(timeout: 10))
            XCTAssertTrue(e.isHittable)
            XCTAssertGreaterThanOrEqual(e.frame.width, 44)
            XCTAssertGreaterThanOrEqual(e.frame.height, 44)
            e.tap()
        }
        // Scroll the actual table; never use coordinate taps in a different control.
        func choose(_ id: Int) {
            let cell = list.cells["garage.collection.car.\(id)"]
            for _ in 0..<18 where !cell.isHittable {
                if id > 15 { list.swipeUp() } else { list.swipeDown() }
            }
            tap(cell)
        }
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
        app.launch()
        defer { app.terminate() }
        tap(open)
        XCTAssertTrue(facts.waitForExistence(timeout:5))
        let original = facts.label
        let first = original.contains("TAXI RAMANCHIK") ? 31 : 32
        choose(first)
        let chosen = facts.label
        XCTAssertNotEqual(chosen, original)
        XCTAssertTrue(chosen.contains("Stock benchmark · Sport / Street"))
        XCTAssertTrue(app.staticTexts["garage.collection.status"].label.contains("does not switch"))
        tap(cancel)
        tap(open); XCTAssertEqual(facts.label, original)
        choose(first); tap(save)
        app.terminate(); XCUIDevice.shared.orientation = .landscapeRight; app.launch()
        tap(open); XCTAssertEqual(facts.label, chosen)
        tap(cancel)
    }
}
