import SwiftUI

extension Color {
    init(hex: Int) {
        self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255)
    }
    // The Lagoon theme, from site/style.css
    static let sea = Color(hex: 0x10b3b8), deep = Color(hex: 0x0a7f92), pool = Color(hex: 0x075a73), foam = Color(hex: 0xc9f7ee)
    static let ink = Color(hex: 0x2a1238), paper = Color(hex: 0xfffdf6), hot = Color(hex: 0xff5b4d), sun = Color(hex: 0xffd548)
    static let shell = Color(hex: 0xe9b8f0), urchin = Color(hex: 0x4b1d6b), star = Color(hex: 0xffa040)
    static func puffer(_ v: Int) -> Color { Color(hex: [0xff6f5e, 0xffa040, 0xffd548, 0xc4e35c, 0x9fdcff][min(max(v, 1), 5) - 1]) }
}

extension Font {
    static func title(_ size: CGFloat) -> Font { .custom("Grandstander-Black", size: size, relativeTo: .title) }
    static func button(_ size: CGFloat) -> Font { .custom("Grandstander-Bold", size: size, relativeTo: .headline) }
    static func text(_ size: CGFloat) -> Font { .custom("Figtree-Medium", size: size, relativeTo: .body) }
}

/// Draws a piece in a 100 by 100 square, the same shapes as art() in site/game.js.
enum Fish {
    static func draw(_ c: GraphicsContext, _ kind: Kind, _ v: Int, _ dir: Int) {
        switch kind {
        case .empty: break
        case .clam: clam(c, v)
        case .urchin: urchin(c, v)
        case .puffer: puffer(c, v, dir)
        }
    }

    private static func dot(_ x: Double, _ y: Double, _ r: Double) -> Path { Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)) }
    private static func number(_ c: GraphicsContext, _ v: Int, _ y: Double, _ color: Color = .ink) {
        c.draw(Text("\(v)").font(.custom("Grandstander-Black", fixedSize: 40)).foregroundColor(color), at: CGPoint(x: 50, y: y))
    }
    private static func spike(_ points: [(Double, Double)], turn: Double) -> Path {
        var p = Path()
        p.addLines(points.map { CGPoint(x: $0.0, y: $0.1) }); p.closeSubpath()
        return p.applying(CGAffineTransform(translationX: 50, y: 50).rotated(by: turn * .pi / 180).translatedBy(x: -50, y: -50))
    }

    private static func puffer(_ c: GraphicsContext, _ v: Int, _ dir: Int) {
        let r = [36.0, 33, 30, 28, 27][min(v, 5) - 1]     // the lower the number, the more it swells
        for (bit, turn) in [(1, 0.0), (2, 90), (4, 180), (8, 270)] where dir & bit != 0 {
            let s = spike([(38, 54 - r), (50, 2), (62, 54 - r)], turn: turn)
            c.fill(s, with: .color(.paper))
            c.stroke(s, with: .color(.ink), style: StrokeStyle(lineWidth: 2.5, lineJoin: .round))
        }
        c.fill(dot(50, 50, r), with: .color(.puffer(v)))
        c.fill(Path(ellipseIn: CGRect(x: 50 - r * 0.68, y: 50 + r * 0.36 - r * 0.55, width: r * 1.36, height: r * 1.1)), with: .color(.white.opacity(0.42)))
        for x in [50 - r * 0.42, 50 + r * 0.42] {
            c.fill(dot(x, 50 - r * 0.56, r * 0.23), with: .color(.white))
            c.fill(dot(x, 50 - r * 0.54, r * 0.12), with: .color(.ink))
        }
        number(c, v, 50 + r * 0.36)
    }

    private static func urchin(_ c: GraphicsContext, _ v: Int) {
        for a in stride(from: 0.0, to: 360, by: 30) {
            let long = a.truncatingRemainder(dividingBy: 90) == 0
            c.fill(spike([(44, 30), (50, long ? -2 : 12), (56, 30)], turn: a), with: .color(long ? .paper : .urchin))
        }
        c.fill(dot(50, 50, 31), with: .color(.urchin)); c.stroke(dot(50, 50, 31), with: .color(.shell), lineWidth: 3)
        number(c, v, 51, .white)
    }

    private static func clam(_ c: GraphicsContext, _ v: Int) {
        func pt(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: y) }
        var top = Path(); top.move(to: pt(10, 56))
        top.addCurve(to: pt(50, 12), control1: pt(10, 24), control2: pt(28, 12))
        top.addCurve(to: pt(90, 56), control1: pt(72, 12), control2: pt(90, 24)); top.closeSubpath()
        var ribs = Path()
        for (a, b) in [(pt(30, 52), pt(25, 26)), (pt(50, 52), pt(50, 16)), (pt(70, 52), pt(75, 26))] { ribs.move(to: a); ribs.addLine(to: b) }
        var base = Path(); base.move(to: pt(8, 58))
        base.addCurve(to: pt(92, 58), control1: pt(22, 68), control2: pt(78, 68))
        base.addCurve(to: pt(50, 88), control1: pt(90, 80), control2: pt(72, 88))
        base.addCurve(to: pt(8, 58), control1: pt(28, 88), control2: pt(10, 80))
        var lip = Path(); lip.move(to: pt(8, 57))
        for (q, e) in [(pt(18, 67), pt(29, 60)), (pt(39, 69), pt(50, 61)), (pt(61, 69), pt(71, 60)), (pt(82, 67), pt(92, 57))] { lip.addQuadCurve(to: e, control: q) }
        c.fill(top, with: .color(.shell))
        c.stroke(ribs, with: .color(.ink.opacity(0.25)), style: StrokeStyle(lineWidth: 4, lineCap: .round))
        c.fill(base, with: .color(.shell))
        c.stroke(lip, with: .color(.ink), style: StrokeStyle(lineWidth: 4, lineCap: .round, lineJoin: .round))
        c.fill(dot(50, 42, 21), with: .color(.paper))
        number(c, v, 43)
    }
}
