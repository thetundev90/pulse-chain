// Stops a public App Store build that still has test ads or missing contact details. node tools/check-release.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const C = new Function(read('site/config.js') + ';return CONFIG.app')(), TEST = 'ca-app-pub-3940256099942544', bad = [];
if (C.testAds) bad.push('site/config.js: testAds is still true');
for (const k of ['banner', 'fullScreen', 'rewarded']) if (!/^ca-app-pub-\d{16}\/\d+$/.test(C[k]) || C[k].startsWith(TEST)) bad.push(`site/config.js: ${k} is not your own AdMob id`);
const id = read('ios/App/App/Info.plist').match(/GADApplicationIdentifier<\/key>\s*<string>([^<]*)/)[1];
if (!/^ca-app-pub-\d{16}~\d+$/.test(id) || id.startsWith(TEST)) bad.push('Info.plist: GADApplicationIdentifier is not your own AdMob app id');
if (!/^\S+@\S+\.\S+$/.test(C.supportEmail)) bad.push('site/config.js: supportEmail is missing');
if (read('store/privacy.html').includes('SUPPORT_EMAIL')) bad.push('store/privacy.html: SUPPORT_EMAIL is not filled in');
if (bad.length) { console.error('Not ready for the public App Store:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('Ready for a public build');
