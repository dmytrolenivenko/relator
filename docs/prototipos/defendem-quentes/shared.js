// Shared helpers of the three prototypes. Real data from data.js (docs/prototipos/defendem-quentes/build.mjs); nothing here is invented.
const D = window.DATA;
const Q = new URLSearchParams(location.search);
const P = Object.fromEntries(D.parties.map(p => [p.code, p]));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const THEME = D.themes.find(t => t.key === Q.get('t')) ?? D.themes[0];
const SEED = Number(Q.get('s')) || Math.floor(Math.random() * 1e9);

/** A shuffle seeded per visit (the site draws the order of the parties at random, never editorially). */
function shuffle(xs, seed) {
  let a = seed >>> 0; const out = [...xs];
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const ORDER = shuffle(D.parties.map(p => p.code), SEED);

/** A party's face: the port of the site's «Pontos» people (features/vota-tu/pontos.ts). `silent` draws the empty dashed ring instead. */
function face(code, r = 14, mood = 'smile', silent = false) {
  const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25), cx = w / 2, cy = r * 1.12, k = r / 26, f = n => Math.round(n * 100) / 100, INK = '#1C2621';
  if (silent) return `<span class="f"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><circle class="ring" cx="${cx}" cy="${f(cy)}" r="${r}"/><path d="M${f(cx - 3.4 * k)} ${f(cy + .22 * r)}H${f(cx + 3.4 * k)}" stroke="${'#8B958E'}" stroke-width="${f(1.8 * k)}" stroke-linecap="round"/></svg></span>`;
  const fill = P[code]?.color ?? '#8B958E', ey = cy - .1 * r, my = cy + .26 * r, P_ = (a, b) => `${f(cx + a * k)} ${f(my + b * k)}`;
  const hand = x => `<circle cx="${f(x)}" cy="${f(cy + .38 * r)}" r="${f(6 * k)}" fill="${fill}"/><circle cx="${f(x)}" cy="${f(cy + .38 * r)}" r="${f(6 * k)}" fill="${INK}" opacity=".18"/>`;
  let s = `<ellipse cx="${cx}" cy="${f(cy + r)}" rx="${f(22 * k)}" ry="${f(3.7 * k)}" fill="${INK}" opacity=".12"/>` + hand(cx - 1.02 * r) + hand(cx + 1.02 * r);
  s += `<circle cx="${cx}" cy="${f(cy)}" r="${r}" fill="${fill}"/><circle cx="${f(cx - .38 * r)}" cy="${f(cy - .44 * r)}" r="${f(.2 * r)}" fill="#fff" opacity=".25"/>`;
  for (const d of [-1, 1]) s += `<circle cx="${f(cx + d * .56 * r)}" cy="${f(cy + .18 * r)}" r="${f(3.9 * k)}" fill="#F08F7F" opacity=".4"/>`;
  for (const d of [-1, 1]) s += `<g class="pp-eye"><ellipse cx="${f(cx + d * .3 * r)}" cy="${f(ey)}" rx="${f(2.9 * k)}" ry="${f(3.8 * k)}" fill="${INK}"/></g>`;
  s += mood === 'grin'
    ? `<path d="M${P_(-5.8, -1.2)}Q${P_(0, 8.2)} ${P_(5.8, -1.2)}Z" fill="${INK}"/>`
    : `<path d="M${P_(-4.7, -.6)}Q${P_(0, 3.9)} ${P_(4.7, -.6)}" stroke="${INK}" stroke-width="${f(2.1 * k)}" fill="none" stroke-linecap="round"/>`;
  return `<span class="f"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${s}</svg></span>`;
}

/** The quote exactly as written; only its first words are set in bold (up to the first comma or colon, else six words). Text never changes. */
function lead(q) {
  const m = q.match(/^(.{12,70}?)([,:;])/);
  const i = m ? m[1].length + 1 : q.split(/\s+/).slice(0, 6).join(' ').length;
  return `<b>${esc(q.slice(0, i))}</b>${esc(q.slice(i))}`;
}
const pdf = (code, g) => `${P[code].url}#page=${g}`;
const pageLink = e => `<a class="pg" href="${esc(pdf(e.p, e.g))}" target="_blank" rel="noopener" aria-label="Abrir a página ${e.g} do programa">pág. ${e.g}</a>`;

