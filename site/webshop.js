// Credits bought in the web shop (shop/). Does nothing until payments.shopUrl is set in config.js.
// The key stays on this phone. The shop turns it into the player ID that a buyer types in.
const WebShop = (() => {
  const url = (CONFIG.payments.shopUrl || '').replace(/\/$/, '');
  let busy = null;

  // Adds what was paid for and takes out what was refunded, each once. True if the shop answered.
  async function ask() {
    try {
      if (!S.shopKey) { S.shopKey = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); save(); }
      const r = await fetch(url + '/api/collect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: S.shopKey }) });
      if (!r.ok) return false;
      const { player, purchases } = await r.json();
      S.playerId = player; S.webBought ||= {};
      let change = 0;
      for (const p of purchases) {
        const want = !p.reversed;
        if (want !== !!S.webBought[p.id]) { S.webBought[p.id] = want; change += want ? p.credits : -p.credits; }
      }
      S.credits += change; save();                 // a refund after spending can leave the balance below zero
      if (change) { toast(change > 0 ? `${change} credits added` : `${-change} credits taken back after a refund`); if (change > 0) Sound.win(); if (screen === 'shop') drawShop(); }
      return true;
    } catch { return false; }
  }
  const collect = () => busy ||= ask().finally(() => { busy = null; });

  async function showId() {
    if (!await collect() && !S.playerId) return toast('Could not get your player ID. Check your connection.');
    sheet(`<h2>Player ID</h2><p class="playerId">${S.playerId}</p><p>It belongs to the game on this device. If you delete the game, the ID is lost.</p>`, [['Close', () => {}, 'big']]);
  }
  // Web version only: the app must sell through Apple.
  async function open(pack) {
    const tab = window.open('', '_blank');         // opened before waiting, or the browser blocks it
    if (!await collect() && !S.playerId) { tab?.close(); throw new Error('Shop not reached'); }
    const to = `${url}/?player=${S.playerId}&pack=${pack.id}`;
    if (tab) { tab.opener = null; tab.location = to; } else location.href = to;
  }
  const start = () => {                            // players who never opened the shop are never looked up
    if (!url) return;
    if (S.shopKey) collect();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && S.shopKey) collect(); });
  };
  return { on: !!url, start, showId, open };
})();
