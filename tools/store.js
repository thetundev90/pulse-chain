// Reads or fills the App Store page through Apple's API. node tools/store.js inspect | fill
// It never submits the app for review. Apple has no API for creating the app record, the privacy answers or the agreements.
const { token } = require('./check-apple.js'), { appId } = require('../capacitor.config.json');
async function api(method, path, body) {
  const r = await fetch('https://api.appstoreconnect.apple.com' + path, { method, headers: { authorization: 'Bearer ' + token(process.env), 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const t = await r.text(), j = t ? JSON.parse(t) : {};
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]}: ${r.status} ${(j.errors || []).map(e => `${e.title}: ${e.detail} ${e.source?.pointer || ''}`).join(' | ')}`);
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
  await show('versions', async () => brief(await get(`/v1/apps/${app.id}/appStoreVersions`)));
  await show('purchases', async () => brief(await get(`/v1/apps/${app.id}/inAppPurchasesV2`)));
  const infos = brief(await get(`/v1/apps/${app.id}/appInfos`));
  await show('app info', async () => infos);
  await show('names', async () => brief(await get(`/v1/appInfos/${infos[0].id}/appInfoLocalizations`)));
  await show('age rating', async () => brief(await get(`/v1/appInfos/${infos[0].id}/ageRatingDeclaration`)));
}
if (process.argv[2] !== 'inspect') { console.error('Only inspect is ready'); process.exit(1); }
inspect().catch(e => { console.log('::error::' + e.message); process.exit(1); });
