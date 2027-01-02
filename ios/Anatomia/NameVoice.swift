import AVFoundation
import os
import WebKit

/// Reads the names aloud, with one of the app's own voices (recordings) or with the iPhone's voice. The page could do it by
/// itself, but iOS takes its speech for a sound of the interface: with the iPhone on silent nothing is heard, and a recording it
/// plays stops the music of another app. The app speaks as media (audio session "playback"): heard on silent, too, and as loud
/// as the volume buttons say. Music of another app gets quieter for the moment of a name and comes back after it.
///
/// The page posts { say: "Musculus biceps brachii", lang: "de-DE", voice: the identifier of the iPhone voice chosen or "", rate:
/// 0.82 (1: as fast as usual), quiet: true when the mute switch is to count (a switch in the page's settings) }; with one of the
/// app's voices also play: the recording (Apple's CAF with Opus, as base64). Can it not be opened, the iPhone's voice speaks.
/// { stop: true } ends it. {} says that the name asked for last is no longer wanted (its card is gone): one that is not heard yet
/// falls away, one being said goes on to its end.
final class NameVoice: NSObject, WKScriptMessageHandler {
    static let shared = NameVoice()
    static let name = "voice"

    let speaker = Speaker()

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        speaker.take(Speaker.Wish(
            stop: body["stop"] as? Bool ?? false, recording: body["play"] as? String, text: body["say"] as? String,
            language: body["lang"] as? String ?? "de-DE", voice: body["voice"] as? String,
            rate: (body["rate"] as? NSNumber)?.doubleValue ?? 1, quiet: body["quiet"] as? Bool ?? false))
    }
}

/// What is heard of it. All of it is done on a queue of its own, never on the main thread: iOS lets whoever asks for the sound wait
/// until it is ready - mostly for a moment, with some headphones for seconds -, and the whole page would stand still for as long.
final class Speaker: NSObject, @unchecked Sendable {
    /// What the page asks for: that it is quiet, or a name (its recording as base64, its text for the iPhone's voice), or nothing any
    /// more.
    struct Wish {
        var stop = false, recording: String?, text: String?, language = "de-DE", voice: String?, rate = 1.0, quiet = false
    }

    /// everything below happens here, one after the other
    let queue = DispatchQueue(label: "de.anatomia.app.voice", qos: .userInitiated)
    /// the number of the page's newest wish, and of the one being fulfilled
    private let newest = OSAllocatedUnfairLock(initialState: 0)
    private var current = 0
    private let synthesizer = AVSpeechSynthesizer()
    /// the recording being played
    private(set) var player: AVAudioPlayer?
    /// the end of the audio session, a moment after the last name
    private var ending: DispatchWorkItem?
    /// how many names were begun, and how often it was quiet again after them (for the tests)
    private(set) var begun = 0, ended = 0
    #if DEBUG
    /// what happens while iOS gets the sound ready (the tests use it: that the page asks for something else)
    var meanwhile: (() -> Void)?
    #endif

    override init() {
        super.init()
        synthesizer.delegate = self
        synthesizer.usesApplicationAudioSession = true
    }

    /// Done as soon as iOS is ready with what came before; of several that wait for it only the newest.
    func take(_ wish: Wish) {
        let number = newest.withLock { $0 += 1; return $0 }
        queue.async { [self] in
            guard newest.withLock({ $0 }) == number else { return }
            current = number
            let start = Date()
            fulfil(wish)
            let wait = Date().timeIntervalSince(start)
            if wait > 1 {
                Self.log("Voice: iOS needed \(String(format: "%.1f", wait)) s for the sound")
            }
        }
    }

    private func fulfil(_ wish: Wish) {
        if wish.stop {
            stop()
            rest()
        }
        if let recording = wish.recording.flatMap({ Data(base64Encoded: $0) }), play(recording, quiet: wish.quiet) {
            return
        }
        if let text = wish.text {
            say(text, language: wish.language, voice: wish.voice, rate: wish.rate, quiet: wish.quiet)
        }
    }

