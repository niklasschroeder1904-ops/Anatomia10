import ActivityKit
import SwiftUI
import WidgetKit

/// The streak's Live Activity: the mascot, the page's words, the time left until midnight (a timer the system runs, no
/// updates needed) and a button straight into the next lesson; "done" once the lesson is learnt, and once midnight has
/// passed without it what became of the streak. Its ground goes with the moment: the night sky from 22:00, red in the
/// last hour, green with confetti when the lesson is done, icy when a Serien-Schutz saved the streak, grey when it is lost.
/// The mascot strikes another pose every day; where there is little room (the Dynamic Island) only its face shows.
struct StreakLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: StreakAttributes.self) { context in
            Group {
                if context.gone {
                    StreakStrip(face: LiveFace(context.state, stale: true))
                } else {
                    StreakLockScreen(state: context.state, stale: context.over)
                }
            }
            .activityBackgroundTint(LiveFace(context.state, stale: context.over).colors[1])
            .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { context in
            let state = context.state
            let face = LiveFace(state, stale: context.over)
            let here = !context.gone
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { if here { IslandPose(face: face) } }
                DynamicIslandExpandedRegion(.trailing) { if here { IslandSide(face: face, state: state) } }
                DynamicIslandExpandedRegion(.center) { if here { IslandTitle(face: face) } }
                DynamicIslandExpandedRegion(.bottom) { if here { IslandBottom(face: face, state: state) } }
            } compactLeading: {
                if here { IslandDays(face: face, state: state) }
            } compactTrailing: {
                if here {
                    Countdown(face: face, state: state, size: 13)
                        .frame(maxWidth: 54)
                }
            } minimal: {
                if here { IslandRing(face: face, state: state) }
            }
            .keylineTint(face.accent)
            .widgetURL(LiveLink.learn)
        }
    }
}

private extension ActivityViewContext<StreakAttributes> {
    /// midnight has passed (also for the card of midnight, which begins then)
    var over: Bool { isStale || attributes.midnight == true }
    /// what became of the streak stands until 00:05. Where the app was not there to take it away then (StreakActivityController),
    /// only a slim strip is left on the lock screen, and nothing in the Dynamic Island
    var gone: Bool { isStale && state.brief == true }
}

/// Where a tap leads (AnatomiaApp): to "Lernen", with the button straight into the next lesson.
enum LiveLink {
    static let learn = URL(string: "anatomin://learn")!
    static let lesson = URL(string: "anatomin://lesson")!
}

/// What a state shows at the moment: its words, the pose and the colours.
struct LiveFace {
    enum Kind: String, CaseIterable { case calm, late, night, alarm, done, saved, lost, fresh }

    let kind: Kind
    let title: String
    let message: String
    let chip: String
    let pose: String
    let button: String
    let next: String

    /// the lesson is open and there is time left
    var running: Bool { kind == .calm || kind == .late || kind == .night || kind == .alarm }

    init(_ state: StreakAttributes.ContentState, stale: Bool, now: Date = Date()) {
        let left = state.deadline.timeIntervalSince(now)
        if state.done {
            kind = .done
        } else if stale || left <= 0 {
            kind = state.saved == true ? .saved : state.streak > 0 ? .lost : .fresh
        } else if state.level >= 6 || (state.level >= 5 && left <= 3600 && state.deadline.timeIntervalSince(state.start) > 3600) {
            // (also without an update of the app: whenever iOS draws it anew in the last hour)
            kind = .alarm
        } else {
            kind = state.level >= 5 ? .night : state.level >= 3 ? .late : .calm
        }
        let over = kind == .saved || kind == .lost || kind == .fresh
        title = over ? state.lostTitle : state.head ?? state.title
        message = over ? state.lostMessage : state.message
        chip = (over ? state.lostChip : state.chip) ?? "🔥 \(state.streak)"
        pose = (over ? state.lostPose : state.pose) ?? LiveFace.pose(kind, day: state.start)
        button = (over ? state.lostButton : state.button) ?? ""
        next = over ? "" : state.next ?? ""
    }

