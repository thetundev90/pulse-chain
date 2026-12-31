// The rules of Pulse Chain, the same as site/engine.js.

enum Kind: Int { case empty, puffer, clam, urchin }

struct Board {
    let w: Int, h: Int
    var kind: [Kind], val: [Int]
    let dir: [Int]              // where a puffer's spines point: 1 up, 2 right, 4 down, 8 left, added together
    let lines: [[[Int]]]        // for each cell, the lines of cells its spines travel along

    init(w: Int, h: Int, kind: [Int], val: [Int], dir: [Int]) {
        self.w = w; self.h = h; self.val = val; self.dir = dir
        self.kind = kind.map { Kind(rawValue: $0)! }
        lines = kind.indices.map { i in
            guard kind[i] == 1 || kind[i] == 3 else { return [] }
            return [(1, 0, -1), (2, 1, 0), (4, 0, 1), (8, -1, 0)].compactMap { bit, dx, dy in
                if kind[i] == 1 && dir[i] & bit == 0 { return nil }
                var line: [Int] = [], x = i % w + dx, y = i / w + dy
                while x >= 0, y >= 0, x < w, y < h { line.append(y * w + x); x += dx; y += dy }
                return line
            }
        }
    }

    var isClear: Bool { val.allSatisfy { $0 <= 0 } }
    var onlyClamsLeft: Bool { !val.indices.contains { val[$0] > 0 && kind[$0] != .clam } }

    struct Shot { let from: Int, to: Int }

    /// Every piece in `popped` has just burst. Takes 1 off each piece their spines hit.
    mutating func wave(_ popped: [Int]) -> (next: [Int], shots: [Shot], hit: Set<Int>) {
        var next: [Int] = [], shots: [Shot] = [], targets: [Int] = []
        for p in popped {
            for line in lines[p] {
                if kind[p] == .urchin {
                    targets += line.filter { val[$0] > 0 }
                    shots.append(Shot(from: p, to: line.last ?? p))
                } else {
                    let t = line.first { val[$0] > 0 }
                    if let t { targets.append(t) }
                    shots.append(Shot(from: p, to: t ?? line.last ?? p))
                }
            }
        }
        for t in targets where val[t] > 0 {
            val[t] -= 1
            if val[t] == 0 { next.append(t) }
        }
        return (next, shots, Set(targets))
    }
}

struct Stage {
    let board: Board, limit: Int, par: Int
    let path: [Int]             // the best order to burst pieces in
    let tip: String

    static let all = [
        // Level 1 of the full game
        Stage(board: Board(w: 3, h: 3, kind: [0,0,0,0,1,0,1,1,0], val: [0,0,0,0,2,0,1,2,0], dir: [0,0,0,0,12,0,11,1,0]),
              limit: 6, par: 3, path: [6, 4],
              tip: "Tap a puffer until it bursts. Its spines fly out and hit the first thing in their way."),
        // Made for the clip with the full game's level maker: the last tap can burst 13 pieces
        Stage(board: Board(w: 4, h: 5,
                           kind: [2,1,0,1, 0,1,1,1, 0,1,0,1, 0,1,1,1, 1,1,1,2],
                           val:  [1,2,0,2, 0,2,2,1, 0,2,0,2, 0,2,2,3, 1,2,2,1],
                           dir:  [0,14,0,13, 0,7,6,9, 0,1,0,12, 0,7,14,13, 1,11,3,0]),
              limit: 9, par: 6, path: [5, 14, 15],
              tip: "Now clear the reef in 9 taps. Clams can’t be tapped, only spines open them.")
    ]
}
