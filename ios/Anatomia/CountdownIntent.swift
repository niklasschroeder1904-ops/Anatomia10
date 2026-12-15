import AppIntents
import Foundation

/// "Countdown starten": the streak's countdown on the lock screen without opening the app, for an automation of the
/// Shortcuts app (e.g. every day at 22:00, "Run Immediately"). iOS lets an app start a Live Activity only while it is
/// open, or from an action like this one (a LiveActivityIntent). It shows today's countdown as the page last planned it
/// (StreakActivityController.startSaved); with today's lesson done or the countdown switched off it does nothing.
@available(iOS 17.0, *)
struct StartCountdownIntent: LiveActivityIntent {
    static let title: LocalizedStringResource = "Countdown starten"
    static var description = IntentDescription(
        "Zeigt auf dem Sperrbildschirm, wie lange deine Serie heute noch Zeit hat – nur solange die Lektion des Tages fehlt."
    )

    func perform() async throws -> some IntentResult {
        try await StreakActivityController.startSaved()
        return .result()
    }
}

/// The action in the Shortcuts app, there without setting anything up (App Shortcuts).
@available(iOS 17.0, *)
struct AnatomiaShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: StartCountdownIntent(),
            phrases: [
                "Starte den Countdown in \(.applicationName)",
                "\(.applicationName) Countdown starten",
            ],
            shortTitle: "Countdown starten",
            systemImageName: "flame.fill"
        )
    }
}
