// Makes dist/, the whole website: the credit shop at /, the web game at /play/, and the server behind /api/.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const at = (...p) => path.join(import.meta.dirname, ...p), address = process.env.SHOP_URL || 'https://games.codeinterview.dev';
rmSync(at('dist'), { recursive: true, force: true }); mkdirSync(at('dist'));
cpSync(at('public'), at('dist'), { recursive: true });
cpSync(at('src'), at('dist/_worker.js'), { recursive: true });
writeFileSync(at('dist/_routes.json'), JSON.stringify({ version: 1, include: ['/api/*'], exclude: [] }));   // pages are free, only /api/ counts as a server request
cpSync(at('../site'), at('dist/play'), { recursive: true, filter: f => !f.endsWith('money-app.js') });

// Only this copy of the game sells through the web shop. The iPhone app keeps the settings in site/config.js.
let config = readFileSync(at('../site/config.js'), 'utf8');
for (const [from, to] of [[/(ads: \{\s+provider: )'demo'/, "$1'none'"], [/(payments: \{\s+provider: )'demo'/, "$1'shop'"], [/shopUrl: ''/, `shopUrl: '${address}'`]]) {
  if (!from.test(config)) throw new Error('site/config.js changed, cannot find ' + from);
  config = config.replace(from, to);
}
writeFileSync(at('dist/play/config.js'), config);
console.log('dist/ is ready for ' + address);
