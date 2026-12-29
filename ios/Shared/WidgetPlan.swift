import Foundation

/// What the widget on the home screen and the lock screen shows, as the page plans it for two weeks ("widget" in its plan
/// of the reminders): per day the streak, the cards due and the exam. All texts come from the page, in its language.
struct WidgetPlan: Codable, Equatable {
    /// the next lesson, with the line above it; the word on the button to the cards due
    var next: String
    var nextLabel: String
    var review: String
    /// once the planned days are over: the app was not opened for two weeks
    var away: String
    var days: [WidgetDay]
}

/// One day of the plan, as it is when nothing more is learnt.
struct WidgetDay: Codable, Equatable {
    /// "2026-12-26"
    var day: String
    var streak: Int
    /// the day's lesson is done
    var done: Bool
    /// "Tage Serie", under the number
    var unit: String
    /// the word for the day, from 18:00 and from 22:00 while the lesson is open (the same as `calm` without a streak)
    var calm: String
    var late: String
    var last: String
    /// the cards due, as a number and in words
    var due: Int
    var cards: String
    /// "Prüfung in 12 Tagen", empty without an exam
    var exam: String

    /// The day's start in the phone's time zone.
    func start(_ calendar: Calendar = .current) -> Date? {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }
}

/// The plan as a file in the folder that the app and its widget share (their App Group): the app writes it, the widget
/// reads it. Without the App Group (a build without a signature) there is no folder, and the widget keeps its first look.
enum WidgetStore {
    /// the widget's name for iOS, to draw it anew. It keeps the app's earlier name: with another one, a widget that is already
    /// on a home screen would go blank
    static let kind = "AnatomigoStreak"

    static var file: URL? {
        guard let group = Bundle.main.object(forInfoDictionaryKey: "AnatomiaAppGroup") as? String, !group.isEmpty,
              let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) else { return nil }
        return folder.appendingPathComponent("widget.json")
    }

    static func load(from file: URL? = WidgetStore.file) -> WidgetPlan? {
        guard let file = file, let data = try? Data(contentsOf: file) else { return nil }
        return try? JSONDecoder().decode(WidgetPlan.self, from: data)
    }

    /// Whether there is something new for the widget to show.
    static func save(_ plan: WidgetPlan, to file: URL? = WidgetStore.file) -> Bool {
        guard let file = file, load(from: file) != plan, let data = try? JSONEncoder().encode(plan) else { return false }
        do {
            // readable for the widget on the locked phone too
            try data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return true
        } catch {
            return false
        }
    }
}
