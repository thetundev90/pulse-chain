// Read-only check that the App Store Connect key works and the app exists there. Needs KEY, KEY_ID and ISSUER in the environment.
const crypto = require('crypto'), { appId } = require('../capacitor.config.json');
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function token({ KEY, KEY_ID, ISSUER }, now = Math.floor(Date.now() / 1000)) {
  const body = enc({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }) + '.' + enc({ iss: ISSUER, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' });
  return body + '.' + crypto.sign('sha256', Buffer.from(body), { key: KEY, dsaEncoding: 'ieee-p1363' }).toString('base64url');
}
async function main() {
  const r = await fetch('https://api.appstoreconnect.apple.com/v1/apps?filter[bundleId]=' + appId, { headers: { authorization: 'Bearer ' + token(process.env) } });
  if (r.status === 401) throw new Error('Apple refused the key. Check the key, key id and issuer id.');
  if (!r.ok) throw new Error(`Apple answered ${r.status}: ${(await r.json().catch(() => ({}))).errors?.[0]?.detail || 'no detail'}`);
  if (!(await r.json()).data.some(a => a.attributes.bundleId === appId)) throw new Error(`There is no app with bundle id ${appId} in App Store Connect yet.`);
  console.log('The key works and the app exists in App Store Connect');
}
if (require.main === module) main().catch(e => { console.log('::error::' + e.message); process.exit(1); });
module.exports = { token };
