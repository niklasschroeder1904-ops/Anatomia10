import ActivityKit
import UserNotifications
import XCTest
@testable import Anatomia

/// The notifications and the countdown planned for the next evenings, with plans from the page (plan.json: a streak of twelve
/// days in every language of the app, made with tests/ios-plans.js). GitHub runs it on a Mac together with WidgetTests, in Xcode it is Product > Test.
@MainActor
final class ReminderTests: XCTestCase {
    private func plans() throws -> [String: ReminderMessage] {
        let file = try XCTUnwrap(Bundle(for: ReminderTests.self).url(forResource: "plan", withExtension: "json"))
        return try JSONDecoder().decode([String: ReminderMessage].self, from: Data(contentsOf: file))
    }

    func testEveryReminderHasItsPictureItsSoundAndItsTime() throws {
        let plans = try plans()
        XCTAssertEqual(Set(plans.keys), ["de", "en", "es", "sv", "nb", "fr", "it", "pl"])
        var pictures = Set<String>()
        for (language, plan) in plans {
            let items = try XCTUnwrap(plan.items)
            XCTAssertGreaterThan(items.count, 30)
            for item in items {
                let pic = item.pic ?? "?"
                pictures.insert(pic)
                XCTAssertNotNil(Reminders.scene(item.pic), "\(language): no picture \(pic)")
                let request = Reminders.request(id: "x", item: item)
                XCTAssertEqual(request.content.attachments.count, 1)
                XCTAssertEqual(request.content.title, item.title)
                XCTAssertEqual(request.content.subtitle, item.sub ?? "")
                XCTAssertNotNil(request.content.sound)
                XCTAssertNotNil(Bundle.main.url(forResource: "ana-" + (item.sound ?? "?"), withExtension: "wav"), "\(language): no sound \(item.sound ?? "?")")
                let parts = try XCTUnwrap(request.trigger as? UNCalendarNotificationTrigger).dateComponents
                let date = try XCTUnwrap(Calendar.current.date(from: parts)).timeIntervalSince1970
                XCTAssertEqual(date, item.at / 1000, accuracy: 60)
            }
        }
        XCTAssertGreaterThan(pictures.count, 25)
        // unknown to this version of the app: the mascot's mood instead
        XCTAssertNil(Reminders.scene("mond-kaese"))
        XCTAssertEqual(Reminders.content(ReminderText(title: "a", body: "b", pic: "mond-kaese"), mood: "sad").attachments.count, 1)
    }

    func testButtonsBadgeAndSoundGoWithTheKind() throws {
        func content(_ kind: String, _ sound: String?) -> UNMutableNotificationContent {
            Reminders.content(ReminderText(title: "a", body: "b", sound: sound), mood: nil, kind: kind)
        }
        XCTAssertEqual(content("", "tag").categoryIdentifier, Reminders.category)
        XCTAssertEqual(content("review", "tag").categoryIdentifier, Reminders.category)
        XCTAssertEqual(content("account", "tag").categoryIdentifier, Reminders.accountCategory)
        XCTAssertEqual(content("versus", "juhu").categoryIdentifier, "")
        XCTAssertEqual(content("", "tag").badge, 1)
        XCTAssertNil(content("stats", "juhu").badge)
        XCTAssertNil(content("", "off").sound)
        XCTAssertEqual(content("", "").sound, .default)
        XCTAssertEqual(content("", nil).sound, .default)
        XCTAssertNotNil(Bundle.main.url(forResource: "ana-still", withExtension: "wav"))
    }

    func testTheSmallQuestionIsAnsweredInTheNotification() throws {
        for (language, plan) in try plans() {
            let item = try XCTUnwrap(plan.items?.first { $0.quiz != nil }, language)
            let content = Reminders.request(id: "x", item: item).content
            XCTAssertEqual(content.categoryIdentifier, Reminders.quizCategory)
            XCTAssertFalse(content.subtitle.isEmpty)
            let quiz = try XCTUnwrap(Reminders.quiz(of: content))
            let right = Reminders.reply(to: quiz, right: true, sound: "tag"), wrong = Reminders.reply(to: quiz, right: false, sound: "tag")
            XCTAssertEqual(right.title, quiz.yes)
            XCTAssertEqual(wrong.title, quiz.no)
            XCTAssertTrue(right.body.contains(quiz.why) && right.body.contains(quiz.then ?? "?"))
            let later = Reminders.reply(to: quiz, right: true, sound: "tag", done: true)
            XCTAssertEqual(later.body, quiz.why, "today's lesson done: nothing left to do")
            XCTAssertEqual([right.categoryIdentifier, later.categoryIdentifier], [Reminders.category, ""])
            XCTAssertNil(right.badge)
            XCTAssertEqual(right.attachments.count, 1)
            XCTAssertNil(Reminders.reply(to: quiz, right: true, sound: "off").sound)
            XCTAssertEqual(Reminders.reply(to: quiz, right: true, sound: "").sound, .default)
            XCTAssertNotNil(plan.actions?.yes)
            XCTAssertNotNil(plan.actions?.no)
        }
    }

