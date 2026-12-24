{
const SB_URL = 'https://nxkakjbatifbwfugswii.supabase.co';
const SB_KEY = 'sb_publishable_wwlmpLHvWqgZl4E3vw1zEw_zn43nYDB';
// Le site public ne réutilise jamais la connexion de la page de gestion : il lit toujours en visiteur anonyme.
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'pub-public' } });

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

// Apparence des thèmes (clé = slug de la valeur dans la facette « themes »).
const THEMES = {
  'theorie-du-document': { name: 'Théorie du document', desc: "Documents pour l'action, documentarisation.", c: '#2559c4', icon: '<path d=\'M15 12h-5\' /> <path d=\'M15 8h-5\' /> <path d=\'M19 17V5a2 2 0 0 0-2-2H4\' /> <path d=\'M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3\' />' },
  'systemes-organisation-connaissances': { name: 'Organisation des connaissances', desc: "Systèmes d'organisation des connaissances, web socio-sémantique.", c: '#1d64a8', icon: '<rect x=\'16\' y=\'16\' width=\'6\' height=\'6\' rx=\'1\' /> <rect x=\'2\' y=\'16\' width=\'6\' height=\'6\' rx=\'1\' /> <rect x=\'9\' y=\'2\' width=\'6\' height=\'6\' rx=\'1\' /> <path d=\'M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3\' /> <path d=\'M12 12V8\' />' },
  'stc': { name: 'Transactions coopératives', desc: 'Sémiotique des transactions coopératives (STC).', c: '#6a4fc8', icon: '<path d=\'m11 17 2 2a1 1 0 1 0 3-3\' /> <path d=\'m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4\' /> <path d=\'m21 3 1 11h-2\' /> <path d=\'M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3\' /> <path d=\'M3 4h8\' />' },
  'design-collaboratif': { name: 'Design collaboratif', desc: "Laboratoires d'innovation, recherche-intervention.", c: '#d4483d', icon: '<path d=\'M13 7 8.7 2.7a2.41 2.41 0 0 0-3.4 0L2.7 5.3a2.41 2.41 0 0 0 0 3.4L7 13\' /> <path d=\'m8 6 2-2\' /> <path d=\'m18 16 2-2\' /> <path d=\'m17 11 4.3 4.3c.94.94.94 2.46 0 3.4l-2.6 2.6c-.94.94-2.46.94-3.4 0L11 17\' /> <path d=\'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\' /> <path d=\'m15 5 4 4\' />' },
  'gestion-connaissances': { name: 'Gestion des connaissances', desc: 'Ingénierie et capitalisation des connaissances.', c: '#f2b33d', ink: true, icon: '<path d=\'M12 18V5\' /> <path d=\'M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4\' /> <path d=\'M17.707 6.294A3 3 0 1 0 12 5a3 3 0 1 0-5.707 1.294\' /> <path d=\'M17.996 5.125a4 4 0 0 1 2.526 5.77\' /> <path d=\'M18 18a4 4 0 0 0 2-7.465\' /> <path d=\'M19.967 17.482a4 4 0 1 1-7.967.517 4 4 0 1 1-7.967-.517\' /> <path d=\'M6 18a4 4 0 0 1-2-7.465\' /> <path d=\'M6.004 5.125a4 4 0 0 0-2.526 5.77\' />' },
  'socio-economie-services': { name: 'Socio-économie des services', desc: 'Économie de la fonctionnalité, création de valeur.', c: '#a63d74', icon: '<path d=\'M11 15h2a2 2 0 1 0 0-4h-3c-.6 0-1.1.2-1.4.6L3 17\' /> <path d=\'m7 21 1.6-1.4c.3-.4.8-.6 1.4-.6h4c1.1 0 2.1-.4 2.8-1.2l4.6-4.4a2 2 0 0 0-2.75-2.91l-4.2 3.9\' /> <path d=\'m2 16 6 6\' /> <circle cx=\'16\' cy=\'9\' r=\'2.9\' /> <circle cx=\'6\' cy=\'5\' r=\'3\' />' },
  'humanites-numeriques': { name: 'Humanités numériques', desc: 'Éthique, intelligence artificielle, données.', c: '#3a4a6b', icon: '<path d=\'M12 8V4H8\' /> <rect width=\'16\' height=\'12\' x=\'4\' y=\'8\' rx=\'2\' /> <path d=\'M2 14h2\' /> <path d=\'M20 14h2\' /> <path d=\'M15 13v2\' /> <path d=\'M9 13v2\' />' }
};
const ALL_ICON = '<rect width=\"8\" height=\"18\" x=\"3\" y=\"3\" rx=\"1\" /> <path d=\"M7 3v18\" /> <path d=\"M20.4 18.9c.2.5-.1 1.1-.6 1.3l-1.9.7c-.5.2-1.1-.1-1.3-.6L11.1 5.1c-.2-.5.1-1.1.6-1.3l1.9-.7c.5-.2 1.1.1 1.3.6Z\" />';
const svg = d => `<svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

// Critères pour affiner, dans cet ordre ; « periode » est calculée à partir de l'année.
const ASIDE = ['type', 'periode', 'concepts', 'support', 'coauteurs', 'langue', 'statut'];
const LIMIT = 8;

let openKey = null;
let works = [], facets = [], values = new Map(), byWork = new Map(), timp = new Map();
// Importance : propre au thème quand un thème est choisi, générale sinon.
const impOf = w => theme ? (timp.get(w.id + '|' + theme) ?? null) : (w.importance ?? null);
const byOrder = (a, b) => (impOf(a) ?? 9) - (impOf(b) ?? 9) || (a.sort_order ?? 1e12) - (b.sort_order ?? 1e12) || (b.year ?? 0) - (a.year ?? 0);
const sel = new Map();         // facet_key -> Set(value_id) ; pour « periode », les décennies (« 2010 »)
const expanded = new Set();
let q = '';
let theme = null;              // id de la valeur de thème choisie, ou null pour tous

function authors(w) {
  const a = (w.creators || []).filter(c => c.role === 'author' || c.role === 'contributor');
  return (a.length ? a : (w.creators || [])).map(c => [c.first, c.last].filter(Boolean).join(' ')).join(', ');
}
function where(w) {
  const parts = [];
  if (w.container) parts.push('<i>' + esc(w.container) + '</i>');
  if (w.volume) parts.push('vol. ' + esc(w.volume));
  if (w.issue) parts.push('n° ' + esc(w.issue));
  if (w.pages) parts.push('p. ' + esc(w.pages));
  if (!w.container && w.publisher) parts.push(esc(w.publisher));
  return parts.join(', ');
}
function vals(w, key) { return (byWork.get(w.id) || []).map(id => values.get(id)).filter(v => v && v.facet_key === key); }
const decade = w => w.year ? String(Math.floor(w.year / 10) * 10) : null;
function themeOf(w) { const v = theme ? values.get(theme) : vals(w, 'themes')[0]; return v ? THEMES[v.slug] : null; }
function thumb(w, big) {
  if (w.thumb_url) return `<img src="${esc(w.thumb_url)}" alt="" loading="lazy">`;
  return `<div class="ph"><i></i><i style="width:60%"></i><i style="width:72%"></i><i style="width:50%"></i>${big ? '<i style="width:66%"></i><i style="width:40%"></i>' : ''}</div>`;
}

function matches(w, skipKey) {
  if (q) {
    const hay = fold([w.title, authors(w), w.container, w.publisher, w.abstract, w.year].join(' '));
    if (!q.split(/\s+/).every(t => hay.includes(t))) return false;
  }
  const mine = new Set(byWork.get(w.id) || []);
  if (theme && skipKey !== 'themes' && !mine.has(theme)) return false;
  for (const [k, set] of sel) {
    if (k === skipKey || !set.size) continue;
    if (k === 'periode') { if (!set.has(decade(w))) return false; continue; }
    if (![...set].some(id => mine.has(id))) return false;
  }
  return true;
}

function renderThemes() {
  const pool = works.filter(w => matches(w, 'themes'));
  const tvals = [...values.values()].filter(v => v.facet_key === 'themes' && THEMES[v.slug]).sort((a, b) => a.sort - b.sort);
  const tile = (id, t, n) => {
    const on = theme === id || (id === null && theme === null);
    return `<button class="tile${t.ink ? ' dark-ink' : ''}${theme && !on ? ' dim' : ''}" data-theme="${id ?? ''}" aria-pressed="${on}" style="background:${t.c};--c:${t.c}">
      <span class="top-row">${svg(t.icon)}<span class="n">${n}</span></span>
      <span class="name">${esc(t.name)}</span><span class="desc">${esc(t.desc)}</span></button>`;
  };
  $('themes').innerHTML = tvals.map(v => tile(v.id, THEMES[v.slug], pool.filter(w => (byWork.get(w.id) || []).includes(v.id)).length)).join('')
    + tile(null, { name: 'Tous les thèmes', desc: "Parcourir l'ensemble des articles, chapitres et ouvrages.", c: '#14213d', icon: ALL_ICON }, pool.length);
}

function renderFacets() {
  const t = theme ? THEMES[values.get(theme)?.slug] : null;
  const color = t ? t.c : '#2559c4';
  const groups = ASIDE.map(key => {
    const label = key === 'periode' ? 'Période' : facets.find(f => f.key === key)?.label;
    if (!label) return '';
    const chosen = sel.get(key) || new Set();
    let list;
    if (key === 'periode') {
      const counts = new Map();
      for (const w of works) if (matches(w, key)) { const d = decade(w); if (d) counts.set(d, (counts.get(d) || 0) + 1); }
      list = [...new Set([...counts.keys(), ...chosen])].sort().reverse()
        .map(d => ({ id: d, label: d + '–' + (d === '2020' ? '2026' : String(+d + 9)), n: counts.get(d) || 0 }));
    } else {
      const counts = new Map();
      for (const w of works) if (matches(w, key)) for (const v of vals(w, key)) counts.set(v.id, (counts.get(v.id) || 0) + 1);
      list = [...values.values()].filter(v => v.facet_key === key && (counts.get(v.id) || chosen.has(v.id)))
        .map(v => ({ id: v.id, label: v.label, n: counts.get(v.id) || 0, sort: v.sort }))
        .sort((a, b) => ['type', 'statut', 'langue'].includes(key) ? a.sort - b.sort : b.n - a.n || a.label.localeCompare(b.label, 'fr'));
    }
    if (!list.length || (key === 'statut' && list.length === 1 && !chosen.size)) return '';
    const open = openKey === key;
    const names = list.filter(x => chosen.has(x.id)).map(x => x.label);
    const sum = names.length === 1 ? names[0] : names.length ? names.length + ' choisis' : '';
    return `<div class="dd${open ? ' open' : ''}${chosen.size ? ' on' : ''}" style="--c:${color}">
      <button class="dd-b" data-dd="${key}" aria-expanded="${open}"><span>${esc(label)}</span>${sum ? `<b>${esc(sum)}</b>` : ''}<i aria-hidden="true">▾</i></button>
      ${open ? `<div class="menu" role="listbox" aria-multiselectable="true">
        ${list.map(x => `<button class="opt" role="option" data-f="${key}" data-v="${esc(x.id)}" aria-selected="${chosen.has(x.id)}"><i></i><span>${esc(x.label)}</span><small>${x.n}</small></button>`).join('')}
        <p class="hint">Clic : une valeur. ⌘-clic (Ctrl-clic) : plusieurs.</p></div>` : ''}
    </div>`;
  }).join('');
  $('facets').innerHTML = groups;
}

function renderList() {
  const res = works.filter(w => matches(w)).sort(byOrder);
  $('count').innerHTML = `<b>${res.length}</b> publication${res.length > 1 ? 's' : ''}${res.length !== works.length ? ' sur ' + works.length : ''}`;
  $('list').innerHTML = res.map(w => {
    const t = themeOf(w), c = t ? t.c : '#2559c4';
    const type = vals(w, 'type')[0];
    const tags = vals(w, 'themes').filter(v => THEMES[v.slug]).map(v => `<span class="tag" style="background:${THEMES[v.slug].c};${THEMES[v.slug].ink ? 'color:#14213d' : ''}">${esc(THEMES[v.slug].name)}</span>`).join('');
    return `<article class="card${impOf(w) ? ' imp' + impOf(w) : ''}" tabindex="0" data-id="${esc(w.id)}" style="--c:${c}">
      <div class="head"><div class="thumb">${thumb(w)}</div>
        <div><p class="kicker">${w.year ? esc(w.year) + ' · ' : ''}${esc(type ? type.label : '')}</p>
        <h3>${esc(w.title)}</h3><p class="who">${esc(authors(w))}</p></div></div>
      <p class="apa" id="apa-${esc(w.id)}" hidden>${citation(w).html}</p>
      <div class="tags">${tags}</div>
      <div class="acts"><button data-open aria-label="Aperçu de la fiche">Aperçu</button>${w.pdf_public && w.pdf_url ? `<a href="${esc(w.pdf_url)}" target="_blank" rel="noopener">PDF</a>` : ''}${w.url ? `<a href="${esc(w.url)}" target="_blank" rel="noopener">Lire en ligne</a>` : ''}<button data-apa="${esc(w.id)}" aria-expanded="false">Voir la référence APA</button><button data-copy="${esc(w.id)}">Copier la référence</button></div>
    </article>`;
  }).join('') || '<p class="empty">Aucune publication ne correspond.</p>';
  const chips = [];
  if (theme) chips.push({ f: 'themes', v: theme, label: THEMES[values.get(theme)?.slug]?.name || '' });
  for (const [k, s] of sel) for (const id of s) chips.push({ f: k, v: id, label: k === 'periode' ? id + 's' : values.get(id)?.label });
  $('chips').innerHTML = chips.map(c => `<button data-chip="${esc(c.f)}" data-v="${esc(c.v)}">${esc(c.label)} ×</button>`).join('');
  $('reset').hidden = !chips.length && !q;
}
function render() { renderThemes(); renderFacets(); renderList(); }

async function copyCitation(w, btn, box) {
  const { text, html } = citation(w);
  let ok = false;
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
    } else { await navigator.clipboard.writeText(text); }
    ok = true;
  } catch {}
  if (!ok && box) {
    box.hidden = false;
    const r = document.createRange(); r.selectNodeContents(box);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    try { ok = document.execCommand('copy'); } catch {}
    s.removeAllRanges();
  }
  btn.textContent = ok ? 'Référence APA copiée' : 'Sélectionnez la référence';
}

function initials(first) {
  return String(first || '').trim().split(/\s+/).filter(Boolean)
    .map(part => part.split('-').map(p => p ? p[0].toUpperCase() + '.' : '').join('-')).join(' ');
}
function nameList(people) {
  const n = people.map(c => [c.last, initials(c.first)].filter(Boolean).join(', '));
  if (n.length <= 1) return n.join('');
  if (n.length <= 20) return n.slice(0, -1).join(', ') + ', & ' + n[n.length - 1];
  return n.slice(0, 19).join(', ') + ', … ' + n[n.length - 1];
}
function editorsIn(people) {
  const n = people.map(c => [initials(c.first), c.last].filter(Boolean).join(' '));
  const list = n.length <= 2 ? n.join(' & ') : n.slice(0, -1).join(', ') + ', & ' + n[n.length - 1];
  return list + (n.length > 1 ? ' (Éds.)' : ' (Éd.)');
}
function citation(w) {
  const cr = w.creators || [];
  const authors = cr.filter(c => ['author', 'contributor', 'presenter', 'interviewee'].includes(c.role));
  const editors = cr.filter(c => c.role === 'editor' || c.role === 'seriesEditor');
  const T = w.item_type || '';
  const parts = [], H = [];   // texte brut / HTML
  const add = (t, h) => { parts.push(t); H.push(h ?? esc(t)); };
  const it = t => ['<i>' + esc(t) + '</i>', t];
  const end = s => /[.?!]$/.test(s) ? s : s + '.';

  // Auteurs (ou éditeurs pour un ouvrage collectif sans auteur)
  let who = authors.length ? nameList(authors) : (T === 'book' && editors.length ? nameList(editors) + (editors.length > 1 ? ' (Éds.)' : ' (Éd.)') : '');
  if (who) add(end(who) + ' ');
  add('(' + (w.year || 's. d.') + '). ');

  const title = (w.title || '').trim();
  const pages = w.pages ? String(w.pages).replace(/-/g, '–') : '';
  const titleItalic = ['book', 'report', 'thesis', 'webpage', 'presentation', 'document', 'manuscript'].includes(T) || (!w.container && T !== 'journalArticle');
  if (titleItalic) { const [h, t] = it(title); add(t, h); } else add(title);
  const suffix = { thesis: ' [Thèse de doctorat' + (w.publisher ? ', ' + w.publisher : '') + ']', presentation: ' [Présentation]', manuscript: ' [Manuscrit non publié]' }[T];
  if (suffix) add(suffix);
  add(/[.?!]$/.test(title) ? ' ' : '. ');

  if (T === 'journalArticle' && w.container) {
    const [h, t] = it(w.container); add(t, h);
    if (w.volume) { add(', '); const [hv, tv] = it(w.volume); add(tv, hv); }
    if (w.issue) add('(' + w.issue + ')');
    if (pages) add(', ' + pages);
    add('. ');
  } else if ((T === 'bookSection' || T === 'encyclopediaArticle' || T === 'conferencePaper') && w.container) {
    add('In ' + (editors.length ? editorsIn(editors) + ', ' : ''));
    const [h, t] = it(w.container); add(t, h);
    add(pages ? ' (p. ' + pages + '). ' : '. ');
    if (w.publisher) add(end(w.publisher) + ' ');
  } else {
    if (w.container && !titleItalic) { const [h, t] = it(w.container); add(t + '. ', h + '. '); }
    else if (w.container && T === 'webpage') add(end(w.container) + ' ');
    if (w.publisher && T !== 'thesis') add(end(w.publisher) + ' ');
  }
  const link = w.doi ? 'https://doi.org/' + w.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '') : (w.url || '');
  if (link) add(link);
  const text = parts.join('').replace(/\s+/g, ' ').trim();
  const html = H.join('').replace(/\s+/g, ' ').trim();
  return { text, html };
}

function openDetail(id) {
  const w = works.find(x => x.id === id); if (!w) return;
  const t = themeOf(w);
  const facetRows = facets.filter(f => f.key !== 'statut').map(f => {
    const v = vals(w, f.key); return v.length ? `<p class="meta"><b>${esc(f.label)}</b> : ${v.map(x => esc(x.label)).join(', ')}</p>` : '';
  }).join('');
  const links = [
    w.pdf_public && w.pdf_url ? `<a class="primary" href="${esc(w.pdf_url)}" data-view="${esc(w.id)}">Lire le PDF</a><a class="second" href="${esc(w.pdf_url)}" download>Télécharger le PDF</a>` : '',
    w.url ? `<a class="${w.pdf_public && w.pdf_url ? 'second' : 'primary'}" href="${esc(w.url)}" target="_blank" rel="noopener">Lire en ligne</a>` : '',
    w.doi && !(w.url || '').includes(w.doi) ? `<a class="second" href="https://doi.org/${esc(w.doi)}" target="_blank" rel="noopener">DOI</a>` : '',
    w.dropbox_url ? `<a class="second" href="${esc(w.dropbox_url)}" target="_blank" rel="noopener">Copie Dropbox</a>` : '',
    `<button class="second" id="copyCite">Copier la référence</button>`
  ].join('');
  $('dBody').innerHTML = `<div class="dgrid" style="--c:${t ? t.c : '#2559c4'}">
    <div class="dprev">${thumb(w, true)}</div>
    <div><p class="kicker">${w.year ? esc(w.year) : ''}</p><h2 id="dTitle">${esc(w.title)}</h2>
      <p class="meta">${esc(authors(w))}</p>
      <p class="meta">${where(w)}</p>
      <div class="actions">${links}</div>
      ${facetRows}
      ${w.abstract ? `<p class="abstract">${esc(w.abstract)}</p>` : ''}
      <p class="cite" id="citeText">${citation(w).html}</p>
    </div></div>`;
  $('detail').hidden = false;
  history.replaceState(null, '', '#p-' + w.id.slice(0, 8));
  $('copyCite').onclick = () => copyCitation(w, $('copyCite'), $('citeText'));
}
function openViewer(id) {
  const w = works.find(x => x.id === id); if (!w) return;
  if (!(w.pdf_public && w.pdf_url)) { openDetail(id); return; }
  $('vTitle').textContent = w.title;
  $('vDl').href = w.pdf_url; $('vTab').href = w.pdf_url;
  $('vFrame').src = w.pdf_url + '#view=FitH';
  $('vInfo').onclick = () => { closeViewer(); openDetail(id); };
  $('viewer').hidden = false; $('viewer').querySelector('.close').focus();
}
function closeViewer() { $('viewer').hidden = true; $('vFrame').src = 'about:blank'; }
function closeDetail() { $('detail').hidden = true; history.replaceState(null, '', location.pathname); }

document.addEventListener('click', e => {
  if (openKey && !e.target.closest('.dd')) { openKey = null; renderFacets(); }
  const dd = e.target.closest('[data-dd]');
  if (dd) { openKey = openKey === dd.dataset.dd ? null : dd.dataset.dd; renderFacets(); return; }
  const tl = e.target.closest('[data-theme]');
  if (tl) { const id = tl.dataset.theme || null; theme = theme === id ? null : id; render(); return; }
  const ap = e.target.closest('[data-apa]');
  if (ap) { const box = $('apa-' + ap.dataset.apa); box.hidden = !box.hidden; ap.setAttribute('aria-expanded', !box.hidden); ap.textContent = box.hidden ? 'Voir la référence APA' : 'Masquer la référence APA'; return; }
  const cp = e.target.closest('[data-copy]');
  if (cp) { const w = works.find(x => x.id === cp.dataset.copy); if (w) copyCitation(w, cp, $('apa-' + w.id)); return; }
  const ch = e.target.closest('[data-chip]');
  if (ch) { if (ch.dataset.chip === 'themes') theme = null; else sel.get(ch.dataset.chip)?.delete(ch.dataset.v); render(); return; }
  const fb = e.target.closest('[data-f][data-v]');
  if (fb) {
    const k = fb.dataset.f, id = fb.dataset.v;
    if (!sel.has(k)) sel.set(k, new Set());
    const s = sel.get(k);
    if (e.metaKey || e.ctrlKey || e.shiftKey) { s.has(id) ? s.delete(id) : s.add(id); }
    else if (s.has(id) && s.size === 1) { s.clear(); }
    else { s.clear(); s.add(id); }
    if (!(e.metaKey || e.ctrlKey || e.shiftKey)) openKey = null;
    render(); return;
  }
  const more = e.target.closest('[data-more]');
  if (more) { const k = more.dataset.more; expanded.has(k) ? expanded.delete(k) : expanded.add(k); renderFacets(); return; }
  if (e.target.closest('[data-vclose]')) { closeViewer(); return; }
  const op = e.target.closest('[data-open]');
  if (op) { openViewer(op.closest('.card').dataset.id); return; }
  const vp = e.target.closest('[data-view]');
  if (vp) { e.preventDefault(); const id = vp.dataset.view; closeDetail(); openViewer(id); return; }
  if (e.target.closest('a')) return;
  const card = e.target.closest('.card');
  if (card) { openDetail(card.dataset.id); return; }
  if (e.target.closest('[data-close]')) closeDetail();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && openKey) { openKey = null; renderFacets(); return; }
  if (e.key === 'Escape' && !$('viewer').hidden) { closeViewer(); return; }
  if (e.key === 'Escape' && !$('detail').hidden) closeDetail();
  if (e.key === 'Enter' && e.target.classList?.contains('card')) openDetail(e.target.dataset.id);
});
$('q').addEventListener('input', e => { q = fold(e.target.value.trim()); render(); });
$('reset').onclick = () => { sel.clear(); theme = null; q = ''; $('q').value = ''; render(); };

async function load() {
  const [w, f, v, l] = await Promise.all([
    sb.from('pub_works').select('*').eq('is_public', true).order('year', { ascending: false, nullsFirst: false }),
    sb.from('pub_facets').select('*').order('sort'),
    sb.from('pub_facet_values').select('*'),
    fetchAll(() => sb.from('pub_work_facets').select('work_id,value_id,importance').order('work_id').order('value_id'))
  ]);
  const err = [w, f, v, l].find(r => r.error);
  if (err) { $('count').textContent = "Les publications n'ont pas pu être chargées."; console.error(err.error); return; }
  // Ordre par défaut : importance 1, 2, 3 (fixée dans le back-office), puis les autres ; à importance égale, les plus récentes.
  works = w.data; facets = f.data;
  v.data.forEach(x => values.set(x.id, x));
  l.data.forEach(x => { if (!byWork.has(x.work_id)) byWork.set(x.work_id, []); byWork.get(x.work_id).push(x.value_id); if (x.importance != null) timp.set(x.work_id + '|' + x.value_id, x.importance); });
  render();
  const m = location.hash.match(/^#p-([0-9a-f]{8})/);
  if (m) { const hit = works.find(x => x.id.startsWith(m[1])); if (hit) openDetail(hit.id); }
}
load();
}
