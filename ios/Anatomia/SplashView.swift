import Foundation
import SwiftUI

/// The loading animation of the iPhone app, the same as the web app's (index.html, #ana-splash): the app's icon in large.
/// The face and the skull come together, then the brain throbs with the heartbeat's line under the "Anatomin." wordmark,
/// and the eye looks around and blinks. The app draws it itself instead of the web view: the web view can only draw between
/// the page's big scripts, so its animation would stand still while the page loads. AnatomiaApp lays it over the web view
/// until the page reports that the app is on screen (SplashModel).
struct SplashView: View {
    let clock: SplashClock
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorScheme) private var phone
    @State private var look = AppLook.kept

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 60.0, paused: reduceMotion)) { timeline in
            Canvas { context, size in
                SplashScene.draw(in: &context, size: size, t: clock.time(at: timeline.date, still: reduceMotion), still: reduceMotion,
                                 dark: look == "auto" ? phone == .dark : look == "dark")
            }
        }
        // the colour of the launch screen: the ground's run of colour comes over it
        .background(Color("LaunchBackground"))
        .accessibilityHidden(true)
    }
}

/// The animation's own time: it begins with the first picture drawn and does not jump while the head comes together. A start
/// that stutters (the web view is made at the same moment) would swallow just that.
final class SplashClock {
    /// when the first picture was drawn
    private(set) var begun: Date?
    private var last = Date()
    private var t = 0.0
    private var felt = false

    /// the time (s) of the picture drawn at `now`
    func time(at now: Date, still: Bool) -> Double {
        if begun == nil {
            begun = Date()
        } else {
            let step = max(0, now.timeIntervalSince(last))
            t += t < 1.2 ? min(step, 0.05) : step
        }
        last = now
        // felt as well: the two halves as they meet, then the first heartbeat, when the brain is at its largest. A little
        // ahead, so that the vibration is not late
        if !felt && !still && t > SplashScene.clap - 0.15 {
            felt = true
            let clap = SplashScene.clap - t
            let beat = SplashScene.beatStart + 0.3 - t
            DispatchQueue.main.async { Haptics.shared.startScreen(clap: max(0, clap), beat: max(0.2, beat)) }
        }
        return t
    }

    /// from the beginning again
    func restart() {
        begun = nil
        t = 0
        felt = false
    }
}

/// "light" or "dark" as set in the app, or like the phone ("auto"). The page reports it together with its ground
/// (ThemeBridge); it is kept for the next start, because the loading animation comes before the page.
enum AppLook {
    private static let key = "look"

    static var kept: String {
        UserDefaults.standard.string(forKey: key) ?? "auto"
    }

    static func keep(_ look: String) {
        guard ["auto", "light", "dark"].contains(look) else { return }
        UserDefaults.standard.set(look, forKey: key)
    }
}

/// Whether the loading animation is shown: from the start until the page reports (message "splash", SplashBridge) that
/// the app is on screen, at least 1.6 s so that the animation can be seen, at the latest after 20 s.
final class SplashModel: ObservableObject {
    @Published private(set) var visible = true
    let clock = SplashClock()
    private var fallback: DispatchWorkItem?

    init() {
        armFallback()
    }

    /// the app is on screen: the animation fades out (once it has been shown long enough)
    func done() {
        guard visible else { return }
        let wait = max(0, 1.6 - Date().timeIntervalSince(clock.begun ?? Date()))
        DispatchQueue.main.asyncAfter(deadline: .now() + wait) { [weak self] in
            guard let self = self, self.visible else { return }
            self.fallback?.cancel()
            withAnimation(.easeOut(duration: 0.45)) {
                self.visible = false
            }
        }
    }

    /// the page loads again (iOS ended its process): the animation is shown again meanwhile
    func show() {
        clock.restart()
        visible = true
        armFallback()
    }

    private func armFallback() {
        fallback?.cancel()
        let work = DispatchWorkItem { [weak self] in
            self?.done()
        }
        fallback = work
        DispatchQueue.main.asyncAfter(deadline: .now() + 20, execute: work)
    }
}

/// The drawing, frame by frame at time t (s) since the start. Times and sizes follow the CSS of the web app's loading
/// screen (in index.html: #ana-splash-css), so both look the same: all sizes hang on the head's width, one `em` is a
/// tenth of 243 points of it.
enum SplashScene {
    /// when the two halves of the head meet, and when the heartbeat begins
    static let clap = 0.54
    static let beatStart = 1.1

