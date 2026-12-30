// iPhone version of money.js: AdMob ads, Apple in-app purchases, saved progress and vibration.
const App = window.App = (() => {
  const plug = name => capacitorExports.registerPlugin(name), C = CONFIG.app;
  const AdMob = plug('AdMob'), Store = plug('NativePurchases'), Prefs = plug('Preferences'), Haptics = plug('Haptics');
  const PROGRESS = 'progress';
  let writing = Promise.resolve();

  // iOS may clear a web page's storage, so progress is also kept in the app's own settings store.
  function saveProgress(json) { writing = writing.then(() => Prefs.set({ key: PROGRESS, value: json })).catch(() => {}); return writing; }

  // Credits are added once per Apple transaction, saved, and only then is Apple told the purchase was delivered.
  // If the app closes in between, Apple hands the purchase over again at the next start.
  const packOf = t => CONFIG.packs.find(p => C.productPrefix + p.id === t.productIdentifier);
  async function deliver(t) {
    const p = packOf(t); if (!p) return;
    S.delivered ||= [];
    if (!t.revocationDate && !S.delivered.includes(t.transactionId)) { S.delivered.push(t.transactionId); grantPack(p); }
    await saveProgress(JSON.stringify(S));
    await Store.finishTransaction({ transactionId: t.transactionId });
  }
  async function startStore() {
    for (const p of CONFIG.packs) p.off = true;                   // until Apple confirms the price
    try {
      await Store.configure({ autoFinishTransactions: false });
      await Store.addListener('transactionUpdated', t => deliver(t).catch(() => {}));
      const { transactions } = await Store.getUnfinishedTransactions();
      for (const t of transactions) await deliver(t).catch(() => {});   // one stuck purchase must not close the shop
      await loadPrices();
    } catch (e) { console.warn('Store not ready', e); }
  }
  async function loadPrices() {
    const { products } = await Store.getProducts({ productIdentifiers: CONFIG.packs.map(p => C.productPrefix + p.id), productType: 'inapp' });
    for (const p of CONFIG.packs) { const q = products.find(x => x.identifier === C.productPrefix + p.id); p.off = !q; if (q) p.priceText = q.priceString; }
    if (screen === 'shop') drawShop();
  }
  async function buy(p) {
    try {
      await deliver(await Store.purchaseProduct({ productIdentifier: C.productPrefix + p.id, productType: 'inapp', isConsumable: !p.once, autoAcknowledgePurchases: false }));
    } catch (e) {
      if (/cancel/i.test(e.message)) return;
      if (/pending/i.test(e.message)) e.pending = true;
      throw e;
    }
  }
  async function restore() {
    try {
      await Store.restorePurchases();
      const { purchases } = await Store.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
      const p = purchases.map(packOf).find(x => x && x.once);
      if (!p) return toast('No purchases to restore.');
      S.noAds = true; if (!S.bought.includes(p.id)) S.bought.push(p.id); save(); drawShop(); toast('Restored. Full-screen ads are off.');
    } catch { toast('Could not reach the App Store. Try again later.'); }
  }

  function privacy() {
    sheet(`<h2>Privacy policy</h2><div class="prose"><p>Your progress, credits and settings are stored on this iPhone. ${WebShop.on ? 'If you open Player ID in the shop, the game sends a random code to our server to look up credits bought on our website. The code says nothing about who you are.' : 'We have no accounts and no server.'} We do not collect your name, contacts or location.</p>
      <p>Ads come from Google AdMob. To show and measure ads and prevent fraud, Google may process device information, IP address and how you interact with ads. We ask Google for non-personalised ads and do not ask to track you across other apps. Where the law requires it, you are asked for consent first, and you can change your answer under Ad privacy choices in the shop.</p>
      <p>Purchases are handled by Apple. We receive confirmation of what was bought, never your payment details.</p>
      <p>Deleting the app deletes everything stored on this iPhone.</p>${C.supportEmail ? `<p>Questions: ${C.supportEmail}</p>` : ''}</div>`, [['Close', () => {}, 'big']]);
  }
  const links = [
    ['Restore purchases', restore],
    ['Ad privacy choices', () => AdMob.showPrivacyOptionsForm().catch(() => toast('There are no ad choices to set in your region.'))],
    ['Privacy policy', privacy]
  ];
  if (C.supportEmail) links.push(['Report an ad', () => sheet(`<h2>Report an ad</h2><p class="prose">Write to ${C.supportEmail} and say what the ad showed. A screenshot helps.</p>`, [['Close', () => {}, 'big']])]);

  async function start() {
    try { const { value } = await Prefs.get({ key: PROGRESS }); if (value) Object.assign(S, JSON.parse(value)); } catch {}
    boot(); Ads.start(); await startStore();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && CONFIG.packs.some(p => p.off)) loadPrices().catch(() => {}); });
  return { save: saveProgress, buzz: () => Haptics.impact({ style: 'LIGHT' }).catch(() => {}), links, start, buy, AdMob };
})();

