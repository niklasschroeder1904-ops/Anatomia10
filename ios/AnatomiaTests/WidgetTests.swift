import SwiftUI
import WidgetKit
import XCTest

/// The widget (StreakWidget): its moments over the planned days, the file it shares with the app, and its pictures in
/// every size, mood, pose and language with plans from the page (widgets.json); and the Live Activity: its moments, and its
/// pictures on the lock screen and in the Dynamic Island (plan.json).
/// GitHub runs it on a Mac and keeps the pictures (WIDGET_SHOTS: the folder for them), in Xcode it is Product > Test.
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

    /// The countdowns of the page in plan.json: twelve days of streak on fourteen evenings, and eight days with the lesson done;
    /// every: each sentence with its picture (on: a streak to save, none: no streak yet, done, and after midnight saved, lost, fresh).
    private struct Countdowns: Decodable {
        var days: [StreakAttributes.ContentState]
        var finished: [StreakAttributes.ContentState]
        var every: [String: [StreakAttributes.ContentState]]
        var demo: StreakAttributes.ContentState
    }

    private func countdowns() throws -> [String: Countdowns] {
        let file = try XCTUnwrap(Bundle(for: WidgetTests.self).url(forResource: "plan", withExtension: "json"))
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .millisecondsSince1970
        return try decoder.decode([String: Countdowns].self, from: Data(contentsOf: file))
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

    func testEveryPoseIsThereAndTheyTakeTurns() throws {
        func there(_ name: String) -> Bool { UIImage(named: name, in: Bundle(for: WidgetTests.self), compatibleWith: nil) != nil }
        for mood in StreakEntry.Mood.allCases {
            let poses = Pose.all[mood] ?? []
            XCTAssertGreaterThanOrEqual(poses.count, 4)
            for pose in poses { XCTAssertTrue(there("Pose" + pose.name), pose.name) }
            // on days one after the other each of them once
            let days = (0..<poses.count).map { StreakEntry(date: time(2027, 1, 14 + $0, 12), mood: mood).pose.name }
            XCTAssertEqual(Set(days).count, poses.count)
        }
        for name in ["Mascot", "MascotCheer", "MascotSad", "MascotPanic", "MascotWorried"] { XCTAssertTrue(there(name), name) }
        // the poses of the countdown, as the page names them and those of a state without one
        for plan in try countdowns().values {
            for state in plan.days + plan.finished + [plan.demo] + plan.every.values.flatMap({ $0 }) {
                for name in [state.pose, state.lostPose] { XCTAssertTrue(there("Pose" + (name ?? "?")), name ?? "?") }
            }
        }
        for level in 0...6 {
            for step in 0..<28 {
                for (done, late, streak) in [(false, false, 3), (true, false, 3), (false, true, 3), (false, true, 0)] {
                    let start = time(2027, 1, 14 + step, 22)
                    let old = StreakAttributes.ContentState(streak: streak, done: done, level: level, start: start, deadline: start.addingTimeInterval(7200),
                                                            title: "a", message: "b", until: "c", lostTitle: "d", lostMessage: "e")
                    let face = LiveFace(old, stale: late, now: start)
                    XCTAssertTrue(there("Pose" + face.pose), face.pose)
                    XCTAssertTrue(there(face.small), face.small)
                }
            }
        }
    }

    func testTheMomentsOfTheCountdown() throws {
        let day = try XCTUnwrap(countdowns()["de"]?.days.first)
        let start = day.start
        func kind(_ minutes: Double, stale: Bool = false, _ change: (inout StreakAttributes.ContentState) -> Void = { _ in }) -> LiveFace.Kind {
            var state = day
            change(&state)
            return LiveFace(state, stale: stale, now: start.addingTimeInterval(minutes * 60)).kind
        }
        XCTAssertEqual(day.deadline.timeIntervalSince(start), 7200)
        XCTAssertEqual(kind(0), .night)
        XCTAssertEqual(kind(59), .night)
        XCTAssertEqual(kind(61), .alarm)
        XCTAssertEqual(kind(10) { $0.level = 6 }, .alarm)
        XCTAssertEqual(kind(10) { $0.level = 4 }, .late)
        XCTAssertEqual(kind(10) { $0.level = 1 }, .calm)
        XCTAssertEqual(kind(200) { $0.done = true }, .done)
        // midnight has passed: a Serien-Schutz saved the streak, or it is lost, or there was none
        XCTAssertEqual(kind(121), .saved)
        XCTAssertEqual(kind(5, stale: true), .saved)
        XCTAssertEqual(kind(121) { $0.saved = false }, .lost)
        XCTAssertEqual(kind(121) { $0.saved = nil }, .lost)
        XCTAssertEqual(kind(121) { $0.saved = false; $0.streak = 0 }, .fresh)
        // the example of a quarter of an hour keeps the evening's look
        XCTAssertEqual(kind(1) { $0.deadline = $0.start.addingTimeInterval(900) }, .night)
        // the words go with it
        let open = LiveFace(day, stale: false, now: start), over = LiveFace(day, stale: true, now: start)
        XCTAssertTrue(open.running && open.next == day.next && open.chip == day.chip && open.title == day.head)
        XCTAssertTrue(!over.running && over.next.isEmpty && over.chip == day.lostChip && over.title == day.lostTitle && over.pose == day.lostPose)
    }

    /// The mascot's sentences, in every language: on one line beside the picture while the time runs, on two once it is over
    /// (a narrow phone; SwiftUI makes the letters a little smaller where it has to).
    func testEverySentenceFits() throws {
        let plain = UIFont.systemFont(ofSize: 14, weight: .semibold)
        let font = UIFont(descriptor: try XCTUnwrap(plain.fontDescriptor.withDesign(.rounded)), size: 14)
        let heavy = UIFont.systemFont(ofSize: 24, weight: .heavy)
        let large = UIFont(descriptor: try XCTUnwrap(heavy.fontDescriptor.withDesign(.rounded)), size: 24)
        let room: CGFloat = 344 - 5 - 116 - 6 - 14
        for (language, plan) in try countdowns() {
            XCTAssertEqual(Set(plan.every.keys), ["on", "none", "done", "saved", "lost", "fresh"], language)
            for (kind, states) in plan.every {
                let over = ["saved", "lost", "fresh"].contains(kind)
                XCTAssertEqual(Set(states.map { over ? $0.lostMessage : $0.message }).count, states.count, "\(language) \(kind): each once")
                for state in states {
                    let words = over ? state.lostMessage : state.message
                    let width = (words as NSString).size(withAttributes: [.font: font]).width
                    let lines: CGFloat = kind == "on" || kind == "none" ? room / 0.75 : room / 0.8 * 1.85
                    XCTAssertLessThanOrEqual(width, lines, "\(language) \(kind): \(words)")
                    let title = over ? state.lostTitle : state.head ?? state.title
                    if over || kind == "done" {
                        XCTAssertLessThanOrEqual((title as NSString).size(withAttributes: [.font: large]).width, room / 0.7, "\(language) \(kind): \(title)")
                    }
                }
            }
        }
    }

    /// A countdown that an older version of the app has started (without the new words) is still read and drawn.
    func testACountdownOfAnOlderVersion() throws {
        let old = #"{"streak":12,"done":false,"level":5,"start":0,"deadline":7200,"title":"Rette deine Serie!","message":"b","until":"c","lostTitle":"d","lostMessage":"e"}"#
        let state = try JSONDecoder().decode(StreakAttributes.ContentState.self, from: Data(old.utf8))
        let face = LiveFace(state, stale: false, now: state.start)
        XCTAssertEqual(face.title, "Rette deine Serie!")
        XCTAssertEqual(face.chip, "🔥 12")
        XCTAssertTrue(face.button.isEmpty && face.next.isEmpty)
        XCTAssertNil(try JSONDecoder().decode(StreakAttributes.self, from: Data(#"{"demo":false}"#.utf8)).day)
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
        func write(_ view: some View, _ name: String) throws {
            let renderer = ImageRenderer(content: view)
            renderer.scale = 3
            let data = try XCTUnwrap(renderer.uiImage?.pngData())
            try data.write(to: URL(fileURLWithPath: folder).appendingPathComponent(name + ".png"))
        }
        func shoot(_ entry: StreakEntry, _ name: String, only: [String]? = nil) throws {
            for (size, family, box) in sizes where only?.contains(size) ?? true {
                let home = family == .systemSmall || family == .systemMedium
                let view = StreakWidgetView(entry: entry, family: family)
                    .frame(width: box.width, height: box.height)
                    .background(home ? AnyView(WidgetGround(entry: entry)) : AnyView(Color(white: 0.25)))
                    .foregroundColor(.white)
                    .clipShape(RoundedRectangle(cornerRadius: home ? 22 : 8, style: .continuous))
                try write(view, "\(size)-\(name)")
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
        for language in ["en", "es", "sv", "nb", "fr", "it", "pl"] {
            let page = try XCTUnwrap(pages[language])
            try shoot(entry(.calm, page.days[1], page), "\(language)-calm", only: ["klein-se", "mittel-se", "rechteck"])
            try shoot(entry(.late, page.days[1], page), "\(language)-late", only: ["klein-se"])
            try shoot(entry(.away, nil, page), "\(language)-away", only: ["klein-se"])
        }
        // every pose: the day on which it is its turn
        for mood in StreakEntry.Mood.allCases {
            for step in 0..<(Pose.all[mood]?.count ?? 0) {
                let day = time(2027, 1, 14 + step, 12)
                let entry = StreakEntry(date: day, mood: mood, day: mood == .away ? nil : mood == .done ? german.days[0] : open, plan: german, end: day.addingTimeInterval(5025))
                try shoot(entry, "pose-\(entry.pose.name)", only: ["klein"])
                if step == 1 { try shoot(entry, "pose-\(entry.pose.name)", only: ["mittel"]) }
            }
        }
    }

    /// The Live Activity on the lock screen and in the Dynamic Island, in every moment, pose and language.
    func testPicturesOfTheCountdown() throws {
        guard let folder = ProcessInfo.processInfo.environment["WIDGET_SHOTS"] else { throw XCTSkip("no folder for the pictures") }
        try FileManager.default.createDirectory(atPath: folder, withIntermediateDirectories: true)
        func write(_ view: some View, _ name: String) throws {
            let renderer = ImageRenderer(content: view)
            renderer.scale = 3
            let image = try XCTUnwrap(renderer.uiImage)
            // iOS cuts off a Live Activity that is higher than 160 points
            XCTAssertLessThanOrEqual(image.size.height, 160, name)
            try XCTUnwrap(image.pngData()).write(to: URL(fileURLWithPath: folder).appendingPathComponent(name + ".png"))
        }
        // `left`: the seconds until midnight (the bar and the ring that iOS runs are drawn as a small sign here)
        func shoot(_ day: StreakAttributes.ContentState, _ name: String, left: TimeInterval = 6180, stale: Bool = false, width: CGFloat = 370, island: Bool = false) throws {
            var state = day
            let length = day.deadline.timeIntervalSince(day.start)
            state.deadline = Date().addingTimeInterval(left)
            state.start = state.deadline.addingTimeInterval(-length)
            try write(StreakLockScreen(state: state, stale: stale).frame(width: width).clipShape(RoundedRectangle(cornerRadius: 26, style: .continuous)), "sperre-" + name)
            guard island else { return }
            let face = LiveFace(state, stale: stale)
            // as iOS lays it out (seen in the simulator): the two sides get the same width, the title stands under the camera,
            // and the corners of the content are cut off round
            let side: CGFloat = face.running ? max(60, 10 + CGFloat(face.chip.count) * 7) : 60
            try write(VStack(spacing: 8) {
                HStack(alignment: .top, spacing: 8) {
                    IslandPose(face: face).frame(width: side, alignment: .leading)
                    IslandTitle(face: face).padding(.top, 19)
                    IslandSide(face: face, state: state).frame(width: side, height: 60, alignment: .trailing)
                }
                IslandBottom(face: face, state: state)
            }
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .padding(17.5).frame(width: 371).background(Color.black)
            .clipShape(RoundedRectangle(cornerRadius: 44, style: .continuous)), "insel-" + name)
            try write(HStack(spacing: 0) {
                IslandDays(face: face, state: state)
                Spacer(minLength: 0)
                Countdown(face: face, state: state, size: 13).frame(maxWidth: 54)
            }
            .padding(.horizontal, 9).frame(width: 250, height: 37).background(Capsule().fill(Color.black)), "inselzu-" + name)
            try write(IslandRing(face: face, state: state).frame(width: 37, height: 37).background(Circle().fill(Color.black)), "inselklein-" + name)
        }
        // (from 00:05 on, where the app was not there to take it away)
        func strip(_ day: StreakAttributes.ContentState, _ name: String) throws {
            let face = LiveFace(day, stale: true)
            try write(StreakStrip(face: face).frame(width: 344).background(face.colors[1]).clipShape(Capsule()), "sperre-" + name)
        }
        let plans = try countdowns()
        let german = try XCTUnwrap(plans["de"])
        for (step, day) in german.days.enumerated() { try shoot(day, "de-nacht-\(step)", island: step == 0 || step == 13) }
        for step in [1, 2, 4, 7] { try shoot(german.days[step], "de-alarm-\(step)", left: 2282, island: step == 2) }
        for (step, day) in german.finished.enumerated() { try shoot(day, "de-fertig-\(step)", island: step == 4) }
        // every sentence with its picture, by turns before and after 23:00
        for (kind, states) in german.every {
            let over = ["saved", "lost", "fresh"].contains(kind)
            for (step, state) in states.enumerated() {
                try shoot(state, "de-satz-\(kind)-\(step < 10 ? "0" : "")\(step)", left: over ? -60 : step % 2 == 0 ? 6180 : 2282, stale: over)
            }
        }
        var day = german.days[0]
        try shoot(day, "de-gerettet", left: -60, stale: true, island: true)
        try strip(day, "de-rest")
        try strip(german.days[10], "de-rest-verloren")
        day.level = 4
        try shoot(day, "de-abend", left: 7100)
        day.level = 1
        try shoot(day, "de-tag", left: 7100)
        try shoot(german.days[10], "de-verloren", left: -60, stale: true, island: true)
        try shoot(german.days[11], "de-neu", left: -60, stale: true)
        try shoot(german.demo, "de-beispiel", left: 890)
        // the edges: a long streak, a long lesson name, a narrow and a wide phone
        day = german.days[3]
        day.chip = "🔥 1365 Tage"
        day.streak = 1365
        day.next = "Leitungsbahnen des Unterarms und der Hand, Teil 2"
        try shoot(day, "de-lang", width: 344, island: true)
        try shoot(day, "de-breit", width: 408)
        day.next = "Lage- und Richtungsbezeichnungen"
        try shoot(day, "de-langes-wort")
        day.next = "Lage- und Rich\u{AD}tungs\u{AD}be\u{AD}zeich\u{AD}nun\u{AD}gen"
        try shoot(day, "de-langes-wort-getrennt")
        for language in ["en", "es", "sv", "nb", "fr", "it", "pl"] {
            let plan = try XCTUnwrap(plans[language])
            for step in [0, 3, 8] { try shoot(plan.days[step], "\(language)-nacht-\(step)", width: 344, island: step == 0) }
            try shoot(plan.days[2], "\(language)-gerettet", left: -60, stale: true, width: 344)
            try strip(plan.days[2], "\(language)-rest")
            try strip(plan.days[10], "\(language)-rest-verloren")
            try shoot(plan.days[10], "\(language)-verloren", left: -60, stale: true, width: 344)
            try shoot(plan.finished[1], "\(language)-fertig", width: 344)
        }
    }
}
