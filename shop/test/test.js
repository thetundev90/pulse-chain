// Runs the real shop server on this computer with a stand-in for Creem, and buys, collects and refunds in a browser.
// npm install && npm test (needs Playwright). A folder name after "node test/test.js" saves screenshots.
import http from 'node:http';
import path from 'node:path';
import { createHmac } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { GAMES } from '../src/games.js';
import { PRODUCTS } from '../src/products.js';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..'), out = process.argv[2];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const SHOP = 'http://localhost:8799', SECRET = 'test-secret', wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- stand-in for Creem ----------
const orders = []; let refundsWork = true, badCalls = 0, refundCalls = 0;
const creem = http.createServer(async (q, r) => {
  let body = ''; for await (const c of q) body += c;
  const send = (code, o) => { r.writeHead(code, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (q.method === 'GET') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<h1>Creem payment page</h1>'); }
  if (q.headers['x-api-key'] !== 'test-key') { badCalls++; return send(401, {}); }
  const b = JSON.parse(body);
  if (q.url === '/v1/checkouts') { const id = 'ch_' + (orders.length + 1); orders.push({ id, ...b, payment: 'tran_' + id }); return send(200, { id, checkout_url: `http://localhost:8798/pay/${id}` }); }
  if (q.url === '/v1/refunds') { refundCalls++; return refundsWork ? send(200, { id: 'ref_1', status: 'pending' }) : send(400, {}); }
  send(404, {});
}).listen(8798);
const message = (eventType, object, secret = SECRET) => { const body = JSON.stringify({ id: 'evt_1', eventType, object }); return fetch(SHOP + '/api/webhook', { method: 'POST', body, headers: { 'creem-signature': createHmac('sha256', secret).update(body).digest('hex') } }); };
const paid = (o, extra = {}) => ({ id: o.id, object: 'checkout', order: { status: 'paid', transaction: o.payment, amount: 499, amount_paid: 499 }, customer: { email: 'Buyer@Example.com' }, metadata: o.metadata, ...extra });
const refunded = (o, part = 499) => ({ id: 'ref_1', status: 'succeeded', refund_amount: part, transaction: { id: o.payment, amount_paid: 499 }, checkout: { id: o.id, metadata: o.metadata } });
const post = async (p, b) => send(p, { game: 'pulse-chain', ...b });
const send = async (p, b) => { const r = await fetch(SHOP + p, { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } }); return { status: r.status, ...await r.json() }; };

const store = mkdtempSync(path.join(tmpdir(), 'shop-'));
const vars = ['CREEM_API=http://localhost:8798', 'CREEM_API_KEY=test-key', 'CREEM_WEBHOOK_SECRET=' + SECRET];
const at = game => `http://${game}.localhost:8799`, PULSE = at('pulse-chain');
const opts = { cwd: root, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } };
execFileSync('node', ['build.js'], { ...opts, stdio: 'inherit' });
execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', store], { ...opts, stdio: 'pipe' });
const server = spawn('npx', ['wrangler', 'pages', 'dev', '--port', '8799', '--persist-to', store, ...vars.flatMap(v => ['--binding', v])], { ...opts, detached: true });
let log = ''; server.stdout.on('data', d => log += d); server.stderr.on('data', d => log += d);
const sql = q => execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', store, '--command', q], { ...opts, stdio: 'pipe' });

