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

    /// the first thing on the screen that has one of these names (its label or its identifier)
    func find(_ names: [String], in app: XCUIApplication, wait: Double = 4) -> XCUIElement? {
        let end = Date().addingTimeInterval(wait)
        repeat {
            for n in names {
                let q = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@ OR identifier == %@", n, n))
                for i in 0..<min(q.count, 6) {
                    let e = q.element(boundBy: i)
                    if e.exists && e.frame.width > 1 && e.frame.minY >= 0 && e.frame.maxY < 874 { return e }
                }
            }
            nap(0.4)
        } while Date() < end
        print("NOT THERE", names)
        return nil
    }

    /// taps it in its middle (something lying over it gets the tap then: a hint, that goes with it)
    func tap(_ names: [String], in app: XCUIApplication, wait: Double = 4) -> Bool {
        guard let e = find(names, in: app, wait: wait) else { return false }
        print("TAP", names[0], e.label, e.elementType.rawValue, e.frame)
        e.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
        return true
    }

    func tree(_ app: XCUIApplication, _ what: String) {
        let l = app.debugDescription.split(separator: "\n").filter { $0.contains("Button,") || $0.contains("Cell,") || $0.contains("StaticText,") || $0.contains("MenuItem,") || $0.contains("Switch,") || $0.contains("Icon,") || $0.contains("TextField,") }.prefix(90)
        print("TREE \(what)\n" + l.map { String($0.trimmingCharacters(in: .whitespaces).prefix(170)) }.joined(separator: "\n") + "\nTREE END")
    }

    func add(_ site: String) {
        safari.launch()
        safari.open(URL(string: "http://localhost:8080/\(site)/")!)
        nap(12)
        order("photo?name=\(site)-1-safari")
        // Safari's hint about its menu lies over it the first time
        if find(["TipView"], in: safari, wait: 1) != nil { _ = tap(["xmark.circle.fill"], in: safari, wait: 1); nap(1) }
        // the share button: in the toolbar, or in the menu behind the three dots
        var share = tap(["ShareButton"], in: safari, wait: 1)
        for _ in 0..<3 where !share {
            _ = tap(["MoreMenuButton"], in: safari, wait: 2)
            nap(1.5)
            share = tap(["Share", "Share…", "square.and.arrow.up"], in: safari, wait: 2)
        }
        if !share { tree(safari, "menu"); order("photo?name=\(site)-2-menu") }
        nap(3)
        order("photo?name=\(site)-3-share")
        tree(safari, "share sheet")
        var there = tap(["Add to Home Screen"], in: safari, wait: 1)
        for i in 0..<5 where !there {
            if i == 0 { _ = tap(["View More", "Show More"], in: safari, wait: 1); nap(1) } else { safari.swipeUp(); nap(1) }
            there = tap(["Add to Home Screen"], in: safari, wait: 1)
        }
        if !there { tree(safari, "no button"); order("photo?name=\(site)-4-no-button") }
        nap(3)
        order("photo?name=\(site)-5-add")
        // the button works once the page's name and picture have come; then the sheet goes and the icon comes
        let add = safari.buttons["Add"].firstMatch
        for _ in 0..<60 where !(add.exists && add.isEnabled) { nap(0.5) }
        for _ in 0..<4 where add.exists {
            _ = tap(["Add"], in: safari, wait: 2)
            for _ in 0..<16 where add.exists { nap(0.5) }
        }
        for _ in 0..<30 where !home.icons[site].exists { nap(1) }
        print("ICON", home.icons[site].exists)
        nap(3)
        order("photo?name=\(site)-6-added")
    }

    /// the icon, on whichever page of the home screen it is
    func icon(_ site: String) -> XCUIElement? {
        let i = home.icons[site].firstMatch
        for n in 0..<15 {
            if i.exists && i.frame.width > 1 && i.isHittable { return i }
            if n % 5 == 0 { XCUIDevice.shared.press(.home) } else if n % 5 > 2 { home.swipeLeft() }
            nap(1.5)
        }
        return nil
    }

    func start(_ site: String, _ name: String, line: String, seconds: Double) {
        XCUIDevice.shared.press(.home)
        nap(1.5)
        order("kill")
        order("line?" + line)
        guard let i = icon(site) else { print("NO ICON", name); tree(home, "home screen"); return order("photo?name=\(site)-no-icon") }
        order("film?name=\(site)-\(name)")
        nap(2)
        i.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)).tap()
        nap(seconds)
        order("cut")
    }

    /// back to the web app after a while: the page's process is gone, the app itself is still there, so iOS shows no start picture
    /// (WebKit counts how often a page's process went, and loads the page again only if that was not just before: it forgets after half a minute)
    func again(_ site: String, _ name: String, line: String, seconds: Double) {
        nap(32)
        XCUIDevice.shared.press(.home)
        nap(2)
        order("line?" + line)
        order("drop")
        nap(3)
        guard let i = icon(site) else { print("NO ICON", name); return order("photo?name=\(site)-no-icon") }
        order("film?name=\(site)-\(name)")
        nap(2)
        i.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.4)).tap()
        nap(seconds)
        order("cut")
    }

    func testStart() {
        continueAfterFailure = true
        for site in (ProcessInfo.processInfo.environment["SITES"] ?? "alt").split(separator: ",").map(String.init) {
            order("line?wait=0&rate=0&off=0")
            add(site)
            if site == "probe" {
                for m in 1...5 { start(site, "\(m)", line: "wait=0&rate=0&off=0&mode=\(m)", seconds: 10) }
                continue
            }
            let plan = ProcessInfo.processInfo.environment["PLAN"] ?? ""
            if plan == "first" {
                start(site, "1-erster", line: "wait=0.1&rate=3000000&off=0", seconds: 12)
                start(site, "2-schnell", line: "wait=0.1&rate=3000000&off=0", seconds: 9)
                continue
            }
            // somebody who has today's version: the first start after the new one is online, and the one after that
            if site.hasPrefix("upd") {
                start(site, "1-alt", line: "wait=0.1&rate=3000000&off=0", seconds: 14)
                start(site, "2-alt", line: "wait=0.1&rate=3000000&off=0", seconds: 10)
                order("swap?site=\(site)&to=neu")
                start(site, "3-neu", line: "wait=0.1&rate=3000000&off=0", seconds: 14)
                start(site, "4-neu", line: "wait=0.1&rate=3000000&off=0", seconds: 10)
                continue
            }
            start(site, "1-erster", line: "wait=0.1&rate=3000000&off=0", seconds: 14)
            if plan == "back" {
                start(site, "2-schnell", line: "wait=0.1&rate=3000000&off=0", seconds: 10)
                again(site, "3-zurueck", line: "wait=0.1&rate=3000000&off=0", seconds: 11)
                again(site, "4-zurueck", line: "wait=0.1&rate=3000000&off=0", seconds: 11)
                again(site, "5-zurueck-mobil", line: "wait=0.5&rate=500000&off=0", seconds: 20)
                order("look?mode=dark")
                again(site, "6-zurueck-dunkel", line: "wait=0.1&rate=3000000&off=0", seconds: 11)
                again(site, "7-zurueck-dunkel", line: "wait=0.1&rate=3000000&off=0", seconds: 11)
                order("look?mode=light")
                continue
            }
            start(site, "2-schnell", line: "wait=0.1&rate=3000000&off=0", seconds: 10)
            start(site, "3-mobil", line: "wait=0.5&rate=500000&off=0", seconds: 13)
            start(site, "4-ohne", line: "wait=0&rate=0&off=1", seconds: 10)
            start(site, "5-schnell", line: "wait=0.1&rate=3000000&off=0", seconds: 10)
            order("look?mode=dark")
            start(site, "6-dunkel", line: "wait=0.1&rate=3000000&off=0", seconds: 10)
            start(site, "7-dunkel", line: "wait=0.1&rate=3000000&off=0", seconds: 10)
            order("look?mode=light")
        }
    }
}
