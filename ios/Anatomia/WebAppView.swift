import CoreHaptics
import LinkPresentation
import SwiftUI
import UIKit
import WebKit

/// Shows the bundled Anatomin web app. All files (HTML, images, 3D models, translations) ship inside the
/// app bundle in the "Web" folder and are served through a custom URL scheme, so the app
/// works completely offline and XHR/fetch requests for the 3D models behave like on a web server.
/// The page talks to the app through seven message handlers: "haptic" (the vibrations, HapticBridge),
/// "share" (the progress backup as a file and the own figure as a picture, in the share sheet, ShareBridge), "splash" (the
/// app is on screen: the loading animation over the web view goes, SplashBridge), "reminders" (the mascot's reminders for the
/// streak and its Live Activity, RemindersBridge), "store" (Taler for real money, TalerStore), "voice" (the names read
/// aloud, heard on silent, too, NameVoice) and "theme" (the page's ground colour, shown where the page is pulled past its top
/// or bottom: dark in dark mode, and the look set in the app, for the next start's loading animation, ThemeBridge). Its
/// alert() and confirm() dialogs are shown as native alerts (Coordinator) - a WKWebView shows none on its own. Until the page has loaded, the web view is the blue of
/// the launch screen and of the loading animation.
struct WebAppView: UIViewRepresentable {
    static let startURL = URL(string: "\(BundleSchemeHandler.scheme)://app/index.html")!
    /// the loading animation over the web view (AnatomiaApp, SplashView)
    let splash: SplashModel