    /// Plays a recorded name; one still being heard stops for it. False if iOS cannot open the recording: then the iPhone's voice is to
    /// say the name.
    @discardableResult
    func play(_ recording: Data, quiet: Bool) -> Bool {
        guard let next = try? AVAudioPlayer(data: recording, fileTypeHint: AVFileType.caf.rawValue), next.duration > 0 else {
            Self.log("Voice: a recording that cannot be opened (\(recording.count) bytes)")
            return false
        }
        guard begin(quiet: quiet, with: next) else { return true }
        stop()
        next.delegate = self
        player = next
        guard next.play() else {
            player = nil
            Self.log("Voice: the recording does not play")
            return false
        }
        Self.log("Voice: recording, \(String(format: "%.2f", next.duration)) s, \(AVAudioSession.sharedInstance().category.rawValue)")
        return true
    }

    /// Speaks a name with the iPhone's voice; one still being heard stops for it.
    func say(_ text: String, language: String, voice: String?, rate: Double, quiet: Bool) {
        let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !words.isEmpty else { return }
        guard begin(quiet: quiet) else { return }
        stop()
        let utterance = AVSpeechUtterance(string: words)
        utterance.voice = Self.voice(voice, language: language)
        utterance.rate = Self.rate(rate)
        synthesizer.speak(utterance)
        Self.log("Voice: \(utterance.voice?.identifier ?? "-") \(AVAudioSession.sharedInstance().category.rawValue) \(words)")
    }

    func stop() {
        player?.stop()
        player = nil
        if synthesizer.isSpeaking {
            synthesizer.stopSpeaking(at: .immediate)
        }
    }

    /// Gets the sound ready for a name (next: its recording). False if the page wants something else by the time iOS is through with
    /// it: the name would come too late, over the next card or over a question that it gives away.
    private func begin(quiet: Bool, with next: AVAudioPlayer? = nil) -> Bool {
        ending?.cancel()
        ending = nil
        let session = AVAudioSession.sharedInstance()
        do {
            if quiet {
                // follows the mute switch and leaves other sound alone
                try session.setCategory(.ambient, mode: .default, options: [])
            } else {
                // as a navigation app does with its prompts: heard on silent, music gets quieter, a podcast waits
                try session.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
            }
            try session.setActive(true)
        } catch {
            // (during a call: iOS gives no sound now)
            Self.log("Voice: no audio session, \(error)")
        }
        // (starting the hardware can take as long as the session)
        next?.prepareToPlay()
        #if DEBUG
        meanwhile?()
        #endif
        guard newest.withLock({ $0 }) == current else {
            Self.log("Voice: too late for a name")
            rest()
            return false
        }
        begun += 1
        return true
    }

    /// The chosen voice if the iPhone still has it and it speaks the language, else the iPhone's voice for the language.
    static func voice(_ identifier: String?, language: String) -> AVSpeechSynthesisVoice? {
        if let identifier, !identifier.isEmpty, let voice = AVSpeechSynthesisVoice(identifier: identifier),
           voice.language.prefix(2).lowercased() == language.prefix(2).lowercased() {
            return voice
        }
        return AVSpeechSynthesisVoice(language: language)
    }

    /// The page's speed (1: usual) as iOS counts it, the way Safari does it for a page.
    static func rate(_ value: Double) -> Float {
        let usual = AVSpeechUtteranceDefaultSpeechRate
        let speed = Float(min(max(value, 0.1), 10))
        return speed <= 1 ? speed * usual : min(usual + (speed - 1) * (AVSpeechUtteranceMaximumSpeechRate - usual), AVSpeechUtteranceMaximumSpeechRate)
    }

    /// Nothing more to say: other apps get their full volume back. Not at once, the next name may follow.
    private func rest() {
        queue.async { [self] in
            ending?.cancel()
            let work = DispatchWorkItem { [self] in
                guard !synthesizer.isSpeaking, player?.isPlaying != true else { return }
                // (stopped before it is let go: iOS may still be busy with its end)
                player?.stop()
                player = nil
                try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
                ended += 1
                Self.log("Voice: done")
            }
            ending = work
            queue.asyncAfter(deadline: .now() + 0.5, execute: work)
        }
    }

    /// (only while developing: the check at GitHub reads it)
    private static func log(_ text: String) {
        #if DEBUG
        NSLog("%@", text)
        #endif
    }
}

// (iOS calls these from threads of its own, mostly the main thread)
extension Speaker: AVSpeechSynthesizerDelegate, AVAudioPlayerDelegate {
    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        rest()
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        rest()
    }

    nonisolated func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        rest()
    }

    nonisolated func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        Self.log("Voice: decoding failed, \(String(describing: error))")
        rest()
    }
}