    /// The pose of a state that names none (from an older version of the app): those of the moment take turns.
    private static func pose(_ kind: Kind, day: Date) -> String {
        let all: [String]
        switch kind {
        case .done: all = ["DoneThumb", "DoneCup", "DoneCool", "DoneHeart", "DoneParty", "DoneSleep", "DoneStrong", "DoneMedal",
                           "DoneRocket", "DoneCrown", "DoneFive", "DoneChair", "DoneHug", "DoneHero"]
        case .night, .alarm: all = ["LastAlarm", "LastBell", "LastScream", "LastTorch", "LastHorn", "LastSiren", "LastFire", "LastPhone"]
        case .late: all = ["LateWatch", "LateDoctor", "LateFlame", "LatePeek", "LateNails", "LateSign", "LatePlease", "LateBuddy",
                           "LateBalance", "LateHourglass", "LateXray", "LateBooks", "LateCandle"]
        case .lost: all = ["AwayBroken", "AwayRain", "AwayTissue", "AwayPatch"]
        case .saved: all = ["CalmIce", "CalmMug"]
        case .calm, .fresh: all = ["CalmWave", "CalmPot", "CalmYou", "CalmFlag"]
        }
        return all[(Calendar.current.ordinality(of: .day, in: .era, for: day) ?? 0) % all.count]
    }

    /// The ground, from the upper left to the lower right; white words read on all of it.
    var colors: [Color] {
        switch kind {
        case .calm: return [hex(0x1B2B4B), hex(0x27558C), hex(0x3A7DB4)]
        case .late: return [hex(0x7A2B05), hex(0xB5480B), hex(0xCF6212)]
        case .night: return [hex(0x231A4E), hex(0x6A1E55), hex(0xCF3F30)]
        case .alarm: return [hex(0x7E0F1F), hex(0xC41D29), hex(0xE2482B)]
        case .done: return [hex(0x0F5132), hex(0x1C7439), hex(0x2F8F45)]
        case .saved: return [hex(0x123B63), hex(0x1D6798), hex(0x3389B5)]
        case .lost: return [hex(0x232C3B), hex(0x3B4A60), hex(0x54647C)]
        case .fresh: return [hex(0x33357F), hex(0x99466F), hex(0xCF6A45)]
        }
    }

    /// The words on the white button.
    var ink: Color {
        switch kind {
        case .calm: return hex(0x1F4F82)
        case .late: return hex(0x9A3F08)
        case .night: return hex(0x8E1B45)
        case .alarm: return hex(0xB0151F)
        case .done: return hex(0x1A5E29)
        case .saved: return hex(0x16507A)
        case .lost: return hex(0x2B3646)
        case .fresh: return hex(0x7A2E5C)
        }
    }

    /// On the black of the Dynamic Island: the countdown and the number of days.
    var accent: Color {
        switch kind {
        case .calm: return hex(0x7CC4FF)
        case .late: return hex(0xFF9F43)
        case .night: return hex(0xFF8A5B)
        case .alarm: return hex(0xFF5A52)
        case .done: return hex(0x5BD778)
        case .saved: return hex(0x8AD8FF)
        case .lost: return hex(0xB5C2D6)
        case .fresh: return hex(0xFFB37A)
        }
    }

    /// The mascot's small face for the Dynamic Island.
    var small: String {
        switch kind {
        case .done: return "MascotCheer"
        case .lost: return "MascotSad"
        case .alarm: return "MascotPanic"
        case .night, .late: return "MascotWorried"
        case .calm, .saved, .fresh: return "Mascot"
        }
    }

    private func hex(_ value: Int) -> Color {
        Color(red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255, blue: Double(value & 0xFF) / 255)
    }
}

// MARK: - the lock screen

/// On the lock screen (at most 160 pt high): the mascot stands at the lower edge on the left; beside it the streak, the
/// countdown, large, its bar, the mascot's sentence and the button with the next lesson.
struct StreakLockScreen: View {
    let state: StreakAttributes.ContentState
    let stale: Bool

    var body: some View {
        let face = LiveFace(state, stale: stale)
        HStack(alignment: .bottom, spacing: 6) {
            LivePicture(name: face.pose)
                .frame(width: 116, height: 116)
            VStack(alignment: .leading, spacing: 0) {
                if face.running {
                    countdown(face)
                } else {
                    outcome(face)
                }
            }
            .padding(.vertical, 11)
            .frame(maxWidth: .infinity, minHeight: 146, alignment: .leading)
        }
        .padding(.leading, 5)
        .padding(.trailing, 14)
        .foregroundColor(.white)
        .background(LiveGround(face: face))
        .widgetURL(LiveLink.learn)
    }

