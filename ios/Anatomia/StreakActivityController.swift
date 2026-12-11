import ActivityKit
import Foundation

/// Starts, updates and ends the streak's Live Activity, which the widget extension (AnatomiaWidgets) draws on the lock
/// screen and in the Dynamic Island: from 22:00 while the day's lesson is open a countdown to midnight, "done" for half
/// an hour once it is learnt, away when the reminders are off, before 22:00 or when the day is over. A Live Activity can
/// only start while the app is open; the page's plan comes when the app opens and when it goes, so it starts then.
@available(iOS 16.2, *)
enum StreakActivityController {
    static var enabled: Bool { ActivityAuthorizationInfo().areActivitiesEnabled }

    static func apply(_ wanted: ReminderActivity?, enabled on: Bool) {
        Task { await Self.update(wanted, on: on) }
    }

    /// The example from the settings: a countdown of a quarter of an hour, whatever the day's lesson.
    static func demo(_ activity: ReminderActivity) {
        Task {
            for old in Activity<StreakAttributes>.activities where Self.isShown(old) {
                await old.end(nil, dismissalPolicy: .immediate)
            }
            Self.start(activity, demo: true)
        }
    }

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
            lostMessage: a.lostMessage
        )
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
                // the day's lesson learnt: "done", for half an hour
                await activity.end(ActivityContent(state: state(wanted, done: true), staleDate: nil),
                                   dismissalPolicy: .after(now.addingTimeInterval(30 * 60)))
            } else if let wanted = wanted, wanted.want {
                await activity.update(ActivityContent(state: state(wanted, done: false), staleDate: date(wanted.deadline)))
                running = true
            } else {
                // not now (before 22:00), or no plan: away
                await activity.end(nil, dismissalPolicy: .immediate)
            }
        }
        guard on, !running, let wanted = wanted, wanted.want, !wanted.done else { return }
        start(wanted, demo: false)
    }

    private static func start(_ a: ReminderActivity, demo: Bool) {
        guard enabled, date(a.deadline) > Date() else { return }
        let content = ActivityContent(state: state(a, done: false), staleDate: date(a.deadline))
        _ = try? Activity.request(attributes: StreakAttributes(demo: demo), content: content, pushType: nil)
    }
}
