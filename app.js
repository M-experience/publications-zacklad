{
const SB_URL = 'https://nxkakjbatifbwfugswii.supabase.co';
const SB_KEY = 'sb_publishable_wwlmpLHvWqgZl4E3vw1zEw_zn43nYDB';
const sb = supabase.createClient(SB_URL, SB_KEY);

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Facettes affichées dans le panneau, dans cet ordre (le statut est masqué tant que tout est « publié »).
const SHOWN = ['themes', 'type', 'annee', 'concepts', 'support', 'coauteurs', 'langue', 'statut'];
const LIMIT = 8;

let works = [], facets = [], values = new Map(), byWork = new Map();
const sel = new Map();         // facet_key -> Set(value_id)
const expanded = new Set();
let q = '';

function authors(w) {
  const a = (w.creators || []).filter(c => c.role === 'author' || c.role === 'contributor');
  const list = (a.length ? a : (w.creators || [])).map(c => [c.first, c.last].filter(Boolean).join(' '));
  return list.join(', ');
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
function thumb(w, big) {
  if (w.thumb_url) return `<img src="${esc(w.thumb_url)}" alt="" loading="lazy">`;
  const t = vals(w, 'type')[0];
  return `<div class="ph"><span>${esc(t ? t.label : '')}</span>${esc(big ? w.title : (w.title || '').slice(0, 70))}<span>${esc(w.year || '')}</span></div>`;
}

function matches(w, skipKey) {
  if (q) {
    const hay = fold([w.title, authors(w), w.container, w.publisher, w.abstract, w.year].join(' '));
    if (!q.split(/\s+/).every(t => hay.includes(t))) return false;
  }
  const mine = new Set(byWork.get(w.id) || []);
  for (const [k, set] of sel) {
    if (k === skipKey || !set.size) continue;
    if (![...set].some(id => mine.has(id))) return false;
  }
  return true;
}

function renderFacets() {
  const html = facets.filter(f => SHOWN.includes(f.key)).sort((a, b) => SHOWN.indexOf(a.key) - SHOWN.indexOf(b.key)).map(f => {
    const counts = new Map();
    for (const w of works) if (matches(w, f.key)) for (const v of vals(w, f.key)) counts.set(v.id, (counts.get(v.id) || 0) + 1);
    const chosen = sel.get(f.key) || new Set();
    let list = [...values.values()].filter(v => v.facet_key === f.key && (counts.get(v.id) || chosen.has(v.id)));
    if (!list.length) return '';
    if (f.key === 'statut' && list.length === 1 && !chosen.size) return '';
    list.sort((a, b) => f.key === 'annee' ? b.label.localeCompare(a.label)
      : ['type', 'statut', 'langue', 'themes'].includes(f.key) ? a.sort - b.sort
      : (counts.get(b.id) || 0) - (counts.get(a.id) || 0) || a.label.localeCompare(b.label, 'fr'));
    const all = expanded.has(f.key);
    const shown = all ? list : list.slice(0, LIMIT);
    return `<details class="facet" ${['themes', 'type', 'annee'].includes(f.key) || chosen.size ? 'open' : ''}>
      <summary>${esc(f.label)}</summary>
      <ul>${shown.map(v => `<li><button data-v="${esc(v.id)}" data-f="${esc(f.key)}" aria-pressed="${chosen.has(v.id)}"><span>${esc(v.label)}</span><span class="n">${counts.get(v.id) || 0}</span></button></li>`).join('')}</ul>
      ${list.length > LIMIT ? `<button class="more" data-more="${esc(f.key)}">${all ? 'Moins' : 'Voir les ' + list.length}</button>` : ''}
    </details>`;
  }).join('');
  const open = new Set([...document.querySelectorAll('.facet[open] summary')].map(s => s.textContent));
  $('facets').innerHTML = html + '<p class="hint">Clic : une seule valeur par filtre. ⌘-clic (Ctrl-clic sous Windows) ou Maj-clic : plusieurs valeurs.</p>';
  if (open.size) document.querySelectorAll('.facet summary').forEach(s => { if (open.has(s.textContent)) s.parentElement.open = true; });
}

function renderList() {
  const res = works.filter(w => matches(w));
  $('count').innerHTML = `<b>${res.length}</b> publication${res.length > 1 ? 's' : ''}${res.length !== works.length ? ' sur ' + works.length : ''}`;
  $('list').innerHTML = res.map(w => {
    const short = l => l.replace(/\s*\(.*\)\s*$/, '');
    const tags = [...vals(w, 'themes').map(v => `<span class="tag theme">${esc(short(v.label))}</span>`),
                  ...vals(w, 'concepts').map(v => `<span class="tag">${esc(v.label)}</span>`),
                  ...vals(w, 'type').map(v => `<span class="tag">${esc(v.label)}</span>`)].join('');
    return `<li class="item" tabindex="0" data-id="${esc(w.id)}">
      <div class="thumb">${thumb(w)}</div>
      <div><h2>${esc(w.title)}</h2>
        <p class="meta">${w.year ? `<span class="year">${esc(w.year)}</span> · ` : ''}${esc(authors(w))}</p>
        <p class="meta">${where(w)}</p>
        <div class="tags">${tags}</div>
        <p class="apa">${citation(w).html}</p></div></li>`;
  }).join('') || '<li class="meta">Aucune publication ne correspond.</li>';
  const chips = [...sel].flatMap(([k, s]) => [...s].map(id => values.get(id))).filter(Boolean);
  $('chips').innerHTML = chips.map(v => `<button data-v="${esc(v.id)}" data-f="${esc(v.facet_key)}">${esc(v.label)} ×</button>`).join('');
  $('reset').hidden = !chips.length && !q;
}
function render() { renderFacets(); renderList(); }

// Référence au format APA 7 (comme le style « American Psychological Association 7th edition » de Zotero).
// Renvoie { html, text } : l'italique est conservé quand on colle dans un traitement de texte.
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
  const facetRows = facets.filter(f => !['statut'].includes(f.key)).map(f => {
    const v = vals(w, f.key); return v.length ? `<p class="meta"><b>${esc(f.label)}</b> : ${v.map(x => esc(x.label)).join(', ')}</p>` : '';
  }).join('');
  const links = [
    w.pdf_public && w.pdf_url ? `<a class="primary" href="${esc(w.pdf_url)}" target="_blank" rel="noopener">Lire le PDF</a>` : '',
    w.url ? `<a class="${w.pdf_public && w.pdf_url ? 'second' : 'primary'}" href="${esc(w.url)}" target="_blank" rel="noopener">Lire en ligne</a>` : '',
    w.doi && !(w.url || '').includes(w.doi) ? `<a class="second" href="https://doi.org/${esc(w.doi)}" target="_blank" rel="noopener">DOI</a>` : '',
    w.dropbox_url ? `<a class="second" href="${esc(w.dropbox_url)}" target="_blank" rel="noopener">Copie Dropbox</a>` : '',
    `<button class="second" id="copyCite">Copier la référence</button>`
  ].join('');
  $('dBody').innerHTML = `<div class="dgrid">
    <div class="dprev">${thumb(w, true)}</div>
    <div><h2 id="dTitle">${esc(w.title)}</h2>
      <p class="meta">${esc(authors(w))}</p>
      <p class="meta">${w.year ? `<span class="year">${esc(w.year)}</span> · ` : ''}${where(w)}</p>
      <div class="actions">${links}</div>
      ${facetRows}
      ${w.abstract ? `<p class="abstract">${esc(w.abstract)}</p>` : ''}
      <p class="cite" id="citeText">${citation(w).html}</p>
    </div></div>`;
  $('detail').hidden = false;
  history.replaceState(null, '', '#p-' + w.id.slice(0, 8));
  $('copyCite').onclick = async () => {
    const { text, html } = citation(w);
    let ok = false;
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' })
        })]);
      } else { await navigator.clipboard.writeText(text); }
      ok = true;
    } catch {}
    if (!ok) {
      // Repli (page en http) : on sélectionne la référence mise en forme et on la copie, italique compris.
      const box = $('citeText');
      const r = document.createRange(); r.selectNodeContents(box);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      try { ok = document.execCommand('copy'); } catch {}
      sel.removeAllRanges();
    }
    $('copyCite').textContent = ok ? 'Référence APA copiée' : 'Sélectionnez la référence ci-dessous';
  };
}
function closeDetail() { $('detail').hidden = true; history.replaceState(null, '', location.pathname); }

