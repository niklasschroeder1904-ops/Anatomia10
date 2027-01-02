import SwiftUI
import UserNotifications

/// stands for a mail program: it only sends notifications
@main
struct Post: App {
    @State private var state = "?"

    var body: some Scene {
        WindowGroup {
            Text(state).task {
                let ok = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
                state = ok ? "darf" : "darf nicht"
            }
        }
    }
}
