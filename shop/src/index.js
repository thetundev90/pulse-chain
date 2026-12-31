// One server for the web shops of all the games. It answers /api/, keeps the list of purchases, and picks the right game for the web address:
// rule-runner.games.codeinterview.dev/ is the game and .../shop/ its shop. Any other address shows the list of games.
import { game, item } from './games.js';
import { isTest } from './products.js';
import { playerFromKey, readPlayer, sha256 } from './player.js';
import { createCheckout, readEvent, refund } from './creem.js';

const DAY = 86400e3, WITHDRAW_DAYS = 14, MAX_PER_30_DAYS = 5;     // the limit protects children and stolen cards
const OPEN = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' };
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const fail = (error, status = 400) => json({ error }, status);

export default {
  async fetch(request, env) {
    const url = new URL(request.url), { origin, hostname } = url, here = game(hostname.split('.')[0]) ? hostname.split('.')[0] : null;
    const pathname = url.pathname.replace(/^\/shop(?=\/api\/)/, ''), route = `${request.method} ${pathname}`;     // Pulse Chain asks at /shop/api/
    try {
      if (!pathname.startsWith('/api/')) return await page(request, env, url, here);
      if (route === 'OPTIONS /api/collect') return new Response(null, { status: 204, headers: OPEN });
      if (route === 'GET /api/items') { const g = game(url.searchParams.get('game')); return g ? json({ items: g.items, support: env.SUPPORT_EMAIL, test: isTest(env) }) : fail('Not found', 404); }
      if (route === 'POST /api/webhook') return await webhook(request, env);
      if (request.method !== 'POST') return fail('Not found', 404);
      const body = await request.json().catch(() => ({}));
      if (route === 'POST /api/collect') return await collect(body, env);
      if (await tooFast(request, env)) return fail('Too many tries. Wait a minute, then try again.', 429);
      if (route === 'POST /api/checkout') return await checkout(body, env, origin, here);
      if (route === 'POST /api/withdraw') return await withdraw(body, env);
      return fail('Not found', 404);
    } catch (e) {
      console.error(route, e.message);
      return fail('Something went wrong on our side. Try again in a few minutes.', 500);
    }
  }
};

// The pages themselves are plain files, one folder for each game. Everything else in those folders is served without this server.
function page(request, env, url, here) {
  if (url.pathname === '/shop') return Response.redirect(`${url.origin}/shop/${url.search}`, 302);
  const file = !here ? '/' : url.pathname === '/shop/' ? `/${here}/shop` : `/${here}/`;
  return env.ASSETS.fetch(new Request(new URL(file, url), { headers: request.headers }));
}

// 10 requests a minute for each internet address, which is kept only in scrambled form.
async function tooFast(request, env) {
  const now = Date.now(), who = hex(await sha256(`${request.headers.get('cf-connecting-ip')}:${Math.floor(now / 60e3)}`));
  const { n } = await env.DB.prepare('INSERT INTO tries (who, n, at) VALUES (?, 1, ?) ON CONFLICT DO UPDATE SET n = n + 1 RETURNING n').bind(who, now).first();
  if (n === 1) await env.DB.prepare('DELETE FROM tries WHERE at < ?').bind(now - 3600e3).run();
  return n > 10;
}

async function checkout({ game: gameId, player, item: itemId, adult }, env, origin, here) {
  const g = game(gameId), i = item(gameId, itemId), id = g && readPlayer(gameId, player);
  if (!g || !i) return fail('Choose what to buy.');
  if (!id) return fail(`That is not a ${g.name} player ID. Check it in the game, under Shop.`);
  if (adult !== true) return fail('An adult has to make this purchase.');
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM purchases WHERE player = ? AND paid_at > ? AND reversed = 0').bind(id, Date.now() - 30 * DAY).first();
  if (n >= MAX_PER_30_DAYS) return fail(`This player has reached the limit of ${MAX_PER_30_DAYS} purchases in 30 days.`, 403);
  if (i.plus && await env.DB.prepare('SELECT 1 FROM purchases WHERE player = ? AND pack = ? AND reversed = 0').bind(id, itemId).first()) return fail('This player already has Plus.', 409);
  return json({ url: await createCheckout(env, { gameId, player: id, itemId, returnUrl: here ? `${origin}/shop/?paid=1` : `${origin}/${gameId}/shop?paid=1` }) });
}

