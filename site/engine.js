// Pulse Chain rules and solver. Used by the game and by tools/make-levels.js.
//
// A board is {w, h, kind[], val[], dir[]}.
//   kind  0 empty, 1 puffer (tap it), 2 clam (cannot be tapped, only spines open it), 3 urchin (its spines hit its whole row and column)
//   val   taps or hits left before it bursts
//   dir   where a puffer's spines point: 1 up, 2 right, 4 down, 8 left, added together
// When a puffer bursts, each spine flies until it hits the first piece in its way and takes 1 off that piece.
(function (root) {
  const STEPS = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]];

  // For each cell: the lines of cells its spines travel along.
  function linesOf(b) {
    return b.kind.map((k, i) => {
      if (k !== 1 && k !== 3) return [];
      const out = [];
      for (const [bit, dx, dy] of STEPS) {
        if (k === 1 && !(b.dir[i] & bit)) continue;
        const line = [];
        for (let x = i % b.w + dx, y = ((i / b.w) | 0) + dy; x >= 0 && y >= 0 && x < b.w && y < b.h; x += dx, y += dy) line.push(y * b.w + x);
        out.push(line);
      }
      return out;
    });
  }

  // Every piece in `popped` has just burst (value 0). Returns {next, shots}: who bursts next, and each spine's flight.
  function wave(kind, val, lines, popped) {
    const next = [], shots = [], alive = i => val[i] > 0;
    const targets = [];
    for (const p of popped) for (const line of lines[p]) {
      if (kind[p] === 3) { for (const t of line) if (alive(t)) targets.push(t); shots.push([p, line[line.length - 1] ?? p, true]); }
      else { const t = line.find(alive); if (t !== undefined) targets.push(t); shots.push([p, t ?? line[line.length - 1] ?? p, t !== undefined]); }
    }
    for (const t of targets) if (val[t] > 0 && --val[t] === 0) next.push(t);
    return { next, shots };
  }

  function burst(kind, val, lines, i) {
    val[i] = 0;
    let g = [i]; const all = [];
    while (g.length) { all.push(...g); g = wave(kind, val, lines, g).next; }
    return all;
  }

  // Rough count of the taps still needed, if no spine is wasted.
  function guess(kind, val, lines) {
    let s = 0;
    for (let i = 0; i < val.length; i++) if (val[i] > 0) {
      s += val[i];
      for (const line of lines[i]) {
        if (kind[i] === 3) { for (const t of line) if (val[t] > 0) s -= 0.8; }
        else for (const t of line) if (val[t] > 0) { s -= 0.8; break; }
      }
    }
    return s;
  }

  // Beam search by number of taps. Returns {taps, path} or null when no way to clear was found.
  function solve(b, width = 150, max = 80) {
    const { kind } = b, lines = linesOf(b), layers = [], seen = new Map(), n = kind.length;
    const put = (c, v, from, move) => {
      const key = String.fromCharCode(...v);
      if (seen.has(key) && seen.get(key) <= c) return;
      seen.set(key, c);
      (layers[c] ||= new Map()).set(key, { v, from, move, f: guess(kind, v, lines) });
    };
    put(0, b.val.slice(), null, -1);
    for (let c = 0; c <= max && c < layers.length; c++) {
      if (!layers[c]) continue;
      let nodes = [...layers[c].values()];
      const done = nodes.find(q => q.v.every(x => x <= 0));
      if (done) {
        const path = [];
        for (let q = done; q.from; q = q.from) path.unshift(q.move);
        return { taps: c, path };
      }
      if (nodes.length > width) nodes = nodes.sort((p, q) => p.f - q.f).slice(0, width);
      for (const q of nodes) for (let i = 0; i < n; i++) {
        if (q.v[i] <= 0 || kind[i] === 2) continue;
        const v = q.v.slice(); burst(kind, v, lines, i);
        put(c + q.v[i], v, q, i);
      }
      layers[c] = null;
    }
    return null;
  }

  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function randomDir(r) {
    const n = r() < 0.3 ? 1 : r() < 0.6 ? 2 : 3; let d = 0, c = 0;
    while (c < n) { const bit = 1 << ((r() * 4) | 0); if (!(d & bit)) { d |= bit; c++; } }
    return d;
  }

  function randomBoard(r, w, h, n, clams, urchins, maxV) {
    const N = w * h, kind = Array(N).fill(0), val = Array(N).fill(0), dir = Array(N).fill(0);
    const cells = [...Array(N).keys()].map(c => [r(), c]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
    cells.forEach((c, j) => {
      kind[c] = j < clams ? 2 : j < clams + urchins ? 3 : 1;
      val[c] = kind[c] === 2 ? 1 + ((r() * 3) | 0) : 1 + ((r() * maxV) | 0);
      if (kind[c] === 1) dir[c] = randomDir(r);
    });
    return { w, h, kind, val, dir };
  }

  // How a player who taps pieces in random order does: {fail: share over the limit, extra: average taps over par}
  function careless(b, par, limit, r, runs = 100) {
    const lines = linesOf(b); let fail = 0, extra = 0, k = 0;
    for (let g = 0; g < runs; g++) {
      const v = b.val.slice(); let t = 0;
      for (;;) {
        const c = []; for (let i = 0; i < v.length; i++) if (v[i] > 0 && b.kind[i] !== 2) c.push(i);
        if (!c.length) break;
        const i = c[(r() * c.length) | 0]; t += v[i]; burst(b.kind, v, lines, i);
      }
      if (v.some(x => x > 0)) fail++; else { k++; extra += t - par; if (t > limit) fail++; }
    }
    return { fail: fail / runs, extra: k ? extra / k : 99 };
  }

  // The same date gives the same board on every device.
  function daily(key) {
    let seed = 7; for (const ch of key) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
    const r = rng(seed);
    for (;;) {
      const b = randomBoard(r, 5, 5, 15, 3, 1, 4), s = solve(b, 60);
      if (s && s.taps >= 8 && careless(b, s.taps, s.taps + 2, r).fail > 0.7) return { ...b, par: s.taps };
    }
  }

  const api = { linesOf, wave, burst, solve, rng, randomDir, randomBoard, careless, daily };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(globalThis);
