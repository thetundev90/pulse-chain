import { GAMES } from './games.js';

// A player is a random key that stays in the game. The player id is made from the key, so anyone can pay for an id,
// but only the game that holds the key can collect. No name, email or password is needed.
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';      // no I, L, O or U, which are easy to misread
// The last character depends on the game too, so an ID of one game is refused in the shop of another.
const check = (gameId, s) => ABC[[...s].reduce((n, c, i) => (n + ABC.indexOf(c) * (2 * i + 1)) % 32, 7 + GAMES[gameId].code)];

export async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}
export async function playerFromKey(gameId, key) {
  if (typeof key !== 'string' || !/^[0-9a-f]{64}$/.test(key)) return null;
  const bytes = await sha256(gameId + ':' + key);
  const s = [...bytes.slice(0, 11)].map(b => ABC[b % 32]).join('');
  return format(s + check(gameId, s));
}
// Accepts what people type: lower case, spaces, O for 0. Returns null if a character is wrong or missing.
export function readPlayer(gameId, text) {
  const s = String(text ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!/^[0-9A-HJKMNP-TV-Z]{12}$/.test(s) || check(gameId, s.slice(0, 11)) !== s[11]) return null;
  return format(s);
}
const format = s => s.match(/.{4}/g).join('-');
