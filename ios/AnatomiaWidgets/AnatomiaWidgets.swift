import ActivityKit
import SwiftUI
import WidgetKit

/// The app's widget extension: the widget with the streak and the cards due (StreakWidget), and the streak's Live
/// Activity (StreakAttributes), which the app starts while the day's lesson is open.
@main
struct AnatomiaWidgets: WidgetBundle {
    var body: some Widget {
        StreakWidget()
        StreakLiveActivity()
    }
}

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
/// no updates needed); "done" once the lesson is learnt, "lost" once midnight has passed without it.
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
                    Mascot(size: 52, face: Mascot.face(state, lost: lost))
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

/// On the lock screen: mascot, texts and the bar on the left, the countdown on the right.
struct StreakLockScreen: View {
    let state: StreakAttributes.ContentState
    let stale: Bool

    static func isLost(_ state: StreakAttributes.ContentState, stale: Bool) -> Bool {
        !state.done && (stale || state.deadline <= Date())
    }

    var body: some View {
        let lost = Self.isLost(state, stale: stale)
        HStack(alignment: .center, spacing: 12) {
            Mascot(size: 60, face: Mascot.face(state, lost: lost))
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
        .padding(.horizontal, 16)
        .padding(.vertical, 14)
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

/// The mascot's face (the figure of the app's body map), as the day stands: cheering once the lesson is done, sad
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
