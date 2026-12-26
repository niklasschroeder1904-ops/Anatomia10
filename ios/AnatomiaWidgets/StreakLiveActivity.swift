import ActivityKit
import SwiftUI
import WidgetKit

/// The app's colours: its navy, the flame, green for done, and the countdown's colour as it gets pressing.
private enum Palette {
    static let navy = Color(red: 0.118, green: 0.157, blue: 0.212)
    static let flame = Color(red: 0.91, green: 0.35, blue: 0.05)
    static let green = Color(red: 0.18, green: 0.62, blue: 0.27)
    static let soft = Color.white.opacity(0.78)

    static func urgency(_ level: Int) -> Color {
        level >= 5 ? Color(red: 0.94, green: 0.24, blue: 0.24) : level >= 3 ? flame : Color(red: 0.98, green: 0.69, blue: 0.0)
    }
}

/// The streak's Live Activity: the mascot, the page's texts and the time left until midnight (a timer the system runs,
/// no updates needed); "done" once the lesson is learnt, "lost" once midnight has passed without it. The mascot strikes
/// another pose every day; where there is little room (the Dynamic Island) only its face shows.
struct StreakLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: StreakAttributes.self) { context in
            StreakLockScreen(state: context.state, stale: context.isStale)
                .activityBackgroundTint(Palette.navy)
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            let state = context.state
            let lost = StreakLockScreen.isLost(state, stale: context.isStale)
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(LivePose.name(state, lost: lost), bundle: Bundle(for: LivePose.self))
                        .resizable()
                        .scaledToFit()
                        .frame(width: 58, height: 58)
                        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Countdown(state: state, lost: lost, font: .title3)
                        .frame(maxWidth: 96)
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(lost ? state.lostTitle : state.title)
                        .font(.headline)
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(lost ? state.lostMessage : state.message)
                            .font(.subheadline)
                            .foregroundColor(.secondary)
                            .lineLimit(2)
                        if !state.done && !lost {
                            TimeBar(state: state)
                        }
                    }
                }
            } compactLeading: {
                // the mascot and the streak's days (none before the first day), never cut short
                HStack(spacing: 2) {
                    Mascot(size: 20, face: Mascot.face(state, lost: lost))
                    if state.streak > 0 {
                        Text("\(state.streak)")
                            .font(.caption2.bold())
                            .foregroundColor(Palette.flame)
                            .fixedSize()
                    }
                }
            } compactTrailing: {
                Countdown(state: state, lost: lost, font: .caption2)
                    .frame(maxWidth: 54)
            } minimal: {
                Mascot(size: 20, face: Mascot.face(state, lost: lost))
            }
            .keylineTint(Palette.flame)
        }
    }
}

/// On the lock screen: the mascot stands at the lower edge on the left, then the texts and the bar, the countdown on the
/// right.
struct StreakLockScreen: View {
    let state: StreakAttributes.ContentState
    let stale: Bool

    static func isLost(_ state: StreakAttributes.ContentState, stale: Bool) -> Bool {
        !state.done && (stale || state.deadline <= Date())
    }

    var body: some View {
        let lost = Self.isLost(state, stale: stale)
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 3) {
                Text(lost ? state.lostTitle : state.title)
                    .font(.headline)
                    .foregroundColor(.white)
                    .lineLimit(2)
                Text(lost ? state.lostMessage : state.message)
                    .font(.subheadline)
                    .foregroundColor(Palette.soft)
                    .lineLimit(2)
                if !state.done && !lost {
                    TimeBar(state: state)
                        .padding(.top, 4)
                }
            }
            Spacer(minLength: 0)
            if state.done || lost {
                Countdown(state: state, lost: lost, font: .system(size: 30))
            } else {
                VStack(alignment: .trailing, spacing: 1) {
                    Countdown(state: state, lost: false, font: .title2)
                        .frame(maxWidth: 104)
                    Text(state.until)
                        .font(.caption2)
                        .foregroundColor(Palette.soft)
                }
            }
        }
        .padding(.leading, 104)
        .padding(.trailing, 16)
        .padding(.vertical, 14)
        .frame(minHeight: 96)
        .background(alignment: .bottomLeading) {
            Image(LivePose.name(state, lost: lost), bundle: Bundle(for: LivePose.self))
                .resizable()
                .scaledToFit()
                .frame(width: 88, height: 88)
                .padding(.leading, 10)
        }
    }
}

/// The mascot's pose, as the day stands, another one every day (Pose of the widget, in the size of the lock screen).
final class LivePose {
    static let done = ["Thumb", "Cup", "Cool", "Heart", "Party", "Sleep", "Strong", "Medal"].map { "LiveDone" + $0 }
    static let late = ["Watch", "Flame", "Nails", "Please"].map { "LiveLate" + $0 }
    static let last = ["Alarm", "Scream", "Horn", "Fire"].map { "LiveLast" + $0 }
    static let lost = ["Web", "Broken", "Search", "Tissue"].map { "LiveAway" + $0 }

    static func name(_ state: StreakAttributes.ContentState, lost: Bool) -> String {
        let all = state.done ? done : lost ? self.lost : state.level >= 5 ? last : state.level >= 3 ? late : ["Mascot"]
        return all[(Calendar.current.ordinality(of: .day, in: .era, for: state.start) ?? 0) % all.count]
    }
}

/// The time left until midnight, counted down by the system, in the colour of how pressing it is; a tick once the
/// lesson is done, a broken heart once the day is over without it.
struct Countdown: View {
    let state: StreakAttributes.ContentState
    let lost: Bool
    let font: Font

    var body: some View {
        if state.done {
            Image(systemName: "checkmark.circle.fill")
                .font(font)
                .foregroundColor(Palette.green)
        } else if lost {
            Text("💔")
                .font(font)
        } else {
            Text(timerInterval: state.start...max(state.start, state.deadline), countsDown: true)
                .font(font.monospacedDigit().bold())
                .foregroundColor(Palette.urgency(state.level))
                .multilineTextAlignment(.trailing)
        }
    }
}

/// How much of the time from midday to midnight is left, as a bar the system runs.
struct TimeBar: View {
    let state: StreakAttributes.ContentState

    var body: some View {
        ProgressView(
            timerInterval: state.start...max(state.start, state.deadline),
            countsDown: true,
            label: { EmptyView() },
            currentValueLabel: { EmptyView() }
        )
        .tint(Palette.urgency(state.level))
    }
}

/// The mascot's face (the figure of the app's body map) in the Dynamic Island, as the day stands: cheering once the lesson is done, sad
/// once the day is over without it, in a panic before midnight, worried in the evening, else happy.
struct Mascot: View {
    let size: CGFloat
    let face: String

    static func face(_ state: StreakAttributes.ContentState, lost: Bool) -> String {
        if state.done { return "MascotCheer" }
        if lost { return "MascotSad" }
        if state.level >= 5 { return "MascotPanic" }
        if state.level >= 3 { return "MascotWorried" }
        return "Mascot"
    }

    var body: some View {
        Image(face)
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
    }
}