    static func rgb(_ r: Double, _ g: Double, _ b: Double, _ a: Double = 1) -> Color {
        Color(red: r / 255, green: g / 255, blue: b / 255, opacity: a)
    }

    // MARK: timing (the CSS easing curves and keyframes)

    typealias Ease = (Double) -> Double
    typealias Keys = [(Double, Double)]

    /// CSS cubic-bezier(x1, y1, x2, y2) at progress p (0...1)
    static func bezier(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double, _ p: Double) -> Double {
        if p <= 0 { return 0 }
        if p >= 1 { return 1 }
        func bx(_ s: Double) -> Double { 3 * (1 - s) * (1 - s) * s * x1 + 3 * (1 - s) * s * s * x2 + s * s * s }
        func by(_ s: Double) -> Double { 3 * (1 - s) * (1 - s) * s * y1 + 3 * (1 - s) * s * s * y2 + s * s * s }
        var lo = 0.0
        var hi = 1.0
        for _ in 0..<24 {
            let mid = (lo + hi) / 2
            if bx(mid) < p { lo = mid } else { hi = mid }
        }
        return by((lo + hi) / 2)
    }

    static func easeOut(_ p: Double) -> Double { bezier(0, 0, 0.58, 1, p) }
    static func easeInOut(_ p: Double) -> Double { bezier(0.42, 0, 0.58, 1, p) }
    static func back(_ p: Double) -> Double { bezier(0.34, 1.56, 0.64, 1, p) }

    /// how far an animation that starts after `delay` and lasts `duration` has got (0 before, 1 after)
    static func progress(_ t: Double, _ delay: Double, _ duration: Double) -> Double {
        min(max((t - delay) / duration, 0), 1)
    }

    /// the place (0..<1) in a loop of `period` s that starts after `delay`
    static func phase(_ t: Double, _ delay: Double, _ period: Double) -> Double {
        t <= delay ? 0 : (t - delay).truncatingRemainder(dividingBy: period) / period
    }

    /// the value of keyframes [(place 0...1, value)] at p, each step eased with `ease`
    static func keyframes(_ p: Double, _ k: Keys, ease: Ease = { $0 }) -> Double {
        guard let first = k.first, let last = k.last else { return 0 }
        if p <= first.0 { return first.1 }
        for i in 1..<k.count where p <= k[i].0 {
            let a = k[i - 1]
            let b = k[i]
            let u = b.0 > a.0 ? (p - a.0) / (b.0 - a.0) : 1
            return a.1 + (b.1 - a.1) * ease(u)
        }
        return last.1
    }

    // MARK: shapes

    /// the head's height to its width, and the seam between face and skull (all places on the head in % of its box)
    static let headHeight: Double = 944 / 847
    static let seam: Double = 54.43
    static let iris = Part(x: 29.52, y: 52.86, w: 14.76, h: 13.67)
    static let lid = Part(x: 21.84, y: 47.78, w: 23.26, h: 20.44)

    struct Part {
        let x: Double
        let y: Double
        let w: Double
        let h: Double
    }

    /// the brain's outline and the height it throbs from
    static let brainMiddle: Double = 22.79
    static let brainOutline: Keys = [
        (88.22, 18.45), (89.56, 20.37), (90.92, 23.34), (91.53, 25.52), (92.29, 30.14), (91.91, 32.71), (90.95, 35.49),
        (89.79, 37.12), (88.37, 38.19), (86.75, 38.71), (85.03, 38.7), (82.72, 38.19), (76.88, 36.52), (74.6, 36.19),
        (72.54, 36.15), (70.56, 36.29), (67.29, 36.89), (62.54, 38.42), (60.33, 38.91), (58.68, 39.02), (57.23, 38.86),
        (56.2, 38.51), (54.81, 37.74), (54.24, 37.63), (51.84, 38.74), (49.53, 39.08), (48.07, 38.98), (46.44, 38.66),
        (40.21, 36.64), (36.4, 36.07), (33.96, 36.13), (31.64, 36.47), (25.43, 38.32), (23.22, 38.73), (21.65, 38.62),
        (20.85, 38.35), (19.88, 37.79), (18.69, 36.57), (17.75, 34.84), (16.99, 32.01), (16.85, 29.72), (17.58, 25.47),
        (18.12, 23.6), (19.49, 20.91), (21.35, 18.45), (22.34, 17.19), (23.96, 14.6), (26.38, 12.4), (28.06, 11.21),
        (31.15, 9.58), (34.02, 7.65), (36.67, 6.44), (38.66, 5.93), (41.23, 5.75), (44.72, 4.22), (47.6, 3.64),
        (50.15, 3.61), (51.55, 3.84), (52.62, 4.26), (54.17, 5.44), (54.68, 5.63), (55.19, 5.48), (56.47, 4.56),
        (57.87, 3.95), (59.15, 3.67), (60.78, 3.59), (62.77, 3.75), (64.55, 4.18), (65.79, 4.65), (67.7, 5.67),
        (70.14, 5.76), (71.55, 6), (75.41, 7.57), (81.16, 10.88), (83.34, 12.46), (85.21, 14.31), (87.14, 17.16),
    ]

