// Reads or fills the App Store page through Apple's API. node tools/store.js inspect | register | fill | testers | clip BUILD | attach BUILD | submit BUILD
// Only submit sends the app to review. Apple has no API for creating the app record, the privacy answers or the agreements.
const { token } = require('./check-apple.js'), { appId } = require('../capacitor.config.json');
async function api(method, path, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + path, { method, headers: { authorization: 'Bearer ' + token(process.env), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const t = await r.text(), j = t ? JSON.parse(t) : {};
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${(j.errors || []).concat(...(j.errors || []).map(e => Object.values(e.meta?.associatedErrors || {}).flat())).map(e => `${e.title}: ${e.detail} ${e.source?.pointer || ''}`).join(' | ')}`);
  return j;
}
const get = p => api('GET', p);
async function inspect() {
  for (const [n, v] of [['key text', process.env.APP_STORE_CONNECT_PRIVATE_KEY], ['key id', process.env.APP_STORE_CONNECT_KEY_IDENTIFIER], ['issuer id', process.env.APP_STORE_CONNECT_ISSUER_ID]])
    console.log(n, v ? `is set, ${v.length} characters, ${v === v.trim() ? 'no' : 'has'} extra spaces` : 'is MISSING');
  const show = async (n, f) => { try { console.log('\n' + n, JSON.stringify(await f(), null, 1)); } catch (e) { console.log('\n' + n, 'FAILED', e.message); } };
  const brief = j => [].concat(j.data ?? []).map(d => ({ id: d.id, ...d.attributes }));
  let app;
  await show('bundle ids', async () => brief(await get(`/v1/bundleIds?limit=200&filter[identifier]=${appId}`)));
  await show('app', async () => { const l = brief(await get(`/v1/apps?limit=200&filter[bundleId]=${appId}`)); app = l.find(a => a.bundleId === appId); return l; });
  if (!app) return;
  await show('builds', async () => brief(await get(`/v1/builds?filter[app]=${app.id}&limit=5`)));
  const versions = brief(await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS`));
  await show('iPhone version', async () => versions);
  await show('store text', async () => brief(await get(`/v1/appStoreVersions/${versions[0].id}/appStoreVersionLocalizations`)));
  await show('pictures', async () => {
    const [l] = brief(await get(`/v1/appStoreVersions/${versions[0].id}/appStoreVersionLocalizations`)), out = {};
    for (const s of brief(await get(`/v1/appStoreVersionLocalizations/${l.id}/appScreenshotSets`))) out[s.screenshotDisplayType] = brief(await get(`/v1/appScreenshotSets/${s.id}/appScreenshots`)).map(x => `${x.fileName} ${x.assetDeliveryState?.state}`);
    for (const s of brief(await get(`/v1/appStoreVersionLocalizations/${l.id}/appPreviewSets`))) out['video ' + s.previewType] = brief(await get(`/v1/appPreviewSets/${s.id}/appPreviews`)).map(x => `${x.fileName} ${JSON.stringify(x.videoDeliveryState || x.assetDeliveryState)}`);
    return out;
  });
  await show('review details', async () => { const d = brief(await get(`/v1/appStoreVersions/${versions[0].id}/appStoreReviewDetail`))[0]; return { notes: d.notes, contact: ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail'].map(k => `${k} ${d[k] ? 'is set' : 'is missing'}`) }; });
  await show('purchases', async () => brief(await get(`/v1/apps/${app.id}/inAppPurchasesV2`)));
  const infos = brief(await get(`/v1/apps/${app.id}/appInfos`));
  await show('app info', async () => infos);
  await show('names', async () => brief(await get(`/v1/appInfos/${infos[0].id}/appInfoLocalizations`)));
  await show('age rating', async () => brief(await get(`/v1/appInfos/${infos[0].id}/ageRatingDeclaration`)));
}
// Registers the bundle id, so that it can be picked when the app record is created. Does nothing if it is there already.
async function register() {
  const found = (await get(`/v1/bundleIds?limit=200&filter[identifier]=${appId}`)).data.find(b => b.attributes.identifier === appId);
  if (found) return console.log('The bundle id is already registered.');
  await api('POST', '/v1/bundleIds', { data: { type: 'bundleIds', attributes: { identifier: appId, name: 'Pulse Chain', platform: 'IOS' } } });
  console.log('Registered the bundle id ' + appId);
}
const fs = require('fs'), path = require('path'), crypto = require('crypto'), root = path.join(__dirname, '..');
const ref = (type, id) => ({ data: { type, id } });
const md5 = b => crypto.createHash('md5').update(b).digest('hex');
const orNull = p => get(p).catch(e => { if (/: 404 /.test(e.message)) return null; throw e; });

// Reserve a place, send the bytes, then confirm with a checksum: Apple's way for every picture.
async function upload(type, relationships, file, extra, checksum = true) {
  const bytes = fs.readFileSync(file);
  const { data } = await api('POST', '/v1/' + type, { data: { type, attributes: { fileName: path.basename(file), fileSize: bytes.length, ...extra }, relationships } });
  for (const o of data.attributes.uploadOperations) {
    const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map(h => [h.name, h.value])), body: bytes.subarray(o.offset, o.offset + o.length) });
    if (!r.ok) throw new Error('Sending ' + path.basename(file) + ': ' + r.status);
  }
  await api('PATCH', `/v1/${type}/${data.id}`, { data: { type, id: data.id, attributes: { uploaded: true, ...(checksum && { sourceFileChecksum: md5(bytes) }) } } });
  return data.id;
}

