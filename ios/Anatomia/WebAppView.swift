import CoreHaptics
import SwiftUI
import UIKit
import WebKit

/// Shows the bundled Anatomigo web app. All files (HTML, images, 3D models, translations) ship inside the
/// app bundle in the "Web" folder and are served through a custom URL scheme, so the app
/// works completely offline and XHR/fetch requests for the 3D models behave like on a web server.
/// The page talks to the app through five message handlers: "haptic" (vibration patterns, HapticBridge),
/// "share" (the progress backup as a file in the share sheet, ShareBridge), "splash" (the app is on screen: the
/// loading animation over the web view goes, SplashBridge), "reminders" (the mascot's reminders for the streak and
/// its Live Activity, RemindersBridge) and "theme" (the page's ground colour, shown where the page is pulled past its
/// top or bottom: dark in dark mode, ThemeBridge). Its alert() and confirm() dialogs are shown as native
/// alerts (Coordinator) - a WKWebView shows none on its own. Until the page has loaded, the web view is the blue of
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
        config.userContentController.add(ShareBridge(), name: ShareBridge.name)
        config.userContentController.add(SplashBridge(splash: splash), name: SplashBridge.name)
        config.userContentController.add(RemindersBridge(), name: RemindersBridge.name)
        config.userContentController.add(ThemeBridge(coordinator: context.coordinator), name: ThemeBridge.name)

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
            // the status bar, and the blur reached into the "Anatomigo." title at the top of the home screen
            webView.scrollView.topEdgeEffect.isHidden = true
        }
        #endif
        Reminders.shared.webView = webView
        webView.load(URLRequest(url: Self.startURL))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    /// Shows the page's alert(), confirm() and prompt() as native alerts, and sets the colour behind the page.
    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate {
        /// the blue of the launch screen and of the page's loading screen (#1E2836)
        static let startColor = UIColor(red: 0.118, green: 0.157, blue: 0.212, alpha: 1)
        /// the page's light ground (#F4F6FB): shows where the page is pulled past its top or bottom, until the page
        /// reports its own (ThemeBridge)
        static let pageColor = UIColor(red: 0.957, green: 0.965, blue: 0.984, alpha: 1)
        private let splash: SplashModel
        private var lastRestart = Date.distantPast
        /// the ground the page reported last (dark in dark mode, a theme's colour)
        private var ground: UIColor?

        init(splash: SplashModel) {
            self.splash = splash
            super.init()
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
            if webView.url != nil {
                webView.reload()
            } else {
                webView.load(URLRequest(url: WebAppView.startURL))
            }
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
/// bottom instead of a light ground.
final class ThemeBridge: NSObject, WKScriptMessageHandler {
    static let name = "theme"
    private weak var coordinator: WebAppView.Coordinator?

    init(coordinator: WebAppView.Coordinator) {
        self.coordinator = coordinator
        super.init()
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let hex = message.body as? String, let color = Self.color(hex), let webView = message.webView else { return }
        coordinator?.setGround(color, of: webView)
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

/// Plays the app's vibration patterns. The page posts one pattern as a list of steps
/// [kind, delay in ms, strength 0...1, length in s]: a tap ("light", "medium", "heavy", "soft", "rigid"),
/// the system's patterns ("success", "warning", "error"), the lightest tick ("select") or a longer
/// vibration ("buzz", with Core Haptics).
final class HapticBridge: NSObject, WKScriptMessageHandler {
    static let name = "haptic"

    private let taps: [String: UIImpactFeedbackGenerator] = [
        "light": UIImpactFeedbackGenerator(style: .light),
        "medium": UIImpactFeedbackGenerator(style: .medium),
        "heavy": UIImpactFeedbackGenerator(style: .heavy),
        "soft": UIImpactFeedbackGenerator(style: .soft),
        "rigid": UIImpactFeedbackGenerator(style: .rigid),
    ]
    private let notification = UINotificationFeedbackGenerator()
    private let selection = UISelectionFeedbackGenerator()
    private lazy var engine: CHHapticEngine? = {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics,
              let engine = try? CHHapticEngine() else { return nil }
        engine.isAutoShutdownEnabled = true
        engine.resetHandler = { [weak engine] in
            _ = try? engine?.start()
        }
        return engine
    }()

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let steps = message.body as? [Any] else { return }
        taps.values.forEach { $0.prepare() }
        notification.prepare()
        for case let step as [Any] in steps {
            guard let kind = step.first as? String else { continue }
            let delay = Self.number(step, 1) ?? 0
            let strength = Self.number(step, 2)
            let length = Self.number(step, 3)
            DispatchQueue.main.asyncAfter(deadline: .now() + delay / 1000) { [weak self] in
                self?.play(kind, strength: strength, length: length)
            }
        }
    }

    private static func number(_ step: [Any], _ index: Int) -> Double? {
        step.count > index ? (step[index] as? NSNumber)?.doubleValue : nil
    }

    private func play(_ kind: String, strength: Double?, length: Double?) {
        switch kind {
        case "success": notification.notificationOccurred(.success)
        case "warning": notification.notificationOccurred(.warning)
        case "error": notification.notificationOccurred(.error)
        case "select": selection.selectionChanged()
        case "buzz": buzz(strength: strength ?? 0.8, length: length ?? 0.3)
        default:
            guard let tap = taps[kind] else { return }
            if let strength = strength {
                tap.impactOccurred(intensity: CGFloat(min(max(strength, 0), 1)))
            } else {
                tap.impactOccurred()
            }
        }
    }

    /// A longer vibration with Core Haptics; a heavy tap where the device has none.
    private func buzz(strength: Double, length: Double) {
        guard let engine = engine else {
            taps["heavy"]?.impactOccurred()
            return
        }
        do {
            let event = CHHapticEvent(
                eventType: .hapticContinuous,
                parameters: [
                    CHHapticEventParameter(parameterID: .hapticIntensity, value: Float(min(max(strength, 0), 1))),
                    CHHapticEventParameter(parameterID: .hapticSharpness, value: 0.35),
                ],
                relativeTime: 0,
                duration: length
            )
            let pattern = try CHHapticPattern(events: [event], parameters: [])
            try engine.start()
            try engine.makePlayer(with: pattern).start(atTime: CHHapticTimeImmediate)
        } catch {
            taps["heavy"]?.impactOccurred()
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
