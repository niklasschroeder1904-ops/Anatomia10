import SwiftUI
import UIKit

/// At the start (also when iOS starts the app in the background for a reminder's button): the reminders take over the
/// notifications' taps and buttons, and the purchases are watched.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        Reminders.shared.start()
        TalerStore.shared.start()
        return true
    }
}

@main
struct AnatomiaApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var splash = SplashModel()

    var body: some Scene {
        WindowGroup {
            ZStack {
                WebAppView(splash: splash)
                    .ignoresSafeArea()
                // the loading animation (SplashView) over the web view until the page reports that the app is on screen
                if splash.visible {
                    SplashView()
                        .ignoresSafeArea()
                        .transition(.opacity)
                        .zIndex(1)
                }
            }
            // the blue of the launch screen and of the loading animation: no white or black at the start
            .background(Color(red: 0.118, green: 0.157, blue: 0.212).ignoresSafeArea())
            // a tap on the widget or on the countdown: anatomigo://learn, anatomigo://review or anatomigo://lesson
            .onOpenURL { url in
                Reminders.shared.open(url.host ?? "")
            }
        }
    }
}
