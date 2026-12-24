{
const sb = supabase.createClient('https://nxkakjbatifbwfugswii.supabase.co', 'sb_publishable_wwlmpLHvWqgZl4E3vw1zEw_zn43nYDB');
const OWNER = '3b159131-2bdc-40ef-a683-8e8b1551560a';
const $ = id => document.getElementById(id);
// Le serveur renvoie au plus 1000 lignes par requête : on lit par tranches.
async function fetchAll(build) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const r = await build().range(from, from + 999);
    if (r.error) return r;
    out.push(...r.data);
    if (r.data.length < 1000) return { data: out, error: null };
  }
}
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
let limp = new Map();        // "work|thème" -> importance propre à ce thème (enregistrée)
const pendI = new Map();     // "work|thème" -> importance en attente
const key = (w, v) => w + '|' + v;
const has = (w, v) => links.has(key(w, v));

function toast(msg, bad) {
  const t = $('toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, bad ? 6000 : 1800);
}

// Ordre d'affichage : importance, puis ordre manuel (glisser-déposer), puis année.
const byOrder = (a, b) => (impOf(a) ?? 9) - (impOf(b) ?? 9)
  || (valD(a, 'sort_order') ?? 1e12) - (valD(b, 'sort_order') ?? 1e12)
  || (b.year ?? 0) - (a.year ?? 0) || a.title.localeCompare(b.title, 'fr');
function shown() {
  let base = works;
  if (current === 'aucun') base = works.filter(w => !themes.some(v => has(w.id, v.id)));
  else if (current === 'verifier') base = works.filter(w => w.needs_review);
  else if (current === 'masques') base = works.filter(w => !w.is_public);
  else if (current !== 'tous') base = works.filter(w => has(w.id, current));
  return base.filter(w => !q || fold(valD(w, 'title') + ' ' + (w.container || '') + ' ' + (w.year || '')).includes(q))
    .sort(byOrder);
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
  $('count').textContent = list.length + ' texte' + (list.length > 1 ? 's' : '') + (inTheme() ? ' · notes 1-2-3 propres à ce thème' : current === 'tous' ? ' · notes 1-2-3 générales (vue « Tous les thèmes »)' : '');
  $('list').innerHTML = list.map(w => { const imp = impOf(w), pub = valD(w, 'is_public');
    return `<div class="row${pub ? '' : ' hidden-w'}${imp ? ' imp' + imp : ''}${dirty(w.id) ? ' dirty' : ''}" data-w="${w.id}">
      <div class="title" draggable="true"><span class="grip" title="Glisser pour déplacer (ordre d'affichage) ou déposer sur un thème" aria-hidden="true">⠿</span><span class="ttext">${esc(valD(w, 'title'))}</span><button class="tedit" data-tedit title="Modifier le titre" aria-label="Modifier le titre"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg></button>${w.container ? ` <small>· ${esc(w.container)}</small>` : ''}</div>
      <div class="ctl">
        ${[1, 2, 3].map(i => `<button class="imp" data-i="${i}" aria-pressed="${imp === i}" title="${inTheme() ? 'Importance dans ce thème' : 'Importance générale (vue « Tous les thèmes »)'} : ${i}">${i}</button>`).join('')}
        <button class="vis" data-vis aria-pressed="${!!pub}" title="${pub ? 'Visible sur le site : cliquer pour masquer' : 'Masqué sur le site : cliquer pour rendre visible'}">${pub ? 'Visible' : 'Masqué'}</button>
        ${valD(w, 'needs_review') ? '<button class="okb" data-ok title="Retirer de « À vérifier » (sans changer la visibilité)">Vérifié</button>' : ''}
        <button class="eye" data-eye title="Aperçu de la fiche" aria-label="Aperçu de la fiche"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg><span>Aperçu</span></button>${w.pdf_url ? `<a class="pdfb" href="${esc(w.pdf_url)}" target="_blank" rel="noopener" title="Ouvrir le PDF">PDF</a>` : ''}
        ${dirty(w.id) ? '<button class="rowsave" data-rowsave title="Enregistrer cette ligne">Enregistrer</button>' : ''}
        <button class="del" data-del title="Supprimer" aria-label="Supprimer"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/></svg></button>
        <span class="year">${esc(w.year ?? '')}</span>
      </div>
      <div class="pills">${themes.map(v => { const [name, c, ink] = look(v);
        return `<button class="pill${ink ? ' ink' : ''}" data-t="${v.id}" aria-pressed="${hasD(w.id, v.id)}"${pendL.has(key(w.id, v.id)) ? ' data-p="1"' : ''} style="--c:${c}">${esc(name)}</button>`; }).join('')}</div>
    </div>`; }).join('') || '<p class="empty">Aucun texte ici.</p>';
}
function render() { renderGroups(); renderList(); }

// Modifications en attente : rien n'est écrit tant qu'on n'a pas cliqué sur « Enregistrer ».
const pendL = new Map();   // "work|value" -> true (ajouter) / false (retirer)
const pendW = new Map();   // id -> { importance?, is_public?, needs_review? }
const hasD = (w, v) => pendL.has(key(w, v)) ? pendL.get(key(w, v)) : has(w, v);
const valD = (w, f) => { const p = pendW.get(w.id); return p && f in p ? p[f] : w[f]; };
const dirty = id => pendW.has(id) || [...pendL.keys(), ...pendI.keys()].some(k => k.startsWith(id + '|'));
const nPending = () => pendL.size + pendW.size + pendI.size;
// Importance : propre au thème dans une vue de thème, générale (« Tous les thèmes ») ailleurs.
const inTheme = () => themes.some(v => v.id === current);
const impOf = w => { if (!inTheme()) return valD(w, 'importance'); const k = key(w.id, current); return pendI.has(k) ? pendI.get(k) : (limp.get(k) ?? null); };
function setImp(w, i) {
  if (!inTheme()) { update(w, { importance: i }); return; }
  const k = key(w.id, current);
  if ((limp.get(k) ?? null) === i) pendI.delete(k); else pendI.set(k, i);
  renderList(); renderSave();
}

function renderSave() {
  const n = nPending();
  $('save').disabled = !n; $('undo').hidden = !n;
  $('save').textContent = n ? `Enregistrer (${n})` : 'Enregistré';
  $('floatbar').hidden = !n; $('fbN').textContent = n + ' modification' + (n > 1 ? 's' : '') + ' en attente';
}
function setTheme(wid, vid, on) {
  const k = key(wid, vid);
  if (has(wid, vid) === on) pendL.delete(k); else pendL.set(k, on);
  renderList(); renderSave();
}
function update(w, patch) {
  const p = { ...(pendW.get(w.id) || {}), ...patch };
  for (const f in p) if (p[f] === w[f]) delete p[f];
  Object.keys(p).length ? pendW.set(w.id, p) : pendW.delete(w.id);
  renderList(); renderSave();
}
async function save(only) {
  if (typeof only !== 'string') only = null;
  if (!nPending() || save.busy) return;
  save.busy = true; $('save').disabled = true; $('save').textContent = 'Enregistrement…';
  let bad = 0, msg = '';
  for (const [k, on] of [...pendL]) {
    if (only && !k.startsWith(only + '|')) continue;
    const [wid, vid] = k.split('|');
    const r = on ? await sb.from('pub_work_facets').insert({ work_id: wid, value_id: vid }).select()
                 : await sb.from('pub_work_facets').delete().eq('work_id', wid).eq('value_id', vid).select();
    if (!r.error && !r.data?.length) r.error = { message: 'refusé par la base (session expirée ?)' };
    if (r.error) { bad++; msg = r.error.message; continue; }
    on ? links.add(k) : (links.delete(k), limp.delete(k), pendI.delete(k)); pendL.delete(k);
  }
  for (const [k, imp] of [...pendI]) {
    if (only && !k.startsWith(only + '|')) continue;
    const [wid, vid] = k.split('|');
    const r = await sb.from('pub_work_facets').update({ importance: imp }).eq('work_id', wid).eq('value_id', vid).select('work_id');
    if (!r.error && !r.data?.length) r.error = { message: 'refusé par la base (session expirée ?)' };
    if (r.error) { bad++; msg = r.error.message; continue; }
    imp == null ? limp.delete(k) : limp.set(k, imp); pendI.delete(k);
  }
  for (const [id, patch] of [...pendW]) {
    if (only && id !== only) continue;
    const r = await sb.from('pub_works').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).select('id');
    if (!r.error && !r.data?.length) r.error = { message: 'refusé par la base (session expirée ?)' };
    if (r.error) { bad++; msg = r.error.message; continue; }
    Object.assign(works.find(w => w.id === id), patch); pendW.delete(id);
  }
  save.busy = false; render(); renderSave();
  bad ? toast(`${bad} modification${bad > 1 ? 's' : ''} non enregistrée${bad > 1 ? 's' : ''} : ${msg}`, true) : toast('Modifications enregistrées');
}
$('save').onclick = () => save();
$('fbSave').onclick = () => save();
$('fbUndo').onclick = () => $('undo').click();
$('undo').onclick = () => { pendL.clear(); pendW.clear(); pendI.clear(); render(); renderSave(); };
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(); } });
window.addEventListener('beforeunload', e => { if (nPending()) { e.preventDefault(); e.returnValue = ''; } });

