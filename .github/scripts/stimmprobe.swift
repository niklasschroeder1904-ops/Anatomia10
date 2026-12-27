// Only a trial (not for main): how the system's voices say Latin names, as they are written and written in another way
import AVFoundation
import Foundation
struct Item: Codable { let id, lang, text: String }
let items = try JSONDecoder().decode([Item].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let out = URL(fileURLWithPath: CommandLine.arguments[2])
try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
let synth = AVSpeechSynthesizer()
func run(_ u: AVSpeechUtterance, _ name: String) -> Int {
    var file: AVAudioFile?, done = false, n = 0
    synth.write(u) { buffer in
        guard let p = buffer as? AVAudioPCMBuffer else { done = true; return }
        if p.frameLength == 0 { done = true; return }
        n += Int(p.frameLength)
        if file == nil { file = try? AVAudioFile(forWriting: out.appendingPathComponent(name + ".wav"), settings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: p.format.sampleRate, AVNumberOfChannelsKey: 1, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false], commonFormat: p.format.commonFormat, interleaved: p.format.isInterleaved) }
        try? file?.write(from: p)
    }
    let end = Date().addingTimeInterval(12)
    while !done && Date() < end { RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.01)) }
    return n
}
var voices: [String: AVSpeechSynthesisVoice] = [:]
let t0 = Date()
for i in items {
    let voice = voices[i.lang] ?? AVSpeechSynthesisVoice(language: i.lang)
    voices[i.lang] = voice
    let a = AVSpeechUtterance(string: i.text); a.voice = voice; a.rate = AVSpeechUtteranceDefaultSpeechRate * 0.82
    if run(a, i.id) == 0 { print("NICHTS", i.id) }
}
print("SAID", items.count, Date().timeIntervalSince(t0), voices.values.map { $0.identifier })
