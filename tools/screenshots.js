// Takes plain pictures of the real game, without ads (the first set, kept to go back to). Run after: npm run build. node tools/screenshots.js
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
const mock = `const no = async () => { throw new Error('off'); };
window.capacitorExports = { registerPlugin: n => n === 'Preferences' ? { async get() { return { value: null }; }, async set() {} }
  : n === 'NativePurchases' ? { async configure() {}, async addListener() {}, async getUnfinishedTransactions() { return { transactions: [] }; }, async getProducts() { return { products: CONFIG.packs.map(p => ({ identifier: CONFIG.app.productPrefix + p.id, priceString: p.priceText })) }; } } : new Proxy({}, { get: () => no }) };`;
(async () => {
  const b = await chromium.launch();
  for (const [name, width, height] of [['6.3-inch', 402, 874], ['6.9-inch', 440, 956]]) {
    const dir = path.join(__dirname, '../store/screenshots-first-set', name); fs.mkdirSync(dir, { recursive: true });
    const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage(); p.setDefaultTimeout(5000);
    await p.route('**/capacitor.js', r => r.fulfill({ contentType: 'text/javascript', body: mock }));
    await p.goto('file://' + path.join(__dirname, '../www/index.html')); await p.waitForTimeout(600);
    const shot = n => p.screenshot({ path: path.join(dir, n + '.png') });
    await p.evaluate(() => { for (let i = 0; i < 17; i++) S.stars[i] = i % 4 === 2 ? 2 : 3; S.credits = 240; save(); });
    await p.reload(); await p.waitForTimeout(600); await shot('1-home');
    await p.tap('#goPlay'); await p.waitForTimeout(700); await shot('2-play');
    await p.evaluate(() => document.querySelector('#back').click()); 
    if (await p.locator('#goLevels').count()) { await p.tap('#goLevels'); await p.waitForTimeout(400); await shot('3-levels'); await p.evaluate(() => { const x = [...document.querySelectorAll('#back,[data-home],.back')].find(e => e.offsetParent); x && x.click(); }); }
    await p.evaluate(() => $('goRush').click()); await p.waitForTimeout(900); await shot('4-rush');
    if (name === '6.9-inch') { await p.reload(); await p.waitForTimeout(600); await p.evaluate(() => $('goShop').click()); await p.waitForTimeout(400); await p.screenshot({ path: path.join(__dirname, '../store/shop.png') }); } // for Apple's review of the purchases
  }
  await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