document.addEventListener('click', e => {
  const fb = e.target.closest('[data-v]');
  if (fb) {
    const k = fb.dataset.f, id = fb.dataset.v;
    if (!sel.has(k)) sel.set(k, new Set());
    const s = sel.get(k);
    const multi = e.metaKey || e.ctrlKey || e.shiftKey || fb.closest('#chips');
    if (multi) { s.has(id) ? s.delete(id) : s.add(id); }       // ⌘/Ctrl/Maj-clic (ou pastille) : ajoute ou retire
    else if (s.has(id) && s.size === 1) { s.clear(); }          // clic sur la seule valeur choisie : la retire
    else { s.clear(); s.add(id); }                              // clic simple : remplace la sélection de cette facette
    render(); return;
  }
  const more = e.target.closest('[data-more]');
  if (more) { const k = more.dataset.more; expanded.has(k) ? expanded.delete(k) : expanded.add(k); renderFacets(); return; }
  const it = e.target.closest('.item');
  if (it) { openDetail(it.dataset.id); return; }
  if (e.target.closest('[data-close]')) closeDetail();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('detail').hidden) closeDetail();
  if (e.key === 'Enter' && e.target.classList?.contains('item')) openDetail(e.target.dataset.id);
});
$('q').addEventListener('input', e => { q = fold(e.target.value.trim()); renderList(); renderFacets(); });
$('reset').onclick = () => { sel.clear(); q = ''; $('q').value = ''; render(); };
$('toggleFacets').onclick = () => $('facets').classList.toggle('open');

async function load() {
  const [w, f, v, l] = await Promise.all([
    sb.from('pub_works').select('*').order('year', { ascending: false, nullsFirst: false }),
    sb.from('pub_facets').select('*').order('sort'),
    sb.from('pub_facet_values').select('*'),
    sb.from('pub_work_facets').select('work_id,value_id').range(0, 19999)
  ]);
  const err = [w, f, v, l].find(r => r.error);
  if (err) { $('count').textContent = 'Les publications n\'ont pas pu être chargées.'; console.error(err.error); return; }
  works = w.data; facets = f.data;
  v.data.forEach(x => values.set(x.id, x));
  l.data.forEach(x => { if (!byWork.has(x.work_id)) byWork.set(x.work_id, []); byWork.get(x.work_id).push(x.value_id); });
  render();
  const m = location.hash.match(/^#p-([0-9a-f]{8})/);
  if (m) { const hit = works.find(x => x.id.startsWith(m[1])); if (hit) openDetail(hit.id); }
}
load();
}