    /// four heartbeats of the line: one beat is 100 wide, the line 26 down in a 44 high strip
    static let trace: Path = {
        let beat: Keys = [(0, 26), (14, 26), (16, 23.5), (19, 21.5), (22, 23.5), (24, 26), (30, 26), (33, 29),
                          (37, 4), (41, 36), (44, 26), (52, 26), (55, 24.2), (58, 20.8), (61, 19.6), (64, 21),
                          (67, 24.4), (70, 26), (100, 26)]
        var p = Path()
        p.move(to: CGPoint(x: 0, y: 26))
        for k in 0..<4 {
            for q in beat {
                p.addLine(to: CGPoint(x: q.0 + Double(k) * 100, y: q.1))
            }
        }
        return p
    }()

    /// the height of the pen (the bright dot at the end of the line) during one beat: it follows the line
    static let pen: Keys = [(0.04, 0), (0.06, -2.5), (0.09, -4.5), (0.12, -2.5), (0.14, 0), (0.2, 0), (0.23, 3),
                            (0.27, -22), (0.31, 10), (0.34, 0), (0.42, 0), (0.45, -1.8), (0.48, -5.2),
                            (0.51, -6.4), (0.54, -5), (0.57, -1.6), (0.6, 0), (0.9, 0), (1, 0)]

