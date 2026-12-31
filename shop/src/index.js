// Pulse Chain web shop. The pages are in public/. This file answers /api/ and keeps the list of purchases.
import { PACKS } from './packs.js';
import { playerFromKey, readPlayer, sha256 } from './player.js';
import { createCheckout, readEvent, refund } from './creem.js';

const DAY = 86400e3, WITHDRAW_DAYS = 14, MAX_PER_30_DAYS = 5;     // the limit protects children and stolen cards
const OPEN = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' };
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const hex = bytes => [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
const fail = (error, status = 400) => json({ error }, status);

export default {
  async fetch(request, env) {
    const { pathname, origin } = new URL(request.url), route = `${request.method} ${pathname}`;
    try {
      if (route === 'OPTIONS /api/collect') return new Response(null, { status: 204, headers: OPEN });
      if (route === 'GET /api/packs') return json({ packs: PACKS, support: env.SUPPORT_EMAIL, test: env.CREEM_API.includes('test') });
      if (route === 'POST /api/webhook') return await webhook(request, env);
      if (request.method !== 'POST') return fail('Not found', 404);
      const body = await request.json().catch(() => ({}));
      if (route === 'POST /api/collect') return await collect(body, env);
      if (await tooFast(request, env)) return fail('Too many tries. Wait a minute, then try again.', 429);
      if (route === 'POST /api/checkout') return await checkout(body, env, origin);
      if (route === 'POST /api/withdraw') return await withdraw(body, env);
      return fail('Not found', 404);
    } catch (e) {
      console.error(route, e.message);
      return fail('Something went wrong on our side. Try again in a few minutes.', 500);
    }
  }
};

// 10 requests a minute for each internet address, which is kept only in scrambled form.
async function tooFast(request, env) {
  const now = Date.now(), who = hex(await sha256(`${request.headers.get('cf-connecting-ip')}:${Math.floor(now / 60e3)}`));
  const { n } = await env.DB.prepare('INSERT INTO tries (who, n, at) VALUES (?, 1, ?) ON CONFLICT DO UPDATE SET n = n + 1 RETURNING n').bind(who, now).first();
  if (n === 1) await env.DB.prepare('DELETE FROM tries WHERE at < ?').bind(now - 3600e3).run();
  return n > 10;
}

async function checkout({ player, pack, adult }, env, origin) {
  const id = readPlayer(player), p = PACKS.find(x => x.id === pack);
  if (!id) return fail('That player ID is not right. Check it in the game, under Shop.');
  if (!p) return fail('Choose a credit pack.');
  if (adult !== true) return fail('An adult has to make this purchase.');
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM purchases WHERE player = ? AND paid_at > ? AND reversed = 0').bind(id, Date.now() - 30 * DAY).first();
  if (n >= MAX_PER_30_DAYS) return fail(`This player has reached the limit of ${MAX_PER_30_DAYS} purchases in 30 days.`, 403);
  return json({ url: await createCheckout(env, { player: id, pack: p, returnUrl: origin + '/?paid=1' }) });
}

// The only place where credits are created. The provider sends the same message again until it gets a 200.
async function webhook(request, env) {
  const e = await readEvent(env, request);
  if (!e) return fail('Bad signature', 401);
  if (e.type === 'paid') {
    const player = readPlayer(e.player);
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
async function collect({ key }, env) {
  const player = await playerFromKey(key);
  if (!player) return json({ error: 'Bad key' }, 400, OPEN);
  const { results } = await env.DB.prepare('SELECT id, credits, reversed FROM purchases WHERE player = ?').bind(player).all();
  return json({ player, purchases: results.map(r => ({ id: r.id, credits: r.credits, reversed: !!r.reversed })) }, 200, OPEN);
}

// Right of withdrawal: everyone gets a full refund within 14 days, without giving a reason.
// First call lists the purchases; the second one, with the ids, confirms.
async function withdraw({ player, email, confirm }, env) {
  const id = readPlayer(player);
  if (!id || !email) return fail('Enter the player ID and the email address used to pay.');
  const { results } = await env.DB.prepare('SELECT id, credits, payment, paid_at FROM purchases WHERE player = ? AND email_hash = ? AND reversed = 0 AND withdrawn_at IS NULL AND paid_at > ? ORDER BY paid_at DESC')
    .bind(id, await emailHash(id, email), Date.now() - WITHDRAW_DAYS * DAY).all();
  if (!Array.isArray(confirm)) return json({ purchases: results.map(r => ({ id: r.id, credits: r.credits, paidAt: r.paid_at })) });
  const done = [];
  for (const r of results.filter(r => confirm.includes(r.id))) {
    // Marked first, so that two clicks can't ask for two refunds.
    const now = Date.now(), { meta } = await env.DB.prepare('UPDATE purchases SET withdrawn_at = ? WHERE id = ? AND withdrawn_at IS NULL').bind(now, r.id).run();
    if (!meta.changes) continue;
    try { await refund(env, r.payment); done.push({ id: r.id, credits: r.credits, at: now }); }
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
