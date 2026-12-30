import XCTest

/// Plays the App Clip the way a person does: by tapping the screen.
final class ClipUITests: XCTestCase {
    let app = XCUIApplication()

    override func setUp() {
        continueAfterFailure = false
        app.launch()
    }

    private func tap(_ cell: Int, _ times: Int) {
        let c = app.buttons["cell-\(cell)"]
        XCTAssert(c.waitForExistence(timeout: 10), "cell \(cell) is missing")
        for _ in 0..<times { c.tap() }
    }
    private func snap(_ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot()); a.name = name; a.lifetime = .keepAlways; add(a)
    }
    private func warmUp() {
        tap(6, 1); tap(4, 2)
        XCTAssert(app.buttons["cell-19"].waitForExistence(timeout: 10), "the second board did not open")
    }

    func testBestOrderClearsBothBoards() {
        XCTAssert(app.buttons["cell-6"].waitForExistence(timeout: 20))
        snap("1-start")
        warmUp()
        sleep(1); snap("2-reef")
        tap(5, 2); tap(14, 2); tap(15, 2)
        XCTAssert(app.staticTexts["A chain of 13!"].waitForExistence(timeout: 10))
        sleep(1); snap("3-finished")
        XCTAssert(app.staticTexts["6 taps, nothing wasted."].exists)
        XCTAssert(app.buttons["Get the full game"].isHittable)
        app.buttons["Play again"].tap()
        XCTAssert(app.buttons["cell-19"].waitForExistence(timeout: 5))
    }

    func testRunningOutOfTapsOffersHelp() {
        warmUp()
        app.buttons["cell-0"].tap()                 // a clam: costs nothing
        XCTAssert(app.staticTexts["Clams can’t be tapped. Hit them with spines."].waitForExistence(timeout: 5))
        for c in [11, 5, 3, 15, 18, 15, 1, 17, 14] { tap(c, 1) }     // nine taps that burst almost nothing
        XCTAssert(app.buttons["Try again"].waitForExistence(timeout: 5))
        snap("4-failed")
        app.buttons["Show me how"].tap()
        tap(5, 2); tap(14, 2); tap(15, 2)
        XCTAssert(app.staticTexts["A chain of 13!"].waitForExistence(timeout: 10))
    }
}
