import ActivityKit
import Foundation
import UIKit

/// Starts, plans, updates and ends the streak's Live Activity, which the widget extension (AnatomiaWidgets) draws on the lock
/// screen and in the Dynamic Island: about from 22:00 while the day's lesson is open a countdown to midnight, "done" for two
/// minutes once it is learnt, away when the reminders are off or when the day is over.
/// A Live Activity can only start while the app is open (the page's plan comes when the app opens and when it goes), or from the
/// app's action "Countdown starten" (StartCountdownIntent), which an automation of the Shortcuts app runs every evening. From
/// iOS 26 on the open app plans it for later: tonight's and the next evenings' countdowns then appear by themselves (plan).
@available(iOS 16.2, *)
enum StreakActivityController {
    static var enabled: Bool { ActivityAuthorizationInfo().areActivitiesEnabled }

    /// How many evenings are planned ahead (iOS allows an app only a few Live Activities at a time).
    static let evenings = 3

    /// Whether this iOS lets the app plan a Live Activity for later.
    static var canPlan: Bool {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) { return true }
        #endif
        return false
    }

    /// The page's plan: today's countdown (`wanted`), the one of today and the next days (`days`) and its sound (`tone`).
    static func apply(_ wanted: ReminderActivity?, days: [ReminderActivity] = [], tone: String? = nil, enabled on: Bool) {
        inTurn {
            await Self.update(wanted, on: on)
            await Self.plan(days, tone: tone, on: on)
        }
    }

    /// The example from the settings: a countdown of a quarter of an hour, whatever the day's lesson.
    static func demo(_ activity: ReminderActivity) {
        inTurn {
            for old in Activity<StreakAttributes>.activities where Self.isShown(old) {
                await old.end(nil, dismissalPolicy: .immediate)
            }
            Self.start(activity, demo: true)
        }
    }

    // MARK: - one after the other: two plans that come together must not both start the same countdown

    private static let lock = NSLock()
    private static var last: Task<Void, Never>?

    private static func inTurn(_ work: @escaping () async -> Void) {
        lock.lock()
        defer { lock.unlock() }
        let before = last
        last = Task {
            await before?.value
            await work()
        }
    }

    /// Waits until everything asked for so far is done (for the tests).
    static func settled() async {
        await current()?.value
    }

    private static func current() -> Task<Void, Never>? {
        lock.lock()
        defer { lock.unlock() }
        return last
    }

    // MARK: - now

    private static func isShown(_ activity: Activity<StreakAttributes>) -> Bool {
        activity.activityState == .active || activity.activityState == .stale
    }

    private static func date(_ ms: Double) -> Date {
        Date(timeIntervalSince1970: ms / 1000)
    }

    private static func state(_ a: ReminderActivity, done: Bool) -> StreakAttributes.ContentState {
        StreakAttributes.ContentState(
            streak: a.streak,
            done: done,
            level: a.level,
            start: date(a.start),
            deadline: date(a.deadline),
            title: a.title,
            message: a.message,
            until: a.until,
            lostTitle: a.lostTitle,
            lostMessage: a.lostMessage,
            head: a.head,
            chip: a.chip,
            pose: a.pose,
            next: soft(a.next, language: a.lang),
            button: a.button,
            saved: a.saved,
            lostChip: a.lostChip,
            lostPose: a.lostPose,
            lostButton: a.lostButton
        )
    }

    /// Soft hyphens in long words ("Richtungs-bezeichnungen"), where iOS would break them in that language: the next lesson has
    /// a narrow place beside the button. Unseen unless a line ends there.
    static func soft(_ text: String?, language: String?) -> String? {
        guard let text = text, let language = language else { return text }
        let locale = Locale(identifier: language) as CFLocale
        guard CFStringIsHyphenationAvailableForLocale(locale) else { return text }
        return text.split(separator: " ", omittingEmptySubsequences: false).map { word -> String in
            guard word.count > 14 else { return String(word) }
            let whole = String(word) as CFString
            let parts = NSMutableString(string: String(word))
            var end = CFStringGetLength(whole)
            while end > 0 {
                let cut = CFStringGetHyphenationLocationBeforeIndex(whole, end, CFRange(location: 0, length: CFStringGetLength(whole)), 0, locale, nil)
                guard cut != kCFNotFound, cut > 2, cut < end else { break }
                parts.insert("\u{AD}", at: cut)
                end = cut
            }
            return parts as String
        }.joined(separator: " ")
    }

    private static func update(_ wanted: ReminderActivity?, on: Bool) async {
        let now = Date()
        var running = false
        for activity in Activity<StreakAttributes>.activities where isShown(activity) {
            if !on || activity.content.state.deadline <= now {
                // the reminders off, or the day over (midnight passed): away
                await activity.end(nil, dismissalPolicy: .immediate)
            } else if activity.attributes.demo {
                // the example runs its quarter of an hour
                running = true
            } else if let wanted = wanted, wanted.done {
                // the day's lesson learnt: "done", for two minutes, then away
                await activity.end(ActivityContent(state: state(wanted, done: true), staleDate: nil),
                                   dismissalPolicy: .after(now.addingTimeInterval(2 * 60)))
            } else if let wanted = wanted, wanted.want || wanted.keep == true {
                // from 22:00, or started earlier by the automation: the page's texts of now
                await activity.update(ActivityContent(state: state(wanted, done: false), staleDate: date(wanted.deadline)))
                running = true
            } else {
                // no plan, or nothing to count down to (no streak, nothing learnt ever): away
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        guard on, !running, let wanted = wanted, wanted.want, !wanted.done else { return }
        // (planned for a few minutes from now: it comes by itself)
        if planned(wanted.day) { return }
        start(wanted, demo: false)
    }

    private static func start(_ a: ReminderActivity, demo: Bool) {
        guard enabled, date(a.deadline) > Date() else { return }
        let content = ActivityContent(state: state(a, done: false), staleDate: date(a.deadline))
        _ = try? Activity.request(attributes: StreakAttributes(demo: demo, day: a.day), content: content, pushType: nil)
    }

    // MARK: - later (iOS 26)

    /// The countdowns planned and not shown yet.
    private static func waiting() -> [Activity<StreakAttributes>] {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            return Activity<StreakAttributes>.activities.filter { $0.activityState == .pending }
        }
        #endif
        return []
    }

    private static func planned(_ day: String?) -> Bool {
        waiting().contains { $0.attributes.day == day }
    }

    /// The countdowns of the next evenings, tonight's first. Every plan of the page replaces the one before: an evening whose
    /// lesson is done, or that has no streak left to save, goes; one that says something else now is planned anew; an unchanged
    /// one stays. Only the open app may plan; a plan that comes as the app goes only takes away.
    private static func plan(_ days: [ReminderActivity], tone: String?, on: Bool) async {
        #if compiler(>=6.2)
        guard #available(iOS 26.0, *) else { return }
        let soon = Date().addingTimeInterval(30)
        let wanted = on ? days.filter { $0.want && !$0.done && $0.streak > 0 && date($0.at ?? $0.start) > soon }.prefix(evenings) : []
        let open = await MainActor.run { UIApplication.shared.applicationState != .background }
        #if DEBUG
        NSLog("Countdown: waiting so far: %@", waiting().compactMap { $0.attributes.day }.sorted().joined(separator: ", "))
        #endif
        var kept = Set<String>()
        for activity in waiting() {
            let day = activity.attributes.day ?? ""
            if let a = wanted.first(where: { $0.day == day }), !kept.contains(day), !open || activity.content.state == state(a, done: false) {
                kept.insert(day)
            } else {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        guard open, enabled else { return }
        for a in wanted where !kept.contains(a.day ?? "") {
            let content = ActivityContent(state: state(a, done: false), staleDate: date(a.deadline))
            let alert = AlertConfiguration(title: LocalizedStringResource(stringLiteral: a.title),
                                           body: LocalizedStringResource(stringLiteral: a.message), sound: sound(tone))
            do {
                _ = try Activity.request(attributes: StreakAttributes(demo: false, day: a.day), content: content, pushType: nil,
                                         style: .standard, alertConfiguration: alert, start: date(a.at ?? a.start))
            } catch {
                #if DEBUG
                NSLog("Countdown: %@ not planned: %@", a.day ?? "", String(describing: error))
                #endif
                break
            }
        }
        #if DEBUG
        NSLog("Countdown: planned for %@", waiting().compactMap { $0.attributes.day }.sorted().joined(separator: ", "))
        #endif
        #endif
    }

    /// The sound when it appears by itself: the mascot's heartbeat, the iPhone's own ("ios") or none ("off").
    private static func sound(_ tone: String?) -> AlertConfiguration.AlertSound {
        tone == "ios" ? .default : .named(tone == "off" ? "ana-still.wav" : "ana-abend.wav")
    }

    // MARK: - from an automation of the Shortcuts app

    /// "Countdown starten" (StartCountdownIntent): today's countdown as the page last planned it, while the app is closed.
    /// Nothing when today's lesson is done, the reminders or the countdown are off, the plan does not reach today (the app not
    /// opened for two weeks), the countdown is already there or comes by itself within minutes; an example still running makes
    /// room for it. An error of iOS goes to the Shortcuts app, which shows it.
    static func startSaved() async throws {
        guard let saved = Reminders.savedCountdown(), saved.on, saved.live, enabled else { return }
        let now = Date()
        let today = dayString(now)
        guard var a = saved.days.first(where: { $0.day == today }), a.want, !a.done, date(a.deadline) > now else { return }
        for old in Activity<StreakAttributes>.activities where isShown(old) {
            if !old.attributes.demo { return }
            await old.end(nil, dismissalPolicy: .immediate)
        }
        for old in waiting() where old.attributes.day == today {
            // planned for later tonight: the automation is earlier
            if date(a.at ?? a.start) < now.addingTimeInterval(10 * 60) { return }
            await old.end(nil, dismissalPolicy: .immediate)
        }
        // the bar from 22:00, or from now when the automation runs earlier
        a.start = min(a.start, now.timeIntervalSince1970 * 1000)
        let content = ActivityContent(state: state(a, done: false), staleDate: date(a.deadline))
        _ = try Activity.request(attributes: StreakAttributes(demo: false, day: today), content: content, pushType: nil)
    }

    /// The day as the page writes it ("2026-12-15"), in the phone's time zone.
    private static func dayString(_ d: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}
