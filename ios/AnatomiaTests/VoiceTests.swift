import AVFoundation
import XCTest
@testable import Anatomia

/// The names read aloud (NameVoice): heard with the iPhone on silent, in the five languages of the app, with the voice chosen
/// in the page's settings.
@MainActor
final class VoiceTests: XCTestCase {
    private let languages = ["de-DE", "en-US", "es-ES", "sv-SE", "nb-NO"]
    private var session: AVAudioSession { .sharedInstance() }

    override func tearDown() async throws {
        NameVoice.shared.stop()
    }

    func testANameIsHeardOnSilentAndMusicGoesOnQuieter() {
        NameVoice.shared.say("Musculus biceps brachii", language: "de-DE", voice: "", rate: 0.82, quiet: false)
        // "playback" is the category that the mute switch does not silence
        XCTAssertEqual(session.category, .playback)
        XCTAssertTrue(session.categoryOptions.contains(.duckOthers))
        XCTAssertTrue(session.categoryOptions.contains(.interruptSpokenAudioAndMixWithOthers))
    }

    func testWithTheSettingOffItFollowsTheMuteSwitch() {
        NameVoice.shared.say("Musculus biceps brachii", language: "de-DE", voice: "", rate: 0.82, quiet: true)
        XCTAssertEqual(session.category, .ambient)
        NameVoice.shared.say("Os sacrum", language: "de-DE", voice: "", rate: 0.82, quiet: false)
        XCTAssertEqual(session.category, .playback)
    }

    func testAVoiceForEveryLanguage() throws {
        for language in languages {
            let voice = try XCTUnwrap(NameVoice.voice("", language: language), "no voice for \(language)")
            XCTAssertEqual(voice.language.prefix(2), language.prefix(2))
            // the voice chosen in the settings
            XCTAssertEqual(NameVoice.voice(voice.identifier, language: language)?.identifier, voice.identifier)
            // one that the iPhone does not have (any more), and one of another language: the iPhone's own for the language
            XCTAssertEqual(NameVoice.voice("com.apple.voice.premium.xx-XX.Nobody", language: language)?.language.prefix(2), language.prefix(2))
            let other = language == "de-DE" ? "en-US" : "de-DE"
            XCTAssertEqual(NameVoice.voice(AVSpeechSynthesisVoice(language: other)?.identifier, language: language)?.language.prefix(2), language.prefix(2))
        }
    }

    func testTheSpeedIsTheOneOfThePage() {
        XCTAssertEqual(NameVoice.rate(1), AVSpeechUtteranceDefaultSpeechRate, accuracy: 0.001)
        XCTAssertEqual(NameVoice.rate(0.82), AVSpeechUtteranceDefaultSpeechRate * 0.82, accuracy: 0.001)
        XCTAssertEqual(NameVoice.rate(10), AVSpeechUtteranceMaximumSpeechRate, accuracy: 0.001)
        XCTAssertGreaterThanOrEqual(NameVoice.rate(-5), AVSpeechUtteranceMinimumSpeechRate)
    }

    func testAnEmptyNameSaysNothing() {
        NameVoice.shared.say("  ", language: "de-DE", voice: nil, rate: 1, quiet: false)
        NameVoice.shared.stop()
    }
}
