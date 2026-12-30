// node tools/make-levels.js > site/levels.js
// Keeps only solvable boards where tapping without thinking usually fails.
const E = require('../site/engine.js');
const plan = [];
const add = (n, ...a) => { for (let i = 0; i < n; i++) plan.push(a); };
// count, w, h, pieces, clams, urchins, max value, share of careless games that must fail (min, max), spare taps
add(1, 3, 3, 3, 0, 0, 2, 0, 1, 3); add(2, 3, 3, 4, 0, 0, 2, .2, .8, 1); add(3, 3, 3, 6, 0, 0, 3, .4, .9, 1);
add(4, 4, 4, 8, 0, 0, 3, .6, .97, 1);
add(3, 3, 4, 7, 2, 0, 3, .6, .97, 1); add(6, 4, 4, 11, 2, 0, 3, .8, 1, 2);
add(3, 4, 5, 10, 1, 1, 3, .7, 1, 2); add(8, 5, 5, 14, 3, 1, 4, .85, 1, 2); add(5, 5, 5, 17, 4, 1, 4, .9, 1, 2); add(5, 5, 6, 20, 5, 1, 4, .95, 1, 2);
const FREE = plan.length;
add(8, 5, 6, 22, 6, 2, 4, .95, 1, 2); add(7, 6, 6, 25, 7, 2, 4, .97, 1, 2); add(5, 6, 7, 28, 8, 2, 5, .97, 1, 2);
const out = plan.map(([w, h, n, c, u, m, lo, hi, slack], idx) => {
  const r = E.rng(1000 + idx);
  for (;;) {
    const b = E.randomBoard(r, w, h, n, c, u, m), s = E.solve(b, 60);
    if (!s || s.taps < 2) continue;
    const s2 = E.solve(b, 250) || s, par = Math.min(s.taps, s2.taps), limit = par + slack, q = E.careless(b, par, limit, r, 200);
    if (q.fail < lo || q.fail > hi) continue;
    process.stderr.write(`${idx + 1}:${w}x${h} par ${par} (narrow ${s.taps}) fails ${(q.fail * 100) | 0}% extra ${q.extra.toFixed(1)}\n`);
    return { w, h, k: b.kind.join(''), v: b.val.join(''), d: b.dir.map(x => x.toString(16)).join(''), par, limit };
  }
});
console.log(`// Made by tools/make-levels.js. k = kinds, v = values, d = spine directions (hex), par = best known taps, limit = taps allowed.\nconst LEVELS = [\n${out.map(l => '  ' + JSON.stringify(l)).join(',\n')}\n];\nconst FREE_LEVELS = ${FREE};`);
