import XCTest

/// Real Build 39 entry point. The City owner only enables Garage after an
/// explicit user pause of a displayed run, with its actual command slot drained.
/// No simulator skip, hidden route, synthetic frame receipt or save reset.
@MainActor struct NativeCityGarageTestRoute {
    enum Panel: String { case body = "Body", finish = "Finish" }
    let app: XCUIApplication
    private var garage: XCUIElement { app.buttons["city.dev.garage"] }
    private var run: XCUIElement { app.buttons["city.dev.run"] }
    private var cityStatus: XCUIElement { app.staticTexts["city.dev.status"] }

    private func ready(_ element: XCUIElement) -> Bool {
        element.exists && element.isHittable && element.isEnabled
    }
    private func awaitCondition(_ message: String, timeout: TimeInterval = 20,
                                _ condition: @escaping () -> Bool) throws {
        let expectation = XCTNSPredicateExpectation(predicate: NSPredicate { _, _ in condition() }, object: nil)
        guard XCTWaiter.wait(for: [expectation], timeout: timeout) == .completed else {
            XCTFail(message)
            throw RouteError.unavailable
        }
    }
    private enum RouteError: Error { case unavailable }

    /// Use after EACH app.launch(), including a relaunch in the other
    /// landscape orientation. Do not retry city choice or simulate a resume.
    func enterAndPauseCity() throws {
        let city = app.buttons["native.solo.choice.city"]
        try awaitCondition("City was not admitted by the real menu") { ready(city) }
        city.tap()
        // The shipping status uses the actual first-frame launch receipt;
        // the Pause title can appear earlier, while awaiting presentation.
        try awaitCondition("No displayed running City frame; check City startup / Metal status", timeout: 45) {
            ready(run) && run.label == "Pause" && cityStatus.exists && cityStatus.label.hasSuffix("; Run")
        }
        run.tap()
        try awaitGarageIdle()
    }

    func awaitGarageIdle() throws {
        try awaitCondition("Paused garage did not close/drain, or City never displayed a frame") {
            ready(garage) && ready(run) && run.label == "Resume" &&
            !app.buttons["garage.preview.back"].exists &&
            !app.buttons["garage.body.cancel"].exists && !app.buttons["garage.finish.cancel"].exists
        }
    }

    func open(_ panel: Panel) throws {
        try awaitGarageIdle()
        XCTAssertGreaterThanOrEqual(garage.frame.width, 44)
        XCTAssertGreaterThanOrEqual(garage.frame.height, 44)
        garage.tap()
        // The native route is a UIMenu, not a second persistent opener. UIKit
        // may expose its action as a button or menu item; match the exact title.
        let action = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", panel.rawValue)).firstMatch
        try awaitCondition("Garage menu did not offer \(panel.rawValue)") { ready(action) }
        action.tap()
        let cancel = app.buttons["garage.\(panel.rawValue.lowercased()).cancel"]
        let back = app.buttons["garage.preview.back"]
        try awaitCondition("Garage panel failed to mount in the live paused City") {
            ready(cancel) && ready(back) && !garage.isHittable
        }
    }

    /// Dirty selection requires the real matching displayed-receipt string;
    /// the UI is allowed to enable Apply earlier but that is not save authority.
    func awaitDisplayedPreview(status: XCUIElement) throws {
        try awaitCondition("No actual matching preview receipt; refusing to save") {
            status.exists && status.label == "Preview · Not saved"
        }
    }
}
