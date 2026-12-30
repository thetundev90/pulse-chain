// Draws the app icon and launch screen from the game's own artwork. node tools/make-icon.js
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), A = path.join(__dirname, '../ios/App/App/Assets.xcassets');
  await p.goto('file://' + path.join(__dirname, '../site/index.html'));
  const fish = await p.evaluate(() => art(1, 1, 15)), css = await p.evaluate(() => { const s = getComputedStyle(document.documentElement); return ['--sea', '--deep', '--pool', '--v1', '--ink', '--spine'].map(n => n + ':' + s.getPropertyValue(n)).join(';'); });
  const draw = async (size, zoom, waves, files) => {
    await p.setViewportSize({ width: size, height: size });
    await p.evaluate(([fish, css, zoom, waves]) => { document.body.innerHTML = `<svg viewBox="0 0 100 100" style="${css};position:fixed;inset:0;width:100vw;height:100vh;background:var(--sea)">${waves ? '<path d="M0 62q12-8 25 0t25 0 25 0 25 0v40H0z" fill="var(--deep)"/><path d="M0 82q12-6 25 0t25 0 25 0 25 0v20H0z" fill="var(--pool)"/>' : ''}<g transform="translate(50 50) scale(${zoom}) translate(-50 -50)">${fish}</g></svg>`; }, [fish, css, zoom, waves]);
    await p.waitForTimeout(200);
    for (const f of files) await p.screenshot({ path: path.join(A, f) });
  };
  await draw(1024, .92, true, ['AppIcon.appiconset/AppIcon-512@2x.png']);
  await draw(2732, .16, false, ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'].map(f => 'Splash.imageset/' + f));
  await b.close();
})();
