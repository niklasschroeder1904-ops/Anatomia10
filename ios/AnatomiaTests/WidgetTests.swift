import SwiftUI
import WidgetKit
import XCTest

/// The widget (StreakWidget): its moments over the planned days, the file it shares with the app, and its pictures in
/// every size, mood and language with plans from the page (widgets.json). GitHub runs it on a Mac and keeps the pictures
/// (WIDGET_SHOTS: the folder for them), in Xcode it is Product > Test.
@MainActor
final class WidgetTests: XCTestCase {
    private let calendar: Calendar = {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "Europe/Berlin")!
        return calendar
    }()

    private func time(_ year: Int, _ month: Int, _ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
        calendar.date(from: DateComponents(year: year, month: month, day: day, hour: hour, minute: minute))!
    }

    private func day(_ day: String, streak: Int = 12, done: Bool = false, due: Int = 9) -> WidgetDay {
        WidgetDay(day: day, streak: streak, done: done, unit: "Tage Serie", calm: "ruhig", late: "spät", last: "zuletzt",
                  due: due, cards: "\(due) Karten fällig", exam: "")
    }

    private func plan(_ days: [WidgetDay]) -> WidgetPlan {
        WidgetPlan(next: "Herzklappen", nextLabel: "ALS NÄCHSTES", review: "Wiederholen", away: "weg", days: days)
    }

    private func pages() throws -> [String: WidgetPlan] {
        let file = try XCTUnwrap(Bundle(for: WidgetTests.self).url(forResource: "widgets", withExtension: "json"))
        return try JSONDecoder().decode([String: WidgetPlan].self, from: Data(contentsOf: file))
    }

    func testAnOpenDayGetsMorePressing() {
        let entries = StreakEntry.entries(of: plan([day("2027-01-14"), day("2027-01-15", streak: 0)]), from: time(2027, 1, 14, 9), calendar: calendar)
        XCTAssertEqual(entries.map(\.mood), [.calm, .late, .last, .calm, .away])
        XCTAssertEqual(entries.map(\.date), [time(2027, 1, 14, 9), time(2027, 1, 14, 18), time(2027, 1, 14, 22), time(2027, 1, 15, 0), time(2027, 1, 16, 0)])
        XCTAssertEqual(entries.map(\.word), ["ruhig", "spät", "zuletzt", "ruhig", "weg"])
        XCTAssertEqual(entries[2].end, time(2027, 1, 15, 0))
        let scores = entries.map { $0.relevance?.score ?? 0 }
        XCTAssertTrue(scores[0] < scores[1] && scores[1] < scores[2])
    }

    func testADoneDayStaysCalmAndPastDaysAreLeftOut() {
        let entries = StreakEntry.entries(of: plan([day("2027-01-13"), day("2027-01-14", done: true), day("2027-01-15")]), from: time(2027, 1, 14, 23, 30), calendar: calendar)
        XCTAssertEqual(entries.map(\.mood), [.done, .calm, .late, .last, .away])
        XCTAssertEqual(entries.first?.date, time(2027, 1, 14, 23, 30))
    }

    func testAfterTheLastDayTheMascotAsksForTheApp() {
        let now = time(2027, 2, 20, 12)
        let entries = StreakEntry.entries(of: plan([day("2027-01-14")]), from: now, calendar: calendar)
        XCTAssertEqual(entries.map(\.mood), [.away])
        XCTAssertEqual(entries.first?.date, now)
    }

    func testTheDaysOfTheClockChange() {
        // Berlin: 28 March 2027 has 23 hours, 31 October 2027 has 25
        for (text, y, m, d) in [("2027-03-28", 2027, 3, 28), ("2027-10-31", 2027, 10, 31)] {
            let entries = StreakEntry.entries(of: plan([day(text)]), from: time(y, m, d, 0), calendar: calendar)
            XCTAssertEqual(entries.map(\.date), [time(y, m, d, 0), time(y, m, d, 18), time(y, m, d, 22), calendar.date(byAdding: .day, value: 1, to: time(y, m, d, 0))!])
        }
    }

    func testTheFileOfTheAppAndTheWidget() throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent("widget-\(UUID().uuidString).json")
        defer { try? FileManager.default.removeItem(at: file) }
        XCTAssertNil(WidgetStore.load(from: file))
        let pages = try pages()
        let german = try XCTUnwrap(pages["de"])
        XCTAssertTrue(WidgetStore.save(german, to: file))
        XCTAssertEqual(WidgetStore.load(from: file), german)
        XCTAssertFalse(WidgetStore.save(german, to: file), "the same plan again is nothing new")
        let english = try XCTUnwrap(pages["en"])
        XCTAssertTrue(WidgetStore.save(english, to: file))
        XCTAssertFalse(WidgetStore.save(german, to: nil), "without a folder nothing is kept")
        XCTAssertEqual(german.days.count, 14)
        XCTAssertNotNil(german.days.first?.start(calendar))
    }

    func testEveryPictureIsThere() {
        for mood in StreakEntry.Mood.allCases {
            XCTAssertFalse(WidgetLook.pictures[mood]?.isEmpty ?? true)
            for name in WidgetLook.pictures[mood] ?? [] {
                XCTAssertNotNil(UIImage(named: name, in: Bundle(for: WidgetTests.self), compatibleWith: nil), name)
            }
        }
    }

    /// Every size in every mood, German; the open day in the other languages, and the edges: a long streak, no plan yet.
    func testPictures() throws {
        guard let folder = ProcessInfo.processInfo.environment["WIDGET_SHOTS"] else { throw XCTSkip("no folder for the pictures") }
        try FileManager.default.createDirectory(atPath: folder, withIntermediateDirectories: true)
        let pages = try pages()
        let sizes: [(String, WidgetFamily, CGSize)] = [
            ("klein", .systemSmall, CGSize(width: 158, height: 158)), ("klein-se", .systemSmall, CGSize(width: 148, height: 148)),
            ("mittel", .systemMedium, CGSize(width: 338, height: 158)), ("mittel-se", .systemMedium, CGSize(width: 321, height: 148)),
            ("kreis", .accessoryCircular, CGSize(width: 76, height: 76)), ("rechteck", .accessoryRectangular, CGSize(width: 172, height: 76)),
            ("zeile", .accessoryInline, CGSize(width: 234, height: 26)),
        ]
        func shoot(_ entry: StreakEntry, _ name: String, only: [String]? = nil) throws {
            for (size, family, box) in sizes where only?.contains(size) ?? true {
                let home = family == .systemSmall || family == .systemMedium
                let view = StreakWidgetView(entry: entry, family: family)
                    .frame(width: box.width, height: box.height)
                    .background(home ? AnyView(WidgetGround(entry: entry)) : AnyView(Color(white: 0.25)))
                    .foregroundColor(.white)
                    .clipShape(RoundedRectangle(cornerRadius: home ? 22 : 8, style: .continuous))
                let renderer = ImageRenderer(content: view)
                renderer.scale = 3
                let data = try XCTUnwrap(renderer.uiImage?.pngData())
                try data.write(to: URL(fileURLWithPath: folder).appendingPathComponent("\(size)-\(name).png"))
            }
        }
        let german = try XCTUnwrap(pages["de"])
        let open = german.days[1]
        func entry(_ mood: StreakEntry.Mood, _ day: WidgetDay?, _ plan: WidgetPlan?) -> StreakEntry {
            StreakEntry(date: Date(), mood: mood, day: day, plan: plan, end: Date().addingTimeInterval(5025))
        }
        try shoot(entry(.done, german.days[0], german), "de-done")
        for mood in [StreakEntry.Mood.calm, .late, .last] { try shoot(entry(mood, open, german), "de-\(mood.rawValue)") }
        try shoot(entry(.away, nil, german), "de-away")
        try shoot(.empty(Date()), "de-leer")
        try shoot(.sample(Date()), "de-muster")
        var long = open
        long.streak = 1365
        long.due = 999
        long.cards = "999 Karten fällig"
        try shoot(entry(.calm, long, german), "de-lang", only: ["klein-se", "mittel-se", "kreis", "rechteck", "zeile"])
        for language in ["en", "es", "sv", "nb"] {
            let page = try XCTUnwrap(pages[language])
            try shoot(entry(.calm, page.days[1], page), "\(language)-calm", only: ["klein-se", "mittel-se", "rechteck"])
            try shoot(entry(.late, page.days[1], page), "\(language)-late", only: ["klein-se"])
            try shoot(entry(.away, nil, page), "\(language)-away", only: ["klein-se"])
        }
    }
}