    func makeCoordinator() -> Coordinator {
        Coordinator(splash: splash)
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true
        config.userContentController.add(HapticBridge(), name: HapticBridge.name)
        // an iPad has nothing to vibrate with: the page then leaves the vibration out of its settings
        config.userContentController.addUserScript(WKUserScript(
            source: "window.__anaHaptics = \(Haptics.supported ? 1 : 0); window.__anaRemind = \(Reminders.version); window.__anaVoice = 2; window.__anaShare = \(ShareBridge.version)", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(ShareBridge(), name: ShareBridge.name)
        config.userContentController.add(SplashBridge(splash: splash), name: SplashBridge.name)
        config.userContentController.add(RemindersBridge(), name: RemindersBridge.name)
        config.userContentController.add(ThemeBridge(coordinator: context.coordinator), name: ThemeBridge.name)
        config.userContentController.add(TalerStore.shared, name: TalerStore.name)
        config.userContentController.add(NameVoice.shared, name: NameVoice.name)

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = context.coordinator
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = Coordinator.startColor
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        #if DEBUG
        if #available(iOS 16.4, *) {
            // lets Safari's Web Inspector attach while debugging (not in the App Store)
            webView.isInspectable = true
        }
        #endif
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            // no soft blur over the top of the page (iOS 26's scroll edge effect): the page draws its own ground under
            // the status bar, and the blur reached into the "Anatomin." title at the top of the home screen
            webView.scrollView.topEdgeEffect.isHidden = true
        }
        #endif
        Reminders.shared.webView = webView
        TalerStore.shared.webView = webView
        context.coordinator.load(webView)
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    /// Shows the page's alert(), confirm() and prompt() as native alerts, and sets the colour behind the page.
    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate {
        /// the blue of the launch screen, the middle of the loading animation's ground (light and dark, in the asset catalog)
        static let startColor = UIColor(named: "LaunchBackground") ?? UIColor(red: 0.173, green: 0.357, blue: 0.906, alpha: 1)
        /// the page's light ground (#F4F6FB): shows where the page is pulled past its top or bottom, until the page
        /// reports its own (ThemeBridge)
        static let pageColor = UIColor(red: 0.957, green: 0.965, blue: 0.984, alpha: 1)
        private let splash: SplashModel
        private var lastRestart = Date.distantPast
        /// the ground the page reported last (dark in dark mode, a theme's colour)
        private var ground: UIColor?
        /// the web view whose page waits until the app is opened, and since when (load)
        private weak var waiting: WKWebView?
        private var waitingSince = Date()

        init(splash: SplashModel) {
            self.splash = splash
            super.init()
        }

        /// Loads the page, but only for someone who is there. iOS also starts the app in the background (as a Live Activity begins, for
        /// a notification's button), and may end the page's process while the app waits there: then the page waits until the app is
        /// opened. Loaded at midnight, it would show to nobody what it shows only once: that a Serien-Schutz has saved the streak.
        func load(_ webView: WKWebView) {
            guard UIApplication.shared.applicationState == .background else { return loadNow(webView) }
            waiting = webView
            waitingSince = Date()
            for name in [UIApplication.willEnterForegroundNotification, UIApplication.didBecomeActiveNotification] {
                NotificationCenter.default.addObserver(self, selector: #selector(opened), name: name, object: nil)
            }
        }

        @objc private func opened() {
            NotificationCenter.default.removeObserver(self)
            guard let webView = waiting else { return }
            waiting = nil
            // the loading animation from its beginning (an ordinary start can count as in the background for its first moment, too:
            // there it has just begun)
            if Date().timeIntervalSince(waitingSince) > 1 { splash.show() }
            loadNow(webView)
        }

        private func loadNow(_ webView: WKWebView) {
            if webView.url != nil {
                webView.reload()
            } else {
                webView.load(URLRequest(url: WebAppView.startURL))
            }
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            paint(webView, ground ?? Self.pageColor)
        }

        /// A tapped link that leaves the app (an e-mail address, another website: the legal pages have them) opens in Mail
        /// or Safari. The app's window only ever shows its own page.
        func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard let url = navigationAction.request.url,
                  ["https", "http", "mailto"].contains(url.scheme?.lowercased() ?? ""),
                  navigationAction.targetFrame?.isMainFrame ?? true else { return .allow }
            UIApplication.shared.open(url, options: [:], completionHandler: nil)
            return .cancel
        }

        /// The page's ground behind it: where it is pulled past its top or bottom.
        func setGround(_ color: UIColor, of webView: WKWebView) {
            ground = color
            paint(webView, color)
        }

        private func paint(_ webView: WKWebView, _ color: UIColor) {
            webView.backgroundColor = color
            webView.scrollView.backgroundColor = color
            if #available(iOS 15.0, *) {
                webView.underPageBackgroundColor = color
            }
        }

        /// iOS may end the page's process (e.g. while the app waits in the background): load the page again instead of
        /// leaving the screen empty, but not over and over if it keeps ending at once
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            guard Date().timeIntervalSince(lastRestart) > 15 else { return }
            lastRestart = Date()
            splash.show()
            webView.backgroundColor = Self.startColor
            load(webView)
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
            let answer = DialogAnswer<Void>(()) { _ in completionHandler() }
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in answer.give(()) })
            showOnTop(alert, of: webView)
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                     initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
            let answer = DialogAnswer(false, reply: completionHandler)
            let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: Self.cancelTitle, style: .cancel) { _ in answer.give(false) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in answer.give(true) })
            showOnTop(alert, of: webView)
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String,
                     defaultText: String?, initiatedByFrame frame: WKFrameInfo,
                     completionHandler: @escaping (String?) -> Void) {
            let answer = DialogAnswer<String?>(nil, reply: completionHandler)
            let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
            alert.addTextField { field in field.text = defaultText }
            alert.addAction(UIAlertAction(title: Self.cancelTitle, style: .cancel) { _ in answer.give(nil) })
            alert.addAction(UIAlertAction(title: "OK", style: .default) { [weak alert] _ in
                answer.give(alert?.textFields?.first?.text)
            })
            showOnTop(alert, of: webView)
        }

        static var cancelTitle: String {
            let lang = String((Locale.preferredLanguages.first ?? "").prefix(2))
            switch lang {
            case "de": return "Abbrechen"
            case "es": return "Cancelar"
            case "sv", "nb", "no", "nn": return "Avbryt"
            case "fr": return "Annuler"
            case "it": return "Annulla"
            case "pl": return "Anuluj"
            default: return "Cancel"
            }
        }
    }
}

/// The page reports that the app is on screen (or that it could not start): the loading animation goes.
final class SplashBridge: NSObject, WKScriptMessageHandler {
    static let name = "splash"
    private weak var splash: SplashModel?

    init(splash: SplashModel) {
        self.splash = splash
        super.init()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        splash?.done()
    }
}

/// The page's ground colour ("#RRGGBB", e.g. #11161E in dark mode), shown where the page is pulled past its top or
/// bottom instead of a light ground; behind it, after a "|", the look set in the app ("auto", "light" or "dark", AppLook).
final class ThemeBridge: NSObject, WKScriptMessageHandler {
    static let name = "theme"
    private weak var coordinator: WebAppView.Coordinator?

