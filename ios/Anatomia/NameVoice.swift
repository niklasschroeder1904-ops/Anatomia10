import AVFoundation
import WebKit

/// Reads the names aloud, with one of the app's own voices (recordings) or with the iPhone's voice. The page could do it by
/// itself, but iOS takes its speech for a sound of the interface: with the iPhone on silent nothing is heard, and a recording it
/// plays stops the music of another app. The app speaks as media (audio session "playback"): heard on silent, too, and as loud
/// as the volume buttons say. Music of another app gets quieter for the moment of a name and comes back after it.
///
/// The page posts { say: "Musculus biceps brachii", lang: "de-DE", voice: the identifier of the iPhone voice chosen or "", rate:
/// 0.82 (1: as fast as usual), quiet: true when the mute switch is to count (a switch in the page's settings) }; with one of the
/// app's voices also play: the recording (Apple's CAF with Opus, as base64). Can it not be opened, the iPhone's voice speaks.
/// { stop: true } ends it.
final class NameVoice: NSObject, WKScriptMessageHandler, AVSpeechSynthesizerDelegate, AVAudioPlayerDelegate {
    static let shared = NameVoice()
    static let name = "voice"

    private let synthesizer = AVSpeechSynthesizer()
    /// the recording being played
    private(set) var player: AVAudioPlayer?
    /// the end of the audio session, a moment after the last name
    private var ending: DispatchWorkItem?

    override init() {
        super.init()
        synthesizer.delegate = self
        synthesizer.usesApplicationAudioSession = true
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any] else { return }
        if body["stop"] as? Bool == true {
            stop()
        }
        let quiet = body["quiet"] as? Bool ?? false
        if let play = body["play"] as? String, let recording = Data(base64Encoded: play), self.play(recording, quiet: quiet) {
            return
        }
        if let text = body["say"] as? String {
            say(text, language: body["lang"] as? String ?? "de-DE", voice: body["voice"] as? String,
                rate: (body["rate"] as? NSNumber)?.doubleValue ?? 1, quiet: quiet)
        }
    }

    /// Plays a recorded name; one still being heard stops for it. False if iOS cannot open the recording.
    @discardableResult
    func play(_ recording: Data, quiet: Bool) -> Bool {
        guard let next = try? AVAudioPlayer(data: recording, fileTypeHint: AVFileType.caf.rawValue), next.duration > 0 else {
            Self.log("Voice: a recording that cannot be opened (\(recording.count) bytes)")
            return false
        }
        begin(quiet: quiet)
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
        begin(quiet: quiet)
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

    /// The audio session for a name.
    private func begin(quiet: Bool) {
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

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        rest()
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        rest()
    }

    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        rest()
    }

    func audioPlayerDecodeErrorDidOccur(_ player: AVAudioPlayer, error: Error?) {
        Self.log("Voice: decoding failed, \(String(describing: error))")
        rest()
    }

    /// Nothing more to say: other apps get their full volume back. Not at once, the next name may follow.
    private func rest() {
        DispatchQueue.main.async { [self] in
            ending?.cancel()
            let work = DispatchWorkItem { [self] in
                guard !synthesizer.isSpeaking, player?.isPlaying != true else { return }
                player = nil
                try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
                Self.log("Voice: done")
            }
            ending = work
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5, execute: work)
        }
    }

    /// (only while developing: the check at GitHub reads it)
    private static func log(_ text: String) {
        #if DEBUG
        NSLog("%@", text)
        #endif
    }
}