/** Quotes of the open theme: by topic id → party code → entries (page order). */
function board(theme = THEME) {
  const topics = theme.topics.map(t => ({ ...t, by: {}, n: 0 }));
  const idx = Object.fromEntries(topics.map(t => [t.id, t]));
  for (const e of D.entries) for (const h of e.h) if (idx[h]) { (idx[h].by[e.p] ??= []).push(e); idx[h].n++; }
  for (const t of topics) for (const c of Object.keys(t.by)) t.by[c].sort((a, b) => a.g - b.g);
  const writing = t => Object.keys(t.by).length;
  topics.sort((a, b) => (a.id.endsWith('.outros') ? 1 : 0) - (b.id.endsWith('.outros') ? 1 : 0) || writing(b) - writing(a) || b.n - a.n);
  const perParty = {}, all = new Set();
  for (const e of D.entries) if (e.h.some(h => idx[h])) { all.add(e.i); perParty[e.p] = (perParty[e.p] ?? 0) + 1; }
  return { topics, perParty, total: all.size, writing };
}

const POS = { F: 'A favor', A: 'Abstenção', C: 'Contra' };
const VOTERS = ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN'];
/** The vote of a bill, party by party, in three groups. AD votes as PSD and CDS-PP did together. ADN has no seats. */
function voteBoard(b) {
  const g = { F: [], A: [], C: [] };
  for (const c of VOTERS) if (g[b.pos[c]]) g[b.pos[c]].push(c);
  return `<div class="vb" role="group" aria-label="Votação">${['F', 'A', 'C'].map(k => g[k].length
    ? `<div class="vg ${k}"><span>${POS[k]}</span><div class="row">${g[k].map(c => `<span title="${esc(P[c].name)}">${face(c, 9)}</span>`).join('')}</div></div>` : '').join('')}</div>`;
}
const resChip = r => r ? `<span class="res ${/^Aprov/.test(r) ? 'ok' : 'no'}">${esc(r)}</span>` : '';
const euLinks = b => b.eu.length ? `<span class="eu">${b.eu.map(x => `<a href="https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:${x.celex}" target="_blank" rel="noopener" title="${x.kind} (UE) ${x.r}">${x.kind === 'Diretiva' ? 'Dir.' : 'Reg.'} ${x.r} ↗</a>`).join('')}</span>` : '';
const date = d => d ? d.split('-').reverse().join('-') : '';

/** The top bar to jump between the three prototypes, keeping the theme. */
function nav(cur) {
  const t = encodeURIComponent(THEME.key), s = `t=${t}&s=${SEED}`;
  const L = [['a', 'A · Cartaz'], ['b', 'B · Debate'], ['c', 'C · Quem diz o quê'], ['d', 'D · Mapa dos assuntos']];
  document.body.insertAdjacentHTML('afterbegin', `<nav class="pn" aria-label="Protótipos"><div><span>Protótipos</span>${L.map(([k, n]) => `<a href="${k}.html?${s}" ${k === cur ? 'class="on" aria-current="page"' : ''}>${n}</a>`).join('')}</div></nav>`);
}
/** Theme tiles; changing the theme reloads the page with it. */
function tiles() {
  return `<div class="tiles" role="group" aria-label="Tema quente">${D.themes.map(t => {
    const n = new Set(D.entries.filter(e => e.h.some(h => h.startsWith(t.key + '.'))).map(e => e.i)).size;
    return `<button type="button" class="tile ${t.key === THEME.key ? 'on' : ''}" data-t="${t.key}" aria-pressed="${t.key === THEME.key}"><b>${esc(t.label)}</b><small>${n} propostas</small></button>`;
  }).join('')}</div>`;
}
function wireTiles() {
  document.querySelectorAll('.tile[data-t]').forEach(b => b.addEventListener('click', () => { const u = new URL(location.href); u.searchParams.set('t', b.dataset.t); u.searchParams.set('s', SEED); location.href = u; }));
}
const RULE = 'As frases são do programa eleitoral de cada partido, palavra por palavra, com a página. Cada assunto é uma lista fixa de palavras, igual para todos, sem IA. Um programa que não escreve sobre um assunto não é contra nem a favor: o círculo vazio quer dizer só isto. A votação mostra como cada partido votou; não diz se cumpriu o programa. A ordem dos partidos é sorteada em cada visita.';
