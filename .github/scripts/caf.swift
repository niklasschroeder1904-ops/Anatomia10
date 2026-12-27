// trial: does the iPhone app's player open a recorded name as the page makes it?
import AVFoundation
let d = try! Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1]))
do {
    let p = try AVAudioPlayer(data: d, fileTypeHint: AVFileType.caf.rawValue)
    print("AVAudioPlayer:", p.duration, "s", p.numberOfChannels, "Kanal", p.format, "bereit:", p.prepareToPlay())
} catch { print("AVAudioPlayer: Fehler", error) }
do { let p = try AVAudioPlayer(data: Data("nichts".utf8), fileTypeHint: AVFileType.caf.rawValue); print("Unsinn geöffnet", p.duration) } catch { print("Unsinn: Fehler, richtig so") }