    @ViewBuilder private func countdown(_ face: LiveFace) -> some View {
        HStack(spacing: 6) {
            LiveChip(text: face.chip)
            Spacer(minLength: 0)
            Text(state.until)
                .font(.system(size: 12, weight: .semibold, design: .rounded))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .opacity(0.92)
            Image(systemName: "moon.stars.fill")
                .font(.system(size: 11, weight: .semibold))
                .foregroundColor(Color(red: 1, green: 0.88, blue: 0.55))
        }
        .frame(height: 21)
        Countdown(face: face, state: state, size: 35, color: .white)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: 38)
        TimeBar(state: state)
            .padding(.top, 2)
        Text(face.message)
            .font(.system(size: 14, weight: .semibold, design: .rounded))
            .lineLimit(1)
            .minimumScaleFactor(0.75)
            .frame(height: 18)
            .padding(.top, 6)
        HStack(spacing: 8) {
            LiveButton(face: face)
            Text(face.next)
                .font(.system(size: Self.size(face.next), weight: .semibold, design: .rounded))
                .lineLimit(2)
                .minimumScaleFactor(0.85)
                .opacity(0.92)
        }
        .frame(height: 30)
        .padding(.top, 5)
    }

    /// The letters of the next lesson beside the button (about 90 pt wide): smaller for a long word that has no soft hyphens
    /// (StreakActivityController.soft), so that it does not break anywhere.
    static func size(_ next: String) -> CGFloat {
        let longest = next.split { $0 == " " || $0 == "-" || $0 == "\u{AD}" }.map(\.count).max() ?? 0
        return longest > 14 ? max(8.5, 11.5 * 14 / CGFloat(longest)) : 11.5
    }

    @ViewBuilder private func outcome(_ face: LiveFace) -> some View {
        Spacer(minLength: 0)
        LiveChip(text: face.chip)
        Text(face.title)
            .font(.system(size: 24, weight: .heavy, design: .rounded))
            .lineLimit(1)
            .minimumScaleFactor(0.65)
            .padding(.top, 5)
        Text(face.message)
            .font(.system(size: 14, weight: .semibold, design: .rounded))
            .lineLimit(2)
            .minimumScaleFactor(0.8)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.top, 1)
        if face.kind != .done && !face.button.isEmpty {
            LiveButton(face: face)
                .padding(.top, 8)
        }
        Spacer(minLength: 0)
    }
}

/// What is left of it where nobody took it away in time: the mascot's face and the streak's days, as low as iOS lets it be.
struct StreakStrip: View {
    let face: LiveFace

    var body: some View {
        HStack(spacing: 6) {
            Mascot(size: 24, face: face.small)
            Text(face.chip)
                .font(.system(size: 14, weight: .bold, design: .rounded))
                .lineLimit(1)
        }
        .foregroundColor(.white)
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity)
        .widgetURL(LiveLink.learn)
    }
}

/// The streak's days on a light patch.
struct LiveChip: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.system(size: 13, weight: .bold, design: .rounded))
            .lineLimit(1)
            .padding(.horizontal, 9)
            .padding(.vertical, 2.5)
            .background(Capsule().fill(Color.white.opacity(0.2)))
            .fixedSize()
    }
}

/// "Jetzt lernen": straight into the next lesson.
struct LiveButton: View {
    let face: LiveFace
    var height: CGFloat = 28

    var body: some View {
        if !face.button.isEmpty {
            Link(destination: LiveLink.lesson) {
                HStack(spacing: 5) {
                    Image(systemName: "play.fill")
                        .font(.system(size: 10, weight: .black))
                    Text(face.button)
                        .font(.system(size: 14, weight: .bold, design: .rounded))
                        .lineLimit(1)
                }
                .foregroundColor(face.ink)
                .padding(.horizontal, 13)
                .frame(height: height)
                .background(Capsule().fill(Color.white))
                .fixedSize()
            }
        }
    }
}

/// The ground: the moment's colours, a light behind the mascot, and what the moment brings: stars, confetti or snow (beside
/// the words, not behind them).
struct LiveGround: View {
    let face: LiveFace

