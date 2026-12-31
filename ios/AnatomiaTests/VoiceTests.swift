import AVFoundation
import XCTest
@testable import Anatomia

/// The names read aloud (NameVoice): heard with the iPhone on silent, in the eight languages of the app, with the voice chosen
/// in the page's settings: one of the app's own (recordings) or the iPhone's.
@MainActor
final class VoiceTests: XCTestCase {
    private let languages = ["de-DE", "en-US", "es-ES", "sv-SE", "nb-NO", "fr-FR", "it-IT", "pl-PL"]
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

    /// A recorded name as the page hands it over (made by cafOf in index.html).
    private func recording() throws -> Data {
        try Data(contentsOf: XCTUnwrap(Bundle(for: VoiceTests.self).url(forResource: "name", withExtension: "caf")))
    }

    func testARecordedNameIsHeardOnSilentUntilTheNextOne() throws {
        XCTAssertTrue(NameVoice.shared.play(try recording(), quiet: false))
        XCTAssertEqual(session.category, .playback)
        XCTAssertTrue(session.categoryOptions.contains(.duckOthers))
        let player = try XCTUnwrap(NameVoice.shared.player)
        XCTAssertTrue(player.isPlaying)
        XCTAssertEqual(player.duration, 2.01, accuracy: 0.05)
        NameVoice.shared.say("Os sacrum", language: "de-DE", voice: "", rate: 0.82, quiet: false)
        XCTAssertFalse(player.isPlaying)
        XCTAssertNil(NameVoice.shared.player)
        // with the setting off
        XCTAssertTrue(NameVoice.shared.play(try recording(), quiet: true))
        XCTAssertEqual(session.category, .ambient)
    }

    func testARecordedNameComesToItsEnd() async throws {
        let start = Date()
        XCTAssertTrue(NameVoice.shared.play(try recording(), quiet: false))
        while NameVoice.shared.player != nil, Date().timeIntervalSince(start) < 20 {
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertNil(NameVoice.shared.player)
        XCTAssertGreaterThan(Date().timeIntervalSince(start), 1.9)
    }

    func testWhatIsNoRecordingIsRefused() {
        XCTAssertFalse(NameVoice.shared.play(Data("nothing".utf8), quiet: false))
        XCTAssertFalse(NameVoice.shared.play(Data(), quiet: false))
        XCTAssertNil(NameVoice.shared.player)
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
