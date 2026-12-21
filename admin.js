{
const sb = supabase.createClient('https://nxkakjbatifbwfugswii.supabase.co', 'sb_publishable_wwlmpLHvWqgZl4E3vw1zEw_zn43nYDB');
const OWNER = '3b159131-2bdc-40ef-a683-8e8b1551560a';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Noms courts et couleurs des thèmes, comme sur le site public.
const LOOK = {
  'theorie-du-document': ['Théorie du document', '#2559c4'],
  'systemes-organisation-connaissances': ['Organisation des connaissances', '#1d64a8'],
  'stc': ['Transactions coopératives', '#6a4fc8'],
  'design-collaboratif': ['Design collaboratif', '#d4483d'],
  'gestion-connaissances': ['Gestion des connaissances', '#f2b33d', true],
  'socio-economie-services': ['Socio-économie des services', '#a63d74'],
  'humanites-numeriques': ['Humanités numériques', '#3a4a6b']
};
const look = v => LOOK[v.slug] || [v.label, '#5b6478'];

let works = [], themes = [], links = new Set(), current = 'tous', q = '';
const key = (w, v) => w + '|' + v;
const has = (w, v) => links.has(key(w, v));

function toast(msg, bad) {
  const t = $('toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, bad ? 6000 : 1800);
}

function shown() {
  let base = works;
  if (current === 'aucun') base = works.filter(w => !themes.some(v => has(w.id, v.id)));
  else if (current === 'verifier') base = works.filter(w => w.needs_review);
  else if (current === 'masques') base = works.filter(w => !w.is_public);
  else if (current !== 'tous') base = works.filter(w => has(w.id, current));
  return base.filter(w => !q || fold(w.title + ' ' + (w.container || '') + ' ' + (w.year || '')).includes(q))
    .sort((a, b) => (a.importance ?? 9) - (b.importance ?? 9) || (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title, 'fr'));
}

function renderGroups() {
  const n = id => works.filter(w => has(w.id, id)).length;
  const g = (id, label, count, c) => `<button class="grp" data-g="${id}" aria-current="${current === id}"${c ? ` style="--c:${c}"` : ''}>${c ? '<i class="dot"></i>' : ''}<span>${esc(label)}</span><small>${count}</small></button>`;
  $('groups').innerHTML =
    g('tous', 'Tous les textes', works.length) +
    g('aucun', 'Sans thème', works.filter(w => !themes.some(v => has(w.id, v.id))).length) +
    g('verifier', 'À vérifier', works.filter(w => w.needs_review).length) +
    g('masques', 'Masqués sur le site', works.filter(w => !w.is_public).length) +
    '<h2>Thèmes</h2>' + themes.map(v => g(v.id, look(v)[0], n(v.id), look(v)[1])).join('');
}

function renderList() {
  const list = shown();
  $('count').textContent = list.length + ' texte' + (list.length > 1 ? 's' : '');
  $('list').innerHTML = list.map(w => `<div class="row${w.is_public ? '' : ' hidden-w'}" data-w="${w.id}">
      <div class="title" draggable="true">${esc(w.title)}${w.container ? ` <small>· ${esc(w.container)}</small>` : ''}</div>
      <div class="ctl">
        ${[1, 2, 3].map(i => `<button class="imp" data-i="${i}" aria-pressed="${w.importance === i}" title="Importance ${i}">${i}</button>`).join('')}
        <button class="eye" data-eye aria-pressed="${!!w.is_public}" title="${w.is_public ? 'Visible sur le site : cliquer pour masquer' : 'Masqué : cliquer pour rendre visible'}">👁</button>
        <span class="year">${esc(w.year ?? '')}</span>
      </div>
      <div class="pills">${themes.map(v => { const [name, c, ink] = look(v);
        return `<button class="pill${ink ? ' ink' : ''}" data-t="${v.id}" aria-pressed="${has(w.id, v.id)}" style="--c:${c}">${esc(name)}</button>`; }).join('')}</div>
    </div>`).join('') || '<p class="empty">Aucun texte ici.</p>';
}
function render() { renderGroups(); renderList(); }

async function setTheme(wid, vid, on) {
  if (has(wid, vid) === on) return;
  on ? links.add(key(wid, vid)) : links.delete(key(wid, vid)); render();
  const r = on ? await sb.from('pub_work_facets').insert({ work_id: wid, value_id: vid })
               : await sb.from('pub_work_facets').delete().eq('work_id', wid).eq('value_id', vid).select();
  if (!r.error && !on && !r.data?.length) r.error = { message: 'refusé par la base (session expirée ?)' };
  if (r.error) { on ? links.delete(key(wid, vid)) : links.add(key(wid, vid)); render(); toast('Non enregistré : ' + r.error.message, true); }
  else toast('Enregistré');
}
async function update(w, patch) {
  const old = {}; for (const k in patch) old[k] = w[k];
  Object.assign(w, patch); render();
  const r = await sb.from('pub_works').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', w.id).select('id');
  if (!r.error && !r.data?.length) r.error = { message: 'refusé par la base (session expirée ?)' };
  if (r.error) { Object.assign(w, old); render(); toast('Non enregistré : ' + r.error.message, true); }
  else toast('Enregistré');
}

document.addEventListener('click', e => {
  const g = e.target.closest('[data-g]');
  if (g) { current = g.dataset.g; render(); $('list').parentElement.scrollTop = 0; return; }
  const row = e.target.closest('[data-w]'); if (!row) return;
  const w = works.find(x => x.id === row.dataset.w);
  const t = e.target.closest('[data-t]');
  if (t) { setTheme(w.id, t.dataset.t, !has(w.id, t.dataset.t)); return; }
  const imp = e.target.closest('[data-i]');
  if (imp) { const i = +imp.dataset.i; update(w, { importance: w.importance === i ? null : i }); return; }
  if (e.target.closest('[data-eye]')) update(w, { is_public: !w.is_public, needs_review: w.is_public ? w.needs_review : false });
});

// Glisser un texte sur un thème de la colonne de gauche.
document.addEventListener('dragstart', e => {
  const row = e.target.closest('[data-w]'); if (!row) return;
  e.dataTransfer.setData('text/plain', row.dataset.w); e.dataTransfer.effectAllowed = 'copy'; row.classList.add('dragging');
});
document.addEventListener('dragend', e => e.target.closest('[data-w]')?.classList.remove('dragging'));
const target = e => { const g = e.target.closest('[data-g]'); return g && themes.some(v => v.id === g.dataset.g) ? g : null; };
document.addEventListener('dragover', e => { const g = target(e); if (g) { e.preventDefault(); g.classList.add('drop'); } });
document.addEventListener('dragleave', e => target(e)?.classList.remove('drop'));
document.addEventListener('drop', e => {
  const g = target(e); if (!g) return; e.preventDefault(); g.classList.remove('drop');
  const wid = e.dataTransfer.getData('text/plain'); if (wid) setTheme(wid, g.dataset.g, true);
});

$('q').addEventListener('input', e => { q = fold(e.target.value.trim()); renderList(); });

async function load() {
  const [w, v, l] = await Promise.all([
    sb.from('pub_works').select('id,title,year,container,importance,is_public,needs_review').range(0, 4999),
    sb.from('pub_facet_values').select('id,slug,label,sort').eq('facet_key', 'themes').order('sort'),
    sb.from('pub_work_facets').select('work_id,value_id').range(0, 19999)
  ]);
  const err = w.error || v.error || l.error;
  if (err) { toast('Chargement impossible : ' + err.message, true); return; }
  works = w.data; themes = v.data;
  const ids = new Set(themes.map(x => x.id));
  links = new Set(l.data.filter(x => ids.has(x.value_id)).map(x => key(x.work_id, x.value_id)));
  render();
}

async function show(session) {
  const ok = session && session.user.id === OWNER;
  $('login').hidden = !!ok; $('app').hidden = !ok; $('who').hidden = !ok;
  if (session && !ok) { $('loginErr').textContent = "Ce compte n'a pas le droit de modifier les publications."; await sb.auth.signOut(); return; }
  if (ok) { $('whoMail').textContent = session.user.email; await load(); }
}
$('loginForm').onsubmit = async e => {
  e.preventDefault(); $('loginErr').textContent = '';
  const { data, error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('pw').value });
  $('pw').value = '';
  if (error) { $('loginErr').textContent = 'Connexion refusée : ' + error.message; return; }
  show(data.session);
};
$('logout').onclick = async () => { await sb.auth.signOut(); works = []; show(null); };
sb.auth.getSession().then(({ data }) => show(data.session));
}
