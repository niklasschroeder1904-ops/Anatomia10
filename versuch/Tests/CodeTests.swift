import XCTest

/// Does the keyboard come up by itself after "Konto anlegen", and does iOS offer the code from a notification?
final class CodeTests: XCTestCase {
    let app = XCUIApplication(bundleIdentifier: "de.anatomia.app")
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

    /// the Mac outside sends the notification of this name, as soon as it sees the file
    func push(_ k: String) { FileManager.default.createFile(atPath: "\(out)/push-\(k)", contents: Data()) }

    /// what holds the code outside the page itself: a button above the keyboard
    func offer(_ a: XCUIApplication, _ code: String, _ name: String, seconds: Int = 14) -> XCUIElement? {
        for i in 0 ..< seconds {
            sleep(1)
            if i % 3 == 0 { shot("\(name)-\(i)s") }
            let p = NSPredicate(format: "label CONTAINS %@", code)
            for q in [a.keyboards.buttons, a.keyboards.otherElements, a.keyboards.staticTexts, a.keyboards.cells, a.keyboards.keys, a.buttons] {
                let e = q.matching(p).firstMatch
                if e.exists {
                    say("\(name): angeboten nach \(i + 1) s: \(e.elementType.rawValue) „\(e.label)“ \(e.frame)")
                    shot("\(name)-angebot")
                    return e
                }
            }
        }
        say("\(name): in \(seconds) s nichts angeboten")
        for l in a.keyboards.firstMatch.debugDescription.split(separator: "\n") where l.contains("Button") || l.contains("Other") { say("   " + l.trimmingCharacters(in: .whitespaces).prefix(160)) }
        return nil
    }

    func test1Post() {
        post.launch()
        for t in ["Erlauben", "Allow"] where home.buttons[t].waitForExistence(timeout: t == "Erlauben" ? 30 : 3) { home.buttons[t].tap(); break }
        sleep(2)
        say("Post: \(post.staticTexts.allElementsBoundByIndex.map(\.label))")
        post.textFields["code"].tap()
        say("eigenes Feld: Tastatur \(post.keyboards.firstMatch.waitForExistence(timeout: 10))")
        shot("feld")
        // a field of an app's own, with the same notification and with plain English
        for (k, c) in [("de", "482913"), ("en", "605172")] {
            push("\(k)-1")
            _ = offer(post, c, "feld-\(k)")
        }
    }

    func test2App() {
        app.launchArguments = ["-AppleLanguages", "(de)", "-AppleLocale", "de_DE"]
        app.launch()
        let web = app.webViews.firstMatch
        guard web.waitForExistence(timeout: 180), web.buttons["Konto anlegen"].firstMatch.waitForExistence(timeout: 120) else { shot("kein-start"); return XCTFail("kein Start") }
        sleep(3)
        shot("willkommen")
        web.buttons["Konto anlegen"].firstMatch.tap()
        guard web.secureTextFields.firstMatch.waitForExistence(timeout: 20) else { shot("kein-formular"); return XCTFail("kein Formular") }
        shot("formular")
        say("Felder: \(web.textFields.allElementsBoundByIndex.map(\.label)) \(web.secureTextFields.allElementsBoundByIndex.map(\.label))")
        for (i, t) in ["Lisa", "lisa.beispiel@example.org"].enumerated() {
            web.textFields.element(boundBy: i).tap()
            sleep(1)
            web.textFields.element(boundBy: i).typeText(t)
        }
        web.secureTextFields.firstMatch.tap()
        sleep(2)
        shot("passwort")
        web.secureTextFields.firstMatch.typeText("geheim-123")
        shot("ausgefuellt")
        let all = web.buttons.matching(NSPredicate(format: "label == %@", "Konto anlegen")).allElementsBoundByIndex
        say("Knöpfe „Konto anlegen“: \(all.map(\.frame))")
        all.last?.tap()
        sleep(1)
        shot("nach-dem-tippen-1s")
        sleep(2)
        shot("nach-dem-tippen-3s")
        let there = app.keyboards.firstMatch.exists
        say("APP: Tastatur von selbst offen: \(there); Ziffern: \(app.keyboards.keys["1"].exists); Buchstaben: \(app.keyboards.keys["q"].exists || app.keyboards.keys["Q"].exists)")
        let field = web.textFields.firstMatch
        say("APP: Feld „\(field.label)“ hat die Tastatur: \(field.value(forKey: "hasKeyboardFocus") ?? "?")")
        if !there { field.tap(); sleep(2); shot("nach-tippen-ins-feld") }
        for (k, c) in [("en", "605172"), ("de", "482913")] {
            push("\(k)-2")
            guard let e = offer(app, c, "app-\(k)") else { continue }
            e.tap()
            sleep(3)
            shot("app-\(k)-angetippt")
            say("APP: nach dem Antippen (\(k)): Feld noch da: \(web.textFields["Code aus der Mail"].exists), steht darin: \(web.textFields.firstMatch.exists ? String(describing: web.textFields.firstMatch.value ?? "") : "-")")
        }
        shot("ende")
    }
}
