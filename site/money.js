// Ads and payments. The game only calls Ads.banner, Ads.fullScreen, Ads.rewarded and buyPack.
const Ads = (() => {
  const c = CONFIG.ads, google = c.provider === 'google';
  const $ = id => document.getElementById(id);

  if (google) {
    const s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + c.client;
    if (c.test) s.dataset.adbreakTest = 'on';
    document.head.append(s);
    window.adsbygoogle = window.adsbygoogle || [];
  }
  const push = o => window.adsbygoogle.push(o);
  if (google) push({ preloadAdBreaks: 'on', sound: 'on' });

  if (c.provider === 'none') { $('banner').classList.add('empty'); return { banner() {}, visible() {}, fullScreen: async () => {}, rewarded: async () => false }; }

  function banner() {
    const box = $('bannerSlot');
    if (!google) { box.innerHTML = '<div class="demoAd">Your banner ad appears here</div>'; return; }
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.cssText = 'display:inline-block;width:320px;height:50px';
    ins.dataset.adClient = c.client; ins.dataset.adSlot = c.bannerSlot;
    if (c.test) ins.dataset.adtest = 'on';
    box.replaceChildren(ins); push({});
  }

  // Google decides whether an ad is shown. If its script is blocked, carry on after 2.5 s.
  function googleBreak(extra) {
    return new Promise(done => {
      let viewed = false, started = false;
      const finish = () => done(viewed);
      setTimeout(() => { if (!started) finish(); }, 2500);
      push({ ...extra, beforeAd() { started = true; Sound.mute(true); }, afterAd() { Sound.mute(false); },
        ...(extra.type === 'reward' ? { beforeReward: show => { started = true; show(); }, adDismissed() {}, adViewed() { viewed = true; } } : {}),
        adBreakDone: finish });
    });
  }

  function demoBreak(reward) {
    return new Promise(done => {
      const d = $('adDialog'), b = $('adClose');
      let left = reward ? 5 : 3;
      $('adKind').textContent = reward ? 'Your rewarded video ad appears here' : 'Your full-screen ad appears here';
      const show = () => { b.textContent = left > 0 ? (reward ? `Reward in ${left}` : `Close in ${left}`) : 'Close ad'; b.disabled = left > 0; };
      show(); d.showModal();
      const t = setInterval(() => { left--; show(); if (left <= 0) clearInterval(t); }, 1000);
      b.onclick = () => { d.close(); done(true); };
    });
  }

  return {
    banner, visible() {},
    fullScreen: name => google ? googleBreak({ type: 'next', name }) : demoBreak(false),
    rewarded: name => google ? googleBreak({ type: 'reward', name }) : demoBreak(true)   // resolves true only if the ad was watched
  };
})();

// Resolves true when the pack is paid for. The web shop resolves false: its credits arrive later, through webshop.js.
if (CONFIG.payments.provider === 'shop') for (const p of CONFIG.packs) p.hide = !p.web;
async function buyPack(pack) {
  if (CONFIG.payments.provider === 'demo') return confirmDemoPurchase(pack);
  await WebShop.open(pack); return false;
}
function confirmDemoPurchase(pack) {
  return new Promise(done => {
    const d = document.getElementById('payDialog');
    document.getElementById('payText').textContent = `${pack.credits} credits for ${pack.priceText}. This is a test purchase, so no money is taken.`;
    document.getElementById('payYes').onclick = () => { d.close(); done(true); };
    document.getElementById('payNo').onclick = () => { d.close(); done(false); };
    d.oncancel = () => done(false);
    d.showModal();
  });
}
