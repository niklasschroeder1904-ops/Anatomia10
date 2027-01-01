import CoreHaptics
import SwiftUI
import UIKit
import WebKit

/// Shows the bundled Anatomin web app. All files (HTML, images, 3D models, translations) ship inside the
/// app bundle in the "Web" folder and are served through a custom URL scheme, so the app
/// works completely offline and XHR/fetch requests for the 3D models behave like on a web server.
/// The page talks to the app through seven message handlers: "haptic" (the vibrations, HapticBridge),
/// "share" (the progress backup as a file in the share sheet, ShareBridge), "splash" (the app is on screen: the
/// loading animation over the web view goes, SplashBridge), "reminders" (the mascot's reminders for the streak and
/// its Live Activity, RemindersBridge), "store" (Taler for real money, TalerStore), "voice" (the names read aloud, heard
/// on silent, too, NameVoice) and "theme" (the page's ground colour, shown where the page is pulled past its top or
/// bottom: dark in dark mode, and the look set in the app, for the next start's loading animation, ThemeBridge). Its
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
            source: "window.__anaHaptics = \(Haptics.supported ? 1 : 0); window.__anaRemind = \(Reminders.version); window.__anaVoice = 2", injectionTime: .atDocumentStart, forMainFrameOnly: true))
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
/// a tap or never appears. (WebKit ends the app when a question of the page stays without an answer.)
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

/// Shares a text as a file through the share sheet (save to Files, AirDrop ...): the progress backup.
/// The page posts { name: "anatomia-fortschritt-2026-11-19.json", text: "..." }.
final class ShareBridge: NSObject, WKScriptMessageHandler {
    static let name = "share"

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any],
              let text = body["text"] as? String,
              let view = message.webView else { return }
        let given = (body["name"] as? String) ?? ""
        let fileName = given.isEmpty ? "anatomia.json" : (given as NSString).lastPathComponent
        let url = FileManager.default.temporaryDirectory.appendingPathComponent(fileName)
        do {
            try text.write(to: url, atomically: true, encoding: .utf8)
        } catch {
            return
        }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        showOnTop(sheet, of: view)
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
