// Reads or fills the App Store page through Apple's API. node tools/store.js inspect | register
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
// Registers the bundle id, so that it can be picked when the app record is created. Does nothing if it is there already.
async function register() {
  const found = (await get(`/v1/bundleIds?limit=200&filter[identifier]=${appId}`)).data.find(b => b.attributes.identifier === appId);
  if (found) return console.log('The bundle id is already registered.');
  await api('POST', '/v1/bundleIds', { data: { type: 'bundleIds', attributes: { identifier: appId, name: 'Pulse Chain', platform: 'IOS' } } });
  console.log('Registered the bundle id ' + appId);
}
const jobs = { inspect, register };
if (!Object.hasOwn(jobs, process.argv[2])) { console.error('Use one of: ' + Object.keys(jobs).join(', ')); process.exit(1); }
jobs[process.argv[2]]().catch(e => { console.log('::error::' + e.message); process.exit(1); });
