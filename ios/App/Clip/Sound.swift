import AVFoundation
import UIKit

/// Short notes made in code, with a matching tap of the haptic engine. Silent mode turns the sound off.
@MainActor enum Sound {
    private static let engine = AVAudioEngine()
    private static let format = AVAudioFormat(standardFormatWithSampleRate: 44_100, channels: 1)!
    private static let players = (0..<8).map { _ in AVAudioPlayerNode() }
    private static let light = UIImpactFeedbackGenerator(style: .light), heavy = UIImpactFeedbackGenerator(style: .heavy)
    private static var turn = 0, ready = false

    static func tap() { note(180, 0.09, 0.4, slide: 1.5); light.impactOccurred(intensity: 0.6) }
    static func no() { note(130, 0.12, 0.35, slide: 0.8); UINotificationFeedbackGenerator().notificationOccurred(.warning) }
    static func lose() { note(220, 0.5, 0.35, slide: 0.5); UINotificationFeedbackGenerator().notificationOccurred(.error) }
    static func pop(_ n: Int, big: Bool) {
        note(pitch(n), big ? 0.6 : 0.28, 0.45, slide: 1.04)
        if big { note(pitch(0) / 2, 0.7, 0.5, slide: 0.6) }
        heavy.impactOccurred(intensity: min(1, 0.45 + Double(n) * 0.06))
    }
    static func win() {
        for (i, n) in [0, 2, 4, 7].enumerated() { note(pitch(n), 0.4, 0.35, delay: Double(i) * 0.09) }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    // A five-note scale that climbs with the chain
    private static func pitch(_ n: Int) -> Double { 262 * pow(2, Double([0, 2, 4, 7, 9][n % 5] + 12 * min(3, n / 5)) / 12) }

    private static func note(_ f: Double, _ length: Double, _ volume: Double, slide: Double = 1, delay: Double = 0) {
        if !ready {
            ready = true
            try? AVAudioSession.sharedInstance().setCategory(.ambient)
            for p in players { engine.attach(p); engine.connect(p, to: engine.mainMixerNode, format: format) }
        }
        if !engine.isRunning { try? engine.start() }          // iOS stops it during a call or in the background
        let rate = format.sampleRate, skip = Int(delay * rate), count = Int(length * rate)
        guard engine.isRunning, let b = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(skip + count)),
              let out = b.floatChannelData?[0] else { return }
        b.frameLength = b.frameCapacity
        for i in 0..<skip { out[i] = 0 }
        var phase = 0.0
        for i in 0..<count {
            let k = Double(i) / Double(count)
            phase += f * pow(slide, k) / rate
            let triangle = 4 * abs(phase - floor(phase + 0.5)) - 1
            out[skip + i] = Float(triangle * volume * pow(0.006, k) * min(1, Double(i) / 60))
        }
        let p = players[turn % players.count]; turn += 1
        p.stop(); p.scheduleBuffer(b); p.play()
    }
}