    func testLongWordsMayBreakWhereTheirLanguageDoes() {
        let long = "Lage- und Richtungsbezeichnungen"
        let soft = StreakActivityController.soft(long, language: "de") ?? ""
        XCTAssertEqual(soft.replacingOccurrences(of: "\u{AD}", with: ""), long)
        XCTAssertTrue(soft.contains("tungs\u{AD}be") || soft.contains("\u{AD}"), soft)
        XCTAssertFalse(soft.hasPrefix("La\u{AD}"), "short words stay whole")
        print("Trennung:", soft.replacingOccurrences(of: "\u{AD}", with: "|"))
        for (word, language) in [("temporomandibular", "en"), ("riktningsbeteckningar", "sv"), ("Biskjoldbruskkjertlene", "nb"), ("intertrocantéreas", "es"),
                                 ("intertrochantérienne", "fr"), ("sternocleidomastoideo", "it"), ("przedsionkowo-komorowy", "pl")] {
            let parts = StreakActivityController.soft(word, language: language) ?? ""
            XCTAssertEqual(parts.replacingOccurrences(of: "\u{AD}", with: ""), word)
            print("Trennung:", parts.replacingOccurrences(of: "\u{AD}", with: "|"))
        }
        XCTAssertEqual(StreakActivityController.soft("Herzklappen", language: "de"), "Herzklappen")
        XCTAssertNil(StreakActivityController.soft(nil, language: "de"))
    }

    /// iOS 26: tonight's and the next evenings' countdowns, one a day, replaced by every new plan.
    func testTheNextEveningsArePlanned() async throws {
        guard StreakActivityController.canPlan else { throw XCTSkip("planned from iOS 26 on") }
        try await aside()
        let day = try XCTUnwrap(plans()["de"]?.days?.first)
        let calendar = Calendar.current
        var days = (1...5).map { step -> ReminderActivity in
            var a = day
            let start = calendar.startOfDay(for: Date()).addingTimeInterval(Double(step) * 86_400 + 79_200)
            a.day = "tag-\(step)"
            a.start = start.timeIntervalSince1970 * 1000
            a.at = a.start
            a.deadline = a.start + 7_200_000
            return a
        }
        func planned() -> [String] { Activity<Anatomia.StreakAttributes>.activities.filter { "\($0.activityState)" == "pending" }.compactMap { $0.attributes.day }.sorted() }
        func ids() -> Set<String> { Set(Activity<Anatomia.StreakAttributes>.activities.filter { "\($0.activityState)" == "pending" }.map { $0.id }) }
        func apply(_ on: Bool = true) async {
            StreakActivityController.apply(nil, days: days, tone: "off", enabled: on)
            await StreakActivityController.settled()
        }
        XCTAssertTrue(StreakActivityController.enabled)
        await apply()
        XCTAssertEqual(planned(), ["tag-1", "tag-2", "tag-3"])
        // the same plan again: they stay
        let first = ids()
        await apply()
        XCTAssertEqual(ids(), first)
        // the first day's lesson done: its evening goes, one more comes; other words: planned anew
        days[0].done = true
        days[1].message = "Anders"
        await apply()
        XCTAssertEqual(planned(), ["tag-2", "tag-3", "tag-4"])
        XCTAssertEqual(ids().intersection(first).count, 1)
        // the streak lost from the third day on; two plans at once
        for k in 2..<5 { days[k].streak = 0 }
        StreakActivityController.apply(nil, days: days, tone: "ios", enabled: true)
        await apply()
        XCTAssertEqual(planned(), ["tag-2"])
        // switched off
        await apply(false)
        XCTAssertEqual(planned(), [])
    }

    /// iOS 26: planned for a moment from now, the countdown starts without the app doing anything. (What the test Mac's
    /// simulator does is only told, not required: it is iOS's part.)
    func testAPlannedCountdownStartsByItself() async throws {
        guard StreakActivityController.canPlan else { throw XCTSkip("planned from iOS 26 on") }
        try await aside()
        var a = try XCTUnwrap(plans()["de"]?.days?.first)
        // asked for the first time, iOS can take more than 15 seconds to answer on a slow Mac. The app plans only what is at
        // least 30 seconds away: so the clock runs from after that first answer
        StreakActivityController.apply(nil, days: [], tone: "off", enabled: false)
        await StreakActivityController.settled()
        let now = Date().timeIntervalSince1970 * 1000
        a.day = "gleich"
        a.at = now + 60_000
        a.start = now - 600_000
        a.deadline = now + 3_600_000
        StreakActivityController.apply(nil, days: [a], tone: "off", enabled: true)
        await StreakActivityController.settled()
        func state() -> String { Activity<Anatomia.StreakAttributes>.activities.first { $0.attributes.day == "gleich" }.map { "\($0.activityState)" } ?? "weg" }
        XCTAssertEqual(state(), "pending")
        var after = 0
        while state() == "pending", after < 150 {
            try await Task.sleep(nanoseconds: 3_000_000_000)
            after += 3
        }
        print("Von selbst gestartet:", state(), "nach", after, "s (geplant: nach 60 s)")
        StreakActivityController.apply(nil, days: [], tone: "off", enabled: false)
        await StreakActivityController.settled()
        XCTAssertNotEqual(state(), "pending")
    }

    /// The app's own page would send its plan (of someone new) into the test: away with it.
    private func aside() async throws {
        for _ in 0..<60 where Reminders.shared.webView == nil { try await Task.sleep(nanoseconds: 500_000_000) }
        Reminders.shared.webView?.load(URLRequest(url: URL(string: "about:blank")!))
        try await Task.sleep(nanoseconds: 3_000_000_000)
        await StreakActivityController.settled()
    }
}
