import SwiftUI

/// Everything that moves on the board. Drawn by PoolView.
struct Effects {
    struct Dot { let at: CGPoint, v: CGVector, r: CGFloat, color: Color, start: Double, life: Double }
    struct Flight { let from: Int, to: Int, start: Double, life: Double }
    var dots: [Dot] = [], flights: [Flight] = []
    var bumped: [Int: Double] = [:], shaken: [Int: Double] = [:]
    var appeared = 0.0, jolt = (start: 0.0, size: 0.0)
}

@MainActor final class Game: ObservableObject {
    enum Phase { case playing, chaining, failed, cleared, finished }

    @Published private(set) var stage = 0
    @Published private(set) var board = Stage.all[0].board
    @Published private(set) var left = Stage.all[0].limit
    @Published private(set) var phase = Phase.playing
    @Published private(set) var chain = 0
    @Published private(set) var longest = 0
    @Published private(set) var marked: Int?
    @Published private(set) var tip = Stage.all[0].tip
    var fx = Effects()
    let calm = UIAccessibility.isReduceMotionEnabled

    private var step = 0, guided = true, round = 0
    private var now: Double { Date().timeIntervalSinceReferenceDate }

    var used: Int { Stage.all[stage].limit - left }
    var par: Int { Stage.all[stage].par }
    var stars: Int { used <= par ? 3 : used == par + 1 ? 2 : 1 }

    init() { fx.appeared = now }

    func start(_ n: Int, guided: Bool) {
        let s = Stage.all[n]
        round += 1
        stage = n; board = s.board; left = s.limit; tip = s.tip
        step = 0; chain = 0; longest = 0
        self.guided = guided; marked = guided ? s.path[0] : nil
        fx = Effects(); fx.appeared = now
        phase = .playing
    }

    func tap(_ i: Int) {
        guard phase == .playing, board.val[i] > 0 else { return }
        if board.kind[i] == .clam {
            fx.shaken[i] = now; Sound.no()
            tip = "Clams can’t be tapped. Hit them with spines."
            return
        }
        let path = Stage.all[stage].path
        if guided, step < path.count, i != path[step] { guided = false; marked = nil }
        left -= 1; board.val[i] -= 1
        if board.val[i] > 0 {
            fx.bumped[i] = now; Sound.tap(); judge()
        } else {
            step += 1; marked = nil; phase = .chaining
            let r = round
            Task { await burst(i, round: r) }
        }
    }

    private func burst(_ first: Int, round r: Int) async {
        var wave = [first], n = 0
        while !wave.isEmpty {
            let time = now, last = board.isClear
            for p in wave { pop(p, depth: n, at: time) }
            Sound.pop(n, big: last)
            n += wave.count; chain = n
            let result = board.wave(wave), life = calm ? 0.06 : 0.14
            if !calm {
                fx.flights = fx.flights.filter { time < $0.start + $0.life }
                    + result.shots.filter { $0.from != $0.to }.map { .init(from: $0.from, to: $0.to, start: time, life: life) }
                fx.jolt = (time, min(9, Double(n) * 0.8))
            }
            try? await Task.sleep(nanoseconds: UInt64(life * 1e9))
            guard r == round else { return }
            for t in result.hit where board.val[t] > 0 { fx.bumped[t] = now }
            wave = result.next
        }
        longest = max(longest, n)
        try? await Task.sleep(nanoseconds: board.isClear ? 650_000_000 : 60_000_000)
        guard r == round else { return }
        chain = 0; phase = .playing
        judge()
    }

    private func pop(_ i: Int, depth: Int, at time: Double) {
        guard !calm else { return }
        let color: Color = switch board.kind[i] {
            case .clam: .shell
            case .urchin: .urchin
            default: Color.puffer(1 + depth % 5)
        }
        let at = CGPoint(x: Double(i % board.w) + 0.5, y: Double(i / board.w) + 0.5)
        fx.dots = fx.dots.filter { time < $0.start + $0.life } + (0..<16).map { k in
            let a = Double(k) * 0.3927 + .random(in: 0...0.3), s = Double.random(in: 0.7...2.4)
            return .init(at: at, v: CGVector(dx: cos(a) * s, dy: sin(a) * s), r: .random(in: 0.04...0.11),
                         color: k % 4 == 0 ? .foam : color, start: time, life: .random(in: 0.4...0.75))
        }
    }

    private func judge() {
        if board.isClear {
            Sound.win()
            if stage + 1 < Stage.all.count {
                phase = .cleared
                let r = round
                Task {
                    try? await Task.sleep(nanoseconds: 900_000_000)
                    if r == round { start(stage + 1, guided: false) }
                }
            } else { phase = .finished }
        } else if left == 0 || board.onlyClamsLeft {
            phase = .failed; Sound.lose()
        } else {
            let path = Stage.all[stage].path
            marked = guided && step < path.count ? path[step] : nil
        }
    }
}
