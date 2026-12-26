import SwiftUI
import WidgetKit

/// The widget for the home screen (small and medium) and the lock screen: the streak, the cards due, the next lesson and
/// the exam, with the mascot, whose mood goes with the day. It shows what the page planned for two weeks (WidgetPlan), so
/// it stays right without the app being opened: the day's lesson done, still open, pressing from 18:00, and from 22:00
/// with a countdown to midnight.
struct StreakWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetStore.kind, provider: StreakProvider()) { entry in
            StreakWidgetHost(entry: entry)
        }
        .configurationDisplayName("Serie und Karten")
        .description("Deine Serie und wie viele Karten heute fällig sind.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular, .accessoryInline])
        .ownMargins()
    }
}

private extension WidgetConfiguration {
    /// The widget sets its margins itself (from iOS 17 on the system would add its own).
    func ownMargins() -> some WidgetConfiguration {
        if #available(iOS 17.0, *) {
            return contentMarginsDisabled()
        } else {
            return self
        }
    }
}

struct StreakProvider: TimelineProvider {
    func placeholder(in context: Context) -> StreakEntry {
        .sample(Date())
    }

    func getSnapshot(in context: Context, completion: @escaping (StreakEntry) -> Void) {
        let now = Date()
        let own = WidgetStore.load().flatMap { StreakEntry.entries(of: $0, from: now).first }
        completion(own ?? (context.isPreview ? .sample(now) : .empty(now)))
    }

    /// The app has the widget drawn anew whenever the plan changes (Reminders), so nothing is asked for here.
    func getTimeline(in context: Context, completion: @escaping (Timeline<StreakEntry>) -> Void) {
        let now = Date()
        let entries = WidgetStore.load().map { StreakEntry.entries(of: $0, from: now) } ?? [.empty(now)]
        completion(Timeline(entries: entries, policy: .never))
    }
}

/// One moment of the widget: a day of the plan and how pressing it is by now. Without a day the plan is over (the app was
/// not opened for two weeks); without a plan it was never opened.
struct StreakEntry: TimelineEntry {
    enum Mood: String, CaseIterable { case calm, done, late, last, away }

    let date: Date
    let mood: Mood
    var day: WidgetDay?
    var plan: WidgetPlan?
    /// midnight, for the countdown from 22:00
    var end: Date?

    /// Higher in a Smart Stack the more pressing it is.
    var relevance: TimelineEntryRelevance? {
        switch mood {
        case .last: return TimelineEntryRelevance(score: 100)
        case .late: return TimelineEntryRelevance(score: 60)
        case .calm: return TimelineEntryRelevance(score: 20)
        case .done, .away: return TimelineEntryRelevance(score: 5)
        }
    }

    /// The moments from `now` on: a day whose lesson is open gets more pressing at 18:00 and at 22:00 (only with a streak to
    /// lose), and after the last planned day the mascot asks for the app.
    static func entries(of plan: WidgetPlan, from now: Date, calendar: Calendar = .current) -> [StreakEntry] {
        var list: [StreakEntry] = []
        var over = now
        for day in plan.days {
            guard let start = day.start(calendar), let end = calendar.date(byAdding: .day, value: 1, to: start), end > now else { continue }
            over = end
            func at(_ hour: Int) -> Date { calendar.date(bySettingHour: hour, minute: 0, second: 0, of: start) ?? start }
            var steps: [(from: Date, mood: Mood)] = [(from: start, mood: day.done ? .done : .calm)]
            if !day.done && day.streak > 0 {
                steps.append((from: at(18), mood: .late))
                steps.append((from: at(22), mood: .last))
            }
            for (index, step) in steps.enumerated() {
                let until = index + 1 < steps.count ? steps[index + 1].from : end
                guard until > now else { continue }
                list.append(StreakEntry(date: max(step.from, now), mood: step.mood, day: day, plan: plan, end: end))
            }
        }
        list.append(StreakEntry(date: over, mood: .away, plan: plan))
        return list
    }

    /// What the widget gallery shows before the app was opened.
    static func sample(_ date: Date) -> StreakEntry {
        let calm = String(localized: "Heute fehlt noch eine Lektion")
        let day = WidgetDay(day: "", streak: 12, done: false, unit: String(localized: "Tage Serie"), calm: calm, late: calm, last: calm,
                            due: 9, cards: String(localized: "9 Karten fällig"), exam: "")
        let plan = WidgetPlan(next: String(localized: "Herzklappen"), nextLabel: String(localized: "ALS NÄCHSTES"),
                              review: String(localized: "Wiederholen"), away: "", days: [day])
        return StreakEntry(date: date, mood: .calm, day: day, plan: plan)
    }

