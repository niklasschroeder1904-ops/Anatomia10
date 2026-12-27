// Only a trial (not for main): how the system's voices say Latin names, plain, with IPA and as SSML
import AVFoundation
import Foundation
struct Item: Codable { let id, lang, text: String; let ipa: [[String]] }
let items = try JSONDecoder().decode([Item].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
let out = URL(fileURLWithPath: CommandLine.arguments[2])
try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
let synth = AVSpeechSynthesizer()
let langs = Set(items.map { $0.lang })
for v in AVSpeechSynthesisVoice.speechVoices() where langs.contains(v.language) { print("VOICE", v.language, v.name, v.identifier, v.quality.rawValue) }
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
    while !done && Date() < end { RunLoop.current.run(mode: .default, before: Date().addingTimeInterval(0.02)) }
    return n
}
for i in items {
    let voice = AVSpeechSynthesisVoice(language: i.lang)
    let a = AVSpeechUtterance(string: i.text); a.voice = voice; a.rate = AVSpeechUtteranceDefaultSpeechRate * 0.82
    let n0 = run(a, i.id + "_plain")
    let s = NSMutableAttributedString(string: i.text); var at = 0
    for w in i.ipa {
        let r = (i.text as NSString).range(of: w[0], range: NSRange(location: at, length: (i.text as NSString).length - at)); at = r.location + r.length
        s.addAttribute(NSAttributedString.Key(rawValue: AVSpeechSynthesisIPANotationAttribute), value: w[1], range: r)
    }
    let b = AVSpeechUtterance(attributedString: s); b.voice = voice; b.rate = a.rate
    let n1 = run(b, i.id + "_ipa")
    let x = "<speak>" + i.ipa.map { "<phoneme alphabet=\"ipa\" ph=\"\($0[1])\">\($0[0])</phoneme>" }.joined(separator: " ") + "</speak>"
    var n2 = -1
    if let c = AVSpeechUtterance(ssmlRepresentation: x) { c.voice = voice; c.rate = a.rate; n2 = run(c, i.id + "_ssml") }
    print("SAID", i.id, voice?.identifier ?? "-", n0, n1, n2)
}
