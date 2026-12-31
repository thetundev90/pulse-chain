// Makes dist/, the website of all five games: a folder with each game and its shop, the list of games, and the server behind /api/.
import { cpSync, rmSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { GAMES } from './src/games.js';
const at = (...p) => path.join(import.meta.dirname, ...p), read = f => readFileSync(f, 'utf8');
const fill = (text, values) => text.replace(/{{(\w+)}}/g, (_, k) => { if (values[k] == null) throw new Error('Nothing to fill in for ' + k); return values[k]; });
const change = (text, from, to) => { if (from instanceof RegExp ? !from.test(text) : !text.includes(from)) throw new Error('A game changed, cannot find ' + from); return text.replace(from, to); };
rmSync(at('dist'), { recursive: true, force: true }); mkdirSync(at('dist'));
for (const d of ['assets', 'icons']) cpSync(at(d), at('dist', d), { recursive: true });
cpSync(at('src'), at('dist/_worker.js'), { recursive: true });
writeFileSync(at('dist/_routes.json'), JSON.stringify({ version: 1, include: ['/', '/shop', '/shop/*', '/api/*'], exclude: [] }));   // only these count as server requests, the other files are free
writeFileSync(at('dist/_redirects'), '/play/* https://pulse-chain.games.codeinterview.dev/ 302\n');      // where Pulse Chain was at first

// The code of a game at the commit named in games.js, so a change there reaches the website only when that commit is updated.
function code({ repo, commit }) {
  if (!repo) return at('../site');
  const dir = mkdtempSync(path.join(tmpdir(), repo + '-')), git = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
  git('init', '-q'); git('fetch', '-q', '--depth', '1', `https://github.com/thetundev90/${repo}`, commit); git('checkout', '-q', 'FETCH_HEAD');
  return path.join(dir, 'site');
}
const APP_ONLY = ['money-app.js', 'native.js', 'phone.js', 'ads.js', 'shop.js', 'shop-items.js'];

for (const [id, g] of Object.entries(GAMES)) {
  const dir = at('dist', id);
  cpSync(code(g), dir, { recursive: true, filter: f => !APP_ONLY.includes(path.basename(f)) });
  // The game is shown at / of its own address, so its page names the folder that the files are in.
  let html = read(path.join(dir, 'index.html')).replace(/(<(?:script src|link rel="stylesheet" href)=")(?!https?:)/g, `$1/${id}/`);
  html = change(html, '</head>', `<link rel="icon" href="/icons/${id}.png">\n</head>`);
  if (g.repo) {
    html = change(html, `<script src="/${id}/game.js">`, `<script src="/${id}/shop-config.js"></script>\n<script src="/assets/shop-web.js"></script>\n<script src="/${id}/game.js">`);
    if (g.css) writeFileSync(path.join(dir, 'style.css'), read(path.join(dir, 'style.css')) + g.css + '\n');
    writeFileSync(path.join(dir, 'shop-config.js'), `window.GAME = ${JSON.stringify({ id, name: g.name, help: g.help, items: g.items })};\n`);
  } else {                                 // Pulse Chain has its own shop code. Only this copy uses the web shop; the iPhone app keeps site/config.js.
    let config = read(path.join(dir, 'config.js'));
    config = change(config, /(ads: \{\s+provider: )'demo'/, "$1'none'");
    config = change(config, /(payments: \{\s+provider: )'demo'/, "$1'shop'");
    writeFileSync(path.join(dir, 'config.js'), change(config, "shopUrl: ''", "shopUrl: '/shop'"));
  }
  writeFileSync(path.join(dir, 'index.html'), html);
  writeFileSync(path.join(dir, 'shop.html'), fill(read(at('web/shop.html')), { ...g, id, play: '/' }));
}
cpSync(at('web/shop-web.js'), at('dist/assets/shop-web.js'));
const list = Object.entries(GAMES).map(([id, g]) => `<li><a href="https://${id}.games.codeinterview.dev/"><img src="/icons/${id}.png" alt="" width="64" height="64"><span><b>${g.name}</b>${g.about}</span></a></li>`);
writeFileSync(at('dist/index.html'), fill(read(at('web/games.html')), { games: list.join('\n') }));
console.log('dist/ is ready with ' + Object.keys(GAMES).join(', '));