    /// the wordmark's letters (Fredoka bold, the font of the web app): width and outline in thousandths of the letter size,
    /// the outline from the baseline
    static let glyphs: [Character: (Double, String)] = [
        "A": (711, "M 690 -118 Q 705 -88 706 -67 Q 707 -46 693 -30 Q 679 -14 648 2 Q 600 25 574 16 Q 548 8 525 -41 L 355 -389 L 187 -40 Q 163 7 137 16 Q 111 24 64 1 Q 33 -14 18 -30 Q 4 -46 5 -67 Q 6 -88 21 -118 L 272 -638 Q 284 -662 308 -676 Q 331 -691 356 -691 Q 374 -691 390 -684 Q 405 -678 418 -666 Q 431 -654 439 -637 Z M 197 -136 L 273 -292 L 438 -292 L 514 -136 Z"),
        "n": (566, "M 120 8 Q 75 8 56 -6 Q 37 -19 34 -40 Q 30 -61 30 -83 L 30 -412 Q 30 -434 34 -454 Q 38 -474 57 -486 Q 76 -499 121 -499 Q 162 -499 180 -488 Q 199 -478 204 -463 Q 209 -448 208 -436 Q 208 -423 210 -420 L 202 -414 Q 201 -429 214 -444 Q 226 -459 246 -472 Q 267 -484 290 -492 Q 314 -499 335 -499 Q 385 -499 423 -480 Q 461 -461 486 -426 Q 512 -392 525 -346 Q 538 -300 538 -246 L 538 -82 Q 538 -60 534 -39 Q 530 -18 512 -5 Q 493 8 447 8 Q 401 8 382 -6 Q 363 -19 359 -40 Q 355 -61 355 -83 L 355 -246 Q 355 -269 346 -285 Q 338 -301 322 -310 Q 307 -318 284 -318 Q 262 -318 246 -309 Q 229 -300 220 -284 Q 211 -268 211 -246 L 211 -82 Q 211 -60 207 -39 Q 203 -18 184 -5 Q 166 8 120 8 Z"),
        "a": (557, "M 436 7 Q 391 7 370 -8 Q 348 -23 349 -42 L 363 -42 Q 358 -35 344 -24 Q 329 -12 305 -2 Q 281 7 246 7 Q 201 7 160 -14 Q 118 -34 86 -70 Q 53 -106 34 -152 Q 15 -197 15 -247 Q 15 -296 34 -341 Q 53 -386 86 -422 Q 119 -457 160 -478 Q 201 -498 246 -498 Q 280 -498 304 -488 Q 327 -478 342 -466 Q 356 -454 361 -446 L 350 -446 Q 349 -471 370 -485 Q 392 -499 437 -499 Q 482 -499 500 -486 Q 519 -472 523 -451 Q 527 -430 527 -408 L 527 -83 Q 527 -61 523 -40 Q 519 -19 500 -6 Q 482 7 436 7 Z M 271 -174 Q 290 -174 306 -184 Q 321 -194 330 -210 Q 340 -227 340 -246 Q 340 -266 330 -282 Q 321 -298 305 -308 Q 289 -318 269 -318 Q 249 -318 232 -308 Q 216 -298 206 -282 Q 196 -265 196 -245 Q 196 -226 206 -210 Q 217 -194 234 -184 Q 251 -174 271 -174 Z"),
        "t": (429, "M 302 9 Q 249 9 210 -3 Q 171 -15 146 -40 Q 120 -65 108 -103 Q 95 -141 95 -192 L 95 -580 Q 95 -603 99 -622 Q 103 -642 122 -654 Q 141 -667 186 -667 Q 230 -667 249 -654 Q 268 -640 272 -619 Q 276 -598 276 -576 L 276 -201 Q 276 -190 278 -182 Q 279 -175 282 -171 Q 285 -167 290 -165 Q 295 -163 303 -163 Q 329 -163 350 -159 Q 370 -155 382 -138 Q 393 -121 393 -81 Q 393 -36 379 -17 Q 365 2 344 6 Q 323 9 302 9 Z M 74 -493 L 191 -493 L 329 -498 Q 351 -498 372 -494 Q 392 -490 406 -471 Q 419 -452 419 -406 Q 419 -364 406 -345 Q 392 -326 372 -321 Q 351 -316 328 -316 L 201 -319 L 70 -319 Q 36 -321 23 -341 Q 10 -361 10 -407 Q 10 -450 26 -472 Q 42 -493 74 -493 Z"),
        "o": (558, "M 280 18 Q 234 18 187 0 Q 140 -19 100 -54 Q 61 -88 38 -136 Q 14 -185 14 -245 Q 14 -300 35 -348 Q 56 -396 92 -432 Q 129 -469 176 -490 Q 224 -511 278 -511 Q 352 -511 412 -476 Q 472 -440 508 -380 Q 544 -320 544 -246 Q 544 -183 520 -134 Q 496 -85 457 -51 Q 418 -17 372 0 Q 325 18 280 18 Z M 278 -165 Q 293 -165 312 -172 Q 332 -180 346 -198 Q 361 -216 361 -247 Q 361 -272 350 -290 Q 340 -308 321 -318 Q 302 -328 277 -328 Q 255 -328 237 -318 Q 219 -307 208 -288 Q 197 -270 197 -246 Q 197 -216 211 -198 Q 225 -180 244 -172 Q 263 -165 278 -165 Z"),
        "m": (791, "M 118 9 Q 73 9 54 -4 Q 35 -18 32 -39 Q 28 -60 28 -82 L 28 -409 Q 28 -432 32 -452 Q 36 -473 55 -486 Q 74 -499 120 -499 Q 165 -499 186 -482 Q 206 -464 206 -425 L 189 -430 Q 189 -430 196 -440 Q 204 -451 218 -465 Q 233 -479 254 -490 Q 275 -500 302 -500 Q 333 -500 359 -492 Q 385 -484 406 -468 Q 428 -451 444 -427 Q 455 -440 474 -457 Q 493 -474 520 -487 Q 546 -500 579 -500 Q 638 -500 680 -470 Q 721 -440 742 -383 Q 764 -326 764 -245 L 764 -82 Q 764 -60 760 -39 Q 756 -18 737 -4 Q 718 9 672 9 Q 627 9 608 -5 Q 589 -19 586 -40 Q 582 -61 582 -83 L 582 -246 Q 582 -270 576 -286 Q 571 -301 560 -309 Q 550 -317 534 -317 Q 517 -317 506 -310 Q 496 -303 492 -288 Q 487 -272 487 -245 L 487 -82 Q 487 -60 483 -39 Q 479 -18 460 -4 Q 441 9 395 9 Q 350 9 331 -5 Q 312 -19 308 -40 Q 305 -61 305 -83 L 305 -246 Q 305 -270 300 -286 Q 295 -302 284 -310 Q 274 -317 257 -317 Q 237 -317 227 -307 Q 217 -297 214 -281 Q 210 -265 210 -246 L 210 -81 Q 210 -59 206 -38 Q 202 -17 183 -4 Q 164 9 118 9 Z"),
        "i": (251, "M 125 9 Q 80 9 61 -4 Q 42 -18 38 -39 Q 35 -60 35 -82 L 35 -408 Q 35 -430 39 -450 Q 43 -471 62 -484 Q 81 -498 126 -498 Q 171 -498 190 -484 Q 208 -471 212 -450 Q 216 -429 216 -406 L 216 -81 Q 216 -59 212 -38 Q 208 -17 190 -4 Q 171 9 125 9 Z M 125 -547 Q 80 -547 61 -560 Q 42 -574 38 -595 Q 35 -616 35 -638 Q 35 -661 39 -682 Q 43 -702 62 -715 Q 81 -728 126 -728 Q 171 -728 190 -714 Q 208 -701 212 -680 Q 216 -659 216 -637 Q 216 -615 212 -594 Q 208 -573 190 -560 Q 171 -547 125 -547 Z"),
        ".": (220, "M 110 10 Q 57 10 36 -11 Q 14 -32 14 -84 Q 14 -121 24 -142 Q 33 -163 54 -172 Q 75 -182 111 -182 Q 164 -182 185 -160 Q 206 -139 206 -85 Q 206 -50 197 -29 Q 188 -8 167 1 Q 146 10 110 10 Z"),
    ]

