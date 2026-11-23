// Shared pieces of the three redesign prototypes. Real data only (data.js, from build.mjs); quotes are never changed.
const D = window.DATA;
const U = new URL(location.href);
const P = Object.fromEntries(D.parties.map(p => [p.code, p]));
const SUBJ = Object.fromEntries(D.subjects.map(s => [s.key, s]));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const nf = n => n.toLocaleString('pt-PT');

// Party order is drawn at random per visit (the site never orders parties editorially); ?s= keeps it across options.
const SEED = Number(U.searchParams.get('s')) || Math.floor(Math.random() * 1e9);
function shuffle(xs, seed) {
  let a = seed >>> 0; const out = [...xs];
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}
const ORDER = shuffle(D.parties.map(p => p.code), SEED);

/** The site's «Pontos» face (features/vota-tu/pontos.ts port). silent = empty dashed ring. */
function face(code, r = 10, mood = 'smile', silent = false) {
  const w = Math.ceil(r * 2.7), h = Math.ceil(r * 2.25), cx = w / 2, cy = r * 1.12, k = r / 26, f = n => Math.round(n * 100) / 100, INK = '#1C2621';
  if (silent) return `<span class="f"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><circle cx="${cx}" cy="${f(cy)}" r="${r - 1}" fill="none" stroke="#B5BDB8" stroke-width="1.4" stroke-dasharray="3 2.5"/></svg></span>`;
  const fill = P[code]?.color ?? '#8B958E', ey = cy - .1 * r, my = cy + .26 * r, Q = (a, b) => `${f(cx + a * k)} ${f(my + b * k)}`;
  const hand = x => `<circle cx="${f(x)}" cy="${f(cy + .38 * r)}" r="${f(6 * k)}" fill="${fill}"/><circle cx="${f(x)}" cy="${f(cy + .38 * r)}" r="${f(6 * k)}" fill="${INK}" opacity=".18"/>`;
  let s = `<ellipse cx="${cx}" cy="${f(cy + r)}" rx="${f(22 * k)}" ry="${f(3.7 * k)}" fill="${INK}" opacity=".12"/>` + hand(cx - 1.02 * r) + hand(cx + 1.02 * r);
  s += `<circle cx="${cx}" cy="${f(cy)}" r="${r}" fill="${fill}"/><circle cx="${f(cx - .38 * r)}" cy="${f(cy - .44 * r)}" r="${f(.2 * r)}" fill="#fff" opacity=".25"/>`;
  for (const d of [-1, 1]) s += `<ellipse cx="${f(cx + d * .3 * r)}" cy="${f(ey)}" rx="${f(2.9 * k)}" ry="${f(3.8 * k)}" fill="${INK}"/>`;
  s += mood === 'grin'
    ? `<path d="M${Q(-5.8, -1.2)}Q${Q(0, 8.2)} ${Q(5.8, -1.2)}Z" fill="${INK}"/>`
    : `<path d="M${Q(-4.7, -.6)}Q${Q(0, 3.9)} ${Q(4.7, -.6)}" stroke="${INK}" stroke-width="${f(2.1 * k)}" fill="none" stroke-linecap="round"/>`;
  return `<span class="f"><svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${s}</svg></span>`;
}

/** Same words; only the opening (to the first , : ; or six words) is bold. */
function lead(q) {
  const m = q.match(/^(.{12,70}?)([,:;])/);
  const i = m ? m[1].length + 1 : q.split(/\s+/).slice(0, 6).join(' ').length;
  return `<b>${esc(q.slice(0, i))}</b>${esc(q.slice(i))}`;
}
const pg = e => `<a class="pg" href="${esc(P[e.p].url)}#page=${e.g}" target="_blank" rel="noopener">pág. ${e.g}</a>`;

/** One subject: topics → party → quotes (page order), with totals. */
function subject(key) {
  const s = SUBJ[key];
  const topics = s.topics.map(t => ({ ...t, by: {}, n: 0 }));
  const idx = Object.fromEntries(topics.map(t => [t.id, t]));
  const per = {}, all = new Set();
  for (const e of D.entries) {
    let hit = false;
    for (const id of e.k) if (idx[id]) { (idx[id].by[e.p] ??= []).push(e); idx[id].n++; hit = true; }
    if (hit && !all.has(e.i)) { all.add(e.i); per[e.p] = (per[e.p] ?? 0) + 1; }
  }
  for (const t of topics) for (const c in t.by) t.by[c].sort((a, b) => a.g - b.g);
  const live = topics.filter(t => t.n);
  live.sort((a, b) => (a.id.endsWith('.outros') ? 1 : 0) - (b.id.endsWith('.outros') ? 1 : 0) || Object.keys(b.by).length - Object.keys(a.by).length || b.n - a.n);
  const bills = D.bills.filter(b => b.theme === key).sort((a, b) => b.date.localeCompare(a.date));
  return { ...s, topics: live, per, total: all.size, bills };
}
/** Subjects by heat (laws that came into Parliament in 180 days), then by size. */
function bySubjectHeat() {
  const n = Object.fromEntries(D.subjects.map(s => [s.key, 0]));
  for (const e of D.entries) { const seen = new Set(); for (const id of e.k) { const k = id.split('.')[0]; if (!seen.has(k)) { seen.add(k); n[k]++; } } }
  return D.subjects.map(s => ({ ...s, quotes: n[s.key] })).sort((a, b) => b.recent - a.recent || b.quotes - a.quotes);
}