document.addEventListener('click', e => {
  const fb = e.target.closest('[data-fiche]');
  if (fb) { const g = $('pBody').querySelector('.pgrid'); g.hidden = !g.hidden; fb.setAttribute('aria-expanded', String(!g.hidden)); fb.textContent = g.hidden ? 'Fiche' : 'Masquer la fiche'; return; }
  if (e.target.closest('[data-close]')) { $('prev').hidden = true; $('pBody').innerHTML = ''; $('delbox').hidden = true; $('zset').hidden = true; return; }
  const g = e.target.closest('[data-g]');
  if (g) { current = g.dataset.g; render(); $('list').parentElement.scrollTop = 0; return; }
  const row = e.target.closest('[data-w]'); if (!row) return;
  const w = works.find(x => x.id === row.dataset.w);
  const t = e.target.closest('[data-t]');
  if (t) { setTheme(w.id, t.dataset.t, !hasD(w.id, t.dataset.t)); return; }
  const imp = e.target.closest('[data-i]');
  if (imp) { const i = +imp.dataset.i; setImp(w, impOf(w) === i ? null : i); return; }
  if (e.target.closest('[data-tedit]')) { editTitle(row, w); return; }
  if (e.target.closest('.tinput')) return;
  if (e.target.closest('[data-ok]')) { update(w, { needs_review: false }); return; }
  if (e.target.closest('[data-eye]')) { preview(w); return; }
  if (e.target.closest('[data-del]')) { askDelete(w); return; }
  if (e.target.closest('[data-rowsave]')) { save(w.id); return; }
  if (e.target.closest('[data-vis]')) { const pub = valD(w, 'is_public'); update(w, pub ? { is_public: false } : { is_public: true, needs_review: false }); };
});