const buyPack = p => App.buy(p);      // App.buy adds the credits itself, so nothing is returned

const Ads = (() => {
  const { AdMob } = App, C = CONFIG.app;
  // Google's public test ads, used in every build except the public one.
  const TEST = { banner: 'ca-app-pub-3940256099942544/2934735716', fullScreen: 'ca-app-pub-3940256099942544/4411468910', rewarded: 'ca-app-pub-3940256099942544/1712485313' };
  const unit = C.testAds ? TEST : C.adUnits;
  const opts = id => ({ adId: id, isTesting: C.testAds, npa: true });    // npa: non-personalised ads, so no tracking prompt is needed
  let ready = false, wanted = false, shown = false;
  const slot = document.getElementById('banner');
  slot.classList.add('empty');

  async function start() {
    let allowed = C.testAds;
    try {
      let c = await AdMob.requestConsentInfo();
      if (c.isConsentFormAvailable && c.status === 'REQUIRED') c = await AdMob.showConsentForm();
      allowed = c.canRequestAds;
    } catch (e) { console.warn('Consent check failed', e); }
    if (!allowed) return;
    try {
      await AdMob.initialize({ maxAdContentRating: 'General' });
      ready = true;
      AdMob.addListener('bannerAdLoaded', () => { slot.classList.remove('empty'); if (!wanted) AdMob.hideBanner().catch(() => {}); });
      AdMob.addListener('bannerAdFailedToLoad', () => { shown = false; slot.classList.add('empty'); });
      if (wanted) visible(true);
      prepare('Interstitial', unit.fullScreen); prepare('RewardVideoAd', unit.rewarded);
    } catch (e) { console.warn('Ads not ready', e); }
  }
  const prepared = {};
  function prepare(kind, id) { return prepared[kind] = AdMob['prepare' + kind](opts(id)).then(() => true, () => false); }

  function visible(on) {
    wanted = on; if (!ready) return;
    if (on && !shown) { shown = true; AdMob.showBanner({ ...opts(unit.banner), adSize: 'BANNER', position: 'BOTTOM_CENTER', margin: 10 }).catch(() => { shown = false; }); }
    else if (shown) (on ? AdMob.resumeBanner() : AdMob.hideBanner()).catch(() => {});
  }

  // Shows a full-screen ad and resolves once it is closed. True only if the reward was earned.
  async function play(kind, id, names) {
    if (!ready) return false;
    const have = await Promise.race([prepared[kind] || prepare(kind, id), new Promise(r => setTimeout(r, 4000, false))]);
    if (!have) { prepare(kind, id); return false; }
    let earned = false; const on = [];
    try {
      await new Promise(async (done, fail) => {
        try {
          on.push(await AdMob.addListener(names.closed, done), await AdMob.addListener(names.failed, fail));
          if (names.reward) on.push(await AdMob.addListener(names.reward, () => { earned = true; }));
          Sound.mute(true); await AdMob['show' + kind]({ adId: id });
        } catch (e) { fail(e); }
      });
      if (names.reward && !earned) await wait(200);      // the reward event can arrive just after closing
    } catch (e) { console.warn('Ad not shown', e); }
    Sound.mute(false); on.forEach(l => l.remove()); prepare(kind, id);
    return earned;
  }
  return {
    start, visible, banner() {},
    fullScreen: () => play('Interstitial', unit.fullScreen, { closed: 'interstitialAdDismissed', failed: 'interstitialAdFailedToShow' }),
    rewarded: () => play('RewardVideoAd', unit.rewarded, { closed: 'onRewardedVideoAdDismissed', failed: 'onRewardedVideoAdFailedToShow', reward: 'onRewardedVideoAdReward' })
  };
})();
