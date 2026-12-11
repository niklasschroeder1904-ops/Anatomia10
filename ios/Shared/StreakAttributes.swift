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
        /// how pressing it is (0 ... 6): the countdown's colour
        var level: Int
        /// the countdown: from (midday) to (midnight)
        var start: Date
        var deadline: Date
        var title: String
        var message: String
        /// "bis Mitternacht" under the countdown
        var until: String
        /// shown once midnight has passed without the lesson
        var lostTitle: String
        var lostMessage: String
    }

    /// the example from the settings (a quarter of an hour), not the day's countdown
    var demo: Bool = false
}