// Modifier le titre : crayon ou double-clic ; Entrée valide (en attente d'« Enregistrer »), Échap annule.
function editTitle(row, w) {
  const box = row.querySelector('.title'); if (box.querySelector('.tinput')) return;
  box.draggable = false;
  const ta = document.createElement('textarea');
  ta.className = 'tinput'; ta.value = valD(w, 'title'); ta.rows = 2;
  box.querySelector('.ttext').replaceWith(ta); box.querySelector('.tedit').hidden = true;
  ta.focus(); ta.select();
  let done = false;
  const finish = keep => {
    if (done) return; done = true;
    const v = ta.value.replace(/\s+/g, ' ').trim();
    if (keep && v && v !== valD(w, 'title')) update(w, { title: v }); else renderList();
  };
  ta.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
  });
  ta.addEventListener('blur', () => finish(true));
}
document.addEventListener('dblclick', e => {
  const t = e.target.closest('.list .ttext'); if (!t) return;
  const row = t.closest('[data-w]'); editTitle(row, works.find(x => x.id === row.dataset.w));
});

// Glisser un texte : sur un thème de la colonne de gauche (ranger), ou entre deux lignes (ordre d'affichage).
let dragId = null;
document.addEventListener('dragstart', e => {
  const row = e.target.closest('[data-w]'); if (!row) return;
  dragId = row.dataset.w;
  e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'copyMove'; row.classList.add('dragging');
});
const clearMarks = () => document.querySelectorAll('.drop,.drop-before,.drop-after').forEach(x => x.classList.remove('drop', 'drop-before', 'drop-after'));
document.addEventListener('dragend', e => { e.target.closest('[data-w]')?.classList.remove('dragging'); clearMarks(); dragId = null; });
const target = e => { const g = e.target.closest('[data-g]'); return g && themes.some(v => v.id === g.dataset.g) ? g : null; };
const rowTarget = e => { const r = e.target.closest('.list [data-w]'); return r && r.dataset.w !== dragId ? r : null; };
const after = (e, r) => { const b = r.getBoundingClientRect(); return e.clientY > b.top + b.height / 2; };
document.addEventListener('dragover', e => {
  const g = target(e);
  if (g) { e.preventDefault(); clearMarks(); g.classList.add('drop'); return; }
  const r = rowTarget(e);
  if (r && dragId) { e.preventDefault(); clearMarks(); r.classList.add(after(e, r) ? 'drop-after' : 'drop-before'); }
});
document.addEventListener('drop', e => {
  const g = target(e), r = rowTarget(e), wid = e.dataTransfer.getData('text/plain') || dragId;
  if (!wid || (!g && !r)) return;
  e.preventDefault(); clearMarks();
  if (g) { setTheme(wid, g.dataset.g, true); return; }
  const list = shown().filter(x => x.id !== wid);
  const tw = list.find(x => x.id === r.dataset.w); if (!tw) return;
  const i = list.indexOf(tw) + (after(e, r) ? 1 : 0);
  const prev = list[i - 1], next = list[i];
  const o = x => valD(x, 'sort_order');
  let ord;
  if (prev && next && o(prev) != null && o(next) != null) ord = (o(prev) + o(next)) / 2;
  else if (prev && o(prev) != null) ord = o(prev) + 1000;
  else if (next && o(next) != null) ord = o(next) - 1000;
  else ord = 0;
  // Le texte prend le niveau d'importance de l'endroit où il est déposé.
  const dw = works.find(x => x.id === wid), ti = impOf(tw) ?? null;
  if (inTheme()) { const k = key(wid, current); if ((limp.get(k) ?? null) === ti) pendI.delete(k); else pendI.set(k, ti); update(dw, { sort_order: ord }); }
  else update(dw, { sort_order: ord, importance: ti });
});

