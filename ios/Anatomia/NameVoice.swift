import AVFoundation
import WebKit

/// Reads the names aloud with the iPhone's own voices. The page could do it by itself (speechSynthesis), but iOS takes that
/// for a sound of the interface: with the iPhone on silent nothing is heard. The app speaks as media (audio session
/// "playback"): heard on silent, too, and as loud as the volume buttons say. Music of another app gets quieter for the moment
/// of a name and comes back after it. Works offline: the voices are stored on the iPhone.
///
/// The page posts { say: "Musculus biceps brachii", lang: "de-DE", voice: the identifier of the chosen voice or "", rate: 0.82
/// (1: as fast as usual), quiet: true when the mute switch is to count (a switch in the page's settings) }, or { stop: true }.
final class NameVoice: NSObject, WKScriptMessageHandler, AVSpeechSynthesizerDelegate {
    static let shared = NameVoice()
    static let name = "voice"

    private let synthesizer = AVSpeechSynthesizer()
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
        if let text = body["say"] as? String {
            say(text, language: body["lang"] as? String ?? "de-DE", voice: body["voice"] as? String,
                rate: (body["rate"] as? NSNumber)?.doubleValue ?? 1, quiet: body["quiet"] as? Bool ?? false)
        }
    }

    /// Speaks a name; one still being spoken stops for it.
    func say(_ text: String, language: String, voice: String?, rate: Double, quiet: Bool) {
        let words = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !words.isEmpty else { return }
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
        if synthesizer.isSpeaking {
            synthesizer.stopSpeaking(at: .immediate)
        }
        let utterance = AVSpeechUtterance(string: words)
        utterance.voice = Self.voice(voice, language: language)
        utterance.rate = Self.rate(rate)
        synthesizer.speak(utterance)
        Self.log("Voice: \(utterance.voice?.identifier ?? "-") \(session.category.rawValue) \(words)")
    }

    func stop() {
        if synthesizer.isSpeaking {
            synthesizer.stopSpeaking(at: .immediate)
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

    /// Nothing more to say: other apps get their full volume back. Not at once, the next name may follow.
    private func rest() {
        DispatchQueue.main.async { [self] in
            ending?.cancel()
            let work = DispatchWorkItem { [self] in
                guard !synthesizer.isSpeaking else { return }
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
