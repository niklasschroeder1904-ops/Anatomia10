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
    /// the countdown of today and the next days: planned for the next evenings (iOS 26), or for "Countdown starten"
    /// (StartCountdownIntent) without the app open
    var days: [ReminderActivity]?
    /// the countdown's sound when it appears by itself: "ios" the iPhone's, "off" none, else the mascot's
    var tone: String?
    /// what the widget shows today and on the next days
    var widget: WidgetPlan?
}

/// One reminder: when (ms since 1970), what it says (sub: a line between title and text), its picture ("nacht-please": a scene and
/// the mascot's pose, in the folder Mitteilungen; else the mascot's mood) and sound ("abend": ana-abend.wav, "" the iPhone's,
/// "off" none), how pressing (0 ... 6).
/// "kind": where a tap leads, "" to "Lernen". "account" for the word to someone who learns without an account that one keeps the
/// progress: it has a button of its own and no badge; "versus" for a duel or a joint challenge with a friend, "review" for the
/// cards due, "plan" for the exam, "stats" for the week; "mini" for the small question with its two buttons (quiz).
struct ReminderItem: Decodable {
    var id: String
    var at: Double
    var title: String
    var body: String
    var sub: String?
    var mood: String?
    var level: Int?
    var kind: String?
    var pic: String?
    var sound: String?
    var quiz: ReminderQuiz?

    var text: ReminderText { ReminderText(title: title, body: body, sub: sub, pic: pic, sound: sound, quiz: quiz) }
}

struct ReminderText: Codable {
    var title: String
    var body: String
    var sub: String?
    var pic: String?
    var sound: String?
    var quiz: ReminderQuiz?
}

/// The small question in a notification ("Stimmt das?"): what is right, the titles of the answer to a right and a wrong tap,
/// its words, and what is still to do today. id: the day, once per day its XP (none for an example).
struct ReminderQuiz: Codable {
    var id: String
    var ok: Bool
    var yes: String
    var no: String
    var why: String
    var then: String?
}

/// An answer given in a notification, for the page (which gives the XP).
struct ReminderAnswer: Codable, Equatable {
    var id: String
    var ok: Bool
}

/// The two buttons of a reminder: learn now, remind me in 30 minutes; the one of the word on an account; those of the small
/// question.
struct ReminderActions: Codable {
    var learn: String
    var later: String
    var account: String?
    var yes: String?
    var no: String?
}

/// What "Countdown starten" needs when it runs without the app open: the switches and the page's countdown per day.
struct SavedCountdown: Codable {
    var on: Bool
    var live: Bool
    var days: [ReminderActivity]
}

/// The streak's Live Activity as the page plans it (times in ms since 1970). "keep": a countdown already shown stays
/// (started before 22:00 by the automation), "day": the day it is for ("2026-12-15"), "at": when it appears by itself (about
/// 22:00, iOS 26). The rest are its words and pictures (StreakAttributes).
struct ReminderActivity: Codable {
    var day: String?
    var at: Double?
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
    var head: String?
    var chip: String?
    var pose: String?
    var next: String?
    var lang: String?
    var button: String?
    var saved: Bool?
    var lostChip: String?
    var lostPose: String?
    var lostButton: String?
}

