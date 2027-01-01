import ActivityKit
import Foundation

/// The streak's Live Activity, shared by the app (StreakActivityController starts it with the page's texts) and the
/// widget extension (AnatomiaWidgets draws it on the lock screen and in the Dynamic Island).
@available(iOS 16.1, *)
struct StreakAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        /// the streak's days, and whether the day's lesson is done
        var streak: Int
        var done: Bool
        /// how pressing it is (0 ... 6): the countdown's colours
        var level: Int
        /// the countdown: from (22:00) to (midnight)
        var start: Date
        var deadline: Date
        /// the title and the mascot's sentence; they are also the alert when the countdown appears by itself
        var title: String
        var message: String
        /// "bis Mitternacht" beside the countdown
        var until: String
        /// shown once midnight has passed without the lesson
        var lostTitle: String
        var lostMessage: String
        // (the rest may be missing: a countdown started by an older version of the app is still drawn)
        /// the title in short ("Rette deine Serie!", "Geschafft!") and the streak ("🔥 12 Tage")
        var head: String?
        var chip: String?
        /// the mascot's pose, one of the widget's ("LateWatch")
        var pose: String?
        /// the next lesson, and the word on the button that leads into it
        var next: String?
        var button: String?
        /// a Serien-Schutz covers the day: after midnight the streak is saved, not lost
        var saved: Bool?
        var lostChip: String?
        var lostPose: String?
        var lostButton: String?
        /// after midnight a card of its own speaks (midnight, below), until 00:05: then this one has nothing to say any more
        var brief: Bool?
    }

    /// the example from the settings (a quarter of an hour), not the day's countdown
    var demo: Bool = false
    /// the day it is for ("2026-12-26")
    var day: String?
    /// the card of midnight, not a countdown: it begins when the day is over and says what became of the streak
    var midnight: Bool?
}
