import ActivityKit
import Foundation
import UIKit

/// Starts, plans, updates and ends the streak's Live Activity, which the widget extension (AnatomiaWidgets) draws on the lock
/// screen and in the Dynamic Island: about from 22:00 while the day's lesson is open a countdown to midnight, "done" for two
/// minutes once it is learnt, away when the reminders are off or when the day is over.
/// A Live Activity can only start while the app is open (the page's plan comes when the app opens and when it goes), or from the
/// app's action "Countdown starten" (StartCountdownIntent), which an automation of the Shortcuts app runs every evening. From
/// iOS 26 on the open app plans it for later: tonight's and the next evening's countdowns then appear by themselves (plan).
/// What became of the streak ("Puh, gerettet!", "Serie verloren") stands from midnight to 00:05 only (from iOS 26 on). Only the app
/// can end a Live Activity, and it is closed then. So these words have a Live Activity of their own, the card of midnight, planned
/// with the evening: as it begins, iOS starts the app in the background, which takes the countdown away and ends the card for 00:05
/// (midnight). Should iOS not start the app, because its user has swept it away in the app switcher, only a slim strip is left
/// from 00:05 on (StreakStrip), until the app is opened.
@available(iOS 16.2, *)
enum StreakActivityController {
    static var enabled: Bool { ActivityAuthorizationInfo().areActivitiesEnabled }

