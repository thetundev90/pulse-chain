// Runs the real shop server on this computer with a stand-in for Creem, and buys, collects and refunds in a browser.
// npm install && npm test (needs Playwright). A folder name after "node test/test.js" saves screenshots.
import http from 'node:http';
import path from 'node:path';
import { createHmac } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '..'), game = path.resolve(root, '../site'), out = process.argv[2];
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
const post = async (p, b) => { const r = await fetch(SHOP + p, { method: 'POST', body: JSON.stringify(b), headers: { 'content-type': 'application/json' } }); return { status: r.status, ...await r.json() }; };

// ---------- the game, switched to the web shop ----------
const site = http.createServer((q, r) => {
  const f = path.join(game, q.url === '/' ? 'index.html' : path.basename(q.url)); if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  let s = readFileSync(f, 'utf8'); if (f.endsWith('config.js')) s = s.replace(/provider: 'demo',( +)\/\/ web/, "provider: 'shop',$1// web").replace("shopUrl: ''", `shopUrl: '${SHOP}'`);
  r.writeHead(200, { 'content-type': { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' }[path.extname(f)] }); r.end(s);
}).listen(8797);

const store = mkdtempSync(path.join(tmpdir(), 'shop-')), envFile = path.join(store, 'env');
writeFileSync(envFile, `CREEM_API=http://localhost:8798\nCREEM_API_KEY=test-key\nCREEM_WEBHOOK_SECRET=${SECRET}\nCREEM_PRODUCT_MEDIUM=prod_m\nCREEM_PRODUCT_LARGE=prod_l\n`);
const opts = { cwd: root, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } };
execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', store], { ...opts, stdio: 'pipe' });
const server = spawn('npx', ['wrangler', 'dev', '--port', '8799', '--persist-to', store, '--env-file', envFile], { ...opts, detached: true });
let log = ''; server.stdout.on('data', d => log += d); server.stderr.on('data', d => log += d);
const sql = q => execFileSync('npx', ['wrangler', 'd1', 'execute', 'DB', '--local', '--persist-to', store, '--command', q], { ...opts, stdio: 'pipe' });

const b = await chromium.launch();
try {
  for (let i = 0; ; i++) { if (await fetch(SHOP + '/api/packs').then(r => r.ok, () => false)) break; if (i > 60) throw new Error('server did not start\n' + log); await wait(500); }
  const ctx = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, locale: 'en-GB' }), p = await ctx.newPage();
  const errors = []; ctx.on('page', q => q.on('pageerror', e => errors.push(e.message))); p.on('pageerror', e => errors.push(e.message));
  const shot = (q, n) => out && q.screenshot({ path: path.join(out, n + '.png'), fullPage: true });
  const ev = f => p.evaluate(f), collect = async () => { await p.reload(); await wait(700); return ev(() => S.credits); };

  await p.goto('http://localhost:8797/'); await wait(400);
  ok(!await ev(() => S.shopKey), 'a player who never opens the shop gets no key and is not looked up');
  await p.tap('#goShop'); ok(await p.locator('[data-pack]').count() === 2, 'the web game sells only the two larger packs');
  await p.tap('[data-playerid]'); const id = await p.locator('.playerId').innerText(); ok(/^[0-9A-Z]{4}-[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(id), 'player ID shown: ' + id); await wait(500); await shot(p, 'player-id'); await p.locator('#sheet button').tap();

  const [shop] = await Promise.all([ctx.waitForEvent('page'), p.tap('[data-pack=medium]')]);
  await shop.waitForSelector('.pack'); ok(await shop.inputValue('#player') === id && await shop.isChecked('[value=medium]'), 'shop opens with the player and pack filled in'); await shot(shop, 'shop');
  await shop.tap('#buy .big'); ok(!orders.length, 'cannot pay without confirming age'); await shop.check('#adult');
  await shop.tap('#buy .big'); await shop.waitForURL(/8798\/pay/); const o = orders[0];
  ok(o.product_id === 'prod_m' && o.metadata.player === id && o.metadata.credits === '600' && o.success_url === SHOP + '/?paid=1', 'payment page opened for the right product and player');
  ok(await collect() === 60, 'no credits before the payment is confirmed');

  ok((await message('checkout.completed', paid(o), 'wrong')).status === 401 && await collect() === 60, 'a forged message adds nothing');
  ok((await message('checkout.completed', paid(o, { order: { status: 'pending', transaction: 'x' } }))).status === 200 && await collect() === 60, 'an unpaid order adds nothing');
  ok((await message('checkout.completed', paid(o, { metadata: { game: 'other' } }))).status === 200 && await collect() === 60, 'an order for another game is ignored');
  ok((await message('checkout.completed', paid(o))).status === 200 && (await message('checkout.completed', paid(o))).status === 200, 'payment confirmed, twice');
  ok(await collect() === 660, 'credits added once'); ok(await collect() === 660, 'and not again at the next start');
  const thief = await post('/api/collect', { key: 'a'.repeat(64) }); ok(thief.player !== id && !thief.purchases.length, 'another key sees nothing'); ok((await post('/api/collect', { key: id })).status === 400, 'the player ID alone cannot collect');

  await shop.goto(SHOP + '/?paid=1'); ok(await shop.isVisible('#paid') && !await shop.isVisible('#buy'), 'thank-you page'); await shot(shop, 'thanks');
  const wrong = id.slice(0, -1) + (id.endsWith('0') ? '1' : '0');
  ok((await post('/api/checkout', { player: wrong, pack: 'medium', adult: true })).status === 400, 'a mistyped player ID is refused');
  ok((await post('/api/checkout', { player: id.toLowerCase().replaceAll('-', ' '), pack: 'large', adult: true })).url && orders[1].product_id === 'prod_l', 'small letters and spaces are fine');

  // withdrawal
  await message('refund.created', refunded(o, 100)); ok(await collect() === 660, 'a partial refund leaves the credits');
  await shop.goto(SHOP + '/?player=' + id); await shop.locator('summary').tap(); await shop.fill('#wEmail', 'else@example.com'); await shop.tap('#withdraw button'); await shop.waitForFunction(() => document.querySelector('#withdraw .error').textContent); ok(!await shop.isVisible('#confirm'), 'the wrong email finds nothing');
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
  ok((await post('/api/checkout', { player: id, pack: 'medium', adult: true })).status === 403, 'five purchases in 30 days is the limit');
  let slowed = false; for (let i = 0; i < 15; i++) slowed ||= (await post('/api/checkout', { player: 'x', pack: 'medium', adult: true })).status === 429; ok(slowed, 'too many tries are slowed down');
  ok(badCalls === 0, 'every call to Creem carried the key'); ok(!errors.length, 'no page errors ' + errors.join());
  for (const w of [320, 1280]) { const q = await b.newPage({ viewport: { width: w, height: 800 } }); await q.goto(SHOP); await q.waitForSelector('.pack'); ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `no sideways scroll at ${w}`); await shot(q, 'shop-' + w); await q.close(); }
} catch (e) { ok(false, e.stack + '\n' + log.slice(-1500)); }
await b.close(); process.kill(-server.pid); creem.close(); site.close(); setTimeout(() => process.exit(), 300);