    struct Letter {
        let width: Double
        let shape: Path
    }

    static let word: [Letter] = "Anatomin.".compactMap { c in
        guard let g = glyphs[c] else { return nil }
        return Letter(width: g.0, shape: outline(g.1))
    }

    /// "Anatomin" in one piece, once all its letters stand (a hundredth of the letter size between them)
    static let name: Path = {
        var p = Path()
        var x = 0.0
        for letter in word.dropLast() {
            p.addPath(letter.shape, transform: CGAffineTransform(translationX: x, y: 0))
            x += letter.width + 10
        }
        return p
    }()

    /// an SVG path of M, L, Q, C and Z with absolute places, everything apart by blanks
    static func outline(_ d: String) -> Path {
        var p = Path()
        var place: [Double] = []
        var command: Substring = ""
        func point(_ i: Int) -> CGPoint { CGPoint(x: place[i], y: place[i + 1]) }
        func done() {
            switch command {
            case "M" where place.count == 2: p.move(to: point(0))
            case "L" where place.count == 2: p.addLine(to: point(0))
            case "Q" where place.count == 4: p.addQuadCurve(to: point(2), control: point(0))
            case "C" where place.count == 6: p.addCurve(to: point(4), control1: point(0), control2: point(2))
            case "Z": p.closeSubpath()
            default: break
            }
            place = []
        }
        for word in d.split(separator: " ") {
            if let number = Double(word) {
                place.append(number)
            } else {
                done()
                command = word
            }
        }
        done()
        return p
    }

    /// the line under the animation in the phone's language (the web app starts in it too)
    static let loadingText: String = {
        switch String((Locale.preferredLanguages.first ?? "en").prefix(2)) {
        case "de": return "Wird geladen …"
        case "es": return "Cargando …"
        case "sv": return "Laddar …"
        case "nb", "no", "nn": return "Laster inn …"
        case "fr": return "Chargement…"
        case "it": return "Caricamento…"
        case "pl": return "Ładowanie…"
        default: return "Loading …"
        }
    }()

    // MARK: drawing