    static func empty(_ date: Date) -> StreakEntry {
        StreakEntry(date: date, mood: .calm)
    }

    /// The word for the moment.
    var word: String {
        guard let day = day else { return plan?.away ?? String(localized: "Öffne Anatomigo und lerne deine erste Lektion.") }
        switch mood {
        case .late: return day.late
        case .last: return day.last
        default: return day.calm
        }
    }

    /// The mascot's picture: several for a mood take turns from day to day.
    var picture: String {
        let all = WidgetLook.pictures[mood] ?? ["FaceCalm"]
        return all[Calendar.current.ordinality(of: .day, in: .era, for: date).map { $0 % all.count } ?? 0]
    }

    /// Opens the app: at "Lernen", or at the cards due (AnatomiaApp).
    static let learn = URL(string: "anatomigo://learn")!
    static let review = URL(string: "anatomigo://review")!
}

/// The colours and pictures of the moods.
enum WidgetLook {
    static let pictures: [StreakEntry.Mood: [String]] = [
        .calm: ["FaceCalm"],
        .done: ["FaceCheer"],
        .late: ["FaceWorried"],
        .last: ["FacePanic"],
        .away: ["FaceSad"],
    ]

    /// White text reads on all of them (4.5 : 1 and more).
    static func colors(_ mood: StreakEntry.Mood) -> [Color] {
        switch mood {
        case .calm: return [hex(0x33465F), hex(0x1E2836)]
        case .done: return [hex(0x25803A), hex(0x1A5E29)]
        case .late: return [hex(0xC8500A), hex(0x9A3606)]
        case .last: return [hex(0xD0282E), hex(0x9E161B)]
        case .away: return [hex(0x4A5970), hex(0x2B3646)]
        }
    }

    private static func hex(_ value: Int) -> Color {
        Color(red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255, blue: Double(value & 0xFF) / 255)
    }
}

/// The widget as iOS shows it: its content on its ground, which iOS may take away (in the dark, tinted and clear looks of
/// the home screen, in StandBy).
struct StreakWidgetHost: View {
    @Environment(\.widgetFamily) private var family
    let entry: StreakEntry

    var body: some View {
        let content = StreakWidgetView(entry: entry, family: family).widgetURL(StreakEntry.learn)
        if #available(iOS 17.0, *) {
            content.containerBackground(for: .widget) { WidgetGround(entry: entry) }
        } else if family == .systemSmall || family == .systemMedium {
            content.background(WidgetGround(entry: entry))
        } else {
            content
        }
    }
}

struct WidgetGround: View {
    let entry: StreakEntry