// The only place where credits are created. The provider sends the same message again until it gets a 200.
async function webhook(request, env) {
  const e = await readEvent(env, request);
  if (!e) return fail('Bad signature', 401);
  if (e.type === 'paid') {
    const player = readPlayer(e.game, e.player);
    if (!player || !(e.credits > 0)) throw new Error('Paid order without a valid player or credits: ' + e.id);
    await env.DB.prepare('INSERT INTO purchases (id, player, pack, credits, payment, email_hash, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
      .bind(e.id, player, e.pack, e.credits, e.payment, await emailHash(player, e.email), Date.now()).run();
  }
  if (e.type === 'reversed') {
    const { meta } = await env.DB.prepare('UPDATE purchases SET reversed = 1 WHERE payment = ?').bind(e.payment).run();
    if (!meta.changes) throw new Error('Refund for an unknown payment ' + e.payment);    // it may have overtaken the purchase, so ask for it again
  }
  return json({ ok: true });
}

// The game sends its key and gets all of its purchases. It remembers which it has already added.
async function collect({ key, game: gameId = 'pulse-chain' }, env) {
  const player = game(gameId) && await playerFromKey(gameId, key);
  if (!player) return json({ error: 'Bad key' }, 400, OPEN);
  const { results } = await env.DB.prepare('SELECT id, pack, credits, reversed FROM purchases WHERE player = ?').bind(player).all();
  return json({ player, purchases: results.map(r => ({ id: r.id, item: r.pack, credits: r.credits, reversed: !!r.reversed })) }, 200, OPEN);
}

// Right of withdrawal: everyone gets a full refund within 14 days, without giving a reason.
// First call lists the purchases; the second one, with the ids, confirms.
async function withdraw({ game: gameId, player, email, confirm }, env) {
  const id = game(gameId) && readPlayer(gameId, player), name = r => item(gameId, r.pack)?.name || r.pack;
  if (!id || !email) return fail('Enter the player ID and the email address used to pay.');
  const { results } = await env.DB.prepare('SELECT id, pack, payment, paid_at FROM purchases WHERE player = ? AND email_hash = ? AND reversed = 0 AND withdrawn_at IS NULL AND paid_at > ? ORDER BY paid_at DESC')
    .bind(id, await emailHash(id, email), Date.now() - WITHDRAW_DAYS * DAY).all();
  if (!Array.isArray(confirm)) return json({ purchases: results.map(r => ({ id: r.id, name: name(r), paidAt: r.paid_at })) });
  const done = [];
  for (const r of results.filter(r => confirm.includes(r.id))) {
    // Marked first, so that two clicks can't ask for two refunds.
    const now = Date.now(), { meta } = await env.DB.prepare('UPDATE purchases SET withdrawn_at = ? WHERE id = ? AND withdrawn_at IS NULL').bind(now, r.id).run();
    if (!meta.changes) continue;
    try { await refund(env, r.payment); done.push({ id: r.id, name: name(r), at: now }); }
    catch (e) {
      console.error('Refund failed', r.id, e.message);
      await env.DB.prepare('UPDATE purchases SET withdrawn_at = NULL WHERE id = ?').bind(r.id).run();
    }
  }
  return done.length ? json({ done }) : fail(`The refund did not go through. Write to ${env.SUPPORT_EMAIL} and we will do it by hand.`, 502);
}

// The address itself is not kept.
async function emailHash(player, email) {
  return hex(await sha256(player + ':' + String(email).trim().toLowerCase()));
}