const POS = { F: 'A favor', A: 'Abstenção', C: 'Contra' };
const VOTERS = ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN'];
const posOf = (b, c) => c === 'ADN' ? null : b.pos[c] ?? null;
const resChip = r => r ? `<span class="res ${/^Aprov/.test(r) ? 'ok' : 'no'}">${esc(r)}</span>` : '';
const euLinks = b => (b.eu ?? []).map(x => `<a class="eu" href="https://eur-lex.europa.eu/legal-content/PT/TXT/?uri=CELEX:${x.celex}" target="_blank" rel="noopener">${x.kind === 'Diretiva' ? 'Dir.' : 'Reg.'} UE ${x.r} ↗</a>`).join('');
const dt = d => { const [y, m, dd] = d.split('-'); return `${+dd} ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m - 1]} ${y}`; };

/** Faces in three groups: a favor · abstenção · contra. */
function voteGroups(b) {
  const g = { F: [], A: [], C: [] };
  for (const c of VOTERS) { const k = posOf(b, c); if (k) g[k].push(c); }
  return `<div class="vg">${['F', 'A', 'C'].filter(k => g[k].length).map(k => `<span class="vk ${k}"><em>${POS[k]}</em>${g[k].map(c => `<span title="${esc(P[c].name)}">${face(c, 8)}</span>`).join('')}</span>`).join('')}</div>`;
}

/** The site chrome (header), the prototype switcher, and the page head shared by all three. */
function chrome(cur) {
  const qs = k => { const u = new URL(`${k}.html`, location.href); for (const [a, v] of U.searchParams) u.searchParams.set(a, v); u.searchParams.set('s', SEED); return u.pathname.split('/').pop() + u.search; };
  const L = [['a', 'A · Lista'], ['b', 'B · Grelha'], ['c', 'C · Frente a frente']];
  document.body.insertAdjacentHTML('afterbegin', `
  <nav class="proto"><span>Protótipo</span>${L.map(([k, n]) => `<a href="${qs(k)}"${k === cur ? ' class="on"' : ''}>${n}</a>`).join('')}<a href="../../../web/src/app/features/defendem/" class="hint-l" title="Página atual: /o-que-defendem">hoje: /o-que-defendem</a></nav>
  <header class="site"><div class="in"><b class="brand">Relator.pt<i></i></b><span class="nv"><a>Início</a><a class="on">Acompanhar</a><a>Seguidos</a><a class="vt">Vota tu!</a></span></div></header>`);
}
function head() {
  const total = D.entries.length;
  return `<p class="ver"><i></i>Programas eleitorais de 2025, congelados a 18 mai 2025</p>
  <h1>O que defendem os partidos</h1>
  <p class="sub"><span><b>9</b> programas ·</span> <span><b>${nf(total)}</b> propostas, palavra por palavra</span> <a class="src" href="#regras">Fontes (9)</a></p>`;
}
const RULES = `<details class="rule" id="regras"><summary>Como se lê</summary>
  <p>As frases são do programa eleitoral de cada partido, palavra por palavra, com a página. Só o começo vai a negrito.</p>
  <p>Cada assunto é uma lista fixa de palavras, igual para todos os programas, sem IA.</p>
  <p>Um programa que não escreve sobre um assunto não é contra nem a favor: o círculo vazio quer dizer só isso.</p>
  <p>«Fala-se agora» conta as leis deste assunto que entraram no Parlamento nos últimos 180 dias.</p>
  <p>A votação mostra como cada partido votou. Não diz se cumpriu o programa. A ordem dos partidos é sorteada em cada visita.</p></details>
  <p class="not">O Relator.pt não diz que partido é de esquerda ou de direita, nem qual é melhor.</p>`;

/** Keep state in the URL so each option opens on what the other had. */
function setParam(k, v) { v == null || v === '' ? U.searchParams.delete(k) : U.searchParams.set(k, v); U.searchParams.set('s', SEED); history.replaceState(null, '', U); }
const param = (k, d = null) => U.searchParams.get(k) ?? d;
