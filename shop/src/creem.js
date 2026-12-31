import { game, item } from './games.js';
import { productOf } from './products.js';

// The payment provider. To change provider, write another file with these three functions and import it in index.js.

async function call(env, path, body) {
  const r = await fetch(env.CREEM_API + path, {
    method: 'POST', headers: { 'x-api-key': env.CREEM_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(`Creem ${path} answered ${r.status}`);
  return r.json();
}

// Returns the address of the provider's payment page.
export async function createCheckout(env, { gameId, player, itemId, returnUrl }) {
  const product = productOf(env, gameId, itemId), i = item(gameId, itemId);
  if (!product) throw new Error('No Creem product is set for ' + gameId + '/' + itemId);
  const c = await call(env, '/v1/checkouts', {
    product_id: product, success_url: returnUrl,
    metadata: { game: gameId, player, pack: itemId, credits: String(i.credits || i.help || i.stamps || 1) }
  });
  return c.checkout_url;
}

export async function refund(env, payment) { await call(env, '/v1/refunds', { transaction_id: payment }); }

// Checks that a message really comes from the provider. Returns null if it doesn't, otherwise one of:
// { type: 'paid', id, payment, game, player, pack, credits, email } | { type: 'reversed', payment } | { type: 'ignore' }
export async function readEvent(env, request) {
  const body = await request.text(), given = request.headers.get('creem-signature') || '';
  if (!env.CREEM_WEBHOOK_SECRET || !/^[0-9a-f]{64}$/i.test(given)) return null;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.CREEM_WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const sent = Uint8Array.from(given.match(/../g), h => parseInt(h, 16));
  if (!await crypto.subtle.verify('HMAC', key, sent, new TextEncoder().encode(body))) return null;   // compares in constant time

  const { eventType, object: o } = JSON.parse(body);
  const meta = o?.metadata || o?.checkout?.metadata || {};
  if (!game(meta.game)) return { type: 'ignore' };                                                   // another product of the same store
  if (eventType === 'checkout.completed') {
    if (o.order?.status !== 'paid' || !o.order.transaction) return { type: 'ignore' };
    return { type: 'paid', id: o.id, payment: o.order.transaction, game: meta.game, player: meta.player, pack: meta.pack, credits: Number(meta.credits), email: o.customer?.email || '' };
  }
  if (eventType === 'refund.created') {
    // A partial refund, made by hand in the dashboard, leaves the credits alone.
    return o.refund_amount >= o.transaction.amount_paid ? { type: 'reversed', payment: o.transaction.id } : { type: 'ignore' };
  }
  if (eventType === 'dispute.created') return { type: 'reversed', payment: o.transaction.id };       // Creem normally refunds a disputed payment
  return { type: 'ignore' };
}