    static func draw(in ctx: inout GraphicsContext, size: CGSize, t rawT: Double, still: Bool, dark: Bool) {
        let w = Double(size.width)
        let h = Double(size.height)
        // with reduced motion: the finished picture, and nothing that goes on for as long as it loads
        let t = still ? 5.0 : rawT
        let lt = still ? 0.0 : rawT

        // the ground: the icon's blue, or that of its dark form
        let colors = dark ? [rgb(31, 58, 143), rgb(10, 20, 64)] : [rgb(61, 120, 255), rgb(28, 63, 208)]
        var ground = ctx
        ground.opacity = easeOut(progress(t, 0, 0.35))
        ground.fill(Path(CGRect(origin: .zero, size: size)), with: .linearGradient(
            Gradient(colors: colors), startPoint: .zero, endPoint: CGPoint(x: 0, y: h)))

        // the block in the middle: head, wordmark, the heartbeat's line and the words under it, 42.66 em high
        let k: Double = min(0.66 * w, 0.36 * h, 400)
        let em: Double = k / 24.3
        let high: Double = k * headHeight
        let top: Double = (h - 42.66 * em) / 2 + 1.215 * em
        let float: Double = -0.7 * em * keyframes(phase(lt, 1.6, 3.4), [(0, 0), (0.5, 1), (1, 0)], ease: easeInOut)

        drawLight(ctx, x: w / 2, y: top + float + high / 2, em: em, t: t, lt: lt, dark: dark)

        // the head, from its upper left corner; as the halves meet, it gives a little
        var head = ctx
        head.translateBy(x: w / 2 - k / 2, y: top + float)
        let squeeze = progress(t, clap, 0.62)
        let sx = keyframes(squeeze, [(0, 1), (0.18, 0.93), (0.42, 1.045), (0.66, 0.985), (1, 1)], ease: easeOut)
        let sy = keyframes(squeeze, [(0, 1), (0.18, 1.05), (0.42, 0.97), (0.66, 1.012), (1, 1)], ease: easeOut)
        scale(&head, x: sx, y: sy, around: CGPoint(x: seam / 100 * k, y: 0.62 * high))
        drawHead(head, k: k, high: high, em: em, t: t, lt: lt)

        let wordTop: Double = top + high + 1.41 * em
        drawWord(ctx, middle: w / 2, top: wordTop, size: 4.7 * em, t: t, lt: lt)
        let lineTop: Double = wordTop + 6.17 * em
        drawLine(ctx, left: w / 2 - 11.2 * em, top: lineTop, em: em, t: t, lt: lt)

        // "Wird geladen …", if it takes longer
        let loadIn = easeOut(progress(t, 2.4, 0.6))
        if loadIn > 0 {
            var l = ctx
            l.opacity = loadIn
            l.draw(Text(loadingText).font(.system(size: max(13, 1.5 * em), weight: .medium, design: .rounded))
                    .foregroundColor(Color.white.opacity(0.86)),
                   at: CGPoint(x: w / 2, y: lineTop + 7 * em), anchor: .center)
        }
    }

    static func scale(_ c: inout GraphicsContext, x: Double, y: Double, around p: CGPoint) {
        c.translateBy(x: p.x, y: p.y)
        c.scaleBy(x: max(0.001, x), y: max(0.001, y))
        c.translateBy(x: -p.x, y: -p.y)
    }

