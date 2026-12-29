/*
 * The internal dashboard: one self-contained HTML page (docs/painel.html) with the party maps, who-votes-with-whom,
 * the metrics ranked, seats against decisive votes, where each party puts its words and its work, the patterns found by rule,
 * and a portrait per party. Data: docs/metricas.json + retratos.json, embedded. Charts in plain SVG, no library, no network.
 * Chart rules (dataviz): the party NAME carries identity on every mark (the party colours fail as a palette: they are a swatch
 * only); magnitude in one hue; diverging blue↔red with a grey midpoint; tooltips on every mark; a table view for every chart.
 * Run after retratos.mjs: node tools/painel.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../relator'); const HOME = path.resolve(import.meta.dirname, '..');
const DOCS = path.join(HOME, 'docs');
const M = JSON.parse(fs.readFileSync(path.join(DOCS, 'metricas.json'), 'utf8'));
const R = JSON.parse(fs.readFileSync(path.join(DOCS, 'retratos.json'), 'utf8'));
const colorsTs = fs.readFileSync(path.join(ROOT, 'web/src/app/core/site/party-colors.ts'), 'utf8');
const COLORS = Object.fromEntries([...colorsTs.matchAll(/'([A-Z-]+)':\s*'(#[0-9A-Fa-f]{6})'/g)].map(m => [m[1], m[2]]));
const DATA = JSON.stringify({ M, R, COLORS }).replace(/</g, '\\u003c');

const html = String.raw`<!DOCTYPE html>
<html lang="pt-PT">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dossiê dos partidos · painel interno · Relator</title>
<style>
.viz-root{color-scheme:light;--surface-1:#ffffff;--surface-2:#f6f6f4;--text-primary:#191919;--text-secondary:#666666;--grid:#e6e6e6;--axis:#c9c9c9;
 --series-1:#257de0;--series-2:#f47230;--muted:#cfcfcf;--mid:#efefef;--div-neg:#ec4647;--div-pos:#257de0;--ring:#ffffff}
@media (prefers-color-scheme:dark){:root:where(:not([data-theme="light"])) .viz-root{color-scheme:dark;--surface-1:#191919;--surface-2:#222222;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#2e2e2e;--axis:#4a4a4a;
 --series-1:#338ced;--series-2:#e76624;--muted:#4a4a4a;--mid:#383838;--div-neg:#eb6263;--div-pos:#338ced;--ring:#191919}}
:root[data-theme="dark"] .viz-root{color-scheme:dark;--surface-1:#191919;--surface-2:#222222;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#2e2e2e;--axis:#4a4a4a;
 --series-1:#338ced;--series-2:#e76624;--muted:#4a4a4a;--mid:#383838;--div-neg:#eb6263;--div-pos:#338ced;--ring:#191919}
*{box-sizing:border-box}
body{margin:0;font-family:"Schibsted Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.viz-root{background:var(--surface-2);color:var(--text-primary);min-height:100vh;padding:24px 16px 64px}
.wrap{max-width:1180px;margin:0 auto}
h1{font-size:26px;margin:0 0 4px}h2{font-size:19px;margin:0 0 4px}h3{font-size:14px;margin:0 0 2px}
.sub{color:var(--text-secondary);font-size:13px;line-height:1.45;margin:0 0 12px}
.note{background:var(--surface-1);border-left:3px solid var(--series-1);padding:8px 12px;font-size:13px;color:var(--text-secondary);margin:12px 0 16px}
.bar{position:sticky;top:0;z-index:5;background:var(--surface-2);padding:10px 0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;border-bottom:1px solid var(--grid);margin-bottom:16px}
.chip{border:1px solid var(--axis);background:var(--surface-1);color:var(--text-primary);border-radius:999px;padding:5px 11px;font:inherit;font-size:13px;cursor:pointer}
.chip[aria-pressed="true"]{background:var(--text-primary);color:var(--surface-1);border-color:var(--text-primary)}
select{font:inherit;font-size:13px;padding:5px 8px;border-radius:8px;border:1px solid var(--axis);background:var(--surface-1);color:var(--text-primary)}
.card{background:var(--surface-1);border-radius:12px;padding:16px;margin:0 0 16px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
@media (max-width:860px){.grid2,.grid3{grid-template-columns:1fr}}
.mini{border:1px solid var(--grid);border-radius:10px;padding:10px}
.rule{font-size:11.5px;color:var(--text-secondary);margin:0 0 6px;line-height:1.35}
svg text{fill:var(--text-primary);font-family:inherit}
.sec{fill:var(--text-secondary)!important}
.tbtn{float:right;font:inherit;font-size:12px;background:none;border:1px solid var(--axis);color:var(--text-secondary);border-radius:6px;padding:3px 8px;cursor:pointer}
table{border-collapse:collapse;font-size:12.5px;width:100%;margin-top:8px}th,td{padding:4px 6px;border-bottom:1px solid var(--grid);text-align:right}th:first-child,td:first-child{text-align:left}
.tip{position:fixed;pointer-events:none;background:var(--surface-1);color:var(--text-primary);border:1px solid var(--axis);border-radius:8px;padding:7px 9px;font-size:12.5px;box-shadow:0 4px 14px rgba(0,0,0,.15);display:none;z-index:20;max-width:280px}
.tip b{font-size:15px}.tip .k{display:inline-block;width:12px;height:2px;margin-right:6px;vertical-align:middle}
.sw{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:baseline}
.legend{font-size:12px;color:var(--text-secondary);display:flex;gap:14px;flex-wrap:wrap;margin:4px 0}
.legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}
.txt{font-size:13.5px;line-height:1.5}.txt li{margin:0 0 6px}.cite{color:var(--text-secondary);font-size:11px}
.pat{font-size:13px;padding:6px 0;border-bottom:1px solid var(--grid)}
.big{font-size:30px;font-weight:700;line-height:1}
.ttab td:nth-child(2){text-align:left}
a{color:var(--series-1)}
</style>
</head>
<body>
<div class="viz-root"><div class="wrap">
<h1>Os nove partidos, por dentro</h1>
<p class="sub">Painel interno do Relator.pt · votos, iniciativas, Orçamento e programas da XVII Legislatura · gerado <span id="gen"></span> · AD = PSD + CDS-PP (é o Governo).</p>
<div class="note">Os números são <b>contagens com regra escrita</b>, sem IA (<a href="metricas.md">metricas.md</a>). Os textos de cada retrato vêm do dossiê feito por IA sobre esses factos, cada frase com prova (<a href="ia/">ia/</a>). Um lugar no ranking diz quem tem <b>mais</b> de alguma coisa, nunca quem é melhor. «Vota como X» pode ser só «os dois estão na oposição».</div>
<div class="bar" role="toolbar" aria-label="Filtros">
 <span class="sub" style="margin:0">Tema:</span><span id="scopes"></span>
 <span class="sub" style="margin:0 0 0 8px">Partido em destaque:</span><select id="party"></select>
 <button class="chip" id="theme" aria-pressed="false" title="Modo claro/escuro">◐</button>
</div>

<div class="card" id="c-retrato"></div>

<div class="grid2">
 <div class="card"><button class="tbtn" data-t="map">Ver tabela</button><h2>O mapa</h2><p class="sub" id="map-sub"></p><div id="map"></div><div id="map-t"></div></div>
 <div class="card"><button class="tbtn" data-t="mx">Ver tabela</button><h2>Quem vota com quem</h2><p class="sub">% das votações divididas em que os dois tomaram a mesma posição. Mais escuro = mais vezes juntos.</p><div id="mx"></div><div id="mx-t"></div></div>
</div>

<div class="card"><h2>As métricas, ordenadas</h2><p class="sub" id="met-sub"></p><div class="grid3" id="met"></div></div>

<div class="grid2">
 <div class="card"><button class="tbtn" data-t="pow">Ver tabela</button><h2>Lugares e voto decisivo</h2><p class="sub">Eixo horizontal: % dos 230 lugares. Vertical: % das votações deste tema em que o voto do partido ao contrário mudaria o resultado.</p><div id="pow"></div><div id="pow-t"></div></div>
 <div class="card"><h2>Padrões que só se veem tema a tema</h2><p class="sub">Encontrados por regra: num tema, o partido afasta-se 25 pontos ou mais do seu valor geral, ou muda o partido com quem mais vota.</p><div id="pat"></div></div>
</div>

<div class="card"><button class="tbtn" data-t="foc">Ver tabela</button><h2>Onde põem as palavras e onde põem o trabalho</h2><p class="sub">Para cada partido e tema: % das <b>iniciativas no Parlamento</b> menos % das <b>frases do programa eleitoral</b> (cada uma em relação ao total do próprio partido). Azul = trabalha mais o tema do que o promete; vermelho = promete mais do que trabalha. JPP não tem programa nacional.</p><div id="foc"></div><div id="foc-t"></div></div>

<p class="sub">Fontes: Assembleia da República (votações, iniciativas, Orçamento), programas eleitorais de 2025. Votações excluídas: <span id="excl"></span>. Cores dos partidos: do Relator.pt, não oficiais; o nome do partido está sempre ao lado.</p>
</div><div class="tip" id="tip" role="tooltip"></div></div>
<script>
const D = ${DATA};
const {M, R, COLORS} = D; const U = M.units;
const S = {scope: 'tudo', party: '', tables: {}};
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.appendChild(e); return e; };
const h = (tag, attrs = {}, parent, text) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text != null) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const css = v => getComputedStyle(document.querySelector('.viz-root')).getPropertyValue(v).trim();
const color = u => COLORS[u] || '#8B958E';
const scope = () => M.byScope[S.scope];
const fmt = (v, unit = '%') => v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('pt-PT') + unit;
$('gen').textContent = M.generatedAt.slice(0, 10);
$('excl').textContent = M.excluded.map(e => e.id + ' (' + e.why + ')').join('; ');

// ---------- tooltip ----------
const tip = $('tip');
function showTip(ev, lines) { tip.replaceChildren(); lines.forEach((l, i) => { const d = h('div', {}, tip); if (l.key) { const k = h('span', {class: 'k'}, d); k.style.background = l.key; } if (i === 0) h('b', {}, d, l.v); else d.append(l.v); if (l.s) { d.append(' '); h('span', {class: 'cite'}, d, l.s); } });
  tip.style.display = 'block'; const x = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8), y = Math.min(ev.clientY + 14, innerHeight - tip.offsetHeight - 8); tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
const hideTip = () => tip.style.display = 'none';
function hover(node, lines) { node.setAttribute('tabindex', '0'); node.style.cursor = 'default';
  node.addEventListener('pointermove', e => showTip(e, lines())); node.addEventListener('pointerleave', hideTip);
  node.addEventListener('focus', () => { const r = node.getBoundingClientRect(); showTip({clientX: r.right, clientY: r.top}, lines()); }); node.addEventListener('blur', hideTip); }

// ---------- table view ----------
function table(host, head, rows) { host.replaceChildren(); if (!S.tables[host.id]) return; const t = h('table', {}, host); const tr = h('tr', {}, h('thead', {}, t)); head.forEach(x => h('th', {}, tr, x)); const tb = h('tbody', {}, t); rows.forEach(r => { const row = h('tr', {}, tb); r.forEach(x => h('td', {}, row, x)); }); }
document.querySelectorAll('.tbtn').forEach(b => b.addEventListener('click', () => { const k = b.dataset.t + '-t'; S.tables[k] = !S.tables[k]; b.textContent = S.tables[k] ? 'Esconder tabela' : 'Ver tabela'; render(); }));

// ---------- controls ----------
for (const sc of M.scopes) { const b = h('button', {class: 'chip', 'aria-pressed': String(sc.id === S.scope)}, $('scopes'), sc.icon + ' ' + sc.label); b.style.margin = '2px';
  b.addEventListener('click', () => { S.scope = sc.id; document.querySelectorAll('#scopes .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); }); }
h('option', {value: ''}, $('party'), 'nenhum (ver todos)'); U.forEach(u => h('option', {value: u}, $('party'), R[u].name));
$('party').addEventListener('change', e => { S.party = e.target.value; render(); });
$('theme').addEventListener('click', () => { const r = document.documentElement; const dark = r.getAttribute('data-theme') !== 'dark' && !(r.getAttribute('data-theme') !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  r.setAttribute('data-theme', dark ? 'dark' : 'light'); $('theme').setAttribute('aria-pressed', String(dark)); render(); });
const lit = u => !S.party || S.party === u;

// ---------- map ----------
function drawMap() {
  const host = $('map'); host.replaceChildren(); const m = scope().map;
  if (!m) { h('p', {class: 'sub'}, host, 'Poucas votações com todos os partidos neste tema para desenhar o mapa.'); $('map-sub').textContent = ''; return; }
  $('map-sub').textContent = 'Cada partido é um ponto; perto = votam parecido (' + m.n + ' votações divididas). O eixo horizontal resume ' + m.share[0] + '% das diferenças, o vertical ' + m.share[1] + '%. Os eixos não têm nome nem lado: só a distância conta.';
  const W = 520, H = 360, P = 40; const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Mapa dos partidos por voto'}, host);
  const xs = U.map(u => m.pts[u][0]), ys = U.map(u => m.pts[u][1]); const pad = (a, b) => [a - (b - a) * .12 - .01, b + (b - a) * .12 + .01];
  const [x0, x1] = pad(Math.min(...xs), Math.max(...xs)), [y0, y1] = pad(Math.min(...ys), Math.max(...ys));
  const X = v => P + (v - x0) / (x1 - x0) * (W - 2 * P), Y = v => H - P - (v - y0) / (y1 - y0) * (H - 2 * P);
  el('line', {x1: P, x2: W - P, y1: H - P, y2: H - P, stroke: css('--axis')}, svg); el('line', {x1: P, x2: P, y1: P / 2, y2: H - P, stroke: css('--axis')}, svg);
  const mx = scope().matrix; const placedM = U.map(u => { const x = X(m.pts[u][0]), y = Y(m.pts[u][1]); return [x - 8, y - 8, x + 8, y + 8]; });
  for (const u of U) { const g = el('g', {}, svg); const cx = X(m.pts[u][0]), cy = Y(m.pts[u][1]);
    el('circle', {cx, cy, r: 14, fill: 'transparent'}, g);
    el('circle', {cx, cy, r: lit(u) ? 7 : 5, fill: lit(u) ? color(u) : css('--muted'), stroke: css('--ring'), 'stroke-width': 2}, g);
    const w = u.length * 8 + 4, opts = [[cx + 10, cy + 4, 'start'], [cx - 10, cy + 4, 'end'], [cx, cy - 11, 'middle'], [cx, cy + 19, 'middle'], [cx + 10, cy - 9, 'start'], [cx + 10, cy + 17, 'start'], [cx - 10, cy - 9, 'end'], [cx - 10, cy + 17, 'end']];
    const box = ([x, y, a]) => { const x0 = a === 'start' ? x : a === 'end' ? x - w : x - w / 2; return [x0, y - 11, x0 + w, y + 2]; };
    const hit = b => placedM.filter(p => !(b[2] < p[0] || b[0] > p[2] || b[3] < p[1] || b[1] > p[3])).length + (b[0] < 0 || b[2] > W ? 5 : 0);
    const best = opts.reduce((a, o) => hit(box(o)) < hit(box(a)) ? o : a, opts[0]); placedM.push(box(best));
    const t = el('text', {x: best[0], y: best[1], 'text-anchor': best[2], 'font-size': 13, 'font-weight': lit(u) && S.party ? 700 : 500}, g); t.textContent = u; if (!lit(u)) t.setAttribute('class', 'sec');
    hover(g, () => { const near = Object.entries(mx[u]).filter(([w, v]) => w !== u && v != null).sort((a, b) => b[1] - a[1]); return [{v: R[u].name}, {v: 'mais perto: ' + near.slice(0, 2).map(([w, v]) => w + ' ' + v + '%').join(', ')}, {v: 'mais longe: ' + near.slice(-2).map(([w, v]) => w + ' ' + v + '%').join(', ')}]; }); }
  table($('map-t'), ['partido', 'eixo 1', 'eixo 2'], U.map(u => [u, m.pts[u][0], m.pts[u][1]]));
}

// ---------- matrix ----------
const SEQ = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e'];
const seq = v => SEQ[Math.max(0, Math.min(SEQ.length - 1, Math.round(v / 100 * (SEQ.length - 1))))];
function drawMatrix() {
  const host = $('mx'); host.replaceChildren(); const mx = scope().matrix; const c = 34, L = 44, T = 22; const W = L + c * U.length, H = T + c * U.length;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Matriz de acordo de voto'}, host);
  U.forEach((u, i) => { const t = el('text', {x: L + i * c + c / 2, y: 15, 'text-anchor': 'middle', 'font-size': 11}, svg); t.textContent = u; const t2 = el('text', {x: L - 6, y: T + i * c + c / 2 + 4, 'text-anchor': 'end', 'font-size': 11}, svg); t2.textContent = u; });
  U.forEach((u, i) => U.forEach((w, j) => { if (u === w) return; const v = mx[u][w]; const g = el('g', {}, svg); const dim = S.party && S.party !== u && S.party !== w;
    el('rect', {x: L + j * c + 1, y: T + i * c + 1, width: c - 2, height: c - 2, rx: 4, fill: v == null ? css('--mid') : seq(v), opacity: dim ? .25 : 1}, g);
    if (v != null) { const t = el('text', {x: L + j * c + c / 2, y: T + i * c + c / 2 + 4, 'text-anchor': 'middle', 'font-size': 10.5}, g); t.textContent = v; t.style.fill = dim ? css('--text-secondary') : (v > 55 ? '#ffffff' : '#191919'); }
    hover(g, () => [{v: v == null ? '–' : v + '%'}, {v: u + ' e ' + w + ' votaram igual'}, {v: 'em ' + scope().nSplit + ' votações divididas', s: S.scope === 'tudo' ? '' : 'neste tema'}]); }));
  table($('mx-t'), ['', ...U], U.map(u => [u, ...U.map(w => u === w ? '·' : (mx[u][w] ?? '–'))]));
}

// ---------- metrics (small multiples of ranked bars) ----------
function drawMetrics() {
  const host = $('met'); host.replaceChildren(); const P = scope().parties;
  $('met-sub').textContent = (S.scope === 'tudo' ? 'Todas as votações.' : 'Só o tema ' + M.scopes.find(s => s.id === S.scope).label + ' (' + scope().nVotes + ' votações).') + ' Do mais alto ao mais baixo; o partido em destaque a azul, os outros a cinzento.';
  for (const m of M.metrics.filter(m => S.scope === 'tudo' || !m.overallOnly)) {
    const box = h('div', {class: 'mini'}, host); h('h3', {}, box, m.label); h('p', {class: 'rule'}, box, m.rule);
    const rows = U.map(u => [u, P[u][m.id]]).filter(r => r[1] != null).sort((a, b) => b[1] - a[1]); const max = Math.max(...rows.map(r => r[1]), m.unit === '%' ? 100 : 0) || 1;
    const bh = 18, L = 46, W = 300, H = rows.length * (bh + 4); const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': m.label}, box);
    rows.forEach(([u, v], i) => { const g = el('g', {}, svg); const y = i * (bh + 4); const w = Math.max(2, (v / max) * (W - L - 52));
      el('rect', {x: 0, y: y - 2, width: W, height: bh + 4, fill: 'transparent'}, g);
      el('circle', {cx: 6, cy: y + bh / 2, r: 4, fill: color(u)}, g);
      const t = el('text', {x: 14, y: y + bh / 2 + 4, 'font-size': 11.5, 'font-weight': S.party === u ? 700 : 500}, g); t.textContent = u;
      el('rect', {x: L, y: y + 2, width: w, height: bh - 4, rx: 4, fill: S.party ? (S.party === u ? css('--series-1') : css('--muted')) : css('--series-1')}, g);
      const vt = el('text', {x: L + w + 5, y: y + bh / 2 + 4, 'font-size': 11, class: 'sec'}, g); vt.textContent = fmt(v, m.unit);
      hover(g, () => { const p = P[u]; const extra = m.id === 'decisivo' ? p.decisivoN + ' votações' : m.id === 'governo' ? 'em ' + p.governoN + ' propostas do Governo' : m.id === 'sozinho' ? p.sozinhoN + ' votações' : m.id === 'orcamento' ? 'de ' + p.orcamentoN + ' propostas' : m.id === 'sucesso' ? 'de ' + p.iniciativas + ' iniciativas' : 'n = ' + p.n;
        return [{v: fmt(v, m.unit)}, {v: R[u].name + ' · ' + (i + 1) + '.º de ' + rows.length}, {v: extra}]; }); });
  }
}

// ---------- seats vs decisive ----------
function drawPower() {
  const host = $('pow'); host.replaceChildren(); const P = scope().parties; const W = 520, H = 320, Lm = 44, B = 36;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Lugares contra voto decisivo'}, host);
  const X = v => Lm + v / 45 * (W - Lm - 20), Y = v => H - B - v / 100 * (H - B - 14);
  for (const g of [0, 25, 50, 75, 100]) { el('line', {x1: Lm, x2: W - 20, y1: Y(g), y2: Y(g), stroke: css('--grid')}, svg); const t = el('text', {x: Lm - 6, y: Y(g) + 4, 'text-anchor': 'end', 'font-size': 10.5, class: 'sec'}, svg); t.textContent = g + '%'; }
  for (const g of [0, 10, 20, 30, 40]) { const t = el('text', {x: X(g), y: H - B + 16, 'text-anchor': 'middle', 'font-size': 10.5, class: 'sec'}, svg); t.textContent = g + '%'; }
  const lab = el('text', {x: W - 20, y: H - 4, 'text-anchor': 'end', 'font-size': 11, class: 'sec'}, svg); lab.textContent = '% dos lugares →';
  const placed = [];
  for (const u of U) { const s = 100 * M.seats[u] / 230, d = P[u].decisivo ?? 0; const g = el('g', {}, svg); const cx = X(s), cy = Y(d);
    el('circle', {cx, cy, r: 14, fill: 'transparent'}, g); el('circle', {cx, cy, r: lit(u) ? 7 : 5, fill: lit(u) ? color(u) : css('--muted'), stroke: css('--ring'), 'stroke-width': 2}, g);
    let ly = cy + 4; while (placed.some(p => Math.abs(p[0] - cx) < 40 && Math.abs(p[1] - ly) < 13)) ly -= 13; placed.push([cx, ly]);
    if (ly !== cy + 4) el('line', {x1: cx, y1: cy, x2: cx + 9, y2: ly - 4, stroke: css('--axis')}, g);
    const t = el('text', {x: cx + 10, y: ly, 'font-size': 12}, g); t.textContent = u; if (!lit(u)) t.setAttribute('class', 'sec');
    hover(g, () => [{v: fmt(d)}, {v: R[u].name + ': decisivo em ' + (P[u].decisivoN ?? 0) + ' votações'}, {v: M.seats[u] + ' deputados (' + fmt(s) + ')'}]); }
  table($('pow-t'), ['partido', 'deputados', '% lugares', 'decisivo', 'votações decisivas'], U.map(u => [u, M.seats[u], fmt(100 * M.seats[u] / 230), fmt(P[u].decisivo), P[u].decisivoN]));
}

// ---------- focus (diverging heatmap: initiatives share − programme share) ----------
const DIV = ['#ec4647', '#f27f7f', '#f7b3b3', '#efefef', '#b6d5f8', '#6aabf1', '#257de0'];
function drawFocus() {
  const host = $('foc'); host.replaceChildren(); const cards = M.scopes.filter(s => s.id !== 'tudo'); const c = 64, rh = 30, L = 50, T = 36; const W = L + c * cards.length, H = T + rh * U.length;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'Programa contra iniciativas por tema'}, host);
  cards.forEach((s, j) => { const t = el('text', {x: L + j * c + c / 2, y: 14, 'text-anchor': 'middle', 'font-size': 15}, svg); t.textContent = s.icon; const t2 = el('text', {x: L + j * c + c / 2, y: 30, 'text-anchor': 'middle', 'font-size': 9.5, class: 'sec'}, svg); t2.textContent = s.label.split(' ')[0]; });
  const rows = [];
  U.forEach((u, i) => { const t = el('text', {x: L - 8, y: T + i * rh + rh / 2 + 4, 'text-anchor': 'end', 'font-size': 12, 'font-weight': S.party === u ? 700 : 500}, svg); t.textContent = u;
    const row = [u];
    cards.forEach((s, j) => { const f = M.focus[u][s.id]; const d = f.programa == null ? null : f.iniciativas - f.programa; row.push(d == null ? '–' : (d > 0 ? '+' : '') + Math.round(d)); const g = el('g', {}, svg);
      const k = d == null ? null : Math.max(-3, Math.min(3, Math.round(d / 6))); const dim = S.party && S.party !== u;
      el('rect', {x: L + j * c + 1, y: T + i * rh + 1, width: c - 2, height: rh - 2, rx: 4, fill: d == null ? css('--surface-2') : DIV[k + 3], opacity: dim ? .3 : 1}, g);
      if (d != null) { const tx = el('text', {x: L + j * c + c / 2, y: T + i * rh + rh / 2 + 4, 'text-anchor': 'middle', 'font-size': 10.5}, g); tx.textContent = (d > 0 ? '+' : '') + Math.round(d); tx.style.fill = dim ? css('--text-secondary') : (Math.abs(k) >= 3 ? '#ffffff' : '#191919'); }
      hover(g, () => [{v: d == null ? 'sem programa' : (d > 0 ? '+' : '') + Math.round(d) + ' pontos'}, {v: R[u].name + ' · ' + s.icon + ' ' + s.label}, {v: 'programa ' + fmt(f.programa) + ' · iniciativas ' + fmt(f.iniciativas) + ' · Orçamento ' + fmt(f.orcamento)}]); });
    rows.push(row); });
  table($('foc-t'), ['partido', ...cards.map(s => s.label)], rows);
}

// ---------- patterns ----------
function drawPatterns() {
  const host = $('pat'); host.replaceChildren(); const cards = Object.fromEntries(M.scopes.map(s => [s.id, s])); const ml = Object.fromEntries(M.metrics.map(m => [m.id, m.label]));
  const list = (S.party ? [S.party] : U).flatMap(u => M.patterns[u].filter(p => S.scope === 'tudo' || p.card === S.scope).map(p => ({u, ...p})));
  if (!list.length) { h('p', {class: 'sub'}, host, 'Nenhum padrão por regra' + (S.scope === 'tudo' ? '.' : ' neste tema.')); return; }
  list.sort((a, b) => Math.abs(b.diff ?? 0) - Math.abs(a.diff ?? 0)).slice(0, 18).forEach(p => { const d = h('div', {class: 'pat'}, host); const sw = h('span', {class: 'sw'}, d); sw.style.background = color(p.u);
    h('b', {}, d, p.u + ' '); d.append(cards[p.card].icon + ' ' + cards[p.card].label + ': ');
    if (p.metric === 'aliado') d.append('vota mais como ' + p.here + ' (no geral, ' + p.overall + ')');
    else { d.append(ml[p.metric].toLowerCase() + ' '); h('b', {}, d, fmt(p.here)); d.append(' (no geral ' + fmt(p.overall) + ', ' + (p.diff > 0 ? '+' : '') + p.diff + ' pontos)'); } });
}

// ---------- portrait ----------
function rich(host, md) { // the dossier's own text: lists, **bold**, [citations] in grey; built with text nodes only
  const ul = h('ul', {class: 'txt'}, host);
  for (const raw of md.split('\n').map(l => l.trim()).filter(Boolean)) { const li = h('li', {}, ul); const line = raw.replace(/^(\d+\.|-)\s*/, '');
    for (const part of line.split(/(\*\*[^*]+\*\*|\[[^\]]*\]|\x60[^\x60]*\x60)/)) { if (!part) continue;
      if (part.startsWith('**')) h('strong', {}, li, part.slice(2, -2)); else if (part.startsWith('[') || part.startsWith('\x60')) h('span', {class: 'cite'}, li, part); else li.append(part); } }
}
function drawPortrait() {
  const host = $('c-retrato'); host.replaceChildren();
  if (!S.party) { h('h2', {}, host, 'Retrato de um partido'); h('p', {class: 'sub'}, host, 'Escolhe um partido em «Partido em destaque» para ver o retrato: os números, onde está entre os nove em cada métrica, tema a tema, e o que não se vê à primeira. Os gráficos abaixo passam a destacá-lo.');
    const g = h('div', {class: 'grid3'}, host); U.forEach(u => { const b = h('button', {class: 'chip'}, g); const sw = h('span', {class: 'sw'}, b); sw.style.background = color(u); b.append(R[u].name + ' · ' + R[u].seats + ' deputados'); b.addEventListener('click', () => { S.party = u; $('party').value = u; render(); }); }); return; }
  const P = R[S.party];
  const top = h('div', {}, host); const sw = h('span', {class: 'sw'}, top); sw.style.cssText = 'width:14px;height:14px;background:' + color(S.party); h('h2', {style: 'display:inline'}, top, P.name);
  h('p', {class: 'sub'}, host, P.seats + ' deputados' + (P.government ? ' · é o Governo' : '') + ' · ' + (P.extremes.length ? 'num extremo em: ' + P.extremes.map(e => e.label.toLowerCase() + ' (' + e.rank + '.º)').join(', ') : 'sem extremos nas métricas gerais'));
  const g = h('div', {class: 'grid2'}, host);
  const left = h('div', {}, g); h('h3', {}, left, 'Em 5 linhas (dossiê, IA sobre factos)'); rich(left, P.em5);
  h('h3', {style: 'margin-top:12px'}, left, 'Vota mais como / menos como'); h('p', {class: 'txt'}, left, P.closest.map(([w, v]) => w + ' ' + v + '%').join(' · ') + '   ⟷   ' + P.furthest.map(([w, v]) => w + ' ' + v + '%').join(' · '));
  // rank strip: one row per metric, 9 positions, this party filled
  const right = h('div', {}, g); h('h3', {}, right, 'Onde está entre os nove (1.º = mais alto)');
  const ms = M.metrics; const W = 540, rh = 24, L = 230; const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (ms.length * rh + 8), width: '100%', role: 'img', 'aria-label': 'Posição em cada métrica'}, right);
  ms.forEach((m, i) => { const y = i * rh + 14; const r = M.ranks.tudo[m.id]; const n = Object.keys(r).length; const t = el('text', {x: 0, y: y + 4, 'font-size': 11.5}, svg); t.textContent = m.label;
    el('line', {x1: L, x2: L + 8 * 22, y1: y, y2: y, stroke: css('--grid')}, svg);
    U.forEach(u => { if (!r[u]) return; const x = L + (r[u] - 1) * 22; const me = u === S.party; const g2 = el('g', {}, svg); el('circle', {cx: x, cy: y, r: 11, fill: 'transparent'}, g2);
      el('circle', {cx: x, cy: y, r: me ? 7 : 3.5, fill: me ? css('--series-1') : css('--muted'), stroke: css('--ring'), 'stroke-width': me ? 2 : 0}, g2);
      hover(g2, () => [{v: fmt(M.byScope.tudo.parties[u][m.id], m.unit)}, {v: u + ' · ' + r[u] + '.º em ' + m.label.toLowerCase()}]); });
    const v = el('text', {x: L + 8 * 22 + 16, y: y + 4, 'font-size': 11.5, class: 'sec'}, svg); v.textContent = fmt(M.byScope.tudo.parties[S.party][m.id], m.unit) + ' · ' + (r[S.party] ?? '–') + '.º'; });
  h('h3', {style: 'margin-top:14px'}, host, 'Tema a tema');
  const t = h('table', {class: 'ttab'}, host); const hr = h('tr', {}, h('thead', {}, t)); ['tema', 'numa frase (dossiê)', 'a favor', 'apoia o Governo', 'decisivo', 'vota mais como'].forEach(x => h('th', {}, hr, x));
  const tb = h('tbody', {}, t); P.themes.forEach(th => { const r = h('tr', {}, tb); h('td', {}, r, th.icon + ' ' + th.label); h('td', {}, r, th.frase.replace(/\[[^\]]*\]/g, '').trim() || '–'); h('td', {}, r, fmt(th.sim)); h('td', {}, r, fmt(th.governo)); h('td', {}, r, fmt(th.decisivo)); h('td', {}, r, th.ally ? th.ally[0] + ' ' + th.ally[1] + '%' : '–'); });
  h('h3', {style: 'margin-top:14px'}, host, 'O que não se vê à primeira (dossiê, IA sobre factos; cada frase com prova)'); rich(host, P.segredos);
  const links = h('p', {class: 'sub'}, host); links.append('Ficheiros: '); h('a', {href: 'retratos/' + S.party + '.md'}, links, 'retrato'); links.append(' · '); h('a', {href: 'ia/' + S.party + '.md'}, links, 'dossiê completo'); links.append(' · '); h('a', {href: 'partidos/' + S.party + '.md'}, links, 'factos');
}

// state in the address: #p=CH&t=imigracao (bookmarkable)
{ const q = new URLSearchParams(location.hash.slice(1)); if (U.includes(q.get('p'))) S.party = q.get('p'); if (M.byScope[q.get('t')]) S.scope = q.get('t');
  $('party').value = S.party; document.querySelectorAll('#scopes .chip').forEach((x, i) => x.setAttribute('aria-pressed', String(M.scopes[i].id === S.scope))); }
function render() { hideTip(); history.replaceState(null, '', '#' + new URLSearchParams({ ...(S.party ? {p: S.party} : {}), t: S.scope }).toString()); drawPortrait(); drawMap(); drawMatrix(); drawMetrics(); drawPower(); drawPatterns(); drawFocus(); }
render();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(DOCS, 'painel.html'), html);
console.log(`docs/painel.html · ${(html.length / 1024).toFixed(0)} KB`);
