// Plays the game in a phone-sized browser. node tools/test.js <folder for screenshots>
const { chromium, devices } = require('playwright'), path = require('path'), out = process.argv[2];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined }), p = await ctx.newPage();
  p.on('pageerror', e => ok(false, 'page error ' + e.message));
  p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && ok(false, m.text()));
  p.setDefaultTimeout(4000); const shot = n => p.screenshot({ path: path.join(out, n + '.png') });
  const url = 'file://' + path.resolve(__dirname, '../site/index.html');
  const ev = (f, a) => p.evaluate(f, a), cell = i => p.locator('.cell').nth(i), btn = t => { const l = p.locator('#sheet button', { hasText: t }), tap = l.tap.bind(l); l.tap = async () => { await l.waitFor(); await p.waitForTimeout(420); await tap(); }; return l; };
  await p.goto(url); await p.waitForTimeout(500); await shot('home');
  ok(await p.isVisible('#banner'), 'banner on home');
  const solveLevel = async () => { for (let n = 0; n < 90; n++) { const m = await ev(() => G.over ? -1 : Engine.solve(G.b, 150).path[0]); if (m < 0) break; await cell(m).tap(); await p.waitForFunction(() => !G.busy); } await p.waitForSelector('#sheet[open]'); };
  await p.tap('#goPlay'); ok(!await p.isVisible('#banner'), 'no banner beside the board');
  await shot('level1');
  for (let l = 1; l <= 3; l++) { await solveLevel(); ok(await p.locator('#sheet .got').count() === 3, `level ${l} solved with 3 stars by real taps`); if (l === 1) await shot('win'); await btn('Next level').tap(); }
  ok(await p.isVisible('#adDialog'), 'full-screen ad after 3 rounds'); await shot('ad');
  ok(await p.isDisabled('#adClose'), 'ad close waits'); await p.waitForTimeout(3300); await p.tap('#adClose');
  ok(await ev(() => G.idx) === 3, 'next level opens after ad'); ok(await ev(() => S.credits) === 90, 'credits earned');
  // every level can be cleared within its limit
  ok(await ev(() => LEVELS.every(L => { const n = s => [...s].map(x => parseInt(x, 16)), s = Engine.solve({ w: L.w, h: L.h, kind: n(L.k), val: n(L.v), dir: n(L.d) }, 150); return s && s.taps <= L.limit; })), 'all 60 levels solvable within limit');
  // a mid-size level: hint, undo, bomb
  await ev(() => { S.credits = 45; startLevel(24); }); await p.waitForTimeout(100); await shot('level25');
  await p.tap('[data-tool=hint]'); ok(await p.locator('.mark').count() === 1 && await ev(() => S.credits) === 30, 'hint costs 15'); await shot('hint');
  await p.tap('[data-tool=hint]'); ok(await ev(() => S.credits) === 30, 'same hint is not charged twice');
  const before = await ev(() => G.b.val.join()); await p.locator('.cell.mark').tap(); await p.waitForFunction(() => !G.busy);
  await p.tap('[data-tool=undo]'); ok(await ev(() => G.b.val.join()) === before && await ev(() => S.credits) === 25, 'undo restores the board');
  await p.tap('[data-tool=bomb]'); await cell(await ev(() => G.b.kind.indexOf(2))).tap(); await p.waitForFunction(() => !G.busy); ok(await ev(() => S.credits) === 0, 'bomb opens a clam');
  await p.tap('[data-tool=hint]');
  if (await p.isVisible('#sheet')) { await btn('Watch an ad').tap(); await p.waitForTimeout(5300); await p.tap('#adClose'); await p.waitForTimeout(200); ok(await p.locator('.mark').count() === 1 && await ev(() => S.freeHints) === 0, 'watched ad gives a free hint'); } else ok(false, 'offer for ad hint');
  // running out of taps, broke
  await ev(() => { startLevel(5); G.left = 1; layout(); }); await cell(await ev(() => G.b.val.findIndex((v, i) => v > 1 && G.b.kind[i] === 1))).tap(); await p.waitForTimeout(100);
  ok(await btn('3 more taps').isVisible(), 'out of taps sheet, and the last tap does not press its buttons'); await shot('fail'); await btn('3 more taps').tap(); await btn('Not now').tap(); await p.waitForTimeout(50); ok(await btn('Try again').isVisible(), 'declining returns to the choice');
  await btn('3 more taps').tap(); await btn('Get credits').tap(); await shot('shop');
  await p.locator('[data-pack=starter]').tap(); await shot('pay'); await p.tap('#payNo'); ok(await ev(() => S.credits) === 0, 'cancelled purchase adds nothing');
  await p.locator('[data-pack=starter]').tap(); await p.tap('#payYes'); ok(await ev(() => S.credits === 300 && S.noAds), 'starter pack adds credits and removes full-screen ads');
  await p.tap('#back'); await btn('3 more taps').tap(); ok(await ev(() => G.left === 3 && !G.over), 'three more taps after buying');
  await ev(() => { S.credits = 1000; buy('look'); }); await p.tap('[data-tool=look]'); await cell(await ev(() => G.b.kind.indexOf(1))).tap(); ok(await p.locator('.mark').count() > 0 && await ev(() => G.left) === 3, 'chain sight previews without using a tap');
  await p.tap('#wallet'); await p.locator('[data-buy=expert]').tap(); await p.locator('[data-skin=sunset]').tap(); await shot('shop-sunset'); await p.tap('#back'); await p.tap('#back'); await p.tap('#goLevels'); await shot('levels'); await p.tap('#back');
  // daily
  await p.tap('#goDaily'); ok(await p.locator('#tools button').count() === 0, 'no boosters on the daily board'); await shot('daily'); await solveLevel(); ok(await p.locator('#sheet').innerText().then(t => /earned 25/.test(t)), 'daily reward'); await btn('Home').tap(); ok(!await p.isVisible('#adDialog'), 'no full-screen ad after starter pack');
  // rush
  await p.tap('#goRush'); for (let n = 0; n < 40; n++) { const i = await ev(() => { let m = -9, q = 0; G.b.val.forEach((v, i) => { if (v > 0) { const s = Engine.burst(G.b.kind, G.b.val.slice(), G.lines, i).length - .7 * v; if (s > m) { m = s; q = i; } } }); return q; }); await cell(i).tap(); if (n === 18) await shot('rush'); }
  ok(await ev(() => G.score) > 0, 'rush scores'); await p.tap('#wallet'); const t0 = await ev(() => G.t); await p.waitForTimeout(400); ok(await ev(() => G.t) === t0, 'rush pauses in the shop'); await p.tap('#back');
  await ev(() => { G.t = 300; }); await p.waitForSelector('#sheet[open]', { timeout: 25000 }); await shot('rushover'); await btn('Continue for 30').tap(); ok(await ev(() => G.b.val.filter(v => v > 0).length) < 25, 'second chance clears half');
  await ev(() => { G.t = 300; }); await p.waitForSelector('#sheet[open]', { timeout: 25000 }); ok(await btn('Play again').isVisible(), 'only one second chance');
  await p.reload(); await p.waitForTimeout(300); ok(await ev(() => cleared() === 3 && S.skin === 'sunset' && S.look), 'progress kept after reload');
  // layouts
  for (const [w, h, n] of [[320, 568, 'small'], [360, 640, 'android'], [1280, 800, 'desktop']]) { const q = await b.newPage({ viewport: { width: w, height: h } }); await q.goto(url); await q.waitForTimeout(300); await q.screenshot({ path: path.join(out, n + '-home.png') }); await q.evaluate(() => { S.expert = true; startLevel(59); }); await q.waitForTimeout(100); await q.screenshot({ path: path.join(out, n + '-game.png') }); ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), n + ' has no sideways scroll'); await q.close(); }
  await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