    init(coordinator: WebAppView.Coordinator) {
        self.coordinator = coordinator
        super.init()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // the ground's colour and the look set in the app: "#11161E|auto"
        let parts = (message.body as? String ?? "").split(separator: "|").map(String.init)
        guard let hex = parts.first, let color = Self.color(hex), let webView = message.webView else { return }
        coordinator?.setGround(color, of: webView)
        if parts.count > 1 {
            AppLook.keep(parts[1])
        }
    }

    static func color(_ hex: String) -> UIColor? {
        let digits = hex.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: "#", with: "")
        guard digits.count == 6, let value = UInt32(digits, radix: 16) else { return nil }
        return UIColor(red: CGFloat((value >> 16) & 0xFF) / 255,
                       green: CGFloat((value >> 8) & 0xFF) / 255,
                       blue: CGFloat(value & 0xFF) / 255,
                       alpha: 1)
    }
}

/// The answer to a dialog of the page, given exactly once: what was tapped, or the default when the dialog goes without
/// a tap or never appears. (WebKit ends the app when a question of the page stays without an answer.) The share sheet for a
/// picture answers the same way (ShareBridge).
final class DialogAnswer<Value> {
    private let standard: Value
    private var reply: ((Value) -> Void)?

    init(_ standard: Value, reply: @escaping (Value) -> Void) {
        self.standard = standard
        self.reply = reply
    }

    func give(_ value: Value) {
        reply?(value)
        reply = nil
    }

    deinit {
        guard let reply = reply else { return }
        let standard = self.standard
        DispatchQueue.main.async { reply(standard) }
    }
}

/// The view controller on top, to show alerts and the share sheet from.
func topViewController(_ root: UIViewController?) -> UIViewController? {
    var top = root
    while let presented = top?.presentedViewController {
        top = presented
    }
    return top
}

/// Shows an alert or a sheet over what is on screen. While something is still coming or going there (the share sheet,
/// the file picker after a choice) iOS would drop it: then a moment later, after three seconds at the latest.
func showOnTop(_ controller: UIViewController, of view: UIView, tries: Int = 20) {
    guard let top = topViewController(view.window?.rootViewController) else { return }
    let moving = top.isBeingPresented || top.isBeingDismissed || top.transitionCoordinator != nil
    if moving && tries > 0 {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
            showOnTop(controller, of: view, tries: tries - 1)
        }
    } else {
        top.present(controller, animated: true)
    }
}

/// Plays the app's vibrations with Core Haptics (every iPhone this app runs on has it, no iPad). A vibration is a list of
/// strokes: a tap [at, strength, edge] or a hum [at, strength, edge, length, strength at its end, edge at its end]. Times
/// are in seconds, strength and edge go from 0 to 1 (edge 0: dull as a thud, 1: sharp as a click). What each event feels
/// like stands in the page (HAP_SETS in index.html); the app itself only plays that of its start screen.
final class Haptics {
    static let shared = Haptics()
    static let supported = CHHapticEngine.capabilitiesForHardware().supportsHaptics
    private static let switchKey = "vibration"

    private var engine: CHHapticEngine?
    private var players: [CHHapticPatternPlayer] = []

    /// The switch in the page's settings, kept for the next start: the start screen comes before the page.
    var isOn: Bool {
        get { UserDefaults.standard.object(forKey: Self.switchKey) as? Bool ?? true }
        set { UserDefaults.standard.set(newValue, forKey: Self.switchKey) }
    }

    /// The start screen: a firm click as the two halves of the head meet, `clap` seconds from now, then a heartbeat (as
    /// hapBeat in the page).
    func startScreen(clap: Double, beat: Double) {
        guard isOn else { return }
        play([[clap, 1, 0.65], [clap + 0.045, 0.45, 0.2], [beat, 0.6, 0.15], [beat + 0.13, 0.38, 0.1]])
    }

    /// Plays the strokes; what still vibrates ends.
    func play(_ strokes: [[Double]]) {
        #if DEBUG
        // the simulator has nothing to vibrate with, there the patterns are only made (the check at GitHub reads this)
        do {
            let made = try Self.patterns(strokes)
            NSLog("Haptics: %d strokes, %d patterns", strokes.count, made.count)
        } catch {
            NSLog("Haptics: failed %@ %@", String(describing: strokes), String(describing: error))
        }
        #endif
        guard Self.supported else { return }
        do {
            try start(strokes)
        } catch {
            // iOS ends the engine now and then (a call, another app's sound): once more with a new one
            engine = nil
            players = []
            try? start(strokes)
        }
    }