    // (x from the left edge, or from the right one when it is below 0; y from the top; size)
    private static let sky: [(CGFloat, CGFloat, CGFloat)] = [
        (14, 20, 2), (38, 10, 3), (66, 22, 2), (97, 11, 2.5), (114, 34, 2), (10, 58, 2.5), (112, 78, 2), (6, 96, 2),
        (-9, 48, 2.5), (-26, 62, 1.5), (-7, 84, 2), (-60, 58, 1.5), (-9, 124, 2),
    ]
    private static let party: [(CGFloat, CGFloat, CGFloat)] = [
        (12, 16, 7), (34, 34, 6), (18, 62, 6), (96, 18, 7), (112, 46, 6), (8, 98, 6), (62, 10, 6), (118, 92, 6), (150, 12, 6), (188, 7, 5),
        (-16, 14, 7), (-44, 24, 6), (-78, 10, 6), (-12, 48, 6), (-30, 70, 5), (-10, 92, 7), (-34, 122, 6), (-72, 132, 6), (-120, 136, 5), (-108, 16, 5),
    ]
    private static let paper: [Color] = [.yellow, .orange, .mint, .white, .pink]

    var body: some View {
        ZStack {
            LinearGradient(colors: face.colors, startPoint: .topLeading, endPoint: .bottomTrailing)
            GeometryReader { box in
                RadialGradient(colors: [Color.white.opacity(0.32), Color.white.opacity(0)], center: .center, startRadius: 0, endRadius: 100)
                    .frame(width: 200, height: 200)
                    .position(x: 62, y: box.size.height - 48)
                let spots = face.kind == .done ? Self.party : face.running ? Self.sky : face.kind == .saved ? Self.sky.filter { $0.0 > -20 } : []
                ForEach(spots.indices, id: \.self) { index in
                    let spot = spots[index]
                    mark(index, spot.2)
                        .position(x: spot.0 < 0 ? box.size.width + spot.0 : spot.0, y: spot.1)
                }
            }
        }
        .accessibilityHidden(true)
    }

    @ViewBuilder private func mark(_ index: Int, _ size: CGFloat) -> some View {
        if face.kind == .done {
            RoundedRectangle(cornerRadius: 1.5)
                .fill(Self.paper[index % Self.paper.count].opacity(0.85))
                .frame(width: size, height: index % 2 == 0 ? size * 0.6 : size)
                .rotationEffect(.degrees(Double(index * 37)))
        } else if face.kind == .saved {
            Image(systemName: "snowflake")
                .font(.system(size: size * 4.6, weight: .semibold))
                .foregroundColor(.white.opacity(0.65))
        } else {
            Circle()
                .fill(Color.white.opacity(0.35 + 0.15 * Double(index % 4)))
                .frame(width: size, height: size)
        }
    }
}

/// The mascot in a pose (the widget's pictures, 120 pt).
struct LivePicture: View {
    let name: String

    /// the widget's own bundle (in the tests: the tests' bundle)
    private final class Here {}

    var body: some View {
        Image("Pose" + name, bundle: Bundle(for: Here.self))
            .resizable()
            .scaledToFit()
            .accessibilityHidden(true)
    }
}

/// The time left until midnight, counted down by the system; a tick once the lesson is done, else what became of the streak.
struct Countdown: View {
    let face: LiveFace
    let state: StreakAttributes.ContentState
    let size: CGFloat
    var color: Color?

    var body: some View {
        if face.running {
            Text(timerInterval: state.start...max(state.start, state.deadline), countsDown: true)
                .font(.system(size: size, weight: .heavy, design: .rounded).monospacedDigit())
                .foregroundColor(color ?? face.accent)
                .multilineTextAlignment(color == nil ? .trailing : .leading)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        } else {
            Image(systemName: face.kind == .done ? "checkmark.circle.fill" : face.kind == .saved ? "snowflake" : face.kind == .lost ? "heart.slash.fill" : "sun.max.fill")
                .font(.system(size: size, weight: .bold))
                .foregroundColor(face.accent)
        }
    }
}

/// How much of the time until midnight is left, as a bar the system runs.
struct TimeBar: View {
    let state: StreakAttributes.ContentState
    var tint = Color(red: 1, green: 0.83, blue: 0.25)

    var body: some View {
        ProgressView(
            timerInterval: state.start...max(state.start, state.deadline),
            countsDown: true,
            label: { EmptyView() },
            currentValueLabel: { EmptyView() }
        )
        .progressViewStyle(.linear)
        .tint(tint)
        .scaleEffect(x: 1, y: 1.75, anchor: .center)
        .frame(height: 7)
        .background(Capsule().fill(Color.white.opacity(0.22)))
        .clipShape(Capsule())
    }
}

// MARK: - the Dynamic Island