function preview(w) {
  const who = (w.creators || []).filter(c => { const r = c.role || c.creatorType; return !r || r === 'author'; })
    .map(c => c.name || [c.first ?? c.firstName, c.last ?? c.lastName].filter(Boolean).join(' ')).filter(Boolean).join(', ');
  const where = [w.container, w.volume && 'vol. ' + w.volume, w.issue && 'n° ' + w.issue, w.pages && 'p. ' + w.pages, w.publisher].filter(Boolean).join(', ');
  const th = themes.filter(v => hasD(w.id, v.id)).map(v => { const [n, c, ink] = look(v); return `<span class="tagp" style="background:${c};${ink ? 'color:#14213d' : ''}">${esc(n)}</span>`; }).join('');
  const link = w.url || (w.doi ? 'https://doi.org/' + w.doi : '');
  const pdf = !!w.pdf_url;
  $('pBody').innerHTML = (pdf ? `<div class="pbar"><span class="pbt"><b>${esc(w.year ?? '')}</b> ${esc(w.title)}</span><button class="second" data-fiche aria-expanded="false">Fiche</button><a class="second" href="${esc(w.pdf_url)}" target="_blank" rel="noopener">Nouvel onglet</a></div>` : '') + `<div class="pgrid"${pdf ? ' hidden' : ''}>
      <div class="pthumb">${w.thumb_url ? `<img src="${esc(w.thumb_url)}" alt="">` : '<div class="pnone">Pas de vignette</div>'}</div>
      <div>
        <p class="pkick">${esc(w.year ?? '')}${w.is_public ? '' : ' · <b>masqué sur le site</b>'}${w.needs_review ? ' · à vérifier' : ''}</p>
        <h2 id="pTitle">${esc(w.title)}</h2>
        ${who ? `<p class="pwho">${esc(who)}</p>` : ''}
        ${where ? `<p class="pwhere"><i>${esc(where)}</i></p>` : ''}
        <div class="pills">${th || '<span class="pwho">Aucun thème</span>'}</div>
        <div class="pact">${w.pdf_url ? `<a class="primary" href="${esc(w.pdf_url)}" target="_blank" rel="noopener">PDF</a>` : ''}${link ? `<a class="primary" href="${esc(link)}" target="_blank" rel="noopener">Lire en ligne</a>` : ''}${w.is_public ? `<a class="second" href="./#p-${w.id.slice(0, 8)}" target="_blank" rel="noopener">Voir sur le site</a>` : ''}</div>
        ${w.abstract ? `<p class="pabs">${esc(w.abstract)}</p>` : ''}
      </div></div>${w.pdf_url ? `<iframe class="pframe" src="${esc(w.pdf_url)}#view=FitH&toolbar=1" title="Document"></iframe>` : ''}`;
  $('prev').classList.toggle('haspdf', !!w.pdf_url); $('prev').hidden = false; $('prev').querySelector('.close').focus();
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('prev').hidden = true; $('delbox').hidden = true; $('zset').hidden = true; } });

