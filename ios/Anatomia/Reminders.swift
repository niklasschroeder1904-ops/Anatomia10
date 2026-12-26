import UIKit
import UserNotifications
import WebKit
import WidgetKit

/// What the page sends to the "reminders" bridge, as a JSON text: the plan of the mascot's reminders ("plan"), an
/// example to see now ("test"), the question what iOS allows ("status"), or the wish to open the app's notification
/// settings ("settings"). The page writes all texts in its language.
struct ReminderMessage: Decodable {
    var type: String
    var on: Bool?
    var live: Bool?
    /// false until the first lesson is done: only then iOS asks whether the app may send notifications
    var ask: Bool?
    var done: Bool?
    var items: [ReminderItem]?
    var snooze: ReminderText?
    var actions: ReminderActions?
    var example: ReminderText?
    var activity: ReminderActivity?
    var demo: ReminderActivity?
    /// the countdown of today and the next days, for "Countdown starten" (StartCountdownIntent) without the app open
    var days: [ReminderActivity]?
    /// what the widget shows today and on the next days
    var widget: WidgetPlan?
}

/// One reminder: when (ms since 1970), what it says, the mascot's mood (for its picture), how pressing (0 ... 6).
/// "kind": "account" for the word to someone who learns without an account that one keeps the progress: it has a button
/// of its own and no badge, and a tap opens the form of a new account; "versus" for a duel or a joint challenge with a
/// friend: a tap opens their page.
struct ReminderItem: Decodable {
    var id: String
    var at: Double
    var title: String
    var body: String
    var mood: String?
    var level: Int?
    var kind: String?
}

struct ReminderText: Codable {
    var title: String
    var body: String
}

/// The two buttons of a reminder: learn now, remind me in 30 minutes; and the one of the word on an account.
struct ReminderActions: Codable {
    var learn: String
    var later: String
    var account: String?
}

/// What "Countdown starten" needs when it runs without the app open: the switches and the page's countdown per day.
struct SavedCountdown: Codable {
    var on: Bool
    var live: Bool
    var days: [ReminderActivity]
}

/// The streak's Live Activity as the page plans it (times in ms since 1970). "keep": a countdown already shown stays
/// (started before 22:00 by the automation), "day": the day it is for ("2026-12-15", in the plan's "days").
struct ReminderActivity: Codable {
    var day: String?
    var want: Bool
    var keep: Bool?
    var done: Bool
    var streak: Int
    var level: Int
    var start: Double
    var deadline: Double
    var title: String
    var message: String
    var until: String
    var lostTitle: String
    var lostMessage: String
}

