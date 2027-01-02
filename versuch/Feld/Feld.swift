import SwiftUI

/// an app with a field of Apple's own for a code: what iOS offers here, it can offer at all
@main
struct Feld: App {
    @State private var code = ""

    var body: some Scene {
        WindowGroup {
            TextField("Code", text: $code)
                .textContentType(.oneTimeCode)
                .keyboardType(.numberPad)
                .textFieldStyle(.roundedBorder)
                .accessibilityIdentifier("code")
                .padding()
        }
    }
}