// ---- Suppression : de Facette et du site, et si demandé des collections « zacklad » de Zotero ----
const ZUSER = () => localStorage.getItem('zoteroUser') || '3482435';
const ZKEY = () => localStorage.getItem('zoteroKey') || '';
let toDelete = null;
function askDelete(w) {
  toDelete = w;
  const n = (w.zotero_keys || []).length;
  $('delTitle').textContent = w.title;
  $('delInfo').textContent = n ? `${n} notice${n > 1 ? 's' : ''} Zotero liée${n > 1 ? 's' : ''}.` : 'Aucune notice Zotero liée.';
  $('delZot').hidden = !n;
  $('delErr').textContent = '';
  $('delbox').hidden = false; $('delCancel').focus();
}
function zfetch(path, opts = {}) {
  return fetch('https://api.zotero.org/users/' + ZUSER() + path,
    { ...opts, headers: { 'Zotero-API-Key': ZKEY(), 'Zotero-API-Version': '3', ...(opts.headers || {}) } });
}
async function zackladCollections() {
  const keys = [];
  for (let start = 0; ; start += 100) {
    const r = await zfetch(`/collections?limit=100&start=${start}`);
    if (r.status === 403) throw new Error("clé Zotero refusée (vérifiez qu'elle a le droit d'écriture)");
    if (!r.ok) throw new Error('Zotero a répondu ' + r.status);
    const page = await r.json();
    for (const c of page) if (fold(c.data.name).includes('zacklad')) keys.push(c.key);
    if (page.length < 100) break;
  }
  return keys;
}
async function removeFromZotero(w) {
  const cols = await zackladCollections();
  for (const k of w.zotero_keys || []) {
    const g = await zfetch('/items/' + k);
    if (g.status === 404) continue;
    if (!g.ok) throw new Error('lecture de la notice Zotero impossible (' + g.status + ')');
    const item = await g.json();
    const now = item.data.collections || [];
    const keep = now.filter(c => !cols.includes(c));
    if (keep.length === now.length) continue;
    const p = await zfetch('/items/' + k, { method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'If-Unmodified-Since-Version': String(item.version) },
      body: JSON.stringify({ collections: keep }) });
    if (!p.ok) throw new Error('Zotero a refusé la modification (' + p.status + ')');
  }
}
async function doDelete(zot) {
  const w = toDelete; if (!w) return;
  if (zot && !ZKEY()) { $('delbox').hidden = true; openZset("Entrez d'abord votre clé Zotero, puis recommencez la suppression."); return; }
  $('delErr').textContent = 'Suppression…';
  const btns = [...$('delbox').querySelectorAll('button')];
  btns.forEach(b => { b.disabled = true; });
  try {
    if (zot) await removeFromZotero(w);
    const keys = (w.zotero_keys || []).map(k => ({ zotero_key: k, title: w.title }));
    if (keys.length) { const r = await sb.from('pub_ignored_keys').upsert(keys).select(); if (r.error) throw new Error(r.error.message); }
    const d = await sb.from('pub_works').delete().eq('id', w.id).select('id');
    if (d.error) throw new Error(d.error.message);
    if (!d.data?.length) throw new Error('refusé par la base (session expirée ?)');
    works = works.filter(x => x.id !== w.id);
    for (const k of [...links]) if (k.startsWith(w.id + '|')) { links.delete(k); limp.delete(k); pendI.delete(k); }
    for (const k of [...pendL.keys()]) if (k.startsWith(w.id + '|')) pendL.delete(k);
    pendW.delete(w.id);
    $('delbox').hidden = true; render(); renderSave();
    toast(zot ? 'Supprimé de Facette, du site et des collections Zotero « zacklad »' : 'Supprimé de Facette et du site');
  } catch (err) {
    $('delErr').textContent = 'Échec : ' + err.message + ". La publication n'a pas été supprimée de Facette.";
  } finally { btns.forEach(b => { b.disabled = false; }); }
}
$('delSite').onclick = () => doDelete(false);
$('delZot').onclick = () => doDelete(true);
$('delCancel').onclick = () => { $('delbox').hidden = true; };

