// The shop inside the web version of Rule Runner, Echo Jump, Clawgic and Maze Mind. build.js adds it to each game.
// It takes the place of the iPhone app's shop.js and ads.js, so the games call it in the same way. The web versions have no ads.
// The key stays in this browser. The server turns it into the player ID that a buyer uses, and only the key can collect.
window.Ads = { home() {}, roundOver() {}, hush() {}, next(go) { go(); }, canReward: false };
window.Shop = (() => {
  const { id, name, help, items } = window.GAME, plus = 'free with Plus', esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const newTab = window.open.bind(window);                     // kept from before the game loads: Clawgic has its own open()
  let S = {}, keep = async () => {}, grant = () => {}, win = null, busy = null;

  function start(game) {
    S = game.state; keep = game.keep; grant = game.grant || grant;
    if (S.n == null) S.n = help.start; S.bought ||= {};
    const b = document.getElementById('shopBtn'); if (b) { b.hidden = false; b.onclick = () => open(); }
    if (S.key) collect();                                      // players who never opened the shop are never looked up
    document.addEventListener('visibilitychange', () => { if (!document.hidden && S.key) collect(); });
  }

  // Adds what was paid for and takes out what was refunded, each once. True if the server answered.
  async function ask() {
    try {
      if (!S.key) { S.key = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); await keep(); }
      const r = await fetch('/api/collect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: id, key: S.key }) });
      if (!r.ok) return false;
      const { player, purchases } = await r.json(); let added = false;
      S.player = player;
      for (const p of purchases) {
        const want = !p.reversed, i = items.find(i => i.id === p.item);
        if (!i || want === !!S.bought[p.id]) continue;
        S.bought[p.id] = want; if (want) added = true;
        const n = want ? p.credits : -p.credits;
        if (i.help) S.n += n; else if (i.stamps) grant({ stamps: n });      // after a refund the balance can be below zero
      }
      S.plus = purchases.some(p => !p.reversed && items.find(i => i.id === p.item)?.plus);
      await keep(); draw(); if (added) say('Thank you! Your purchase has been added.');
      return true;
    } catch { return false; }
  }
  const collect = () => busy ||= ask().finally(() => { busy = null; });

  async function buy(i) {
    const tab = newTab('', '_blank');                          // opened before waiting, or the browser blocks it
    if (!await collect() && !S.player) { tab?.close(); return say('Could not reach the shop. Check your connection.'); }
    const to = `/shop/?player=${S.player}&pack=${i.id}`;
    if (tab) { tab.opener = null; tab.location = to; say('Finish in the shop tab, then come back here.'); } else location.href = to;
  }

  const say = t => { if (win) win.querySelector('.say').textContent = t; };
  function draw() {
    if (!win) return;
    win.querySelector('.have').textContent = S.plus ? `You have Plus, so every ${help.one} is free.` : `You have ${S.n} ${S.n === 1 ? help.one : help.many}.`;
    win.querySelector('.items').innerHTML = items.map(i => { const own = i.plus && S.plus;
      return `<div class="item"><div><h3>${esc(i.name)}</h3><p>${esc(i.note)}</p></div><button class="buy" data-buy="${i.id}"${own ? ' disabled' : ''}>${own ? 'Yours' : esc(i.price)}</button></div>`; }).join('');
    win.querySelector('.who').textContent = S.player ? 'Player ID: ' + S.player : '';
  }
  function open(closed) {
    if (win) return;
    win = document.createElement('dialog'); win.className = 'web-shop';
    win.innerHTML = `<h2>${esc(name)} shop</h2><p class="have"></p><div class="items"></div><p class="say" role="status"></p><p class="who"></p><p>Purchases stay in this browser. If you clear its data, they are lost. <a href="/shop/" target="_blank" rel="noopener">Refunds and your data</a></p><button data-close>Close</button>`;
    win.onclick = async e => { const b = e.target.closest('button'); if (!b || b.disabled) return; if ('close' in b.dataset) return win.close(); b.disabled = true; await buy(items.find(i => i.id === b.dataset.buy)); b.disabled = false; };
    win.addEventListener('close', () => { win.remove(); win = null; if (closed) closed(); });
    for (const k of ['keydown', 'keyup']) win.addEventListener(k, e => e.stopPropagation());       // the games listen for keys too
    document.body.append(win); draw(); win.showModal(); collect();
  }

  // Buttons for one moment when help is useful, put into el. go() runs once the help is paid for.
  function offer(el, label, go) {
    const redraw = () => offer(el, label, go), add = (text, f) => { const b = document.createElement('button'); b.textContent = text; b.onclick = f; el.append(b); };
    let used = false; const once = f => async () => { if (used) return; used = true; await f(); el.textContent = ''; go(); };
    el.textContent = '';
    if (S.plus) add(`${label} (${plus})`, once(async () => {}));
    else if (S.n > 0) add(`${label} (${S.n} left)`, once(async () => { S.n--; await keep(); }));
    else add(`Get more ${help.many}`, () => open(redraw));
  }

  const css = document.createElement('style');
  css.textContent = `#shopBtn:has(+#adInfo[hidden]){grid-column:1/-1}.web-shop{box-sizing:border-box;border:0;border-radius:22px;background:#fff;color:#1c1530;width:min(430px,calc(100vw - 28px));max-height:calc(100vh - 60px);overflow:auto;padding:24px 20px;text-align:left;font-size:16px;line-height:1.4;touch-action:pan-y}
.web-shop::backdrop{background:#0009}.web-shop h2{margin:0 0 12px;font-size:28px;line-height:1.1;color:inherit}.web-shop p{margin:0 0 12px;overflow-wrap:anywhere;color:inherit}.web-shop p:empty{display:none}.web-shop a{color:#1d4fd8}.web-shop .who{-webkit-user-select:text;user-select:text}
.web-shop button{display:block;width:100%;min-height:50px;margin-top:10px;border:0;border-radius:14px;background:#e6e3f0;color:#1c1530;font-size:18px;line-height:1.2;box-shadow:none}
.web-shop button:disabled{opacity:.5}.web-shop button.buy{background:#ffd23c;font-weight:800}.web-shop .item{border-top:2px solid #e6e3f0;padding:12px 0;display:flex;gap:12px;align-items:center}.web-shop .item div{flex:1}.web-shop .item button{width:96px;flex:none;margin:0;padding:6px;font-size:16px}.web-shop .item p{font-size:15px;margin:4px 0 0}.web-shop h3{margin:0;font-size:19px;line-height:1.2;color:inherit}`;
  document.head.append(css);
  return { start, open, offer, get state() { return S; } };
})();
