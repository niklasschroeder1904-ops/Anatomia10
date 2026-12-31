import XCTest

/// The web app on the home screen, as somebody puts it there from Safari: it is added, then opened from its icon, and every
/// start is filmed (server.py does the filming, hands out the pages and slows down the line).
final class StartTest: XCTestCase {
    let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    /// tells server.py what to do and waits until it is done
    func order(_ s: String) {
        let done = expectation(description: s)
        var r = URLRequest(url: URL(string: "http://127.0.0.1:8080/_" + s)!)
        r.timeoutInterval = 90
        URLSession.shared.dataTask(with: r) { _, _, _ in done.fulfill() }.resume()
        wait(for: [done], timeout: 95)
    }

    func nap(_ s: Double) { Thread.sleep(forTimeInterval: s) }

    /// taps the first thing on the screen that has one of these names (its label or its identifier)
    func tap(_ names: [String], in app: XCUIApplication, wait: Double = 4) -> Bool {
        let end = Date().addingTimeInterval(wait)
        repeat {
            for n in names {
                let q = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@ OR identifier == %@", n, n))
                for i in 0..<min(q.count, 6) {
                    let e = q.element(boundBy: i)
                    if e.exists && e.isHittable { print("TAP", n, e.elementType.rawValue, e.frame); e.tap(); return true }
                }
            }
            nap(0.5)
        } while Date() < end
        print("NOT THERE", names)
        return false
    }

    func tree(_ app: XCUIApplication, _ what: String) {
        let l = app.debugDescription.split(separator: "\n").filter { $0.contains("label:") || $0.contains("identifier:") }.prefix(140)
        print("TREE \(what)\n" + l.map { String($0.prefix(190)) }.joined(separator: "\n") + "\nTREE END")
    }

    func add(_ site: String) {
        safari.launch()
        safari.open(URL(string: "http://localhost:8080/\(site)/")!)
        nap(30)
        order("photo?name=\(site)-safari")
        // the share button: in the toolbar, or in the menu behind the three dots
        if !tap(["ShareButton", "Share"], in: safari, wait: 3) {
            tree(safari, "Safari")
            _ = tap(["MoreMenuButton", "More", "MoreButton", "PageMenuButton", "Page Menu"], in: safari)
            nap(1.5)
            order("photo?name=\(site)-menu")
            if !tap(["ShareButton", "Share", "Share…"], in: safari) { tree(safari, "menu") }
        }
        nap(3)
        order("photo?name=\(site)-share")
        var there = tap(["Add to Home Screen"], in: safari, wait: 2)
        for i in 0..<6 where !there {
            if i == 1 { _ = tap(["View More", "More", "Show More", "Mehr"], in: safari, wait: 1) }
            safari.swipeUp()
            nap(1)
            there = tap(["Add to Home Screen"], in: safari, wait: 1)
        }
        if !there { tree(safari, "share sheet"); order("photo?name=\(site)-no-button") }
        nap(3)
        order("photo?name=\(site)-add")
        if !tap(["Add"], in: safari, wait: 6) { tree(safari, "add"); _ = tap(["Add"], in: home, wait: 2) }
        nap(4)
    }

    func start(_ site: String, _ name: String, line: String, seconds: Double) {
        XCUIDevice.shared.press(.home)
        nap(1.5)
        order("kill")
        order("line?" + line)
        let icon = home.icons[site].firstMatch
        for _ in 0..<4 where !(icon.exists && icon.isHittable) { home.swipeLeft(); nap(1) }
        if !icon.exists { tree(home, "home screen"); order("photo?name=\(site)-no-icon"); return XCTFail("no icon") }
        order("film?name=\(site)-\(name)")
        nap(2)
        icon.tap()
        nap(seconds)
        order("cut")
    }

    func testStart() {
        continueAfterFailure = true
        for site in (ProcessInfo.processInfo.environment["SITES"] ?? "alt").split(separator: ",").map(String.init) {
            order("line?wait=0&rate=0&off=0")
            add(site)
            start(site, "1-erster", line: "wait=0.1&rate=3000000&off=0", seconds: 14)
            start(site, "2-schnell", line: "wait=0.1&rate=3000000&off=0", seconds: 12)
            start(site, "3-mobil", line: "wait=0.5&rate=500000&off=0", seconds: 16)
            start(site, "4-ohne", line: "wait=0&rate=0&off=1", seconds: 12)
        }
    }
}