    var body: some View {
        LinearGradient(colors: WidgetLook.colors(entry.mood), startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

/// The content in each of the sizes.
struct StreakWidgetView: View {
    let entry: StreakEntry
    let family: WidgetFamily

    var body: some View {
        switch family {
        case .systemMedium: medium
        case .accessoryCircular: circular
        case .accessoryRectangular: rectangular
        case .accessoryInline: inline
        default: StreakBlock(entry: entry).padding(14)
        }
    }

    /// The streak on the left; on the right the cards due (a tap starts them), the next lesson and the exam.
    private var medium: some View {
        HStack(spacing: 14) {
            StreakBlock(entry: entry)
                .frame(maxWidth: .infinity)
            if let day = entry.day, let plan = entry.plan {
                VStack(alignment: .leading, spacing: 8) {
                    Link(destination: StreakEntry.review) {
                        WidgetRow(symbol: "arrow.counterclockwise", small: day.due > 0 ? plan.review : nil, text: day.cards, filled: day.due > 0)
                    }
                    if !plan.next.isEmpty {
                        WidgetRow(symbol: "play.fill", small: plan.nextLabel, text: plan.next, filled: false)
                    }
                    if !day.exam.isEmpty {
                        WidgetRow(symbol: "calendar", small: nil, text: day.exam, filled: false)
                    }
                    Spacer(minLength: 0)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .padding(14)
    }

    private var circular: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(spacing: -2) {
                Image(systemName: entry.mood == .done ? "checkmark" : "flame.fill")
                    .font(.system(size: 15, weight: .bold))
                    .widgetAccentable()
                Text(entry.day.map { "\($0.streak)" } ?? "–")
                    .font(.system(size: 21, weight: .heavy, design: .rounded))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
            }
            .padding(7)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(entry.day.map { "\($0.streak) \($0.unit). \(entry.word)" } ?? entry.word)
    }

    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 1) {
            if let day = entry.day {
                HStack(spacing: 4) {
                    Image(systemName: entry.mood == .done ? "checkmark.circle.fill" : "flame.fill")
                    Text("\(day.streak) \(day.unit)")
                }
                .font(.system(.headline, design: .rounded))
                .widgetAccentable()
                if entry.mood == .last, let end = entry.end {
                    Countdown22(entry: entry, end: end)
                        .font(.system(.body, design: .rounded).weight(.semibold))
                } else {
                    Text(entry.word)
                }
                Text(day.cards)
                    .foregroundColor(.secondary)
            } else {
                Text("Anatomigo").font(.system(.headline, design: .rounded)).widgetAccentable()
                Text(entry.word).lineLimit(2)
            }
        }
        .font(.system(.subheadline, design: .rounded))
        .lineLimit(1)
        .minimumScaleFactor(0.75)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private var inline: some View {
        Label(entry.day.map { "\($0.streak) · \(entry.mood == .last || entry.mood == .late ? entry.word : $0.cards)" } ?? "Anatomigo",
              systemImage: entry.mood == .done ? "checkmark.circle.fill" : "flame.fill")
    }
}

/// The streak's days with the mascot, and below the word for the moment and the cards due; from 22:00 the time left.
struct StreakBlock: View {
    let entry: StreakEntry

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .top, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    if let day = entry.day {
                        Text("\(day.streak)")
                            .font(.system(size: 40, weight: .heavy, design: .rounded))
                            .lineLimit(1)
                            .minimumScaleFactor(0.45)
                            .frame(height: 42)
                            .widgetAccentable()
                        Text("🔥 " + day.unit)
                            .font(.system(size: 12, weight: .bold, design: .rounded))
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    } else {
                        Text("🔥").font(.system(size: 34))
                    }
                }
                Spacer(minLength: 2)
                WidgetPicture(name: entry.picture)
                    .frame(width: 62, height: 62)
            }
            Spacer(minLength: 4)
            Text(entry.word)
                .font(.system(size: 14, weight: .bold, design: .rounded))
                .lineLimit(entry.day == nil ? 4 : 2)
                .minimumScaleFactor(0.75)
                .fixedSize(horizontal: false, vertical: true)
            if let day = entry.day {
                if entry.mood == .last, let end = entry.end {
                    Countdown22(entry: entry, end: end)
                        .font(.system(size: 22, weight: .heavy, design: .rounded).monospacedDigit())
                } else {
                    Text(day.cards)
                        .font(.system(size: 12, weight: .semibold, design: .rounded))
                        .lineLimit(1)
                        .minimumScaleFactor(0.75)
                        .opacity(0.86)
                        .padding(.top, 2)
                }
            }
        }
        .foregroundColor(.white)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .accessibilityElement(children: .combine)
    }
}

/// The time left until midnight, counted down by the system.
struct Countdown22: View {
    let entry: StreakEntry
    let end: Date

    var body: some View {
        Text(timerInterval: min(entry.date, end)...end, countsDown: true)
            .multilineTextAlignment(.leading)
            .lineLimit(1)
    }
}

/// A line of the medium widget: a symbol, a small word above and the text.
struct WidgetRow: View {
    let symbol: String
    let small: String?
    let text: String
    let filled: Bool

    var body: some View {
        HStack(spacing: 8) {
            Image(systemName: symbol)
                .font(.system(size: 12, weight: .bold))
                .frame(width: 26, height: 26)
                .background(Circle().fill(Color.white.opacity(filled ? 0.3 : 0.16)))
                .widgetAccentable(filled)
            VStack(alignment: .leading, spacing: 0) {
                if let small = small {
                    Text(small)
                        .font(.system(size: 10, weight: .bold, design: .rounded))
                        .opacity(0.8)
                        .lineLimit(1)
                }
                Text(text)
                    .font(.system(size: 13, weight: .bold, design: .rounded))
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
            }
            Spacer(minLength: 0)
        }
        .foregroundColor(.white)
        .accessibilityElement(children: .combine)
    }
}

/// The mascot in its own colours, also where iOS tints everything else.
struct WidgetPicture: View {
    let name: String

    /// the widget's own bundle (in the tests: the tests' bundle)
    private final class Here {}

    var body: some View {
        colored(Image(name, bundle: Bundle(for: Here.self)).resizable())
            .scaledToFit()
            .accessibilityHidden(true)
    }

    @ViewBuilder private func colored(_ image: Image) -> some View {
        #if compiler(>=6.0)
        if #available(iOS 18.0, *) {
            image.widgetAccentedRenderingMode(.fullColor)
        } else {
            image
        }
        #else
        image
        #endif
    }
}