/// The mascot's reminders for the streak: local notifications as the page plans them, mild in the morning and more and
/// more pressing towards midnight while the day's lesson is open, each at about its time (the page moves it some minutes), with the mascot's picture, the buttons "learn now"
/// and "remind me in 30 minutes" and the red badge on the app's icon. Every plan replaces the one before (unchanged
/// reminders stay as they are); once the day's lesson is done, the reminders already shown go and the badge with them.
/// The streak's Live Activity goes with the plan (StreakActivityController).
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Reminders()
    static let category = "ana.streak"
    static let learnAction = "ana.learn"
    static let laterAction = "ana.later"
    static let accountCategory = "ana.account"
    static let accountAction = "ana.account.open"
    /// the planned reminders ("ana.r.<day>-<time>"), the ones of the 30-minute button and the example
    static let planPrefix = "ana.r."
    static let laterPrefix = "ana.s."
    static let testPrefix = "ana.test."

    private let center = UNUserNotificationCenter.current()
    /// the page, to tell it what iOS allows
    weak var webView: WKWebView?
    /// what a tap on a reminder asked the page to open, until the page is there
    private var wish: String?

    /// At the app's start, also when iOS starts it in the background for a reminder's button.
    func start() {
        center.delegate = self
        registerCategory(Self.savedActions())
    }

    func handle(_ text: String) {
        guard let data = text.data(using: .utf8),
              let message = try? JSONDecoder().decode(ReminderMessage.self, from: data) else { return }
        switch message.type {
        case "plan":
            showInWidget(message.widget)
            apply(message)
        case "test": example(message)
        case "settings": openSettings()
        case "shortcuts": openURL("shortcuts://")
        default: reportStatus()
        }
        tellWish()
    }

    /// The widget's plan into the folder it shares with the app; what changed is drawn at once.
    private func showInWidget(_ plan: WidgetPlan?) {
        guard let plan = plan else { return }
        #if DEBUG
        NSLog("Widget: %d days, %@", plan.days.count, WidgetStore.file == nil ? "no App Group" : "App Group")
        #endif
        if WidgetStore.save(plan) {
            WidgetCenter.shared.reloadTimelines(ofKind: WidgetStore.kind)
        }
    }

    // MARK: - the plan

    private func apply(_ plan: ReminderMessage) {
        if let actions = plan.actions {
            Self.save(actions, key: "ana.remind.actions")
            registerCategory(actions)
        }
        if let snooze = plan.snooze {
            Self.save(snooze, key: "ana.remind.snooze")
        }
        let on = plan.on ?? true
        if let days = plan.days {
            Self.save(SavedCountdown(on: on, live: plan.live ?? true, days: days), key: Self.countdownKey)
        }
        if #available(iOS 16.2, *) {
            StreakActivityController.apply(plan.activity, enabled: on && (plan.live ?? true))
        }
        guard on else {
            clear(pending: true)
            setBadge(0)
            reportStatus()
            return
        }
        center.getNotificationSettings { settings in
            switch settings.authorizationStatus {
            case .notDetermined:
                // after the first lesson iOS asks whether the app may send notifications (who is new gets to know the
                // app first)
                guard plan.ask ?? true else {
                    self.reportStatus()
                    return
                }
                self.center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
                    if granted { self.schedule(plan) }
                    self.reportStatus()
                }
            case .denied:
                self.reportStatus()
            default:
                self.schedule(plan)
                self.reportStatus()
            }
        }
    }

    private func schedule(_ plan: ReminderMessage) {
        let now = Date().timeIntervalSince1970
        let items = (plan.items ?? []).filter { $0.at / 1000 > now + 20 }.prefix(60)
        let wanted = Dictionary(items.map { (Self.planPrefix + $0.id, $0) }, uniquingKeysWith: { first, _ in first })
        let done = plan.done == true
        center.getPendingNotificationRequests { pending in
            var have: [String: UNNotificationContent] = [:]
            var stale: [String] = []
            for request in pending {
                let id = request.identifier
                if id.hasPrefix(Self.planPrefix) {
                    if wanted[id] == nil { stale.append(id) } else { have[id] = request.content }
                } else if id.hasPrefix(Self.laterPrefix) && done {
                    stale.append(id)
                }
            }
            self.center.removePendingNotificationRequests(withIdentifiers: stale)
            for (id, item) in wanted {
                // unchanged (same text, same time): stays as it is
                if let content = have[id], content.title == item.title, content.body == item.body,
                   (content.userInfo["at"] as? Double) == item.at { continue }
                self.add(id: id, item: item)
            }
        }
        if done {
            clear(pending: false)
            setBadge(0)
        }
    }

    private func add(id: String, item: ReminderItem) {
        let content = Self.content(title: item.title, body: item.body, mood: item.mood)
        content.relevanceScore = min(1, max(0, Double(item.level ?? 0) / 6))
        content.userInfo = ["at": item.at, "kind": item.kind ?? ""]
        if item.kind == "account" {
            content.categoryIdentifier = Self.accountCategory
            content.badge = nil
        }
        let date = Date(timeIntervalSince1970: item.at / 1000)
        let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
        center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger))
    }

    private static func content(title: String, body: String, mood: String?) -> UNMutableNotificationContent {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.badge = 1
        content.threadIdentifier = "ana.streak"
        content.categoryIdentifier = category
        if let picture = mascot(mood) {
            content.attachments = [picture]
        }
        return content
    }

    /// Takes away the reminders already shown and, with `pending`, the planned ones too.
    private func clear(pending: Bool) {
        center.getDeliveredNotifications { delivered in
            let ids = delivered.map { $0.request.identifier }.filter(Self.isReminder)
            self.center.removeDeliveredNotifications(withIdentifiers: ids)
        }
        guard pending else { return }
        center.getPendingNotificationRequests { requests in
            let ids = requests.map { $0.identifier }.filter(Self.isReminder)
            self.center.removePendingNotificationRequests(withIdentifiers: ids)
        }
    }

    private static func isReminder(_ id: String) -> Bool {
        id.hasPrefix(planPrefix) || id.hasPrefix(laterPrefix)
    }

    private func setBadge(_ count: Int) {
        DispatchQueue.main.async {
            if #available(iOS 17.0, *) {
                self.center.setBadgeCount(count)
            } else {
                UIApplication.shared.applicationIconBadgeNumber = count
            }
        }
    }

    /// The mascot's picture for a notification (the picture of its mood where the app has one), as a copy: iOS moves
    /// an attachment's file into its own store. The small picture beside the text shows the mascot's face.
    static func mascot(_ mood: String?) -> UNNotificationAttachment? {
        guard let web = Bundle.main.resourceURL?.appendingPathComponent("Web", isDirectory: true) else { return nil }
        let names = (mood.map { ["remind-\($0).jpg"] } ?? []) + ["remind-mascot.jpg"]
        guard let source = names.map({ web.appendingPathComponent($0) })
            .first(where: { FileManager.default.fileExists(atPath: $0.path) }) else { return nil }
        let copy = FileManager.default.temporaryDirectory.appendingPathComponent("ana-mascot-\(UUID().uuidString).jpg")
        do {
            try FileManager.default.copyItem(at: source, to: copy)
            let face = CGRect(x: 0.26, y: 0.02, width: 0.48, height: 0.48)
            return try UNNotificationAttachment(identifier: "mascot", url: copy, options: [
                UNNotificationAttachmentOptionsTypeHintKey: "public.jpeg",
                UNNotificationAttachmentOptionsThumbnailClippingRectKey: face.dictionaryRepresentation,
            ])
        } catch {
            try? FileManager.default.removeItem(at: copy)
            return nil
        }
    }

    // MARK: - the buttons, the example, what iOS allows

    private func registerCategory(_ actions: ReminderActions) {
        let learn = UNNotificationAction(identifier: Self.learnAction, title: actions.learn, options: [.foreground])
        let later = UNNotificationAction(identifier: Self.laterAction, title: actions.later, options: [])
        let account = UNNotificationAction(identifier: Self.accountAction, title: actions.account ?? "Konto anlegen", options: [.foreground])
        center.setNotificationCategories([
            UNNotificationCategory(identifier: Self.category, actions: [learn, later], intentIdentifiers: [], options: []),
            UNNotificationCategory(identifier: Self.accountCategory, actions: [account], intentIdentifiers: [], options: []),
        ])
    }

    /// A tap on the word on an account opens the form of a new account, one on a duel or joint challenge their page, one on
    /// the widget "Lernen" or the cards due: at once or, when the tap has only just started the app, with the page's first
    /// message (handle).
    func open(_ page: String) {
        guard ["account", "learn", "review", "versus"].contains(page) else { return }
        DispatchQueue.main.async {
            self.wish = page
            self.tellWish()
        }
    }

    private func tellWish() {
        guard let page = wish, let view = webView else { return }
        view.evaluateJavaScript("!!window.__anaOpen && (window.__anaOpen(\"\(page)\"), true)") { result, _ in
            if (result as? Bool) == true { self.wish = nil }
        }
    }

    /// The button "remind me in 30 minutes": one reminder more, not later than shortly before midnight.
    private func remindLater() {
        let text: ReminderText = Self.load("ana.remind.snooze") ?? ReminderText(title: "Anatomigo ⏰", body: "🔥")
        let now = Date()
        var when = now.addingTimeInterval(30 * 60)
        let today = Calendar.current.startOfDay(for: now)
        if let midnight = Calendar.current.date(byAdding: .day, value: 1, to: today), when >= midnight {
            when = midnight.addingTimeInterval(-5 * 60)
        }
        let wait = when.timeIntervalSince(now)
        guard wait > 30 else { return }
        let content = Self.content(title: text.title, body: text.body, mood: "worried")
        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: wait, repeats: false)
        center.add(UNNotificationRequest(identifier: Self.laterPrefix + UUID().uuidString, content: content, trigger: trigger))
    }

    /// The example from the settings: a reminder in 5 seconds and the Live Activity's countdown for a quarter of an hour.
    private func example(_ message: ReminderMessage) {
        if #available(iOS 16.2, *), let demo = message.demo, message.live ?? true {
            StreakActivityController.demo(demo)
        }
        let text = message.example ?? ReminderText(title: "Anatomigo", body: "🔥")
        let send = {
            let content = Self.content(title: text.title, body: text.body, mood: "happy")
            content.badge = nil
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 5, repeats: false)
            self.center.add(UNNotificationRequest(identifier: Self.testPrefix + UUID().uuidString, content: content, trigger: trigger))
        }
        center.getNotificationSettings { settings in
            switch settings.authorizationStatus {
            case .notDetermined:
                self.center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
                    if granted { send() }
                    self.reportStatus()
                }
            case .denied:
                self.reportStatus()
            default:
                send()
            }
        }
    }

    private func openSettings() {
        openURL(UIApplication.openNotificationSettingsURLString)
    }

    /// The Shortcuts app ("shortcuts://", for the automation with "Countdown starten") or the app's iOS settings.
    private func openURL(_ text: String) {
        DispatchQueue.main.async {
            if let url = URL(string: text) {
                UIApplication.shared.open(url)
            }
        }
    }

    /// Tells the page whether notifications are allowed ("on", "denied", "ask"), Live Activities on, and whether the
    /// action "Countdown starten" is there for the Shortcuts app ("auto": iOS 17 and later).
    func reportStatus() {
        center.getNotificationSettings { settings in
            let auth: String
            switch settings.authorizationStatus {
            case .denied: auth = "denied"
            case .notDetermined: auth = "ask"
            default: auth = "on"
            }
            var live = true
            if #available(iOS 16.2, *) {
                live = StreakActivityController.enabled
            }
            var auto = false
            if #available(iOS 17.0, *) {
                auto = true
            }
            DispatchQueue.main.async {
                self.webView?.evaluateJavaScript("window.__anaRemindStatus && window.__anaRemindStatus({auth: \"\(auth)\", live: \(live), auto: \(auto)})")
            }
        }
    }

    // MARK: - UNUserNotificationCenterDelegate

    /// While the app is open: the example shows, a reminder does not (the lesson is right there).
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler(notification.request.identifier.hasPrefix(Self.testPrefix) ? [.banner, .list, .sound] : [])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        if response.actionIdentifier == Self.laterAction {
            remindLater()
        } else if response.notification.request.content.categoryIdentifier == Self.accountCategory,
                  response.actionIdentifier != UNNotificationDismissActionIdentifier {
            open("account")
        } else if response.notification.request.content.userInfo["kind"] as? String == "versus",
                  response.actionIdentifier != UNNotificationDismissActionIdentifier {
            open("versus")
        }
        completionHandler()
    }

    // MARK: - kept between starts (the buttons' and the 30-minute reminder's texts, in the page's language)

    private static func save<T: Encodable>(_ value: T, key: String) {
        if let data = try? JSONEncoder().encode(value) {
            UserDefaults.standard.set(data, forKey: key)
        }
    }

    private static func load<T: Decodable>(_ key: String) -> T? {
        guard let data = UserDefaults.standard.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(T.self, from: data)
    }

    static let countdownKey = "ana.remind.countdown"

    /// The page's last countdown plan, for "Countdown starten" without the app open.
    static func savedCountdown() -> SavedCountdown? {
        load(countdownKey)
    }

    private static func savedActions() -> ReminderActions {
        load("ana.remind.actions") ?? ReminderActions(learn: "Jetzt lernen 🔥", later: "In 30 Min. erinnern")
    }
}

/// The page's messages about the reminders (a JSON text, ReminderMessage).
final class RemindersBridge: NSObject, WKScriptMessageHandler {
    static let name = "reminders"

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let text = message.body as? String else { return }
        Reminders.shared.webView = message.webView
        Reminders.shared.handle(text)
    }
}
