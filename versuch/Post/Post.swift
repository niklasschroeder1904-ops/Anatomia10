import SwiftUI
import UserNotifications

@main
struct Post: App {
    @State private var code = ""
    @State private var state = "?"

    var body: some Scene {
        WindowGroup {
            VStack(spacing: 20) {
                Text(state)
                TextField("Code", text: $code)
                    .textContentType(.oneTimeCode)
                    .keyboardType(.numberPad)
                    .textFieldStyle(.roundedBorder)
                    .accessibilityIdentifier("code")
            }
            .padding()
            .task {
                let ok = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
                state = ok ? "darf" : "darf nicht"
            }
        }
    }
}
