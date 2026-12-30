// Makes www/, the copy of the game that goes inside the iPhone app. Run with: npm run build
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), at = (...p) => path.join(root, ...p);
fs.rmSync(at('www'), { recursive: true, force: true }); fs.mkdirSync(at('www/fonts'), { recursive: true });
for (const f of ['config.js', 'engine.js', 'levels.js', 'game.js', 'webshop.js', 'money-app.js', 'style.css']) fs.copyFileSync(at('site', f), at('www', f));
if (process.env.ADS === 'real') {     // set by tools/build-ios.sh for the public build only
  const f = at('www/config.js'), s = fs.readFileSync(f, 'utf8');
  if (!s.includes('testAds: true')) throw new Error('config.js changed, cannot find testAds: true');
  fs.writeFileSync(f, s.replace('testAds: true', 'testAds: false'));
}
fs.copyFileSync(at('node_modules/@capacitor/core/dist/capacitor.js'), at('www/capacitor.js'));
let css = '';
for (const [name, family, weights] of [['grandstander', 'Grandstander', [700, 900]], ['figtree', 'Figtree', [500, 700]]]) for (const w of weights) {
  const f = `${name}-latin-${w}-normal.woff2`;
  fs.copyFileSync(at('node_modules/@fontsource', name, 'files', f), at('www/fonts', f));
  css += `@font-face{font-family:${family};font-weight:${w};src:url(fonts/${f}) format("woff2")}\n`;
}
fs.writeFileSync(at('www/fonts.css'), css);
let html = fs.readFileSync(at('site/index.html'), 'utf8');
const swap = (a, b) => { if (!html.includes(a)) throw new Error('index.html changed, cannot find: ' + a); html = html.replace(a, b); };
swap(html.match(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>/)[0], '<link rel="stylesheet" href="fonts.css">');
swap('initial-scale=1', 'initial-scale=1,maximum-scale=1,viewport-fit=cover');
swap('<script src="config.js">', '<script src="capacitor.js"></script>\n<script src="config.js">');
swap('money.js', 'money-app.js');
swap('boot();', 'App.start();');
fs.writeFileSync(at('www/index.html'), html);
console.log('www/ is ready');
