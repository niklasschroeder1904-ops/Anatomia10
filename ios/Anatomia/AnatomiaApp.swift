import SwiftUI
import UIKit

/// At the start (also when iOS starts the app in the background, for a reminder's button or as a Live Activity begins): the
/// reminders take over the notifications' taps and buttons, the countdown of a day that is over goes, and the purchases are watched.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        Reminders.shared.start()
        if #available(iOS 16.2, *) { StreakActivityController.watch() }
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
                    SplashView(clock: splash.clock)
                        .ignoresSafeArea()
                        // it comes a little nearer as it goes, like the web app's
                        .transition(.scale(scale: 1.18).combined(with: .opacity))
                        .zIndex(1)
                }
            }
            // the blue of the launch screen and of the loading animation: no white or black at the start
            .background(Color("LaunchBackground").ignoresSafeArea())
            // a tap on the widget or on the countdown: anatomin://learn, anatomin://review or anatomin://lesson
            .onOpenURL { url in
                Reminders.shared.open(url.host ?? "")
            }
        }
    }
}
