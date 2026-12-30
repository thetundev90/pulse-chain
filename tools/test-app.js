// Runs the app version of the game against stand-ins for Apple's and Google's services. node tools/test-app.js [folder for screenshots]
const { chromium, devices } = require('playwright'), path = require('path'), out = process.argv[2];
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const mock = `
const log = window.calls = [], on = {}, fire = (e, d) => (on[e] || []).slice().forEach(f => f(d || {}));
const M = window.mock = JSON.parse(sessionStorage.mock || '{"prefs":{},"unfinished":[],"owned":[],"n":0}'), keep = () => sessionStorage.mock = JSON.stringify({ ...M, crash: false });
const listen = async (e, f) => { (on[e] ||= []).push(f); return { remove() { on[e] = on[e].filter(x => x !== f); } }; };
const P = {
  Preferences: { async get({ key }) { return { value: M.prefs[key] ?? null }; }, async set({ key, value }) { M.prefs[key] = value; keep(); } },
  Haptics: { async impact() { log.push('haptic'); } },
  NativePurchases: { addListener: listen, async configure(o) { log.push('configure ' + o.autoFinishTransactions); },
    async getUnfinishedTransactions() { return { transactions: M.unfinished }; },
    async getProducts({ productIdentifiers }) { return { products: M.noProducts ? [] : productIdentifiers.map((identifier, i) => ({ identifier, priceString: (i + 1) + ',99 €' })) }; },
    async purchaseProduct(o) { if (M.next) { const m = M.next; M.next = null; throw new Error(m); } const t = { transactionId: 't' + ++M.n, productIdentifier: o.productIdentifier }; if (!o.isConsumable) M.owned.push(t); M.unfinished.push(t); keep(); fire('transactionUpdated', t); return t; },
    async finishTransaction({ transactionId }) { if (M.crash) throw new Error('closed'); log.push('finish ' + transactionId); M.unfinished = M.unfinished.filter(t => t.transactionId !== transactionId); keep(); },
    async restorePurchases() {}, async getPurchases() { return { purchases: M.owned }; } },
  AdMob: { addListener: listen, async requestConsentInfo() { return { status: 'NOT_REQUIRED', canRequestAds: true }; }, async initialize(o) { log.push('init ' + o.maxAdContentRating); },
    async showBanner(o) { log.push('banner ' + o.adId + ' ' + o.npa); setTimeout(() => fire('bannerAdLoaded'), 20); }, async hideBanner() { log.push('hide'); }, async resumeBanner() { log.push('resume'); },
    async prepareInterstitial() { if (M.noAds) throw new Error('no fill'); }, async showInterstitial() { log.push('interstitial'); setTimeout(() => fire('interstitialAdDismissed'), 50); },
    async prepareRewardVideoAd() {}, async showRewardVideoAd() { log.push('reward'); setTimeout(() => { if (!M.skip) fire('onRewardedVideoAdReward'); fire('onRewardedVideoAdDismissed'); }, 50); }, async showPrivacyOptionsForm() { throw new Error('none'); } }
};
window.capacitorExports = { registerPlugin: n => P[n] };`;
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined }), p = await ctx.newPage(); p.setDefaultTimeout(4000);
  p.on('pageerror', e => ok(false, 'page error ' + e.message));
  await p.route('**/capacitor.js', r => r.fulfill({ contentType: 'text/javascript', body: mock }));
  const requests = []; p.on('request', r => { if (!r.url().startsWith('file:')) requests.push(r.url()); });
  const ev = (f, a) => p.evaluate(f, a), has = s => ev(s => calls.some(c => c.startsWith(s)), s), pause = ms => p.waitForTimeout(ms);
  const fresh = async () => { await p.reload(); await pause(300); };
  await p.goto('file://' + path.resolve(__dirname, '../www/index.html')); await pause(400);
  if (out) await p.screenshot({ path: path.join(out, 'app-home.png') });
  ok(await has('banner ca-app-pub-3940256099942544/2934735716 true') && await p.isVisible('#banner'), 'test banner requested, non-personalised');
  ok(await has('init General') && await has('configure false'), 'ads limited to general audiences, purchases confirmed by hand');
  await p.tap('#goPlay'); ok(await has('hide'), 'banner hidden during play'); await p.locator('.cell.has').first().tap(); await pause(300); ok(await has('haptic') || await ev(() => G.used === 1), 'tap plays'); await p.tap('#back'); ok(await has('resume'), 'banner back on home');
  await p.tap('#goShop'); ok((await p.locator('[data-pack=small]').innerText()) === '2,99 €', 'prices come from Apple');
  if (out) await p.screenshot({ path: path.join(out, 'app-shop.png') });
  await p.tap('[data-pack=small]'); await pause(100); ok(await ev(() => S.credits) === 160, 'credits added once although Apple reports the purchase twice'); ok(await has('finish t1'), 'purchase marked as delivered');
  await ev(() => { mock.next = 'User cancelled'; }); await p.tap('[data-pack=small]'); await pause(50); ok(await ev(() => S.credits) === 160 && !/did not/.test(await p.innerText('#toast')), 'cancelling adds nothing and shows no error');
  await ev(() => { mock.next = 'Transaction pending'; }); await p.tap('[data-pack=small]'); await pause(50); ok(/approval/.test(await p.innerText('#toast')), 'waiting for approval is explained');
  // app closes before Apple is told
  await ev(() => { mock.crash = true; }); await p.tap('[data-pack=medium]'); await pause(100); ok(await ev(() => mock.unfinished.length) === 1, 'purchase left unfinished');
  await fresh(); ok(await ev(() => S.credits) === 760 && await ev(() => mock.unfinished.length) === 0, 'after restart it is finished and not added twice');
  // bought but never credited
  await ev(() => { mock.unfinished.push({ transactionId: 'late', productIdentifier: 'com.samirovsky.pulsechain.small' }); sessionStorage.mock = JSON.stringify(mock); }); await fresh(); ok(await ev(() => S.credits) === 860, 'a purchase Apple still holds is added at the next start');
  await ev(() => localStorage.clear()); await fresh(); ok(await ev(() => S.credits) === 860, 'progress survives iOS clearing web storage');
  // ads
  await ev(async () => { S.rounds = 3; await between(() => { window.went = 1; }); }); ok(await has('interstitial') && await ev(() => went === 1), 'full-screen ad between rounds, then play goes on');
  ok(await ev(() => Ads.rewarded()) === true, 'watching the video earns the reward'); await ev(() => { mock.skip = true; }); ok(await ev(() => Ads.rewarded()) === false, 'closing it early does not');
  await ev(async () => { mock.noAds = true; await Ads.fullScreen(); calls.length = 0; S.rounds = 3; window.went = 0; await between(() => { window.went = 1; }); }); ok(!await has('interstitial') && await ev(() => went === 1), 'no ad available: play goes on');
  // starter pack and restore
  await p.tap('#goShop'); await p.tap('[data-pack=starter]'); await pause(100); ok(await ev(() => S.noAds && S.credits === 1160), 'starter pack works');
  await ev(() => { S.noAds = false; S.bought = []; drawShop(); }); await p.tap('text=Restore purchases'); await pause(100); ok(await ev(() => S.noAds && S.credits === 1160), 'restore turns ads off without adding credits again');
  await p.tap('text=Privacy policy'); ok(await p.isVisible('#sheet'), 'privacy policy opens'); if (out) await p.screenshot({ path: path.join(out, 'app-privacy.png') }); await pause(450); await p.locator('#sheet button').tap();
  await ev(() => { mock.noProducts = true; sessionStorage.mock = JSON.stringify(mock); }); await fresh(); await p.tap('#goShop'); ok(await p.isDisabled('[data-pack=small]'), 'packs are switched off when Apple has no price');
  ok(requests.length === 0, 'the app loads nothing from the web itself'); await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
