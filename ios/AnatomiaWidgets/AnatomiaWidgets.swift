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