    private func start(_ strokes: [[Double]]) throws {
        let engine = try self.engine ?? Self.makeEngine()
        self.engine = engine
        try engine.start()
        players.forEach { try? $0.stop(atTime: CHHapticTimeImmediate) }
        players = try Self.patterns(strokes).map { try engine.makePlayer(with: $0) }
        // several at the same moment: a hundredth of a second ahead, so that none comes late
        let time = players.count > 1 ? engine.currentTime + 0.01 : CHHapticTimeImmediate
        for player in players {
            try player.start(atTime: time)
        }
    }

    private static func makeEngine() throws -> CHHapticEngine {
        let engine = try CHHapticEngine()
        // no sound of its own: music that is playing and the page's sounds are left alone
        engine.playsHapticsOnly = true
        // rests by itself when nothing vibrates
        engine.isAutoShutdownEnabled = true
        return engine
    }

    /// The taps make one pattern. Each hum is one of its own: the curves for its strength and its edge would change
    /// everything else in the same pattern as well.
    static func patterns(_ strokes: [[Double]]) throws -> [CHHapticPattern] {
        func unit(_ value: Double) -> Float { Float(min(max(value, 0), 1)) }
        var taps: [CHHapticEvent] = []
        var patterns: [CHHapticPattern] = []
        for stroke in strokes where stroke.count >= 3 {
            let (at, strength, edge) = (max(0, stroke[0]), stroke[1], stroke[2])
            guard stroke.count >= 6 else {
                taps.append(CHHapticEvent(eventType: .hapticTransient, parameters: [
                    CHHapticEventParameter(parameterID: .hapticIntensity, value: unit(strength)),
                    CHHapticEventParameter(parameterID: .hapticSharpness, value: unit(edge)),
                ], relativeTime: at))
                continue
            }
            let (length, lastStrength, lastEdge) = (min(max(stroke[3], 0.03), 5), stroke[4], stroke[5])
            let top = max(strength, lastStrength, 0.01)
            let hum = CHHapticEvent(eventType: .hapticContinuous, parameters: [
                CHHapticEventParameter(parameterID: .hapticIntensity, value: unit(top)),
                CHHapticEventParameter(parameterID: .hapticSharpness, value: unit(edge)),
            ], relativeTime: at, duration: length)
            // the strength curve multiplies, the edge curve adds
            let swell = CHHapticParameterCurve(parameterID: .hapticIntensityControl, controlPoints: [
                CHHapticParameterCurve.ControlPoint(relativeTime: 0, value: unit(strength / top)),
                CHHapticParameterCurve.ControlPoint(relativeTime: length, value: unit(lastStrength / top)),
            ], relativeTime: at)
            let turn = CHHapticParameterCurve(parameterID: .hapticSharpnessControl, controlPoints: [
                CHHapticParameterCurve.ControlPoint(relativeTime: 0, value: 0),
                CHHapticParameterCurve.ControlPoint(relativeTime: length, value: unit(lastEdge) - unit(edge)),
            ], relativeTime: at)
            patterns.append(try CHHapticPattern(events: [hum], parameterCurves: [swell, turn]))
        }
        if !taps.isEmpty {
            patterns.append(try CHHapticPattern(events: taps, parameters: []))
        }
        return patterns
    }
}

/// The page's vibrations: { p: [stroke, ...] } plays one (see Haptics), { on: true or false } is the switch in its settings.
final class HapticBridge: NSObject, WKScriptMessageHandler {
    static let name = "haptic"

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if let on = body["on"] as? Bool {
            Haptics.shared.isOn = on
        }
        if let strokes = body["p"] as? [[NSNumber]] {
            Haptics.shared.play(strokes.map { stroke in stroke.map { $0.doubleValue } })
        }
    }
}

/// Shares through the share sheet what the page posts. A text goes as a file (save to Files, AirDrop ...): the progress
/// backup, { name: "anatomia-fortschritt-2026-11-19.json", text: "..." }. It gets no answer.
/// A picture (the card with the own figure, the streak and the level) comes as base64:
/// { image: "data:image/png;base64,...", name: "anatomin-serie-12.png", title: "...", text: "...", url: "https://..." }.
/// It goes alone: with a text or a link beside it Instagram can be missing in the sheet and WhatsApp often sends only one of
/// the two, so what everybody should see stands on the picture itself: the app's icon and its name. Text and link are for a
/// picture that cannot be used (SharedPicture). When the sheet has closed the page hears
/// window.__anaShared({ ok: true, type: "com.apple.UIKit.activity.Mail" }); some targets say ok after "Cancel", too.
final class ShareBridge: NSObject, WKScriptMessageHandler {
    static let name = "share"
    /// what the page may count on (window.__anaShare): 2 takes pictures, too, and answers
    static let version = 2
    /// a picture is on its way, from the tap until its sheet has closed: a second tap meanwhile does nothing
    private var busy = false

