import XCTest

/// Does the keyboard come up by itself after "Konto anlegen", and does iOS offer the code from a notification?
final class CodeTests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "de.anatomia.app")
    let field = XCUIApplication(bundleIdentifier: "de.probe.Feld")
    let post = XCUIApplication()
    let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let out = ProcessInfo.processInfo.environment["SHOTS"] ?? NSTemporaryDirectory()
    static var n = 0

    override func setUp() { continueAfterFailure = true }

    func shot(_ name: String) {
        Self.n += 1
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(out)/\(String(format: "%02d", Self.n))-\(name).png"))
    }

    func say(_ s: String) {
        print("VERSUCH: \(s)")
        let f = "\(out)/log.txt", line = Data((s + "\n").utf8)
        if let h = FileHandle(forWritingAtPath: f) { h.seekToEndOfFile(); h.write(line); h.closeFile() } else { try? line.write(to: URL(fileURLWithPath: f)) }
    }

    /// The Mac outside sends the notification of this name as soon as it sees the file. Then: is the code offered above the keyboard?
    func offer(_ a: XCUIApplication, _ k: String, _ code: String, _ name: String) -> XCUIElement? {
        FileManager.default.createFile(atPath: "\(out)/push-\(k)-\(name)", contents: Data())
        let t = Date()
        var banner = false
        for i in 0 ..< 5 {
            sleep(1)
            shot("\(name)-\(k)-\(i)")
            banner = banner || home.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", code)).firstMatch.exists
            let e = a.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", code)).firstMatch
            if e.exists {
                say("\(name) \(k): angeboten nach \(Int(Date().timeIntervalSince(t))) s: „\(e.label)“ \(e.frame)")
                shot("\(name)-\(k)-angebot")
                return e
            }
        }
        say("\(name) \(k): Mitteilung gesehen: \(banner), in \(Int(Date().timeIntervalSince(t))) s nichts angeboten")
        return nil
    }

    /// how long until the keyboard is there, and which one it is
    @discardableResult
    func keyboard(_ name: String) -> Bool {
        let t = Date(), there = app.keyboards.firstMatch.waitForExistence(timeout: 8), s = String(format: "%.1f", Date().timeIntervalSince(t))
        sleep(1)
        shot("\(name)-tastatur")
        say("\(name): Tastatur von selbst offen: \(there) nach \(s) s; Ziffern: \(app.keyboards.keys["1"].exists); Buchstaben: \(app.keyboards.keys["q"].exists || app.keyboards.keys["Q"].exists)")
        return there
    }

    /// down to the form's button, then one tap on it
    func submit(_ web: XCUIElement, _ name: String) {
        let b = web.buttons.matching(NSPredicate(format: "label == %@", "Konto anlegen")).firstMatch
        for _ in 0 ..< 6 where !b.isHittable || b.frame.maxY > 800 {
            web.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.45)).press(forDuration: 0.05, thenDragTo: web.coordinate(withNormalizedOffset: CGVector(dx: 0.02, dy: 0.15)))
            sleep(1)
        }
        shot("\(name)-vor-dem-tippen")
        say("\(name): Tastatur vor dem Tippen offen: \(app.keyboards.firstMatch.exists), Knopf \(b.frame)")
        b.tap()
    }

    func test1Post() {
        post.launch()
        for t in ["Erlauben", "Allow"] where home.buttons[t].waitForExistence(timeout: t == "Erlauben" ? 30 : 3) { home.buttons[t].tap(); break }
        sleep(2)
        say("Post: \(post.staticTexts.allElementsBoundByIndex.map(\.label))")
    }

    /// the same with a field of Apple's own, to compare
    func test2Feld() {
        field.launch()
        field.textFields["code"].tap()
        say("Feld: Tastatur \(field.keyboards.firstMatch.waitForExistence(timeout: 10))")
        for (k, c) in [("en", "605172"), ("de", "482913")] { _ = offer(field, k, c, "feld") }
    }

    func test3App() {
        app.launchArguments = ["-AppleLanguages", "(de)", "-AppleLocale", "de_DE"]
        app.launch()
        let web = app.webViews.firstMatch
        guard web.waitForExistence(timeout: 180), web.buttons["Konto anlegen"].firstMatch.waitForExistence(timeout: 120) else { shot("kein-start"); return XCTFail("kein Start") }
        sleep(3)
        web.buttons["Konto anlegen"].firstMatch.tap()
        guard web.secureTextFields.firstMatch.waitForExistence(timeout: 20) else { shot("kein-formular"); return XCTFail("kein Formular") }
        sleep(2)
        shot("formular")

        // with no keyboard open before
        submit(web, "zu")
        XCTAssertTrue(keyboard("zu"), "die Tastatur ging nicht von selbst auf")
        for (k, c) in [("en", "605172"), ("de", "482913")] {
            guard let e = offer(app, k, c, "app") else { continue }
            e.tap()
            sleep(3)
            shot("app-\(k)-angetippt")
        }

        // once more, this time out of the field for the password
        if web.buttons["Andere E-Mail-Adresse"].exists {
            web.buttons["Andere E-Mail-Adresse"].tap()
            if web.secureTextFields.firstMatch.waitForExistence(timeout: 10) {
                sleep(1)
                web.secureTextFields.firstMatch.tap()
                sleep(2)
                shot("passwort")
                submit(web, "offen")
                keyboard("offen")
            }
        }

        // the digits typed with a finger: the sixth one signs in
        for z in "482913" where app.keyboards.keys[String(z)].exists { app.keyboards.keys[String(z)].tap() }
        shot("getippt")
        let hello = web.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "Hallo Lisa")).firstMatch
        say("nach sechs getippten Ziffern angemeldet: \(hello.waitForExistence(timeout: 15))")
        shot("ende")
    }
}
