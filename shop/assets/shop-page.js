const GAME = document.documentElement.dataset.game;
const $ = id => document.getElementById(id), query = new URLSearchParams(location.search);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game: GAME, ...body }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Something went wrong. Try again in a few minutes.');
  return d;
}
// Runs a form once at a time and shows what went wrong under its button.
function onSend(form, work) {
  form.onsubmit = async e => {
    e.preventDefault();
    const button = form.querySelector('button'), error = form.querySelector('.error');
    button.disabled = true; error.textContent = '';
    try { await work(); } catch (x) { error.textContent = x instanceof TypeError ? 'No connection. Try again.' : x.message; }
    button.disabled = false;
  };
}

(async () => {
  try {
    const { items, support, test } = await (await fetch('/api/items?game=' + GAME)).json();
    $('test').hidden = !test;
    for (const a of document.querySelectorAll('.support')) { a.href = 'mailto:' + support; a.textContent = support; }
    const wanted = items.some(p => p.id === query.get('pack')) ? query.get('pack') : items[0].id;
    for (const p of items) $('packs').append(el('label', { className: 'pack' },
      el('input', { type: 'radio', name: 'item', value: p.id, checked: p.id === wanted }), el('b', {}, p.name, ...(p.note ? [el('small', { textContent: p.note })] : [])), el('span', { textContent: p.price })));
  } catch { document.querySelector('#buy .error').textContent = 'The shop did not load. Refresh the page.'; }
})();

$('player').value = $('wPlayer').value = query.get('player') || '';
if (query.has('paid')) { $('paid').hidden = false; $('buy').hidden = true; }

onSend($('buy'), async () => {
  const { url } = await post('/api/checkout', { player: $('player').value, item: document.querySelector('[name=item]:checked')?.value, adult: $('adult').checked });
  location.href = url;
});

const who = () => ({ player: $('wPlayer').value, email: $('wEmail').value });
onSend($('withdraw'), async () => {
  const { purchases } = await post('/api/withdraw', who());
  $('confirm').hidden = true;
  if (!purchases.length) throw new Error('We found no purchase from the last 14 days with that player ID and email address.');
  $('found').querySelectorAll('label').forEach(l => l.remove());
  for (const p of purchases) $('found').append(el('label', { className: 'pack' },
    el('input', { type: 'checkbox', value: p.id, checked: purchases.length === 1 }), el('b', { textContent: p.name }), el('span', { textContent: new Date(p.paidAt).toLocaleDateString() })));
  $('confirm').hidden = false;
});
onSend($('confirm'), async () => {
  const ids = [...$('found').querySelectorAll(':checked')].map(i => i.value);
  if (!ids.length) throw new Error('Choose a purchase.');
  const { done } = await post('/api/withdraw', { ...who(), confirm: ids });
  $('withdraw').hidden = $('confirm').hidden = true;
  $('withdrawn').replaceChildren(el('h2', { textContent: 'You have withdrawn' }),
    ...done.map(d => el('p', { textContent: `${d.name}, on ${new Date(d.at).toLocaleString()}. Reference: ${d.id}` })),
    el('p', { textContent: 'The refund is on its way to the card or account you paid with. Your bank decides how fast it shows. Save this page if you want a record.' }));
  $('withdrawn').hidden = false;
});