// (open at most 160 pt high: the title stands under the camera, so there is room for two rows below it. Left and right of
// it iOS leaves little width, about 60 pt: too little for a countdown with hours. That has its place in the row below)

/// Open, on the left: the mascot in its pose on the moment's colours (a little away from the corner: iOS cuts it off round).
struct IslandPose: View {
    let face: LiveFace

    var body: some View {
        LivePicture(name: face.pose)
            .frame(width: 57, height: 57)
            .background(LinearGradient(colors: face.colors, startPoint: .topLeading, endPoint: .bottomTrailing))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .padding([.leading, .top], 3)
    }
}

/// Open, on the right: the streak while there is time left, else the outcome.
struct IslandSide: View {
    let face: LiveFace
    let state: StreakAttributes.ContentState

    var body: some View {
        Group {
            if face.running {
                Text(face.chip)
                    .font(.system(size: 13, weight: .bold, design: .rounded))
                    .foregroundColor(face.accent)
                    .lineLimit(1)
                    .fixedSize()
            } else {
                Countdown(face: face, state: state, size: 30)
            }
        }
        .frame(maxHeight: 60, alignment: .trailing)
    }
}

/// Open, in the middle: the title, below it the mascot's sentence (once the time is over: what became of the streak).
struct IslandTitle: View {
    let face: LiveFace

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(face.title)
                .font(.system(size: 16, weight: .bold, design: .rounded))
                .foregroundColor(.white)
                .lineLimit(face.running ? 1 : 2)
                .minimumScaleFactor(0.75)
                .fixedSize(horizontal: false, vertical: true)
            Text(face.running ? face.message : face.chip)
                .font(.system(size: 13, weight: face.running ? .semibold : .bold, design: .rounded))
                .foregroundColor(face.running ? Color.white.opacity(0.85) : face.accent)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// Open, below: the bar, then the countdown, large, and the button into the next lesson; once the time is over the mascot's
/// sentence.
struct IslandBottom: View {
    let face: LiveFace
    let state: StreakAttributes.ContentState

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            if face.running {
                TimeBar(state: state, tint: face.accent)
            }
            HStack(spacing: 8) {
                if face.running {
                    Countdown(face: face, state: state, size: 25, color: face.accent)
                        .frame(width: 104, height: 32, alignment: .leading)
                    Text(state.until)
                        .font(.system(size: 12, weight: .semibold, design: .rounded))
                        .foregroundColor(.white.opacity(0.75))
                        .lineLimit(2)
                        .minimumScaleFactor(0.75)
                } else {
                    Text(face.message)
                        .font(.system(size: 14, weight: .semibold, design: .rounded))
                        .foregroundColor(.white.opacity(0.95))
                        .lineLimit(2)
                        .minimumScaleFactor(0.75)
                }
                Spacer(minLength: 0)
                if face.kind != .done {
                    LiveButton(face: face, height: 32)
                }
            }
            // iOS cuts off the round corners of this row
            .padding(.leading, face.running ? 4 : 8)
            .padding(.trailing, 4)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.top, 5)
    }
}

/// Closed, on the left: the mascot's face and the streak's days (none before the first day), never cut short.
struct IslandDays: View {
    let face: LiveFace
    let state: StreakAttributes.ContentState

    var body: some View {
        HStack(spacing: 3) {
            Mascot(size: 22, face: face.small)
            if state.streak > 0 {
                Text(verbatim: "\(state.streak)")
                    .font(.system(size: 13, weight: .heavy, design: .rounded))
                    .foregroundColor(face.accent)
                    .fixedSize()
            }
        }
    }
}

/// Beside another app's Live Activity: the face in a ring that runs down.
struct IslandRing: View {
    let face: LiveFace
    let state: StreakAttributes.ContentState

    var body: some View {
        ZStack {
            if face.running {
                ProgressView(
                    timerInterval: state.start...max(state.start, state.deadline),
                    countsDown: true,
                    label: { EmptyView() },
                    currentValueLabel: { EmptyView() }
                )
                .progressViewStyle(.circular)
                .tint(face.accent)
            }
            Mascot(size: face.running ? 15 : 22, face: face.small)
        }
    }
}

/// The mascot's face (the figure of the app's body map) for the small places of the Dynamic Island.
struct Mascot: View {
    let size: CGFloat
    let face: String

    private final class Here {}

    var body: some View {
        Image(face, bundle: Bundle(for: Here.self))
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}
