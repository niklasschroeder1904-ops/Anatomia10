import AVFoundation
import WebKit
import XCTest
@testable import Anatomia

/// The names read aloud (NameVoice): heard with the iPhone on silent, in the eight languages of the app, with the voice chosen
/// in the page's settings: one of the app's own (recordings) or the iPhone's.
@MainActor
final class VoiceTests: XCTestCase {
    private let languages = ["de-DE", "en-US", "es-ES", "sv-SE", "nb-NO", "fr-FR", "it-IT", "pl-PL"]
    private var session: AVAudioSession { .sharedInstance() }

    /// Does something where the speaker does everything, on its queue, and waits for it.
    @discardableResult
    private func there<T>(_ work: (Speaker) throws -> T) rethrows -> T {
        let speaker = NameVoice.shared.speaker
        return try speaker.queue.sync { try work(speaker) }
    }

    /// A message of the page, as WebKit hands it over.
    private final class Message: WKScriptMessage {
        private let content: [String: Any]

        init(_ content: [String: Any]) {
            self.content = content
            super.init()
        }

        override var body: Any { content }
    }

    private func post(_ content: [String: Any]) {
        NameVoice.shared.userContentController(WKUserContentController(), didReceive: Message(content))
    }

    override func tearDown() async throws {
        there { $0.stop() }
    }

    func testANameIsHeardOnSilentAndMusicGoesOnQuieter() {
        there { $0.say("Musculus biceps brachii", language: "de-DE", voice: "", rate: 0.82, quiet: false) }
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
        let sound = try recording()
        XCTAssertTrue(there { $0.play(sound, quiet: false) })
        XCTAssertEqual(session.category, .playback)
        XCTAssertTrue(session.categoryOptions.contains(.duckOthers))
        let player = try XCTUnwrap(there { $0.player })
        XCTAssertTrue(player.isPlaying)
        XCTAssertEqual(player.duration, 2.01, accuracy: 0.05)
        there { $0.say("Os sacrum", language: "de-DE", voice: "", rate: 0.82, quiet: false) }
        XCTAssertFalse(player.isPlaying)
        XCTAssertNil(there { $0.player })
        // with the setting off
        XCTAssertTrue(there { $0.play(sound, quiet: true) })
        XCTAssertEqual(session.category, .ambient)
    }

    func testARecordedNameComesToItsEnd() async throws {
        let sound = try recording()
        let start = Date()
        XCTAssertTrue(there { $0.play(sound, quiet: false) })
        while there({ $0.player }) != nil, Date().timeIntervalSince(start) < 20 {
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertNil(there { $0.player })
        XCTAssertGreaterThan(Date().timeIntervalSince(start), 1.9)
    }

    /// Other apps get their full volume back after a name of the iPhone's voice, too.
    func testANameOfTheIPhonesVoiceComesToItsEnd() async throws {
        // (what was said before is over)
        there { $0.stop() }
        try await Task.sleep(nanoseconds: 1_500_000_000)
        let before = there { $0.ended }
        let start = Date()
        there { $0.say("Os sacrum", language: "de-DE", voice: "", rate: 1, quiet: false) }
        while there({ $0.ended }) == before, Date().timeIntervalSince(start) < 60 {
            try await Task.sleep(nanoseconds: 100_000_000)
        }
        XCTAssertEqual(there { $0.ended }, before + 1)
        print("Die Stimme des iPhones: fertig nach \(Date().timeIntervalSince(start)) s")
    }

    /// iOS lets whoever asks for the sound wait until it is ready: that must not hold the page up.
    func testThePageDoesNotWaitForTheSoundAndOnlyTheNewestNameIsSaid() {
        let before = there { $0.begun }
        // iOS still has to do with the sound
        let busy = DispatchSemaphore(value: 0)
        NameVoice.shared.speaker.queue.async { busy.wait() }
        let start = Date()
        post(["say": "Humerus", "lang": "de-DE", "quiet": false])
        post(["say": "Radius", "lang": "de-DE", "quiet": false])
        post(["say": "Ulna", "lang": "de-DE", "quiet": true])
        XCTAssertLessThan(Date().timeIntervalSince(start), 1)
        busy.signal()
        XCTAssertEqual(there { $0.begun }, before + 1)
        // (only the last one was to follow the mute switch)
        XCTAssertEqual(session.category, .ambient)
    }

    func testWhatThePagePosts() throws {
        // a recording comes before the text
        let sound = try recording().base64EncodedString()
        post(["say": "Os sacrum", "lang": "de-DE", "play": sound])
        XCTAssertTrue(there { $0.player?.isPlaying == true })
        XCTAssertEqual(session.category, .playback)
        post(["stop": true])
        XCTAssertNil(there { $0.player })
        // one that cannot be opened: the iPhone's voice says it
        let before = there { $0.begun }
        post(["say": "Os sacrum", "lang": "de-DE", "play": Data("nothing".utf8).base64EncodedString()])
        XCTAssertEqual(there { $0.begun }, before + 1)
        XCTAssertNil(there { $0.player })
    }

    func testWhatIsNoRecordingIsRefused() {
        XCTAssertFalse(there { $0.play(Data("nothing".utf8), quiet: false) })
        XCTAssertFalse(there { $0.play(Data(), quiet: false) })
        XCTAssertNil(there { $0.player })
    }

    func testWithTheSettingOffItFollowsTheMuteSwitch() {
        there { $0.say("Musculus biceps brachii", language: "de-DE", voice: "", rate: 0.82, quiet: true) }
        XCTAssertEqual(session.category, .ambient)
        there { $0.say("Os sacrum", language: "de-DE", voice: "", rate: 0.82, quiet: false) }
        XCTAssertEqual(session.category, .playback)
    }

    func testAVoiceForEveryLanguage() throws {
        for language in languages {
            let voice = try XCTUnwrap(Speaker.voice("", language: language), "no voice for \(language)")
            XCTAssertEqual(voice.language.prefix(2), language.prefix(2))
            // the voice chosen in the settings
            XCTAssertEqual(Speaker.voice(voice.identifier, language: language)?.identifier, voice.identifier)
            // one that the iPhone does not have (any more), and one of another language: the iPhone's own for the language
            XCTAssertEqual(Speaker.voice("com.apple.voice.premium.xx-XX.Nobody", language: language)?.language.prefix(2), language.prefix(2))
            let other = language == "de-DE" ? "en-US" : "de-DE"
            XCTAssertEqual(Speaker.voice(AVSpeechSynthesisVoice(language: other)?.identifier, language: language)?.language.prefix(2), language.prefix(2))
        }
    }

    func testTheSpeedIsTheOneOfThePage() {
        XCTAssertEqual(Speaker.rate(1), AVSpeechUtteranceDefaultSpeechRate, accuracy: 0.001)
        XCTAssertEqual(Speaker.rate(0.82), AVSpeechUtteranceDefaultSpeechRate * 0.82, accuracy: 0.001)
        XCTAssertEqual(Speaker.rate(10), AVSpeechUtteranceMaximumSpeechRate, accuracy: 0.001)
        XCTAssertGreaterThanOrEqual(Speaker.rate(-5), AVSpeechUtteranceMinimumSpeechRate)
    }

    func testAnEmptyNameSaysNothing() {
        let before = there { $0.begun }
        there { $0.say("  ", language: "de-DE", voice: nil, rate: 1, quiet: false) }
        XCTAssertEqual(there { $0.begun }, before)
    }
}