    /// the light behind the head, the ring that goes out from it as the halves meet, and the fainter ones after that
    static func drawLight(_ ctx: GraphicsContext, x: Double, y: Double, em: Double, t: Double, lt: Double, dark: Bool) {
        func disc(_ r: Double) -> Path {
            Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r))
        }
        let stops: [Gradient.Stop]
        if dark {
            stops = [Gradient.Stop(color: rgb(92, 140, 255, 0.5), location: 0),
                     Gradient.Stop(color: rgb(80, 126, 250, 0.18), location: 0.4),
                     Gradient.Stop(color: rgb(70, 110, 240, 0), location: 0.68)]
        } else {
            stops = [Gradient.Stop(color: rgb(170, 205, 255, 0.62), location: 0),
                     Gradient.Stop(color: rgb(140, 185, 255, 0.24), location: 0.38),
                     Gradient.Stop(color: rgb(120, 170, 255, 0), location: 0.68)]
        }
        var glow = ctx
        glow.opacity = easeOut(progress(t, 0, 0.7))
        let far: Double = 23 * 1.4142 * em
        glow.fill(disc(23 * em), with: .radialGradient(Gradient(stops: stops), center: CGPoint(x: x, y: y), startRadius: 0, endRadius: far))
        func ring(_ s: Double, _ width: Double, _ opacity: Double) {
            guard opacity > 0.002 else { return }
            ctx.stroke(disc((15 - width / 2) * em * s), with: .color(Color.white.opacity(opacity)), lineWidth: width * em * s)
        }
        let first = progress(t, clap, 0.8)
        if first > 0 && first < 1 {
            let ease: Ease = { bezier(0.15, 0.65, 0.35, 1, $0) }
            ring(keyframes(first, [(0, 0.72), (1, 2)], ease: ease), 0.5,
                 0.85 * keyframes(first, [(0, 0), (0.12, 1), (1, 0)], ease: ease))
        }
        if lt > 1.35 {
            let ease: Ease = { bezier(0.2, 0.6, 0.4, 1, $0) }
            let p = phase(lt, 1.35, 2)
            ring(keyframes(p, [(0, 0.8), (0.01, 0.8), (0.78, 1.75), (1, 1.75)], ease: ease), 0.3,
                 0.5 * keyframes(p, [(0, 0), (0.01, 0), (0.1, 0.5), (0.78, 0), (1, 0)], ease: ease))
        }
    }

    /// the head in its box of k × high points: two halves until they have met, then one picture with the brain over it
    static func drawHead(_ head: GraphicsContext, k: Double, high: Double, em: Double, t: Double, lt: Double) {
        let picture = head.resolve(Image("SplashHead"))
        let whole = CGRect(x: 0, y: 0, width: k, height: high)
        let cut: Double = seam / 100 * k
        let p = progress(t, 0, clap)
        if p < 1 {
            // apart, a little turned; first they only appear, then they come together faster and faster
            let near = p > 0.45
            let u = near ? bezier(0.7, 0, 0.95, 0.55, (p - 0.45) / 0.55) : bezier(0.2, 0.7, 0.4, 1, p / 0.45)
            let away: Double = (near ? 4.6 * (1 - u) : 6.4 - 1.8 * u) * em
            let down: Double = near ? 0 : 0.6 * (1 - u) * em
            let turn: Double = near ? 7 * (1 - u) : 10 - 3 * u
            for side in [-1.0, 1.0] {
                var half = head
                half.opacity = near ? 1 : u
                half.translateBy(x: cut + side * away, y: 0.6 * high + down)
                half.rotate(by: .degrees(side * turn))
                half.translateBy(x: -cut, y: -0.6 * high)
                half.clip(to: Path(side < 0 ? CGRect(x: -1, y: -1, width: cut + 1, height: high + 2)
                                            : CGRect(x: cut, y: -1, width: k - cut + 1, height: high + 2)))
                half.draw(picture, in: whole)
                if side < 0 { drawEye(half, k: k, high: high, lt: 0) }
            }
        } else {
            head.draw(picture, in: whole)
            drawEye(head, k: k, high: high, lt: lt)
            // the brain throbs with the heartbeat
            let s = keyframes(phase(lt, beatStart, 1), [(0, 1), (0.2, 1), (0.3, 1.045), (0.4, 1.005), (0.5, 1.022), (0.66, 1), (1, 1)],
                              ease: easeInOut)
            if s > 1.0005 {
                var brain = head
                scale(&brain, x: s, y: s, around: CGPoint(x: cut, y: brainMiddle / 100 * high))
                var shape = Path()
                shape.addLines(brainOutline.map { CGPoint(x: $0.0 / 100 * k, y: $0.1 / 100 * high) })
                shape.closeSubpath()
                brain.clip(to: shape)
                brain.draw(picture, in: whole)
            }
        }
        // a flash along the seam
        let f = progress(t, 0.5, 0.5)
        if f > 0 && f < 1 {
            var flash = head
            flash.opacity = keyframes(f, [(0, 0), (0.2, 1), (1, 0)], ease: easeOut)
            flash.translateBy(x: cut, y: high / 2)
            flash.scaleBy(x: 0.7 * em * keyframes(f, [(0, 1), (0.2, 1), (1, 0.4)], ease: easeOut),
                          y: 0.56 * high * keyframes(f, [(0, 0.1), (0.2, 1), (1, 1.05)], ease: easeOut))
            flash.fill(Path(ellipseIn: CGRect(x: -1, y: -1, width: 2, height: 2)), with: .radialGradient(
                Gradient(stops: [.init(color: .white, location: 0), .init(color: Color.white.opacity(0.75), location: 0.45),
                                 .init(color: Color.white.opacity(0), location: 1)]),
                center: .zero, startRadius: 0, endRadius: 1))
        }
    }

    /// the iris looks to the left and up now and then, the lid comes down over it for a moment
    static func drawEye(_ head: GraphicsContext, k: Double, high: Double, lt: Double) {
        let px: Double = k / 100
        let py: Double = high / 100
        let p = phase(lt, 1, 5)
        let ease: Ease = { bezier(0.6, 0, 0.2, 1, $0) }
        let across: Keys = [(0, 0), (0.2, 0), (0.245, -0.41), (0.38, -0.41), (0.42, -0.2), (0.53, -0.2), (0.57, 0), (1, 0)]
        let up: Keys = [(0, 0), (0.2, 0), (0.245, -0.03), (0.38, -0.03), (0.42, -0.14), (0.53, -0.14), (0.57, 0), (1, 0)]
        let ix: Double = iris.x + iris.w * keyframes(p, across, ease: ease)
        let iy: Double = iris.y + iris.h * keyframes(p, up, ease: ease)
        head.draw(Image("SplashIris"), in: CGRect(x: ix * px, y: iy * py, width: iris.w * px, height: iris.h * py))
        let blink: Keys = [(0, 0), (0.046, 0), (0.062, 1), (0.074, 1), (0.096, 0), (0.53, 0), (0.546, 1), (0.558, 1), (0.58, 0), (1, 0)]
        let down = keyframes(p, blink)
        if down > 0.01 {
            head.draw(Image("SplashLid"), in: CGRect(x: lid.x * px, y: lid.y * py, width: lid.w * px, height: lid.h * py * down))
        }
    }

    /// the wordmark: the letters rise one after another, then the dot pops in and beats with the heart
    static func drawWord(_ ctx: GraphicsContext, middle: Double, top: Double, size: Double, t: Double, lt: Double) {
        let unit: Double = size / 1000
        let space: Double = 0.01 * size
        let total: Double = word.reduce(0) { $0 + $1.width * unit + space }
        var x: Double = middle - total / 2
        var c = ctx
        c.addFilter(.shadow(color: rgb(6, 20, 90, 0.35), radius: 0.15 * size, x: 0, y: 0.06 * size))
        let stands = t > 1.6
        if stands {
            var all = c
            all.translateBy(x: x, y: top + 0.919 * size)
            all.scaleBy(x: unit, y: unit)
            all.fill(name, with: .color(.white))
        }
        for (i, letter) in word.enumerated() {
            let width: Double = letter.width * unit + space
            var l = c
            l.translateBy(x: x, y: top)
            x += width
            if stands && i < word.count - 1 { continue }
            if i < word.count - 1 {
                let p = progress(t, 0.56 + 0.045 * Double(i), 0.6)
                guard p > 0 else { continue }
                let e = bezier(0.2, 0.9, 0.3, 1.3, p)
                l.opacity = min(1, e)
                l.translateBy(x: 0, y: 0.45 * size * (1 - e))
                scale(&l, x: 0.88 + 0.12 * e, y: 0.88 + 0.12 * e, around: CGPoint(x: width / 2, y: 0.55 * size))
            } else {
                let p = progress(t, 1.02, 0.5)
                guard p > 0 else { continue }
                let e = back(p)
                let s = keyframes(phase(lt, beatStart, 1), [(0, 1), (0.2, 1), (0.3, 1.4), (0.42, 1), (1, 1)], ease: easeInOut)
                l.opacity = min(1, p / 0.35)
                l.translateBy(x: 0, y: -0.5 * size * (1 - e))
                scale(&l, x: e, y: e, around: CGPoint(x: width / 2, y: 0.55 * size))
                scale(&l, x: s, y: s, around: CGPoint(x: width / 2, y: 0.858 * size))
            }
            l.translateBy(x: 0, y: 0.919 * size)
            l.scaleBy(x: unit, y: unit)
            l.fill(letter.shape, with: .color(i < word.count - 1 ? .white : rgb(255, 143, 179)))
        }
    }

    /// the heartbeat's line: it runs past the pen, one beat per second, fading out to the left
    static func drawLine(_ ctx: GraphicsContext, left: Double, top: Double, em: Double, t: Double, lt: Double) {
        let shown = easeOut(progress(t, 0.85, 0.5))
        guard shown > 0 else { return }
        let u: Double = em / 10
        let place = phase(lt, beatStart, 1)
        let window = CGRect(x: 0, y: 0, width: 210, height: 44)
        var c = ctx
        c.opacity = shown
        c.translateBy(x: left, y: top)
        c.scaleBy(x: u, y: u)
        c.drawLayer { layer in
            layer.clip(to: Path(window))
            let line = trace.offsetBy(dx: -100 * place, dy: 0)
            layer.stroke(line, with: .color(Color.white.opacity(0.22)), style: StrokeStyle(lineWidth: 6, lineCap: .round, lineJoin: .round))
            layer.stroke(line, with: .color(.white), style: StrokeStyle(lineWidth: 2.4, lineCap: .round, lineJoin: .round))
            layer.blendMode = .destinationIn
            layer.fill(Path(window), with: .linearGradient(Gradient(colors: [.clear, .black]),
                                                           startPoint: .zero, endPoint: CGPoint(x: 126, y: 0)))
        }
        var dot = c
        dot.addFilter(.shadow(color: Color.white.opacity(0.75), radius: 0.7 * em))
        let y: Double = 26 + (lt > beatStart ? keyframes(place, pen) : 0)
        dot.fill(Path(ellipseIn: CGRect(x: 206, y: y - 4, width: 8, height: 8)), with: .color(.white))
    }
}