    /// How many Live Activities iOS allows an app at a time, the planned ones and the cards of midnight among them (measured with
    /// iOS 26.5 and 27.1): room for two evenings.
    static let most = 5
    /// How long what became of the streak stands after midnight.
    static let afterwards: TimeInterval = 5 * 60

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
            await Self.midnight()
            await Self.update(wanted, on: on)
            await Self.plan(days, tone: tone, on: on)
        }
    }

    /// The example from the settings: a countdown of a quarter of an hour, whatever the day's lesson, and what comes after it.
    static func demo(_ activity: ReminderActivity) {
        inTurn {
            for old in Activity<StreakAttributes>.activities where Self.isShown(old) || old.attributes.demo {
                await old.end(nil, dismissalPolicy: .immediate)
            }
            // (room for the two of them: the last evenings planned go, each with its card; the page's next plan brings them back)
            var planned = Self.waiting().sorted { Self.moment($0) < Self.moment($1) }
            while planned.count > Self.most - 2, let day = planned.last?.attributes.day {
                for old in planned where old.attributes.day == day { await old.end(nil, dismissalPolicy: .immediate) }
                planned.removeAll { $0.attributes.day == day }
            }
            Self.start(activity, demo: true)
            try? Self.later(Planned(a: activity, card: true, demo: true), tone: nil)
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
        !finished.contains(activity.id) && (activity.activityState == .active || activity.activityState == .stale)
    }

    /// Those ended for 00:05 (midnight): iOS still calls them active for a moment.
    private static var finished: Set<String> = []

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
            lostButton: a.lostButton,
            brief: canPlan ? true : nil
        )
    }

    /// Redrawn when the day is over (stale): what became of the streak; with a card of midnight for that, when the card's time is
    /// over too. Of two at a time the card stands in front and in the Dynamic Island.
    private static func content(_ state: StreakAttributes.ContentState, card: Bool = false) -> ActivityContent<StreakAttributes.ContentState> {
        ActivityContent(state: state, staleDate: state.done ? nil : state.deadline.addingTimeInterval(state.brief == true ? afterwards : 0), relevanceScore: card ? 100 : 50)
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
        var running = false
        for activity in Activity<StreakAttributes>.activities where isShown(activity) {
            if !on {
                // the reminders off: away
                await activity.end(nil, dismissalPolicy: .immediate)
            } else if activity.attributes.midnight == true {
                // the night that is just over, not today (midnight ends it)
                continue
            } else if activity.attributes.demo {
                // the example runs its quarter of an hour
                running = true
            } else if let wanted = wanted, wanted.done {
                // the day's lesson learnt: "done", for two minutes, then away
                await activity.end(content(state(wanted, done: true)), dismissalPolicy: .after(Date().addingTimeInterval(2 * 60)))
            } else if let wanted = wanted, wanted.want || wanted.keep == true {
                // from 22:00, or started earlier by the automation: the page's texts of now
                await activity.update(content(state(wanted, done: false)))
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
        if let new = try? Activity.request(attributes: StreakAttributes(demo: demo, day: a.day), content: content(state(a, done: false)), pushType: nil) { follow(new) }
    }

    // MARK: - after midnight

    /// How long one whose day is over still stands: until five minutes after midnight. Later, and with the lesson done, it goes at
    /// once (nil).
    static func stands(_ state: StreakAttributes.ContentState, now: Date = Date()) -> Date? {
        let until = state.deadline.addingTimeInterval(afterwards)
        return !state.done && until > now ? until : nil
    }

    /// The day is over. The countdown goes, and the card of midnight, which says what became of the streak, is ended for 00:05: iOS
    /// takes it away by itself then, the app may be closed again. (Without a card the countdown says it itself.) A card whose
    /// countdown is gone before, because it was swept off the lock screen, does not come.
    private static func midnight() async {
        let all = Activity<StreakAttributes>.activities.filter { $0.activityState != .dismissed }
        func partner(_ one: Activity<StreakAttributes>) -> Bool {
            all.contains { $0.attributes.day == one.attributes.day && $0.attributes.demo == one.attributes.demo && ($0.attributes.midnight == true) != (one.attributes.midnight == true) }
        }
        for activity in all where !finished.contains(activity.id) {
            let card = activity.attributes.midnight == true
            var state = activity.content.state
            if !isShown(activity) {
                if card && activity.activityState != .ended && !partner(activity) {
                    note(activity, "does not come")
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
            } else if card || state.deadline <= Date() {
                if let until = stands(state), card || !partner(activity) {
                    if card, await showing(state) { continue }
                    // (iOS takes it away in time: no slim strip just before)
                    state.brief = nil
                    note(activity, "stands until 00:05")
                    finished.insert(activity.id)
                    await activity.end(content(state, card: card), dismissalPolicy: .after(until))
                } else {
                    note(activity, "goes")
                    await activity.end(nil, dismissalPolicy: .immediate)
                }
            }
        }
    }

    private static func note(_ activity: Activity<StreakAttributes>, _ what: String) {
        #if DEBUG
        NSLog("Countdown: %@%@ %@", activity.attributes.day ?? "", activity.attributes.midnight == true ? " (card)" : "", what)
        #endif
    }

    /// As the card of midnight begins on an unlocked phone, iOS shows it large in the Dynamic Island for six seconds. Ended in the
    /// meantime, it would only flash up there: so the app, started in the background for it, waits that long (iOS gives it about half a
    /// minute) and looks again (true). On the lock screen an ended one looks the same: nothing to wait for.
    private static func showing(_ state: StreakAttributes.ContentState) async -> Bool {
        let rest = state.deadline.addingTimeInterval(9).timeIntervalSinceNow
        guard rest > 0 else { return false }
        return await MainActor.run {
            let app = UIApplication.shared
            guard app.applicationState == .background, app.isProtectedDataAvailable, app.backgroundTimeRemaining > rest + 5 else { return false }
            let time = app.beginBackgroundTask()
            guard time != .invalid else { return false }
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: UInt64(rest * 1_000_000_000))
                inTurn { await Self.midnight() }
                await settled()
                app.endBackgroundTask(time)
            }
            return true
        }
    }

    /// At every start of the app, also in the background: a card of midnight may have begun, or still waits. (Not on the main
    /// thread: iOS's first answer can take a while, and the app's start must not wait for it.)
    static func watch() {
        inTurn {
            for activity in Activity<StreakAttributes>.activities { Self.follow(activity) }
            await Self.midnight()
        }
    }

    /// One begins, or is swept off the lock screen: iOS lets the app run for half a minute then, also in the background.
    private static func follow(_ activity: Activity<StreakAttributes>) {
        Task { for await _ in activity.activityStateUpdates { inTurn { await Self.midnight() } } }
    }

    // MARK: - later (iOS 26)

    /// One that iOS is to begin by itself: an evening's countdown, or the card of the midnight after it.
    private struct Planned {
        let a: ReminderActivity
        let card: Bool
        var demo = false

        var start: Date { card ? StreakActivityController.date(a.deadline).addingTimeInterval(1) : StreakActivityController.date(a.at ?? a.start) }

        func matches(_ activity: Activity<StreakAttributes>) -> Bool {
            activity.attributes.day == a.day && (activity.attributes.midnight == true) == card && activity.attributes.demo == demo
        }
    }

    /// (to sort them: an evening's countdown before its card)
    private static func moment(_ activity: Activity<StreakAttributes>) -> Date {
        activity.content.state.deadline.addingTimeInterval(activity.attributes.midnight == true ? 1 : 0)
    }

    /// The countdowns and cards planned and not begun yet.
    private static func waiting() -> [Activity<StreakAttributes>] {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) {
            return Activity<StreakAttributes>.activities.filter { $0.activityState == .pending }
        }
        #endif
        return []
    }

    private static func planned(_ day: String?) -> Bool {
        waiting().contains { $0.attributes.day == day && $0.attributes.midnight != true }
    }

    /// The countdowns of the next evenings, tonight's first, as far as iOS has room, each with its card of midnight or not at all.
    /// Every plan of the page replaces the one before: an evening whose lesson is done, or that has no streak left to save, goes; one
    /// that says something else now is planned anew; an unchanged one stays. Only the open app may plan; a plan that comes as the app
    /// goes only takes away.
    private static func plan(_ days: [ReminderActivity], tone: String?, on: Bool) async {
        #if compiler(>=6.2)
        guard #available(iOS 26.0, *) else { return }
        // (what is due just now still waits: iOS begins some seconds late)
        let due = Date().addingTimeInterval(-10)
        let here = Activity<StreakAttributes>.activities.filter(isShown)
        let example = on ? waiting().filter { $0.attributes.demo } : []
        let room = most - here.count - example.count
        var wanted: [Planned] = []
        for a in days where on && a.want && !a.done && date(a.deadline) > due {
            let evening = Planned(a: a, card: false)
            let tonight = here.contains(where: evening.matches)
            guard tonight || (a.streak > 0 && evening.start > due) else { continue }
            // (the card first: should iOS refuse it, its evening does not come either)
            let both = [Planned(a: a, card: true)] + (tonight ? [] : [evening])
            guard wanted.count + both.count <= room else { break }
            wanted += both
        }
        let open = await MainActor.run { UIApplication.shared.applicationState != .background }
        #if DEBUG
        NSLog("Countdown: waiting so far: %@", names())
        #endif
        for activity in waiting() where !(on && activity.attributes.demo) {
            if let i = wanted.firstIndex(where: { $0.matches(activity) }), !open || activity.content.state == state(wanted[i].a, done: false) {
                wanted.remove(at: i)
            } else {
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        guard open, enabled else { return }
        for one in wanted where one.start > Date().addingTimeInterval(one.card ? 2 : 30) {
            do {
                try later(one, tone: tone)
            } catch {
                #if DEBUG
                NSLog("Countdown: %@ not planned: %@", one.a.day ?? "", String(describing: error))
                #endif
                break
            }
        }
        #if DEBUG
        NSLog("Countdown: planned for %@", names())
        #endif
        #endif
    }

    #if DEBUG
    private static func names() -> String {
        waiting().sorted { moment($0) < moment($1) }.map { ($0.attributes.day ?? "") + ($0.attributes.midnight == true ? " (card)" : "") }.joined(separator: ", ")
    }
    #endif

    /// Plans one of them. iOS wants an alert with it: the countdown's has its sound, the card of midnight comes without one.
    private static func later(_ one: Planned, tone: String?) throws {
        #if compiler(>=6.2)
        guard #available(iOS 26.0, *) else { return }
        let alert = AlertConfiguration(title: LocalizedStringResource(stringLiteral: one.card ? one.a.lostTitle : one.a.title),
                                       body: LocalizedStringResource(stringLiteral: one.card ? one.a.lostMessage : one.a.message),
                                       sound: sound(one.card ? "off" : tone))
        follow(try Activity.request(attributes: StreakAttributes(demo: one.demo, day: one.a.day, midnight: one.card ? true : nil),
                                    content: content(state(one.a, done: false), card: one.card), pushType: nil, style: .standard,
                                    alertConfiguration: alert, start: one.start))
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
        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
            inTurn {
                do {
                    try await Self.startTonight()
                    done.resume()
                } catch {
                    done.resume(throwing: error)
                }
            }
        }
    }

    private static func startTonight() async throws {
        guard let saved = Reminders.savedCountdown(), saved.on, saved.live, enabled else { return }
        let now = Date()
        let today = dayString(now)
        guard var a = saved.days.first(where: { $0.day == today }), a.want, !a.done, date(a.deadline) > now else { return }
        for old in Activity<StreakAttributes>.activities where isShown(old) {
            if !old.attributes.demo { return }
            await old.end(nil, dismissalPolicy: .immediate)
        }
        for old in waiting() where old.attributes.day == today && old.attributes.midnight != true {
            // planned for later tonight: the automation is earlier
            if date(a.at ?? a.start) < now.addingTimeInterval(10 * 60) { return }
            await old.end(nil, dismissalPolicy: .immediate)
        }
        // the bar from 22:00, or from now when the automation runs earlier
        a.start = min(a.start, now.timeIntervalSince1970 * 1000)
        follow(try Activity.request(attributes: StreakAttributes(demo: false, day: today), content: content(state(a, done: false)), pushType: nil))
        // (its card of midnight is planned with the evening, unless the app was not opened for some days)
        let card = Planned(a: a, card: true)
        if !waiting().contains(where: card.matches) { try? later(card, tone: nil) }
    }

    /// The day as the page writes it ("2026-12-15"), in the phone's time zone.
    private static func dayString(_ d: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}