    /// What iOS has said about one sheet so far.
    private final class Outcome {
        var done = false
        var type: UIActivity.ActivityType?
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let view = message.webView else { return }
        if body["image"] != nil {
            sharePicture(body.compactMapValues { $0 as? String }, of: view)
            return
        }
        guard let text = body["text"] as? String else { return }
        let given = (body["name"] as? String) ?? ""
        let fileName = given.isEmpty ? "anatomia.json" : (given as NSString).lastPathComponent
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(fileName)
        do {
            try text.write(to: url, atomically: true, encoding: .utf8)
        } catch {
            return
        }
        showOnTop(makeSheet(url, of: view), of: view)
    }

    /// The sheet; on an iPad it points at the middle of the page.
    private func makeSheet(_ item: Any, of view: UIView) -> UIActivityViewController {
        let sheet = UIActivityViewController(activityItems: [item], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        return sheet
    }

    private func sharePicture(_ given: [String: String], of view: WKWebView) {
        guard !busy else { return }
        busy = true
        Task { @MainActor in
            // a text of millions of characters: read and written away from the main thread
            let file = await Task.detached(priority: .userInitiated) {
                try? SharedPicture(given["image"] ?? "")?.write(named: given["name"] ?? "")
            }.value
            // the page is told once, also when the sheet goes without a word or never appears
            let answer = DialogAnswer(Self.report(false, nil)) { report in
                self.busy = false
                view.evaluateJavaScript(report, completionHandler: nil)
                guard let folder = file?.deletingLastPathComponent() else { return }
                // whoever got the picture may still be reading it
                DispatchQueue.main.asyncAfter(deadline: .now() + 60) {
                    try? FileManager.default.removeItem(at: folder)
                }
            }
            let item: Any
            if let file = file {
                item = PictureItem(file, title: given["title"] ?? "")
            } else {
                let text = [given["text"], given["url"]].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " ")
                guard !text.isEmpty else { return }
                item = text
            }
            let sheet = makeSheet(item, of: view)
            let outcome = Outcome()
            sheet.completionWithItemsHandler = { [weak sheet] type, done, _, _ in
                // iOS can speak several times while the sheet is there: something was shared and it stays open, or a target was
                // opened and left again. What was shared stays shared, and the page hears it when the sheet goes.
                if done || !outcome.done {
                    outcome.done = done
                    outcome.type = type
                }
                Task { @MainActor [weak sheet] in
                    // on its way out is enough right now, but not later: a finger can pull the sheet down and let it go again
                    if sheet?.isBeingDismissed != true {
                        while sheet?.presentingViewController != nil {
                            try? await Task.sleep(nanoseconds: 500_000_000)
                        }
                    }
                    answer.give(Self.report(outcome.done, outcome.type))
                }
            }
            showOnTop(sheet, of: view)
        }
    }

    /// The call in the page: whether iOS says that it was shared, and where to ("" when the sheet was just closed).
    static func report(_ done: Bool, _ type: UIActivity.ActivityType?) -> String {
        let told: [String: Any] = ["ok": done, "type": type?.rawValue ?? ""]
        guard let data = try? JSONSerialization.data(withJSONObject: told, options: .sortedKeys),
              let json = String(data: data, encoding: .utf8) else { return "null" }
        return "window.__anaShared && window.__anaShared(\(json)); null"
    }
}

/// A picture as the page posts it: base64 of a PNG or JPEG, with or without "data:image/png;base64," in front. Nil when it is
/// broken, too large or something else. It needs nothing of the app, so it can be read on any thread and in a test.
struct SharedPicture {
    /// twelve megabytes, far more than the page's card has
    static let most = 12 * 1024 * 1024
    let data: Data
    /// "png" or "jpg", from the first bytes, whatever the page calls it
    let ending: String

