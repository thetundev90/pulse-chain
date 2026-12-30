// Stops a public App Store build that still has test ads or missing contact details. node tools/check-release.js
const fs = require('fs'), path = require('path'), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const C = new Function(read('site/config.js') + ';return CONFIG.app')(), bad = [];
const PUB = 'ca-app-pub-' + read('store/app-ads.txt').match(/pub-(\d{16})/)[1];     // your own AdMob account
for (const [k, v] of Object.entries(C.adUnits)) if (!new RegExp(`^${PUB}/\\d+$`).test(v)) bad.push(`site/config.js: adUnits.${k} is not one of your AdMob ad unit ids`);
if (new Set(Object.values(C.adUnits)).size < 3) bad.push('site/config.js: the three ad unit ids must be different');
const id = read('ios/App/App/Info.plist').match(/GADApplicationIdentifier<\/key>\s*<string>([^<]*)/)[1];
if (!new RegExp(`^${PUB}~\\d+$`).test(id)) bad.push('Info.plist: GADApplicationIdentifier is not your AdMob app id');
if (!/^\S+@\S+\.\S+$/.test(C.supportEmail)) bad.push('site/config.js: supportEmail is missing');
if (read('store/privacy.html').includes('SUPPORT_EMAIL')) bad.push('store/privacy.html: SUPPORT_EMAIL is not filled in');
if (bad.length) { console.error('Not ready for the public App Store:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('Ready for a public build');