function openZset(msg) {
  $('zUser').value = ZUSER(); $('zKey').value = ZKEY(); $('zMsg').textContent = msg || '';
  $('zset').hidden = false; $('zKey').focus();
}
$('zopen').onclick = () => openZset();
$('zsave').onclick = async () => {
  localStorage.setItem('zoteroUser', $('zUser').value.trim());
  localStorage.setItem('zoteroKey', $('zKey').value.trim());
  $('zMsg').textContent = 'Vérification…';
  try {
    const r = await zfetch('/collections?limit=1');
    $('zMsg').textContent = r.ok ? 'Clé acceptée par Zotero.' : 'Zotero refuse cette clé (' + r.status + ').';
  } catch { $('zMsg').textContent = 'Zotero ne répond pas.'; }
};
$('zforget').onclick = () => { localStorage.removeItem('zoteroKey'); $('zKey').value = ''; $('zMsg').textContent = 'Clé effacée de ce navigateur.'; };


// ---- Report des années dans Zotero (seulement pour les notices Zotero sans date) ----
$('zyears').onclick = async () => {
  if (!ZKEY()) { openZset("Entrez d'abord votre clé Zotero (avec droit d'écriture), puis cliquez à nouveau sur « Années → Zotero »."); return; }
  const want = new Map();
  for (const w of works) if (w.year) for (const k of w.zotero_keys || []) want.set(k, String(w.year));
  const keys = [...want.keys()];
  const btn = $('zyears'); btn.disabled = true;
  let done = 0, kept = 0, fails = 0;
  try {
    for (let i = 0; i < keys.length; i += 50) {
      btn.textContent = `Zotero… ${Math.min(i + 50, keys.length)}/${keys.length}`;
      const r = await zfetch('/items?limit=50&itemKey=' + keys.slice(i, i + 50).join(','));
      if (r.status === 403) throw new Error("clé Zotero refusée (droit d'écriture ?)");
      if (!r.ok) throw new Error('Zotero a répondu ' + r.status);
      const batch = [];
      for (const it of await r.json()) {
        if ((it.data.date || '').trim()) { kept++; continue; }
        batch.push({ key: it.key, version: it.version, date: want.get(it.key) });
      }
      if (!batch.length) continue;
      const p = await zfetch('/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(batch) });
      if (!p.ok) throw new Error('Zotero a refusé l\'écriture (' + p.status + ')');
      const res = await p.json();
      done += Object.keys(res.success || {}).length + Object.keys(res.unchanged || {}).length;
      fails += Object.keys(res.failed || {}).length;
    }
    toast(`Zotero : ${done} date${done > 1 ? 's' : ''} ajoutée${done > 1 ? 's' : ''}` + (fails ? `, ${fails} refusée${fails > 1 ? 's' : ''}` : '') + ` ; ${kept} notice${kept > 1 ? 's' : ''} avai${kept > 1 ? 'en' : ''}t déjà une date (non modifiée${kept > 1 ? 's' : ''}).`);
  } catch (err) { toast('Échec : ' + err.message); }
  finally { btn.disabled = false; btn.textContent = 'Années → Zotero'; }
};

$('q').addEventListener('input', e => { q = fold(e.target.value.trim()); renderList(); });

async function load() {
  const [w, v, l] = await Promise.all([
    fetchAll(() => sb.from('pub_works').select('id,title,year,container,zotero_keys,pdf_url,sort_order,importance,is_public,needs_review,thumb_url,url,doi,abstract,creators,item_type,volume,issue,pages,publisher').order('id')),
    sb.from('pub_facet_values').select('id,slug,label,sort').eq('facet_key', 'themes').order('sort'),
    fetchAll(() => sb.from('pub_work_facets').select('work_id,value_id,importance').order('work_id').order('value_id'))
  ]);
  const err = w.error || v.error || l.error;
  if (err) { toast('Chargement impossible : ' + err.message, true); return; }
  works = w.data; themes = v.data;
  const ids = new Set(themes.map(x => x.id));
  const tl = l.data.filter(x => ids.has(x.value_id));
  links = new Set(tl.map(x => key(x.work_id, x.value_id)));
  limp = new Map(tl.filter(x => x.importance != null).map(x => [key(x.work_id, x.value_id), x.importance]));
  render(); renderSave();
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
// ---- Mot de passe oublié : e-mail de réinitialisation, puis choix du nouveau mot de passe ----
const loginStep = which => { for (const id of ['loginForm', 'pasteForm', 'newPwForm']) $(id).hidden = id !== which; };
let recovering = /type=recovery/.test(location.hash);
$('forgot').onclick = async () => {
  const email = $('email').value.trim();
  if (!email) { $('loginErr').textContent = "Indiquez d'abord votre adresse e-mail ci-dessus."; $('email').focus(); return; }
  $('loginErr').textContent = '';
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
  if (error) { $('loginErr').textContent = 'Envoi impossible : ' + error.message; return; }
  $('sentTo').textContent = email; loginStep('pasteForm'); $('pasteUrl').focus();
};
$('pasteForm').querySelector('[data-back]').onclick = () => loginStep('loginForm');
$('pasteForm').onsubmit = async e => {
  e.preventDefault(); $('pasteErr').textContent = '';
  const raw = $('pasteUrl').value.trim(), frag = raw.includes('#') ? raw.slice(raw.indexOf('#') + 1) : raw.split('?')[1] || '';
  const p = new URLSearchParams(frag);
  if (p.get('error_description')) { $('pasteErr').textContent = 'Lien refusé : ' + p.get('error_description') + ". Demandez un nouvel e-mail."; return; }
  if (!p.get('access_token') || !p.get('refresh_token')) { $('pasteErr').textContent = "Cette adresse ne contient pas le jeton attendu. Copiez bien l'adresse entière."; return; }
  const { error } = await sb.auth.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token') });
  if (error) { $('pasteErr').textContent = 'Lien refusé : ' + error.message; return; }
  recovering = true; $('login').hidden = false; $('app').hidden = true; loginStep('newPwForm'); $('pw1').focus();
};
$('newPwForm').onsubmit = async e => {
  e.preventDefault(); $('newPwErr').textContent = '';
  if ($('pw1').value !== $('pw2').value) { $('newPwErr').textContent = 'Les deux mots de passe sont différents.'; return; }
  const { error } = await sb.auth.updateUser({ password: $('pw1').value });
  $('pw1').value = $('pw2').value = '';
  if (error) { $('newPwErr').textContent = 'Mot de passe non changé : ' + error.message; return; }
  recovering = false; history.replaceState(null, '', location.pathname); loginStep('loginForm');
  toast('Mot de passe changé. Utilisez-le aussi pour vous connecter dans Facette.');
  const { data } = await sb.auth.getSession(); show(data.session);
};
sb.auth.onAuthStateChange(ev => {
  if (ev === 'PASSWORD_RECOVERY') { recovering = true; $('login').hidden = false; $('app').hidden = true; $('who').hidden = true; loginStep('newPwForm'); }
});
sb.auth.getSession().then(({ data }) => {
  if (recovering && data.session) { $('login').hidden = false; loginStep('newPwForm'); return; }
  show(data.session);
});
}