    init?(_ text: String, most: Int = SharedPicture.most) {
        var base64 = text[...]
        if text.hasPrefix("data:") {
            guard let comma = text.prefix(100).firstIndex(of: ",") else { return nil }
            base64 = text[text.index(after: comma)...]
        }
        // four characters hold three bytes: what is too large is not even decoded
        guard base64.utf8.count <= most / 3 * 4, let data = Data(base64Encoded: String(base64)) else { return nil }
        if data.starts(with: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) {
            ending = "png"
        } else if data.starts(with: [0xFF, 0xD8, 0xFF]) {
            ending = "jpg"
        } else {
            return nil
        }
        guard UIImage(data: data) != nil else { return nil }
        self.data = data
    }

    /// Writes it into a new folder of its own in the temporary directory: it keeps its name, and two never meet.
    func write(named name: String) throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(fileName(name))
        try data.write(to: file, options: .atomic)
        return file
    }

    /// The page's name for it without a folder, with the ending that fits. Only plain letters, digits, - and _ stay:
    /// AirDrop can fail with accents.
    func fileName(_ given: String) -> String {
        let name = ((given as NSString).lastPathComponent as NSString).deletingPathExtension
        let plain = String(name.prefix(60).map { $0.isASCII && ($0.isLetter || $0.isNumber) || $0 == "_" ? $0 : "-" })
            .trimmingCharacters(in: CharacterSet(charactersIn: "-"))
        return (plain.isEmpty ? "anatomin" : plain) + "." + ending
    }
}

/// The picture as the share sheet gets it: a file with a name, which nearly every target takes (Photos, Files, AirDrop, a mail,
/// the chats). The sheet's head shows the title and the picture; the title is also the subject of a mail.
final class PictureItem: NSObject, UIActivityItemSource {
    /// These get the picture itself: what is copied is often pasted when the file has long gone, and Threads and Bluesky can
    /// take a file for a link and show where it lies instead of the picture.
    private static let asPicture: Set<UIActivity.ActivityType> = [
        .copyToPasteboard,
        UIActivity.ActivityType(rawValue: "com.burbn.barcelona.ShareExtension"),
        UIActivity.ActivityType(rawValue: "xyz.blueskyweb.app.Share-with-Bluesky"),
    ]
    private let file: URL
    private let title: String

    init(_ file: URL, title: String) {
        self.file = file
        self.title = title.isEmpty ? "Anatomin" : title
        super.init()
    }

    func activityViewControllerPlaceholderItem(_ activityViewController: UIActivityViewController) -> Any {
        file
    }

    func activityViewController(_ activityViewController: UIActivityViewController,
                                itemForActivityType activityType: UIActivity.ActivityType?) -> Any? {
        if let type = activityType, Self.asPicture.contains(type),
           let data = try? Data(contentsOf: file), let image = UIImage(data: data) {
            return image
        }
        return file
    }

    func activityViewController(_ activityViewController: UIActivityViewController,
                                subjectForActivityType activityType: UIActivity.ActivityType?) -> String {
        title
    }

    func activityViewControllerLinkMetadata(_ activityViewController: UIActivityViewController) -> LPLinkMetadata? {
        let head = LPLinkMetadata()
        head.title = title
        // the small line below the title: the file's name, without the folders it lies in
        head.originalURL = URL(fileURLWithPath: file.lastPathComponent)
        head.imageProvider = NSItemProvider(contentsOf: file)
        head.iconProvider = head.imageProvider
        return head
    }
}

/// Serves files from the bundled "Web" folder for URLs like anatomia://app/index.html.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "anatomia"

    private let root: URL = {
        let url = Bundle.main.resourceURL!.appendingPathComponent("Web", isDirectory: true)
        return url.standardizedFileURL
    }()

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL

        guard file.path.hasPrefix(root.path), let data = try? Data(contentsOf: file) else {
            let response = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/plain"])!
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didReceive(Data("Not found".utf8))
            urlSchemeTask.didFinish()
            return
        }

        let headers = [
            "Content-Type": Self.mimeType(for: file.pathExtension),
            "Content-Length": String(data.count),
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-cache",
        ]
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
        urlSchemeTask.didReceive(response)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // responses are delivered synchronously in start(), nothing to cancel
    }

    static func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json"
        case "webmanifest": return "application/manifest+json"
        case "jpg", "jpeg": return "image/jpeg"
        case "png": return "image/png"
        case "webp": return "image/webp"
        case "svg": return "image/svg+xml"
        case "glb": return "model/gltf-binary"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
