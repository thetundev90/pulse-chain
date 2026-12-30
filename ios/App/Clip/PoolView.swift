import SwiftUI

/// The board. One canvas draws everything; clear cells on top take the taps and speak to VoiceOver.
struct PoolView: View {
    @ObservedObject var game: Game

    var body: some View {
        GeometryReader { g in
            let b = game.board
            let cell = min((g.size.width - 20) / CGFloat(b.w), (g.size.height - 20) / CGFloat(b.h), 112)
            let corner = CGPoint(x: (g.size.width - cell * CGFloat(b.w)) / 2, y: (g.size.height - cell * CGFloat(b.h)) / 2)
            ZStack(alignment: .topLeading) {
                TimelineView(.animation) { time in
                    Canvas { c, size in draw(c, size, cell, corner, time.date.timeIntervalSinceReferenceDate) }
                }
                .accessibilityHidden(true)
                ForEach(0..<b.val.count, id: \.self) { i in
                    if b.val[i] > 0 {
                        CellTap(name: name(i), id: i) { game.tap(i) }
                            .frame(width: cell, height: cell)
                            .offset(x: corner.x + cell * CGFloat(i % b.w), y: corner.y + cell * CGFloat(i / b.w))
                    }
                }
            }
        }
        .background(Color.pool)
        .clipShape(RoundedRectangle(cornerRadius: 32, style: .continuous))
    }

    private func name(_ i: Int) -> String {
        let b = game.board
        switch b.kind[i] {
        case .clam: return "Clam \(b.val[i]), row \(i / b.w + 1), column \(i % b.w + 1)"
        case .urchin: return "Urchin \(b.val[i]), row \(i / b.w + 1), column \(i % b.w + 1)"
        default:
            let ways = zip([1, 2, 4, 8], ["up", "right", "down", "left"]).filter { b.dir[i] & $0.0 != 0 }.map(\.1).joined(separator: " ")
            return "Puffer \(b.val[i]), spines \(ways), row \(i / b.w + 1), column \(i % b.w + 1)"
        }
    }

    private func draw(_ base: GraphicsContext, _ size: CGSize, _ cell: CGFloat, _ corner: CGPoint, _ now: Double) {
        let b = game.board, fx = game.fx, calm = game.calm
        var c = base
        func mid(_ i: Int) -> CGPoint {
            CGPoint(x: corner.x + cell * (CGFloat(i % b.w) + 0.5), y: corner.y + cell * (CGFloat(i / b.w) + 0.5))
        }

        // Light from the surface and slow bubbles
        if !calm {
            for k in 0..<9 {
                let f = Double(k), rise = (now * (0.03 + f * 0.004) + f * 0.37).truncatingRemainder(dividingBy: 1)
                let x = size.width * (0.08 + 0.105 * f) + sin(now * 0.7 + f) * 8, r = 3 + CGFloat(k % 4) * 2.5
                c.stroke(Path(ellipseIn: CGRect(x: x - r, y: size.height * (1.05 - 1.1 * rise) - r, width: r * 2, height: r * 2)),
                         with: .color(.foam.opacity(0.22)), lineWidth: 2)
            }
            let t = now - fx.jolt.start
            if t < 0.25 { c.translateBy(x: sin(t * 90) * fx.jolt.size * (1 - t * 4), y: cos(t * 75) * fx.jolt.size * (1 - t * 4)) }
        }

        for i in b.val.indices {
            let m = mid(i)
            guard b.val[i] > 0 else {
                let r = cell * 0.06
                c.fill(Path(ellipseIn: CGRect(x: m.x - r, y: m.y - r, width: r * 2, height: r * 2)), with: .color(.deep))
                continue
            }
            var x = m.x, y = m.y, scale = 1.0
            if !calm {
                let age = now - fx.appeared - Double(i) * 0.025
                if age < 0.35 { scale = age <= 0 ? 0 : spring(age / 0.35) }
                y += sin(now * 2.1 + Double(i) * 1.7) * cell * 0.018
                if let t = fx.bumped[i].map({ (now - $0) / 0.2 }), t < 1 { scale *= t < 0.35 ? 0.8 + t : 1.15 - (t - 0.35) * 0.23 }
                if let t = fx.shaken[i].map({ now - $0 }), t < 0.3 { x += sin(t * 60) * 6 * (1 - t / 0.3) }
                if game.phase == .playing && b.val[i] == 1 && b.kind[i] == .puffer { scale *= 1 + 0.025 * sin(now * 6 + Double(i)) }
            }
            if game.marked == i {
                let pulse = calm ? 0 : sin(now * 5) * 0.03, r = cell * (0.5 + pulse)
                let ring = Path(ellipseIn: CGRect(x: m.x - r, y: m.y - r, width: r * 2, height: r * 2))
                c.fill(ring, with: .color(.white.opacity(0.3))); c.stroke(ring, with: .color(.paper), lineWidth: 3)
            }
            guard scale > 0.01 else { continue }
            var f = c
            f.translateBy(x: x, y: y)
            f.scaleBy(x: cell / 108 * scale, y: cell / 108 * scale)
            f.translateBy(x: -50, y: -50)
            Fish.draw(f, b.kind[i], b.val[i], b.dir[i])
        }

        for s in fx.flights {
            let k = (now - s.start) / s.life
            guard k >= 0, k < 1 else { continue }
            let a = mid(s.from), z = mid(s.to), u = cell / 100
            var f = c
            f.translateBy(x: a.x + (z.x - a.x) * k, y: a.y + (z.y - a.y) * k)
            f.rotate(by: .radians(atan2(z.y - a.y, z.x - a.x)))
            var p = Path()
            p.addLines([CGPoint(x: 26 * u, y: 0), CGPoint(x: -14 * u, y: 10 * u), CGPoint(x: -14 * u, y: -10 * u)]); p.closeSubpath()
            f.fill(p, with: .color(.paper))
        }
        for d in fx.dots {
            let t = now - d.start, k = t / d.life
            guard k >= 0, k < 1 else { continue }
            let r = d.r * cell * (1 - k * 0.6)
            let x = corner.x + (d.at.x + d.v.dx * t) * cell, y = corner.y + (d.at.y + d.v.dy * t + 1.6 * t * t) * cell
            c.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), with: .color(d.color.opacity(1 - k)))
        }
    }

    private func spring(_ t: Double) -> Double { 1 + 2.7 * pow(t - 1, 3) + 1.7 * pow(t - 1, 2) }
}

/// Reacts when the finger lands, not when it lifts, so fast tapping feels instant.
private struct CellTap: View {
    let name: String, id: Int, act: () -> Void
    @GestureState private var down = false

    var body: some View {
        Color.clear.contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).updating($down) { _, s, _ in s = true })
            .onChange(of: down) { if $0 { act() } }
            .accessibilityElement()
            .accessibilityLabel(name)
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { act() }
            .accessibilityIdentifier("cell-\(id)")
    }
}