const b = await chromium.launch();
try {
  for (let i = 0; ; i++) { if (await fetch(SHOP + '/api/items?game=pulse-chain').then(r => r.ok, () => false)) break; if (i > 60) throw new Error('server did not start\n' + log); await wait(500); }
  const ctx = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'en-GB' }), p = await ctx.newPage();
  const errors = []; ctx.on('page', q => q.on('pageerror', e => errors.push(e.message))); p.on('pageerror', e => errors.push(e.message));
  const shot = (q, n) => out && q.screenshot({ path: path.join(out, n + '.png'), fullPage: true });
  const ev = f => p.evaluate(f), collect = async () => { await p.reload(); await wait(700); return ev(() => S.credits); };

  await p.goto(PULSE); await wait(400);
  ok(!await ev(() => S.shopKey), 'a player who never opens the shop gets no key and is not looked up');
  ok(!await p.isVisible('#banner'), 'the published web game has no ad placeholder'); await ev(() => needCredits(15, 'hint')); ok(!/ad/i.test((await p.locator('#sheet button').allInnerTexts()).join()), 'and does not offer an ad it cannot show'); await wait(500); await p.locator('#sheet .quiet').tap();
  await p.tap('#goShop'); ok(await p.locator('[data-pack]').count() === 2, 'the web game sells only the two larger packs');
  await p.tap('[data-playerid]'); const id = await p.locator('.playerId').innerText(); ok(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(id), 'player ID shown: ' + id); await wait(500); await shot(p, 'player-id'); await p.locator('#sheet button').tap();

  const [shop] = await Promise.all([ctx.waitForEvent('page'), p.tap('[data-pack=medium]')]);
  await shop.waitForSelector('.pack'); ok(await shop.inputValue('#player') === id && await shop.isChecked('[value=medium]'), 'shop opens with the player and pack filled in'); await shot(shop, 'shop');
  await shop.tap('#buy .big'); ok(!orders.length, 'cannot pay without confirming age'); await shop.check('#adult');
  await shop.tap('#buy .big'); await shop.waitForURL(/8798\/pay/); const o = orders[0];
  ok(o.product_id === PRODUCTS.test['pulse-chain/medium'] && o.metadata.player === id && o.metadata.credits === '600' && o.success_url === PULSE + '/shop/?paid=1', 'payment page opened for the right product and player');
  ok(await collect() === 60, 'no credits before the payment is confirmed');

  ok((await message('checkout.completed', paid(o), 'wrong')).status === 401 && await collect() === 60, 'a forged message adds nothing');
  ok((await message('checkout.completed', paid(o, { order: { status: 'pending', transaction: 'x' } }))).status === 200 && await collect() === 60, 'an unpaid order adds nothing');
  ok((await message('checkout.completed', paid(o, { metadata: { game: 'other' } }))).status === 200 && await collect() === 60, 'an order for another game is ignored');
  ok((await message('checkout.completed', paid(o))).status === 200 && (await message('checkout.completed', paid(o))).status === 200, 'payment confirmed, twice');
  ok(await collect() === 660, 'credits added once'); ok(await collect() === 660, 'and not again at the next start');
  const thief = await post('/api/collect', { key: 'a'.repeat(64) }); ok(thief.player !== id && !thief.purchases.length, 'another key sees nothing'); ok((await post('/api/collect', { key: id })).status === 400, 'the player ID alone cannot collect'); ok((await fetch(SHOP + '/api/collect', { method: 'OPTIONS' })).headers.get('access-control-allow-origin') === '*', 'the iPhone app may ask too');

  await shop.goto(PULSE + '/shop/?paid=1'); ok(await shop.isVisible('#paid') && !await shop.isVisible('#buy'), 'thank-you page'); await shot(shop, 'thanks');
  const wrong = id.slice(0, -1) + (id.endsWith('0') ? '1' : '0');
  ok((await post('/api/checkout', { player: wrong, item: 'medium', adult: true })).status === 400, 'a mistyped player ID is refused');
  ok((await post('/api/checkout', { player: id.toLowerCase().replaceAll('-', ' '), item: 'large', adult: true })).url && orders[1].product_id === PRODUCTS.test['pulse-chain/large'], 'small letters and spaces are fine');

  // withdrawal
  await message('refund.created', refunded(o, 100)); ok(await collect() === 660, 'a partial refund leaves the credits');
  await shop.goto(PULSE + '/shop/?player=' + id); await shop.locator('summary').tap(); await shop.fill('#wEmail', 'else@example.com'); await shop.tap('#withdraw button'); await shop.waitForFunction(() => document.querySelector('#withdraw .error').textContent); ok(!await shop.isVisible('#confirm'), 'the wrong email finds nothing');
  await shop.fill('#wEmail', 'buyer@example.com'); await shop.tap('#withdraw button'); await shop.waitForSelector('#confirm:not([hidden])'); await shot(shop, 'withdraw');
  refundsWork = false; await shop.tap('#confirm button'); await shop.waitForFunction(() => document.querySelector('#confirm .error').textContent); ok(true, 'a refund that fails is reported');
  refundsWork = true; await shop.tap('#confirm button'); await shop.waitForSelector('#withdrawn:not([hidden])'); await shot(shop, 'withdrawn');
  const before = refundCalls; await post('/api/withdraw', { player: id, email: 'buyer@example.com', confirm: [o.id] }); ok(refundCalls === before, 'the same purchase cannot be refunded twice');
  await ev(() => { S.credits = 100; save(); }); await message('refund.created', refunded(o)); ok(await collect() === -500, 'refund after spending: the balance goes below zero'); await p.tap('#wallet'); await shot(p, 'below-zero');
  ok(await collect() === -500, 'and is taken only once'); ok(await ev(() => pay(5)) === false, 'nothing can be bought below zero');
  ok((await message('refund.created', refunded({ id: 'x', payment: 'tran_unknown', metadata: o.metadata }))).status === 500, 'a refund that arrives before its payment is asked for again');

  // limits
  for (let i = 1; i <= 5; i++) await message('checkout.completed', paid({ id: 'many' + i, payment: 'many' + i, metadata: o.metadata }));
  await message('dispute.created', { id: 'd', transaction: { id: 'many1' }, checkout: { metadata: o.metadata } });
  sql("UPDATE purchases SET paid_at = paid_at - 15 * 86400000 WHERE id = 'many2'");
  await wait(61e3 - Date.now() % 60e3);      // the speed limit counts per minute
  ok((await post('/api/withdraw', { player: id, email: 'buyer@example.com' })).purchases.length === 3, 'disputed and older than 14 days cannot be withdrawn');
  await message('checkout.completed', paid({ id: 'many6', payment: 'many6', metadata: o.metadata }));
  ok((await post('/api/checkout', { player: id, item: 'medium', adult: true })).status === 403, 'five purchases in 30 days is the limit');
  let slowed = false; for (let i = 0; i < 15; i++) slowed ||= (await post('/api/checkout', { player: 'x', item: 'medium', adult: true })).status === 429; ok(slowed, 'too many tries are slowed down');

  // the other games
  for (const [g, { name, items, help }] of Object.entries(GAMES)) for (const i of items) ok(!!PRODUCTS.test[`${g}/${i.id}`], `${name}: ${i.name} has a product in Creem`);
  await p.goto(SHOP); ok(await p.locator('.games a').count() === 5, 'the plain address lists the five games'); await shot(p, 'games');
  ok((await fetch(SHOP + '/play/', { redirect: 'manual' })).headers.get('location') === 'https://pulse-chain.games.codeinterview.dev/', 'the first address of Pulse Chain leads to the new one');
  await wait(61e3 - Date.now() % 60e3);
  ok((await send('/api/checkout', { game: 'maze-mind', player: id, item: 'plus', adult: true })).status === 400, 'a player ID of one game is refused in another');
  for (const [g, { name, items, help }] of Object.entries(GAMES).filter(([, x]) => x.help)) {
    await wait(61e3 - Date.now() % 60e3);
    const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'en-GB' }), q = await c.newPage(), bad = [];
    c.on('page', w => w.on('pageerror', e => bad.push(e.message))); q.on('pageerror', e => bad.push(e.message)); q.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
    const state = () => q.evaluate(() => ({ n: Shop.state.n, plus: !!Shop.state.plus, key: !!Shop.state.key, player: Shop.state.player })), again = async () => { await q.reload(); await wait(900); return state(); };
    await q.goto(at(g)); await wait(900); await shot(q, g);
    const s0 = await state(); ok(s0.n === 3 && !s0.key, `${name}: starts, with 3 free ${help.many}, and no key before the shop is opened`);
    ok(!await q.isVisible('#adInfo') && !/iphone|app store/i.test(await q.innerText('body')), `${name}: nothing about ads or the iPhone app`);
    await q.tap('#shopBtn'); await q.waitForFunction(() => document.querySelector('.who').textContent); await shot(q, g + '-shop'); ok(await q.locator('[data-buy]').count() === items.length, `${name}: the shop lists ${items.length} items`);
    const n0 = orders.length, buy = async i => {
      const [w] = await Promise.all([c.waitForEvent('page'), q.tap(`[data-buy=${i.id}]`)]);
      await w.waitForSelector('.pack'); if (i.plus) await shot(w, g + '-page'); await w.check('#adult'); await w.tap('#buy .big'); await w.waitForURL(/8798\/pay/); await w.close();
      const o = orders.at(-1); ok(o.product_id === PRODUCTS.test[`${g}/${i.id}`] && o.metadata.game === g && o.success_url === at(g) + '/shop/?paid=1', `${name}: ${i.name} opens the right payment`);
      await message('checkout.completed', paid(o)); return o;
    };
    const stamps = () => q.evaluate(() => JSON.parse(localStorage['rule-runner-1']).coins);
    const bought = {}; for (const i of items) { bought[i.id] = await buy(i); await wait(200); }
    const s1 = await again(); ok(s1.n === 23 && s1.plus, `${name}: 20 ${help.many} and Plus arrive`); ok((await again()).n === 23, `${name}: only once`);
    if (bought.stamps) ok(await stamps() === 1500, `${name}: gold stamps arrive`);
    ok((await send('/api/checkout', { game: g, player: s1.player, item: 'plus', adult: true })).status === 409, `${name}: Plus cannot be bought twice`);
    await q.tap('#shopBtn'); ok(await q.isDisabled('[data-buy=plus]'), `${name}: Plus is shown as yours`); await q.tap('[data-close]');
    // help is offered: free with Plus, then counted, then sold
    const offer = () => q.evaluate(() => { const d = document.createElement('div'); Shop.offer(d, 'Go on', () => { window.went = true; }); const t = d.innerText || d.textContent; if (!/more/.test(t)) d.querySelector('button').click(); return t; });
    ok(/free with Plus/.test(await offer()), `${name}: help is free with Plus`);
    const found = (await send('/api/withdraw', { game: g, player: s1.player, email: 'buyer@example.com' })).purchases; ok(found.length === items.length && found.some(x => x.name === items[0].name), `${name}: every purchase can be withdrawn, by name`);
    for (const o of Object.values(bought)) await message('refund.created', refunded(o));
    const s2 = await again(); ok(s2.n === 3 && !s2.plus, `${name}: refunds take everything back`); if (bought.stamps) ok(await stamps() === 0, `${name}: gold stamps too`);
    ok(/3 left/.test(await offer()) && (await state()).n === 2, `${name}: help is counted without Plus`); await q.evaluate(() => { Shop.state.n = -4; }); ok(/Get more/.test(await offer()), `${name}: and sold when it runs out`);
    ok(!bad.length, `${name}: no errors ${bad.join()}`); await c.close();
  }
  ok(badCalls === 0, 'every call to Creem carried the key'); ok(!errors.length, 'no page errors ' + errors.join());
  for (const w of [320, 1280]) { const q = await b.newPage({ viewport: { width: w, height: 800 } }); await q.goto(at('rule-runner') + '/shop'); await q.waitForSelector('.pack'); ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no sideways scroll at ${w}`); await shot(q, 'shop-' + w); await q.close(); }
} catch (e) { ok(false, e.stack + '\n' + log.slice(-1500)); }
await b.close(); process.kill(-server.pid); creem.close(); setTimeout(() => process.exit(), 300);