// Fills the page from store/. Safe to run again: it updates texts, adds what is missing and removes screenshots that are no longer in store/screenshots.
async function fill() {
  const c = JSON.parse(fs.readFileSync(path.join(root, 'store/app-store.json'))), md = fs.readFileSync(path.join(root, 'store/listing.md'), 'utf8');
  const line = k => md.match(new RegExp(`\\*\\*${k}[^*]*\\*\\* (.+)`))[1].trim(), part = k => md.split(`## ${k}\n`)[1].split('\n## ')[0].trim();
  const app = (await get(`/v1/apps?limit=200&filter[bundleId]=${appId}`)).data.find(a => a.attributes.bundleId === appId);
  if (!app) throw new Error('Create the app record in App Store Connect first.');
  const rel = { app: ref('apps', app.id) }; let failed = 0;
  const step = async (name, f) => { try { console.log('OK    ' + name + (await f() || '')); } catch (e) { failed++; console.log(`::error::${name}: ${e.message}`); } };
  const patch = (type, id, attributes, relationships) => api('PATCH', `/v1/${type}/${id}`, { data: { type, id, attributes, relationships } });

  await step('content rights', () => patch('apps', app.id, { contentRightsDeclaration: 'DOES_NOT_USE_THIRD_PARTY_CONTENT' }).then(() => ''));
  const info = (await get(`/v1/apps/${app.id}/appInfos`)).data[0];
  await step('category', () => patch('appInfos', info.id, undefined, { primaryCategory: ref('appCategories', 'GAMES'), primarySubcategoryOne: ref('appCategories', 'GAMES_PUZZLE'), primarySubcategoryTwo: ref('appCategories', 'GAMES_CASUAL') }).then(() => ''));
  await step('subtitle and privacy link', async () => {
    const l = (await get(`/v1/appInfos/${info.id}/appInfoLocalizations`)).data[0];
    await patch('appInfoLocalizations', l.id, { subtitle: line('Subtitle'), privacyPolicyUrl: c.privacyUrl });
  });
  if (!c.ageRatingConfirmed) console.log('SKIP  age rating: not confirmed yet, see ageRatingConfirmed in store/app-store.json');
  else await step('age rating', async () => { const a = (await get(`/v1/appInfos/${info.id}/ageRatingDeclaration`)).data; await patch('ageRatingDeclarations', a.id, c.ageRating); });

  // The app record can hold a Mac version too, so ask for the iPhone one.
  let v = (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).data[0];
  if (!v) v = (await api('POST', '/v1/appStoreVersions', { data: { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: '1.0' }, relationships: rel } })).data;
  // MANUAL: once Apple approves the app, it waits until you press Release.
  await step('version', () => patch('appStoreVersions', v.id, { releaseType: 'MANUAL' }).then(() => ''));
  await step('review notes', async () => {
    const attributes = { demoAccountRequired: false, notes: part('Notes for App Review') }, d = await orNull(`/v1/appStoreVersions/${v.id}/appStoreReviewDetail`);
    if (d?.data && d.data.attributes.notes === attributes.notes) return ' (already there)';   // Apple refuses changes until the review contact is filled in
    if (d?.data) await patch('appStoreReviewDetails', d.data.id, attributes);
    else await api('POST', '/v1/appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: ref('appStoreVersions', v.id) } } });
  });
  const text = (await get(`/v1/appStoreVersions/${v.id}/appStoreVersionLocalizations`)).data[0];
  await step('description and keywords', () => patch('appStoreVersionLocalizations', text.id, { description: part('Description'), keywords: line('Keywords'), promotionalText: line('Promotional text'), supportUrl: c.supportUrl, marketingUrl: c.marketingUrl }).then(() => ''));
  for (const [dir, screenshotDisplayType] of [['6.9-inch', 'APP_IPHONE_67'], ['6.3-inch', 'APP_IPHONE_61']]) await step(dir + ' screenshots', async () => {
    let set = (await get(`/v1/appStoreVersionLocalizations/${text.id}/appScreenshotSets`)).data.find(s => s.attributes.screenshotDisplayType === screenshotDisplayType);
    if (!set) set = (await api('POST', '/v1/appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType }, relationships: { appStoreVersionLocalization: ref('appStoreVersionLocalizations', text.id) } } })).data;
    const old = (await get(`/v1/appScreenshotSets/${set.id}/appScreenshots`)).data, from = path.join(root, 'store/screenshots', dir), want = fs.readdirSync(from).sort(), ids = [];
    // Compare the content too: a new picture can have the name of an old one.
    const same = (s, f) => s.attributes.fileName === f && s.attributes.sourceFileChecksum === md5(fs.readFileSync(path.join(from, f)));
    for (const f of want) ids.push(old.find(s => same(s, f))?.id || await upload('appScreenshots', { appScreenshotSet: ref('appScreenshotSets', set.id) }, path.join(from, f)));
    // Old ones go last, so the page is never empty.
    const gone = old.filter(s => !ids.includes(s.id));
    for (const s of gone) await api('DELETE', '/v1/appScreenshots/' + s.id);
    await api('PATCH', `/v1/appScreenshotSets/${set.id}/relationships/appScreenshots`, { data: ids.map(id => ({ type: 'appScreenshots', id })) });
    return `: ${want.length} there, ${gone.length} old ones removed`;
  });
  await step('preview video', async () => {
    let set = (await get(`/v1/appStoreVersionLocalizations/${text.id}/appPreviewSets`)).data.find(s => s.attributes.previewType === 'IPHONE_67');
    if (!set) set = (await api('POST', '/v1/appPreviewSets', { data: { type: 'appPreviewSets', attributes: { previewType: 'IPHONE_67' }, relationships: { appStoreVersionLocalization: ref('appStoreVersionLocalizations', text.id) } } })).data;
    const old = (await get(`/v1/appPreviewSets/${set.id}/appPreviews`)).data[0];
    if (old) return ' (already there) ' + JSON.stringify(old.attributes.videoDeliveryState || old.attributes.assetDeliveryState);
    await upload('appPreviews', { appPreviewSet: ref('appPreviewSets', set.id) }, path.join(root, 'store/preview-video.mp4'), { mimeType: 'video/mp4' });
  });
  await step('header picture', async () => {
    const library = (await get(`/v1/apps/${app.id}/assetLibrary`)).data.id, file = 'store-header.png';
    let image = (await get(`/v1/appAssetLibraries/${library}/images?limit=200`)).data.find(i => i.attributes.fileName === file && i.attributes.state !== 'FAILED')?.id;
    if (!image) image = await upload('appAssetLibraryImages', { assetLibrary: ref('appAssetLibraries', library) }, path.join(root, 'store', file), { category: 'CREATIVE_ASSETS', referenceName: 'Pulse Chain header' }, false);
    let state; for (let i = 0; i < 20; i++) {
      state = (await get('/v1/appAssetLibraryImages/' + image)).data.attributes;
      if (!['AWAITING_UPLOAD', 'UPLOAD_COMPLETE'].includes(state.state)) break;
      await new Promise(r => setTimeout(r, 6000));
    }
    if (state.state === 'FAILED') throw new Error('Apple refused the picture: ' + JSON.stringify(state.stateDetails));
    const placed = (await get(`/v1/appAssetLibraryImages/${image}/placements`)).data.map(p => p.attributes.placementType), notes = [];
    for (const placementType of ['PRODUCT_PAGE_HEADER_ASSET', 'APP_STORE_SEARCH_RESULTS_ASSET']) if (!placed.includes(placementType))
      await api('POST', '/v1/appAssetLibraryPlacements', { data: { type: 'appAssetLibraryPlacements', attributes: { placementType }, relationships: { image: ref('appAssetLibraryImages', image), appStoreVersionLocalization: ref('appStoreVersionLocalizations', text.id) } } }).catch(e => notes.push(placementType + ' ' + e.message));
    if (notes.length) throw new Error(notes.join(' || '));
    return ': ' + state.state;
  });

  const all = (await get('/v1/territories?limit=200')).data.map(t => t.id), lands = all.filter(t => !c.skipCountries.includes(t));
  // Prices are set in US dollars; Apple works out the other currencies.
  const schedule = (type, owner, ownerRef, priceType, pointName, pointType, point) => api('POST', '/v1/' + type, {
    data: { type, relationships: { [owner]: ownerRef, baseTerritory: ref('territories', 'USA'), manualPrices: { data: [{ type: priceType, id: '${price}' }] } } },
    included: [{ type: priceType, id: '${price}', attributes: { startDate: null }, relationships: { [pointName]: ref(pointType, point), ...(owner === 'inAppPurchase' && { inAppPurchaseV2: ownerRef }) } }] });
  await step('price: free', async () => {
    const points = (await get(`/v1/apps/${app.id}/appPricePoints?filter[territory]=USA&limit=200`)).data, free = points.find(p => Number(p.attributes.customerPrice) === 0);
    await schedule('appPriceSchedules', 'app', ref('apps', app.id), 'appPrices', 'appPricePoint', 'appPricePoints', free.id);
  });
  await step('TestFlight text', async () => {
    const attributes = { description: part('TestFlight description'), marketingUrl: c.marketingUrl, privacyPolicyUrl: c.privacyUrl }, l = (await get(`/v1/apps/${app.id}/betaAppLocalizations`)).data.find(x => x.attributes.locale === 'en-US');
    if (l) await patch('betaAppLocalizations', l.id, attributes);
    else await api('POST', '/v1/betaAppLocalizations', { data: { type: 'betaAppLocalizations', attributes: { locale: 'en-US', ...attributes }, relationships: rel } });
  });
  // Apple wants every country listed, also the ones where the app is not offered.
  await step('countries', async () => {
    if (await orNull(`/v1/apps/${app.id}/appAvailabilityV2`)) return ' (already set, left as they are)';
    await api('POST', '/v2/appAvailabilities', { data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: false }, relationships: { ...rel, territoryAvailabilities: { data: all.map(t => ({ type: 'territoryAvailabilities', id: `\${${t}}` })) } } },
      included: all.map(t => ({ type: 'territoryAvailabilities', id: `\${${t}}`, attributes: { available: lands.includes(t) }, relationships: { territory: ref('territories', t) } })) });
    return `: ${lands.length}, without ${c.skipCountries.join(' and ')}`;
  });

  const old = (await get(`/v1/apps/${app.id}/inAppPurchasesV2?limit=200`)).data;
  for (const p of c.purchases) {
    const productId = `${appId}.${p.id}`; let i = old.find(o => o.attributes.productId === productId);
    await step('purchase ' + productId, async () => { if (!i) i = (await api('POST', '/v2/inAppPurchases', { data: { type: 'inAppPurchases', attributes: { name: 'Pulse Chain ' + p.name, productId, inAppPurchaseType: p.type, reviewNote: c.purchaseNote }, relationships: rel } })).data; });
    if (!i) continue;
    const me = ref('inAppPurchases', i.id), at = `/v2/inAppPurchases/${i.id}/`;
    await step(p.id + ' text', async () => { if (!(await get(at + 'inAppPurchaseLocalizations')).data.length) await api('POST', '/v1/inAppPurchaseLocalizations', { data: { type: 'inAppPurchaseLocalizations', attributes: { locale: 'en-US', name: p.name, description: p.text }, relationships: { inAppPurchaseV2: me } } }); });
    await step(p.id + ' countries', async () => { if (!await orNull(at + 'inAppPurchaseAvailability')) await api('POST', '/v1/inAppPurchaseAvailabilities', { data: { type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: false }, relationships: { inAppPurchase: me, availableTerritories: { data: lands.map(id => ({ type: 'territories', id })) } } } }); });
    await step(`${p.id} price $${p.price}`, async () => {
      const point = (await get(at + 'pricePoints?filter[territory]=USA&limit=8000')).data.find(x => Number(x.attributes.customerPrice) === Number(p.price));
      if (!point) throw new Error('Apple has no such price');
      await schedule('inAppPurchasePriceSchedules', 'inAppPurchase', me, 'inAppPurchasePrices', 'inAppPurchasePricePoint', 'inAppPurchasePricePoints', point.id);
    });
    await step(p.id + ' review picture', async () => { if (!(await orNull(at + 'appStoreReviewScreenshot'))?.data) await upload('inAppPurchaseAppStoreReviewScreenshots', { inAppPurchaseV2: me }, path.join(root, 'store/shop.png')); });
  }
  if (failed) throw new Error(`${failed} steps failed, see above. The rest is filled in.`);
  console.log('Everything is filled in. Nothing was submitted.');
}
// Lets the owner of the Apple account test every TestFlight build. Prints no names or addresses: these logs are public.
async function testers() {
  const app = (await get(`/v1/apps?limit=200&filter[bundleId]=${appId}`)).data.find(a => a.attributes.bundleId === appId);
  let group = (await get(`/v1/betaGroups?filter[app]=${app.id}&filter[isInternalGroup]=true&limit=50`)).data[0];
  if (!group) group = (await api('POST', '/v1/betaGroups', { data: { type: 'betaGroups', attributes: { name: 'Owner', isInternalGroup: true, hasAccessToAllBuilds: true }, relationships: { app: ref('apps', app.id) } } })).data;
  console.log('Internal group is there, gets every build:', group.attributes.hasAccessToAllBuilds);
  const owner = (await get('/v1/users?filter[roles]=ACCOUNT_HOLDER&limit=5')).data[0]?.attributes;
  if (!owner) throw new Error('No account holder found');
  const inGroup = (await get(`/v1/betaGroups/${group.id}/betaTesters?limit=200`)).data.some(t => t.attributes.email?.toLowerCase() === owner.username.toLowerCase());
  if (!inGroup) await api('POST', '/v1/betaTesters', { data: { type: 'betaTesters', attributes: { email: owner.username, firstName: owner.firstName, lastName: owner.lastName }, relationships: { betaGroups: { data: [{ type: 'betaGroups', id: group.id }] } } } })
    .catch(e => { throw new Error(e.message.split(owner.username).join('(owner)')); });
  console.log(inGroup ? 'The owner is already a tester.' : 'Added the owner as a tester.');
  const builds = (await get(`/v1/builds?filter[app]=${app.id}&sort=-uploadedDate&limit=3&include=buildBetaDetail`));
  for (const b of builds.data) console.log('Build', b.attributes.version, b.attributes.processingState, (builds.included || []).find(d => d.id === b.relationships.buildBetaDetail?.data?.id)?.attributes.internalBuildState || '');
}
// Puts one named build on the iPhone version. The build is always named, because a newer one can hold unfinished work.
async function attach(number) {
  if (!/^\d{12}$/.test(number || '')) throw new Error('Give the build number, such as 202612310310.');
  const app = (await get(`/v1/apps?limit=200&filter[bundleId]=${appId}`)).data.find(a => a.attributes.bundleId === appId);
  const v = (await get(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS`)).data[0];
  const b = (await get(`/v1/builds?filter[app]=${app.id}&filter[version]=${number}`)).data[0];
  if (b?.attributes.processingState !== 'VALID') throw new Error(`Build ${number}: ${b ? b.attributes.processingState : 'not found'}`);
  await api('PATCH', `/v1/appStoreVersions/${v.id}/relationships/build`, { data: { type: 'builds', id: b.id } });
  console.log(`Build ${number} is on version ${v.attributes.versionString}, which is ${v.attributes.appStoreState || v.attributes.appVersionState}.`);
  return { app, v };
}
// Sends the version with its purchases to Apple's review. Stops before sending if Apple refuses any part.
async function submit(number) {
  const { app, v } = await attach(number), open = (await get(`/v1/reviewSubmissions?filter[app]=${app.id}&filter[platform]=IOS&limit=50`)).data;
  const busy = open.find(s => ['WAITING_FOR_REVIEW', 'IN_REVIEW'].includes(s.attributes.state));
  if (busy) return console.log('Already with Apple: ' + busy.attributes.state);
  const s = open.find(s => s.attributes.state === 'READY_FOR_REVIEW') || (await api('POST', '/v1/reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: ref('apps', app.id) } } })).data;
  const parts = [['the app', 'appStoreVersion', 'appStoreVersions', v.id]];
  for (const i of (await get(`/v1/apps/${app.id}/inAppPurchasesV2?limit=200`)).data) {
    const w = (await get(`/v2/inAppPurchases/${i.id}/versions`)).data[0];
    parts.push([i.attributes.productId, 'inAppPurchaseVersion', 'inAppPurchaseVersions', w.id]);
  }
  const items = (await get(`/v1/reviewSubmissions/${s.id}/items?limit=50&include=appStoreVersion,inAppPurchaseVersion`)).data; let bad = 0;
  for (const [name, key, type, id] of parts) {
    if (items.some(x => x.relationships?.[key]?.data?.id === id)) { console.log('OK    ' + name + ' (already in)'); continue; }
    await api('POST', '/v1/reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: ref('reviewSubmissions', s.id), [key]: ref(type, id) } } })
      .then(() => console.log('OK    ' + name), e => { bad++; console.log(`::error::${name}: ${e.message}`); });
  }
  if (bad) throw new Error('Not sent to review, see above.');
  const done = (await api('PATCH', '/v1/reviewSubmissions/' + s.id, { data: { type: 'reviewSubmissions', id: s.id, attributes: { submitted: true } } })).data;
  console.log('Sent to review: ' + done.attributes.state);
}
// Lets testers open the App Clip of one TestFlight build from the TestFlight app. Changes nothing on the App Store.
async function clip(number) {
  if (!/^\d{12}$/.test(number || '')) throw new Error('Give the build number, such as 202612310318.');
  const app = (await get(`/v1/apps?limit=200&filter[bundleId]=${appId}`)).data.find(a => a.attributes.bundleId === appId);
  const found = await get(`/v1/builds?filter[app]=${app.id}&filter[version]=${number}&include=buildBundles`);
  const bundle = (found.included || []).find(b => b.type === 'buildBundles' && b.attributes.bundleType === 'APP_CLIP');
  if (!bundle) throw new Error(`Build ${number} has no App Clip`);
  console.log('App Clip', bundle.attributes.bundleId);
  if ((await get(`/v1/buildBundles/${bundle.id}/betaAppClipInvocations`)).data.length) return console.log('Testers can open it already.');
  await api('POST', '/v1/betaAppClipInvocations', {
    data: { type: 'betaAppClipInvocations', attributes: { url: `https://appclip.apple.com/id?p=${bundle.attributes.bundleId}` },
      relationships: { buildBundle: ref('buildBundles', bundle.id), betaAppClipInvocationLocalizations: { data: [{ type: 'betaAppClipInvocationLocalizations', id: '${en}' }] } } },
    included: [{ type: 'betaAppClipInvocationLocalizations', id: '${en}', attributes: { title: 'Play the demo', locale: 'en-US' } }]
  });
  console.log('Testers can open it now.');
}
const jobs = { inspect, register, fill, testers, clip, attach, submit };
if (!Object.hasOwn(jobs, process.argv[2])) { console.error('Use one of: ' + Object.keys(jobs).join(', ')); process.exit(1); }
jobs[process.argv[2]](process.argv[3]).catch(e => { console.log('::error::' + e.message); process.exit(1); });