/// The mascot's reminders for the streak: local notifications as the page plans them, mild in the morning and more and
/// more pressing towards midnight while the day's lesson is open, each at about its time (the page moves it some minutes), with a
/// picture of the mascot that fits the words and the time of the day, sounds of their own, the buttons "learn now" (straight into
/// the next lesson) and "remind me in 30 minutes" and the red badge on the app's icon; now and then a small question that is
/// answered right there. Every plan replaces the one before (unchanged reminders stay as they are); once the day's lesson is
/// done, the reminders already shown go and the badge with them. The streak's Live Activity goes with the plan
/// (StreakActivityController).
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Reminders()
    static let category = "ana.streak"
    static let learnAction = "ana.learn"
    static let laterAction = "ana.later"
    static let accountCategory = "ana.account"
    static let accountAction = "ana.account.open"
    static let quizCategory = "ana.quiz"
    static let yesAction = "ana.quiz.yes"
    static let noAction = "ana.quiz.no"
    /// the planned reminders ("ana.r.<day>-<time>"), the ones of the 30-minute button, the answers to a small question and the
    /// example
    static let planPrefix = "ana.r."
    static let laterPrefix = "ana.s."
    static let answerPrefix = "ana.a."
    static let testPrefix = "ana.test."
    /// what the page may count on (window.__anaRemind): 2 has the pictures, the sounds, the small question and the way straight
    /// into the next lesson
    static let version = 2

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
        tellAnswers()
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
        if plan.done == true, let today = plan.activity?.day {
            for key in UserDefaults.standard.dictionaryRepresentation().keys where key.hasPrefix(Self.doneKey) { UserDefaults.standard.removeObject(forKey: key) }
            UserDefaults.standard.set(true, forKey: Self.doneKey + today)
        }
        if let days = plan.days {
            Self.save(SavedCountdown(on: on, live: plan.live ?? true, days: days), key: Self.countdownKey)
        }
        if #available(iOS 16.2, *) {
            StreakActivityController.apply(plan.activity, days: plan.days ?? [], tone: plan.tone, enabled: on && (plan.live ?? true))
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
                // unchanged (same words, picture, sound and time): stays as it is
                if let content = have[id], content.userInfo["sign"] as? String == Self.sign(item) { continue }
                self.center.add(Self.request(id: id, item: item))
            }
        }
        if done {
            clear(pending: false)
            setBadge(0)
        }
    }

    /// What a planned reminder says, to see whether a new plan changes it.
    private static func sign(_ item: ReminderItem) -> String {
        [String(item.at), item.title, item.sub ?? "", item.body, item.pic ?? "", item.sound ?? "-", item.kind ?? "", item.quiz.map { "\($0.ok)\($0.why)" } ?? ""].joined(separator: "|")
    }

    static func request(id: String, item: ReminderItem) -> UNNotificationRequest {
        let content = Self.content(item.text, mood: item.mood, kind: item.kind ?? "")
        content.relevanceScore = min(1, max(0, Double(item.level ?? 0) / 6))
        content.userInfo["at"] = item.at
        content.userInfo["sign"] = sign(item)
        let date = Date(timeIntervalSince1970: item.at / 1000)
        let parts = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        return UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: parts, repeats: false))
    }

    static func content(_ text: ReminderText, mood: String?, kind: String = "") -> UNMutableNotificationContent {
        let content = UNMutableNotificationContent()
        content.title = text.title
        content.subtitle = text.sub ?? ""
        content.body = text.body
        content.sound = sound(text.sound)
        content.userInfo = ["kind": kind]
        // the badge stands for today's lesson
        content.badge = ["", "review", "mini"].contains(kind) ? 1 : nil
        content.threadIdentifier = "ana." + (kind.isEmpty || kind == "review" ? "streak" : kind)
        if let quiz = text.quiz, let data = try? JSONEncoder().encode(quiz) {
            content.userInfo["quiz"] = String(decoding: data, as: UTF8.self)
            content.userInfo["sound"] = text.sound ?? ""
            content.categoryIdentifier = quizCategory
        } else if kind == "account" {
            content.categoryIdentifier = accountCategory
        } else if kind.isEmpty || kind == "review" {
            content.categoryIdentifier = category
        }
        if let picture = scene(text.pic) ?? mascot(mood) {
            content.attachments = [picture]
        }
        return content
    }

    /// The app's sounds (ana-<name>.wav): the mascot's heart and some notes, by day, in the evening, before midnight, for good news.
    static func sound(_ name: String?) -> UNNotificationSound? {
        guard let name = name, !name.isEmpty else { return .default }
        return name == "off" ? nil : UNNotificationSound(named: UNNotificationSoundName("ana-\(name).wav"))
    }

    /// Takes away the reminders already shown and, with `pending`, the planned ones too (all of them; else only the ones for
    /// today's lesson: a question, a friend's challenge or the week's review stay).
    private func clear(pending: Bool) {
        center.getDeliveredNotifications { delivered in
            let ids = delivered.map { $0.request }
                .filter { Self.isReminder($0.identifier) && (pending || ["", "review"].contains($0.content.userInfo["kind"] as? String ?? "")) }
                .map { $0.identifier }
            self.center.removeDeliveredNotifications(withIdentifiers: ids)
        }
        guard pending else { return }
        center.getPendingNotificationRequests { requests in
            let ids = requests.map { $0.identifier }.filter(Self.isReminder)
            self.center.removePendingNotificationRequests(withIdentifiers: ids)
        }
    }

    private static func isReminder(_ id: String) -> Bool {
        id.hasPrefix(planPrefix) || id.hasPrefix(laterPrefix) || id.hasPrefix(answerPrefix)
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

    /// The picture of a notification ("nacht-please"): the mascot in a pose that fits the words, in a scene of the time of the day.
    /// Beside the text its middle is shown.
    static func scene(_ name: String?) -> UNNotificationAttachment? {
        guard let name = name, !name.isEmpty,
              let source = Bundle.main.url(forResource: name, withExtension: "jpg", subdirectory: "Mitteilungen") else { return nil }
        return attachment(source, small: CGRect(x: 0.125, y: 0, width: 0.75, height: 1))
    }

    /// Without a scene: the picture of the mascot's mood, beside the text its face.
    static func mascot(_ mood: String?) -> UNNotificationAttachment? {
        guard let web = Bundle.main.resourceURL?.appendingPathComponent("Web", isDirectory: true) else { return nil }
        let names = (mood.map { ["remind-\($0).jpg"] } ?? []) + ["remind-mascot.jpg"]
        guard let source = names.map({ web.appendingPathComponent($0) })
            .first(where: { FileManager.default.fileExists(atPath: $0.path) }) else { return nil }
        return attachment(source, small: CGRect(x: 0.26, y: 0.02, width: 0.48, height: 0.48))
    }

    /// The picture as a copy: iOS moves an attachment's file into its own store.
    private static func attachment(_ source: URL, small face: CGRect) -> UNNotificationAttachment? {
        let copy = FileManager.default.temporaryDirectory.appendingPathComponent("ana-mascot-\(UUID().uuidString).jpg")
        do {
            try FileManager.default.copyItem(at: source, to: copy)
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
        let yes = UNNotificationAction(identifier: Self.yesAction, title: actions.yes ?? "Stimmt ✅", options: [])
        let no = UNNotificationAction(identifier: Self.noAction, title: actions.no ?? "Stimmt nicht ❌", options: [])
        center.setNotificationCategories([
            UNNotificationCategory(identifier: Self.quizCategory, actions: [yes, no], intentIdentifiers: [], options: []),
            UNNotificationCategory(identifier: Self.category, actions: [learn, later], intentIdentifiers: [], options: []),
            UNNotificationCategory(identifier: Self.accountCategory, actions: [account], intentIdentifiers: [], options: []),
        ])
    }

    /// A tap leads to its page: the word on an account to the form of a new one, a duel or joint challenge to theirs, the widget
    /// to "Lernen" or the cards due, "Jetzt lernen" (on a reminder or on the lock screen) straight into the next lesson: at once
    /// or, when the tap has only just started the app, with the page's first message (handle).
    func open(_ page: String) {
        guard ["account", "learn", "lesson", "review", "versus", "plan", "stats"].contains(page) else { return }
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

    // MARK: - the small question

    /// The answer to a small question: right or not, and what is right, as a notification of its own at once; and what is left to
    /// do, unless today's lesson is done by now.
    static func reply(to quiz: ReminderQuiz, right: Bool, sound: String?, done: Bool = false) -> UNMutableNotificationContent {
        let then = done ? "" : quiz.then ?? ""
        let more = then.isEmpty ? "" : "\n" + then
        // (its own sounds only when the question had one)
        let own = (sound ?? "").isEmpty || sound == "off" ? sound : right ? "juhu" : "tag"
        let answer = Self.content(ReminderText(title: right ? quiz.yes : quiz.no, body: quiz.why + more, pic: right ? "gold-thumb" : "tag-book", sound: own),
                                  mood: right ? "cheer" : "happy")
        // the red badge stands for today's lesson: it stays as it is. The buttons only while there is a lesson left
        answer.badge = nil
        answer.threadIdentifier = "ana.mini"
        answer.userInfo["kind"] = "mini"
        if done { answer.categoryIdentifier = "" }
        return answer
    }

    static func quiz(of content: UNNotificationContent) -> ReminderQuiz? {
        guard let text = content.userInfo["quiz"] as? String else { return nil }
        return try? JSONDecoder().decode(ReminderQuiz.self, from: Data(text.utf8))
    }

    /// One of its two buttons (`said`: "Stimmt"). The page gives the XP when the app is opened next (tellAnswers).
    private func answer(_ content: UNNotificationContent, said: Bool, then finish: @escaping () -> Void) {
        guard let quiz = Self.quiz(of: content) else {
            finish()
            return
        }
        if !quiz.id.isEmpty {
            Self.save((Self.load(Self.answersKey) ?? [ReminderAnswer]()) + [ReminderAnswer(id: quiz.id, ok: said == quiz.ok)], key: Self.answersKey)
        }
        let reply = Self.reply(to: quiz, right: said == quiz.ok, sound: content.userInfo["sound"] as? String,
                               done: UserDefaults.standard.bool(forKey: Self.doneKey + quiz.id))
        center.add(UNNotificationRequest(identifier: Self.answerPrefix + UUID().uuidString, content: reply, trigger: nil)) { _ in finish() }
    }

    static let answersKey = "ana.remind.answers"
    /// with the day behind it: that day's lesson is done
    static let doneKey = "ana.remind.done."

    /// The answers given since the app was open last, to the page; once it has them they are forgotten here.
    private func tellAnswers() {
        guard let list: [ReminderAnswer] = Self.load(Self.answersKey), !list.isEmpty, let view = webView,
              let data = try? JSONEncoder().encode(list) else { return }
        view.evaluateJavaScript("!!window.__anaMini && window.__anaMini(\(String(decoding: data, as: UTF8.self)))") { result, _ in
            guard (result as? Bool) == true else { return }
            let now: [ReminderAnswer] = Self.load(Self.answersKey) ?? []
            Self.save(now.filter { !list.contains($0) }, key: Self.answersKey)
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
        let content = Self.content(text, mood: "worried")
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
            let content = Self.content(text, mood: "happy", kind: text.quiz == nil ? "" : "mini")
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

    /// Tells the page whether notifications are allowed ("on", "denied", "ask"), Live Activities on, whether the action
    /// "Countdown starten" is there for the Shortcuts app ("auto": iOS 17 and later), and whether the countdown comes by itself
    /// ("plan": iOS 26 and later).
    func reportStatus() {
        center.getNotificationSettings { settings in
            let auth: String
            switch settings.authorizationStatus {
            case .denied: auth = "denied"
            case .notDetermined: auth = "ask"
            default: auth = "on"
            }
            var live = true
            var plan = false
            if #available(iOS 16.2, *) {
                live = StreakActivityController.enabled
                plan = StreakActivityController.canPlan
            }
            var auto = false
            if #available(iOS 17.0, *) {
                auto = true
            }
            DispatchQueue.main.async {
                self.webView?.evaluateJavaScript("window.__anaRemindStatus && window.__anaRemindStatus({auth: \"\(auth)\", live: \(live), auto: \(auto), plan: \(plan)})")
            }
        }
    }

    // MARK: - UNUserNotificationCenterDelegate

    /// While the app is open: the example and the answer to a question show, a reminder does not (the lesson is right there).
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        let id = notification.request.identifier
        completionHandler(id.hasPrefix(Self.testPrefix) || id.hasPrefix(Self.answerPrefix) ? [.banner, .list, .sound] : [])
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                withCompletionHandler completionHandler: @escaping () -> Void) {
        let content = response.notification.request.content
        switch response.actionIdentifier {
        case Self.yesAction, Self.noAction:
            answer(content, said: response.actionIdentifier == Self.yesAction, then: completionHandler)
            return
        case Self.laterAction: remindLater()
        case Self.learnAction: open("lesson")
        case Self.accountAction: open("account")
        case UNNotificationDismissActionIdentifier: break
        default:
            // the notification itself: to its page, else to "Lernen"
            let kind = content.userInfo["kind"] as? String ?? ""
            open(kind.isEmpty || kind == "mini" ? "learn" : kind)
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
