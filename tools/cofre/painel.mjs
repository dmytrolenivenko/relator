/*
 * Cofre: one self-contained HTML page (docs/cofre/cofre.html) with the findings (achados.json, written by hand from the analyses,
 * every claim with its proof) and the charts behind them. Data is embedded; text is inserted with textContent only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { WORK, DOCS, readJson, loadLegislature } from './lib.mjs';

const W = f => readJson(path.join(WORK, f));
const P = W('pivo.json'), T = W('tempo.json'), X = W('extras.json'), Dd = W('dissidencia.json'), G = W('gaveta.json'), S = W('sala.json'), C = W('comissao.json');
const aiIn = f => readJson(path.join(WORK, 'ai-in', f)), aiOut = f => { const p = path.join(WORK, 'ai-out', f); return fs.existsSync(p) ? readJson(p) : null; };

// verified same-idea pairs and U-turns
const AO = new Map((aiOut('autor.json') || []).map(o => [o.k, o]));
const same = aiIn('autor.json').filter(p => AO.get(p.k)?.same === 'igual').map(p => ({ k: p.k, sameDay: p.sameDay, diff: AO.get(p.k).diff, a: { id: p.a.id, vote: p.a.vote, t: p.a.plain || p.a.title, by: p.a.authors, r: p.a.result, pos: p.a.pos }, b: { id: p.b.id, vote: p.b.vote, t: p.b.plain || p.b.title, by: p.b.authors, r: p.b.result, pos: p.b.pos }, own: p.ownVsRival, bias: p.authorBias }));
const VO = aiOut('viragens.json') || [], VI = aiIn('viragens.json');
const turns = VI.map((x, i) => ({ ...x, j: VO.find(o => o.i === i) })).filter(x => x.j?.same === 'igual')
  .filter(x => !(x.now.authors.includes(x.group) && x.to !== 'F')) // a party against its own bill = a vote on a replacement text, not a U-turn
  .map(x => ({ g: x.group, from: x.from, to: x.to, role: x.roleChanged, bLeg: x.before.leg, bT: x.before.title, bBy: x.before.authors, bDate: x.before.date, nT: x.now.plain || x.now.title, nBy: x.now.authors, nDate: x.now.date, nId: x.now.id, note: x.j.note }));
// promises
const PROM = {};
for (const U of ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN']) {
  const o = aiOut(`promessas-${U}.json`); if (!o) continue; const inp = aiIn(`promessas-${U}.json`); const key = new Map(inp.map(x => [x.promise.id + '|' + x.vote.id, x]));
  const rows = o.map(r => ({ ...r, x: key.get(r.promise + '|' + r.vote) })).filter(r => r.x && r.verdict !== 'sem_relacao');
  PROM[U] = { coerente: rows.filter(r => r.verdict === 'coerente').length, meio: rows.filter(r => r.verdict === 'meio').length, contradiz: rows.filter(r => r.verdict === 'contradiz').length,
    list: rows.filter(r => r.verdict === 'contradiz').map(r => ({ p: r.x.promise.text, page: r.x.promise.page, pid: r.promise, v: r.vote, t: r.x.vote.plain || r.x.vote.title, me: r.x.vote.me, by: r.x.vote.authors, res: r.x.vote.result, why: r.why })) };
}
// promise delivered: best verdict per promise (cumpre > parcial > nao), the law, its authors and how each party voted on it
const XVII = new Map(loadLegislature('XVII').map(i => [i.id, i]));
const finalPos = id => { const i = XVII.get(String(id)); const v = i && ([...i.votes].reverse().find(v => /final global/.test(v.phase)) || i.votes.at(-1)); if (!v) return {};
  const o = {}; for (const u of ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP']) { const g = u === 'AD' ? 'PSD' : u; o[u] = v.unanimous ? 'F' : v.pos[g]; } return o; };
const RANK = { cumpre: 3, parcial: 2, nao: 1, sem_relacao: 0 }, ENT = {};
for (const U of ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN']) {
  const o = aiOut(`entregue-${U}.json`); if (!o) continue; const inp = aiIn(`entregue-${U}.json`); const best = {};
  o.forEach((r, k) => { if (!best[r.promise] || RANK[r.verdict] > RANK[best[r.promise].verdict]) best[r.promise] = { ...r, x: inp[k] }; });
  const B = Object.values(best), rel = B.filter(b => b.verdict !== 'sem_relacao');
  ENT[U] = { n: B.length, cumpre: rel.filter(b => b.verdict === 'cumpre').length, parcial: rel.filter(b => b.verdict === 'parcial').length, nao: rel.filter(b => b.verdict === 'nao').length,
    list: rel.sort((a, b) => RANK[b.verdict] - RANK[a.verdict]).map(b => ({ p: b.x.promise.text, page: b.x.promise.page, verdict: b.verdict, why: b.why, t: b.x.law.plain || b.x.law.title, law: b.law,
      by: b.x.law.authors.filter(Boolean).length ? b.x.law.authors.filter(Boolean) : ['outro'], pos: finalPos(b.law), against: b.x.votedAgainstOpposition })) };
}
if (ENT.AD) { const m = ENT.AD.list.filter(x => x.against && x.verdict !== 'nao'); console.log('AD contradicted then delivered', m.length, 'cumpre', m.filter(x => x.verdict === 'cumpre').length, 'by', m.map(x => x.by.join('+') + ':' + x.pos.AD).join(' ')); }
// topics (official theme + A tua vida tags + extra rules, religion included)
const TM = W('temas.json');
const TOPIC_ITEMS = TM.items.map(i => ({ l: i.leg, d: i.date, t: i.title, by: i.by, r: i.result, law: i.law, k: i.type, tp: i.topics, pos: i.pos, u: i.unanimous }));
// lobbies (AI reading of contributions and opinions, counted per sender type and bill)
const LB = fs.existsSync(path.join(WORK, 'lobby.json')) ? W('lobby.json') : null;
const LOBBY = LB && { docs: LB.docs, inis: LB.inis, typeBills: LB.typeBills, base: LB.base, agree: LB.agree, byType: LB.byType, outcome: LB.outcome, top: LB.topBills,
  eu: LB.eu.map(e => ({ name: e.name, cat: e.category, com: /Trade and business|Companies|consultanc|Law firms|Self-employed/i.test(e.category || '') ? 1 : 0, fte: e.fte, n: e.docs.length, st: e.docs.map(d => d.stance) })) };
// budget in euros (AI reading of each amendment's own stated amount)
const OEJ = fs.existsSync(path.join(WORK, 'oe.json')) ? W('oe.json') : null;
const OE = OEJ && { n: OEJ.n, withEur: OEJ.withEur, by: Object.fromEntries(Object.entries(OEJ.by).map(([u, x]) => [u, x.all])), top: OEJ.top.slice(0, 15).map(i => ({ y: i.y, nr: i.nr, by: i.by, kind: i.kind, eur: i.eur, what: i.what, ok: i.ok, state: i.state })) };
const ACH = fs.existsSync(path.join(DOCS, 'achados.json')) ? readJson(path.join(DOCS, 'achados.json')) : { secoes: [] };
const UN = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const D = {
  achados: ACH,
  role: T.role, monthly: T.monthly, uturnCounts: T.byGroup,
  pivot: Object.fromEntries(UN.map(u => [u, { gov: P.units[u].gov, opp: P.units[u].opp, byTag: P.units[u].byTag, saved: P.units[u].saved.length, couldPass: P.units[u].couldPass.length, couldKill: P.units[u].couldKill.length }])),
  govNeeded: P.govNeeded, against: { n: X.againstGov.n, byAuthor: X.againstGov.byAuthor },
  support: X.support, budget: X.budget,
  dissent: Object.fromEntries(Object.entries(Dd.legs).map(([l, x]) => [l, Object.fromEntries(Object.entries(x.byParty).map(([g, b]) => [g, b.votes]))])), islands: Dd.islands,
  gaveta: Object.fromEntries(Object.entries(G.units).map(([u, x]) => [u, { n: x.n, recShare: x.recShare, voted: x.voted, approved: x.approved, waiting: x.waiting, noVote: x.noVote.length, withdrawn: x.withdrawn.length, refiledShare: x.refiledShare, refiledAfterRejection: x.refiledAfterRejection, burst: x.bursts[0] }])),
  questions: Object.fromEntries(UN.map(u => [u, { n: S.questions.units[u].n, perSeat: S.questions.units[u].perSeat, answered: S.questions.units[u].govAnsweredShare, days: S.questions.units[u].medianDays, words: S.questions.words[u].slice(0, 12).map(w => w[0]) }])),
  committee: Object.fromEntries(Object.entries(C.legs).map(([l, x]) => [l, x.byGroup])),
  same, turns, prom: PROM, ent: ENT, lobby: LOBBY, oe: OE,
  topics: TM.topics, tsum: TM.summary, gov: TM.gov, titems: TOPIC_ITEMS,
};
const COLORS = Object.fromEntries([...fs.readFileSync(path.resolve(WORK, '../../../relator/web/src/app/core/site/party-colors.ts'), 'utf8').matchAll(/'([A-Z-]+)':\s*'(#[0-9A-Fa-f]{6})'/g)].map(m => [m[1], m[2]]));
const json = JSON.stringify({ ...D, COLORS, generatedAt: new Date().toISOString() }).replace(/</g, '\\u003c');

const html = String.raw`<!DOCTYPE html>
<html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>O cofre · o que os partidos fazem e não dizem · interno</title>
<style>
.viz-root{color-scheme:light;--surface-1:#ffffff;--surface-2:#f6f6f4;--text-primary:#191919;--text-secondary:#666666;--grid:#e6e6e6;--axis:#c9c9c9;
 --s1:#257de0;--s2:#f47230;--s3:#00b894;--muted:#c4c4c4;--mid:#efefef;--neg:#ec4647;--ring:#ffffff;--q1:#cce3fd;--q2:#9dc8f7;--q3:#6aabf1;--q4:#338ced;--q5:#2370cd;--q6:#0f4a96;--q7:#0e3d7e}
@media (prefers-color-scheme:dark){:root:where(:not([data-theme="light"])) .viz-root{color-scheme:dark;--surface-1:#191919;--surface-2:#222222;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#2e2e2e;--axis:#4a4a4a;--s1:#338ced;--s2:#e76624;--s3:#00a888;--muted:#555;--mid:#383838;--neg:#eb6263;--ring:#191919;--q1:#0e3d7e;--q2:#0f4a96;--q3:#1757ac;--q4:#2370cd;--q5:#338ced;--q6:#6aabf1;--q7:#9dc8f7}}
:root[data-theme="dark"] .viz-root{color-scheme:dark;--surface-1:#191919;--surface-2:#222222;--text-primary:#efefef;--text-secondary:#9c9c9c;--grid:#2e2e2e;--axis:#4a4a4a;--s1:#338ced;--s2:#e76624;--s3:#00a888;--muted:#555;--mid:#383838;--neg:#eb6263;--ring:#191919;--q1:#0e3d7e;--q2:#0f4a96;--q3:#1757ac;--q4:#2370cd;--q5:#338ced;--q6:#6aabf1;--q7:#9dc8f7}
*{box-sizing:border-box}body{margin:0;font-family:"Schibsted Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.viz-root{background:var(--surface-2);color:var(--text-primary);min-height:100vh;padding:24px 16px 64px}.wrap{max-width:1180px;margin:0 auto}
h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:0 0 6px}h3{font-size:15px;margin:0 0 4px}
.sub{color:var(--text-secondary);font-size:13px;line-height:1.45;margin:0 0 12px}
.card{background:var(--surface-1);border-radius:12px;padding:16px;margin:0 0 16px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}.grid2>*{min-width:0}@media (max-width:860px){.grid2{grid-template-columns:1fr}}
.bar{position:sticky;top:0;z-index:5;background:var(--surface-2);padding:10px 0;display:flex;flex-wrap:wrap;gap:6px;align-items:center;border-bottom:1px solid var(--grid);margin-bottom:16px}
.chip{border:1px solid var(--axis);background:var(--surface-1);color:var(--text-primary);border-radius:999px;padding:5px 11px;font:inherit;font-size:13px;cursor:pointer}
.chip[aria-pressed="true"]{background:var(--text-primary);color:var(--surface-1);border-color:var(--text-primary)}
svg text{fill:var(--text-primary);font-family:inherit}.sec{fill:var(--text-secondary)!important}
.tbtn{float:right;font:inherit;font-size:12px;background:none;border:1px solid var(--axis);color:var(--text-secondary);border-radius:6px;padding:3px 8px;cursor:pointer}
table{border-collapse:collapse;font-size:12.5px;width:100%;margin-top:8px}th,td{padding:5px 6px;border-bottom:1px solid var(--grid);text-align:left;vertical-align:top}
.tip{position:fixed;pointer-events:none;background:var(--surface-1);color:var(--text-primary);border:1px solid var(--axis);border-radius:8px;padding:7px 9px;font-size:12.5px;box-shadow:0 4px 14px rgba(0,0,0,.15);display:none;z-index:20;max-width:300px}
.tip b{font-size:15px}.sw{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px}
.legend{font-size:12px;color:var(--text-secondary);display:flex;gap:14px;flex-wrap:wrap;margin:4px 0 8px}.legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-2px}
.ach{border-top:1px solid var(--grid);padding:12px 0}.ach:first-of-type{border-top:0}
.q{font-weight:700;font-size:15.5px;margin:0 0 4px}.a{font-size:14px;line-height:1.5;margin:0 0 6px}
.tag{display:inline-block;font-size:11px;border-radius:999px;padding:1px 8px;margin-right:6px;border:1px solid var(--axis);color:var(--text-secondary)}
.tag.prova{border-color:var(--s1);color:var(--s1)}.tag.pista{border-style:dashed}
.ev{font-size:11.5px;color:var(--text-secondary)}.ev a{color:var(--text-secondary)}
.pos{display:inline-block;min-width:34px;font-size:11px;border-radius:4px;padding:1px 4px;margin:1px;text-align:center;border:1px solid var(--grid)}
.pos.F{background:var(--q2);color:#0e3d7e}.pos.C{background:var(--neg);color:#fff}.pos.A{background:var(--mid);color:var(--text-primary)}
.big{font-size:34px;font-weight:700;line-height:1}.stat{display:inline-block;margin:0 28px 8px 0}.stat .sub{margin:2px 0 0}
a{color:var(--s1)}.toc a{margin-right:12px;font-size:13px}
.words span{display:inline-block;font-size:12px;background:var(--mid);border-radius:999px;padding:1px 8px;margin:2px}
</style></head><body>
<div class="viz-root"><div class="wrap">
<h1>O cofre</h1>
<p class="sub">O que os partidos fazem e não dizem. Interno, privado. De 2022 a hoje: três legislaturas (2022–24 com Governo PS de maioria, 2024–25 e desde 2025 com Governo AD), votações nominais com deputados que rompem, perguntas ao Governo, Orçamento, programas. Gerado <span id="gen"></span>.</p>
<p class="sub"><span class="tag prova">prova</span> facto direto dos dados, verificável voto a voto. <span class="tag pista">pista</span> padrão que os números mostram mas pode ter outra explicação; está dito qual. Nada aqui é opinião sobre se um partido é bom ou mau.</p>
<div class="bar" role="toolbar" aria-label="Partido"><span class="sub" style="margin:0">Partido:</span><span id="parties"></span><button class="chip" id="theme" aria-pressed="false" title="Modo claro/escuro">◐</button></div>
<div class="card" id="achados"></div>
<div class="card"><button class="tbtn" data-t="tem">Ver tabela</button><h2>Por tema: quem vota a favor, o que vira lei</h2><p class="sub">% de «a favor» nas votações não unânimes do tema, de todos os autores. Moldura = estava no Governo.</p><div id="tchips" style="margin:0 0 10px"></div><div class="grid2"><div id="tem"></div><div id="tem-own"></div></div><div id="tem-t"></div><div id="tem-list"></div></div>
<div class="grid2">
 <div class="card"><button class="tbtn" data-t="role">Ver tabela</button><h2>A cadeira muda o voto</h2><p class="sub">% de «sim» às propostas dos outros, em cada período. Azul cheio = no Governo; cinzento = na oposição.</p><div id="role"></div><div id="role-t"></div></div>
 <div class="card"><button class="tbtn" data-t="piv">Ver tabela</button><h2>«Sim» quando não conta</h2><p class="sub">% de «sim» em propostas de outros: quando o voto do partido <b>não mudava</b> o resultado (cinzento) e quando <b>o decidia</b> (azul). Tema: <span id="pivtags"></span></p><div id="piv"></div><div id="piv-t"></div></div>
</div>
<div class="card"><button class="tbtn" data-t="sup">Ver tabela</button><h2>Quem apoia as propostas de quem</h2><p class="sub">Linha = quem vota; coluna = quem escreveu a proposta. % de votos «a favor». Mais escuro = apoia mais. Desde 2025, votações não unânimes.</p><div id="sup"></div><div id="sup-t"></div></div>
<div class="grid2">
 <div class="card"><button class="tbtn" data-t="bud">Ver tabela</button><h2>Orçamento: quem precisou de quem</h2><p class="sub">Propostas de alteração aprovadas (2026 + 2027) e quantas só passaram com o voto a favor do CH, do PS ou da AD.</p><div id="bud"></div><div id="bud-t"></div></div>
 <div class="card"><button class="tbtn" data-t="mon">Ver tabela</button><h2>Ao longo do tempo</h2><p class="sub">% das votações divididas de cada mês em que os dois votaram igual. Linhas verticais: autárquicas (out 2025), presidenciais (jan 2026), votações finais dos Orçamentos.</p><div id="mon"></div><div id="mon-t"></div></div>
</div>
<div class="grid2">
 <div class="card"><button class="tbtn" data-t="gav">Ver tabela</button><h2>O que fazem às próprias propostas</h2><p class="sub">Iniciativas próprias desde 2025: aprovadas, rejeitadas, à espera, retiradas ou mandadas para a comissão sem votação.</p><div id="gav"></div><div id="gav-t"></div></div>
 <div class="card"><button class="tbtn" data-t="dis">Ver tabela</button><h2>Quem rompe com o partido</h2><p class="sub">Votações em que pelo menos um deputado votou diferente do seu grupo, por período.</p><div id="dis"></div><div id="dis-t"></div></div>
</div>
<div class="card"><button class="tbtn" data-t="qs">Ver tabela</button><h2>O que perguntam ao Governo</h2><p class="sub">Perguntas e requerimentos escritos (desde 2025): por deputado, % respondidas pelo Governo (com mais de 60 dias) e as palavras que o partido usa muito mais do que os outros.</p><div id="qs"></div><div id="qs-t"></div></div>
<div class="card"><h2>Mesma ideia, outro autor</h2><p class="sub">Pares de propostas com a mesma medida, de autores diferentes, confirmados por leitura (IA) dos resumos. Compare a coluna de cada partido nas duas linhas.</p><div id="same"></div></div>
<div class="card"><h2>Viragens: o mesmo, votado ao contrário</h2><p class="sub">Propostas iguais votadas antes de 2025 e de novo depois, em que o partido passou de «a favor» a «contra» ou o inverso. Igualdade confirmada por leitura (IA).</p><div id="turns"></div></div>
<div class="grid2">
 <div class="card"><h2>Promessa e voto</h2><p class="sub">Promessas do programa de 2025 com uma votação sobre o mesmo assunto: o partido votou em linha, a meio, ou contra.</p><div id="prom"></div></div>
 <div class="card"><h2>Promessa entregue</h2><p class="sub">Promessas de 2025 com uma lei publicada desde 2025 sobre o mesmo assunto: a lei cumpre, cumpre em parte, ou faz outra coisa.</p><div id="ent"></div></div>
</div>
<div class="card"><h2>Promessa ao lado do que aconteceu</h2><p class="sub">Escolha um partido em cima para abrir a lista dele.</p><div id="plist"></div></div>
<div class="card" id="oe-card"><button class="tbtn" data-t="oe">Ver tabela</button><h2>Orçamento em euros: quem propõe gastar, quem propõe cobrar menos</h2><p class="sub">Propostas de alteração aos Orçamentos de 2026 e 2027 com o valor escrito no próprio texto (lido por IA e conferido com o texto). Parte cheia = aprovada; clara = chumbada ou retirada. Propostas conjuntas contam para cada autor.</p><div id="oe"></div><div id="oe-top"></div><div id="oe-t"></div></div>
<div class="card"><button class="tbtn" data-t="lob">Ver tabela</button><h2>Quem escreve ao Parlamento, e o voto vai para onde?</h2><p class="sub">Contributos e pareceres enviados sobre propostas desde 2025, lidos por IA. Cada célula: em quantas das propostas em que esse tipo de remetente tomou posição clara (a favor ou contra) o partido votou como ele pedia. Um tipo conta uma vez por proposta. Votações unânimes fora.</p><div class="grid2"><div id="lob"></div><div id="lob-st"></div></div><div id="lob-eu"></div><div id="lob-t"></div></div>
<p class="sub">Fontes: Assembleia da República (Iniciativas XV, XVI, XVII; Requerimentos XVII; Orçamento 2026 e 2027), programas eleitorais de 2025. Cores dos partidos do Relator.pt; o nome do partido está sempre escrito ao lado.</p>
</div><div class="tip" id="tip" role="tooltip"></div></div>
<script>
const D = ${json};
const UN = ['AD','CH','PS','IL','L','PCP','BE','PAN','JPP'];
const S = {party: '', tag: 'tudo', tables: {}};
const $ = id => document.getElementById(id), NS = 'http://www.w3.org/2000/svg';
const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (p) p.appendChild(e); return e; };
const h = (t, a = {}, p, x) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (x != null) e.textContent = x; if (p) p.appendChild(e); return e; };
const css = v => getComputedStyle(document.querySelector('.viz-root')).getPropertyValue(v).trim();
const col = u => D.COLORS[u === 'AD' ? 'PSD' : u] || '#8B958E';
const lit = u => !S.party || S.party === u || (S.party === 'AD' && (u === 'PSD' || u === 'CDS-PP'));
const fmt = v => v == null ? '–' : (Math.round(v * 10) / 10).toLocaleString('pt-PT') + '%';
const POS = {F: 'a favor', C: 'contra', A: 'abstenção'};
$('gen').textContent = D.generatedAt.slice(0, 10);
const tip = $('tip');
function showTip(ev, lines) { tip.replaceChildren(); lines.forEach((l, i) => { const d = h('div', {}, tip); if (i === 0) h('b', {}, d, l); else d.append(l); }); tip.style.display = 'block';
  tip.style.left = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = Math.min(ev.clientY + 14, innerHeight - tip.offsetHeight - 8) + 'px'; }
const hideTip = () => tip.style.display = 'none';
function hover(n, f) { n.setAttribute('tabindex', '0'); n.addEventListener('pointermove', e => showTip(e, f())); n.addEventListener('pointerleave', hideTip);
  n.addEventListener('focus', () => { const r = n.getBoundingClientRect(); showTip({clientX: r.right, clientY: r.top}, f()); }); n.addEventListener('blur', hideTip); }
function table(host, head, rows) { host.replaceChildren(); if (!S.tables[host.id]) return; const t = h('table', {}, host); const tr = h('tr', {}, h('thead', {}, t)); head.forEach(x => h('th', {}, tr, x)); const tb = h('tbody', {}, t); rows.forEach(r => { const row = h('tr', {}, tb); r.forEach(x => h('td', {}, row, String(x))); }); }
document.querySelectorAll('.tbtn').forEach(b => b.addEventListener('click', () => { const k = b.dataset.t + '-t'; S.tables[k] = !S.tables[k]; b.textContent = S.tables[k] ? 'Esconder tabela' : 'Ver tabela'; render(); }));
for (const u of ['', ...UN]) { const b = h('button', {class: 'chip', 'aria-pressed': String(u === S.party)}, $('parties'), u || 'todos'); b.style.margin = '2px';
  b.addEventListener('click', () => { S.party = u; document.querySelectorAll('#parties .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); }); }
$('theme').addEventListener('click', () => { const r = document.documentElement; const dark = r.getAttribute('data-theme') !== 'dark' && !(r.getAttribute('data-theme') !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches); r.setAttribute('data-theme', dark ? 'dark' : 'light'); render(); });
const TAGS = [['tudo','Tudo'],['casa','🏠'],['saude','🏥'],['salario','💶'],['impostos','🧾'],['pensoes','👵'],['filhos','🎒'],['seguranca','🚓'],['imigracao','🌍'],['outros','📁']];
for (const [id, l] of TAGS) { const b = h('button', {class: 'chip', 'aria-pressed': String(id === S.tag), title: id}, $('pivtags'), l); b.style.margin = '1px'; b.style.padding = '2px 8px';
  b.addEventListener('click', () => { S.tag = id; document.querySelectorAll('#pivtags .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); }); }

// ---------- findings ----------
function drawAchados() {
  const host = $('achados'); host.replaceChildren();
  for (const sec of D.achados.secoes || []) {
    const items = sec.itens.filter(a => !S.party || (a.partidos || []).includes(S.party)); if (!items.length) continue;
    h('h2', {}, host, sec.titulo);
    for (const a of items) { const d = h('div', {class: 'ach'}, host); const q = h('p', {class: 'q'}, d); h('span', {class: 'tag ' + a.forca}, q, a.forca); q.append(a.pergunta);
      h('p', {class: 'a'}, d, a.resposta); if (a.ressalva) h('p', {class: 'ev'}, d, 'Ressalva: ' + a.ressalva);
      if (a.provas?.length) { const e = h('p', {class: 'ev'}, d, 'Provas: '); a.provas.forEach((p, i) => { if (i) e.append(' · '); e.append(p); }); } }
  }
  if (!host.children.length) h('p', {class: 'sub'}, host, 'Sem achados para este partido.');
}
// ---------- role ----------
function drawRole() {
  const host = $('role'); host.replaceChildren(); const G = ['PS','PSD','CH','IL','PCP','BE','L','PAN'];
  const W = 540, cw = 130, ch = 110, cols = 4; const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (Math.ceil(G.length / cols) * (ch + 20)), width: '100%', role: 'img', 'aria-label': '% de sim nas propostas dos outros por legislatura'}, host);
  G.forEach((g, k) => { const x0 = (k % cols) * (cw + 6), y0 = Math.floor(k / cols) * (ch + 20); const gg = el('g', {opacity: lit(g === 'PSD' ? 'AD' : g) ? 1 : .3}, svg);
    const t = el('text', {x: x0 + 4, y: y0 + 13, 'font-size': 12, 'font-weight': 700}, gg); t.textContent = g;
    const sw = el('circle', {cx: x0 + 4 + g.length * 8 + 6, cy: y0 + 9, r: 4, fill: col(g)}, gg);
    const legs = ['XV','XVI','XVII'], X = i => x0 + 18 + i * 46, Y = v => y0 + 22 + (1 - v / 100) * (ch - 40);
    el('line', {x1: x0 + 10, x2: x0 + cw - 4, y1: Y(0), y2: Y(0), stroke: css('--axis')}, gg);
    const pts = legs.map((l, i) => ({l, i, r: D.role[g]?.[l]})).filter(p => p.r);
    el('polyline', {points: pts.map(p => X(p.i) + ',' + Y(p.r.yes)).join(' '), fill: 'none', stroke: css('--muted'), 'stroke-width': 2}, gg);
    for (const p of pts) { const gov = p.r.k === 'governing'; const c = el('circle', {cx: X(p.i), cy: Y(p.r.yes), r: 5, fill: gov ? css('--s1') : css('--surface-1'), stroke: gov ? css('--s1') : css('--text-secondary'), 'stroke-width': 2}, gg);
      const v = el('text', {x: X(p.i), y: Y(p.r.yes) - 9, 'font-size': 10.5, 'text-anchor': 'middle'}, gg); v.textContent = Math.round(p.r.yes);
      const lb = el('text', {x: X(p.i), y: y0 + ch - 4, 'font-size': 9.5, 'text-anchor': 'middle', class: 'sec'}, gg); lb.textContent = {XV: '22–24', XVI: '24–25', XVII: '25–'}[p.l];
      const hit = el('rect', {x: X(p.i) - 14, y: y0 + 16, width: 28, height: ch - 24, fill: 'transparent'}, gg);
      hover(hit, () => [g + ' · ' + YRS[p.l], (gov ? 'no Governo' : 'na oposição'), 'sim ' + fmt(p.r.yes) + ' · contra ' + fmt(p.r.no) + ' · ' + p.r.n + ' votações']); } });
  table($('role-t'), ['Grupo', '2022–24', '2024–25', 'desde 2025'], G.map(g => [g, ...['XV','XVI','XVII'].map(l => D.role[g]?.[l] ? fmt(D.role[g][l].yes) + (D.role[g][l].k === 'governing' ? ' (Gov)' : '') : '–')]));
}
// ---------- pivot ----------
function drawPivot() {
  const host = $('piv'); host.replaceChildren(); const rows = [];
  for (const u of UN) { const P = D.pivot[u]; const src = S.tag === 'tudo' ? {pivotal: sum(P.gov.pivotal, P.opp.pivotal), free: sum(P.gov.free, P.opp.free)} : P.byTag[S.tag]; if (!src || src.pivotal.n < 8 || src.free.n < 8) continue; rows.push({u, p: src.pivotal, f: src.free}); }
  function sum(a, b) { const n = a.n + b.n, F = a.F + b.F; return {n, F, yes: n ? 100 * F / n : null}; }
  const W = 540, rh = 34, L = 50, R = 20, svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 30), width: '100%', role: 'img', 'aria-label': 'sim quando não conta vs quando decide'}, host);
  const X = v => L + (W - L - R) * v / 100;
  for (const t of [0, 25, 50, 75, 100]) { el('line', {x1: X(t), x2: X(t), y1: 0, y2: rows.length * rh, stroke: css('--grid')}, svg); const tx = el('text', {x: X(t), y: rows.length * rh + 14, 'font-size': 10, 'text-anchor': 'middle', class: 'sec'}, svg); tx.textContent = t + '%'; }
  rows.forEach((r, i) => { const y = i * rh + rh / 2, g = el('g', {opacity: lit(r.u) ? 1 : .3}, svg);
    const t = el('text', {x: 4, y: y + 4, 'font-size': 12, 'font-weight': 700}, g); t.textContent = r.u;
    el('line', {x1: X(r.p.yes), x2: X(r.f.yes), y1: y, y2: y, stroke: css('--muted'), 'stroke-width': 2}, g);
    el('circle', {cx: X(r.f.yes), cy: y, r: 6, fill: css('--muted'), stroke: css('--ring'), 'stroke-width': 2}, g);
    el('circle', {cx: X(r.p.yes), cy: y, r: 6, fill: css('--s1'), stroke: css('--ring'), 'stroke-width': 2}, g);
    const gap = r.f.yes - r.p.yes, lt = el('text', {x: X(Math.max(r.p.yes, r.f.yes)) + 10, y: y + 4, 'font-size': 11, class: 'sec'}, g); lt.textContent = (gap > 0 ? '−' : '+') + Math.abs(Math.round(gap)) + ' pts quando decide';
    const hit = el('rect', {x: 0, y: y - rh / 2, width: W, height: rh, fill: 'transparent'}, g);
    hover(hit, () => [r.u, 'quando não conta: ' + fmt(r.f.yes) + ' sim (' + r.f.n + ' votações)', 'quando decide: ' + fmt(r.p.yes) + ' sim (' + r.p.n + ' votações)']); });
  const lg = h('div', {class: 'legend'}, host); const a = h('span', {}, lg); h('i', {}, a).style.background = css('--muted'); a.append('voto não mudava o resultado'); const b = h('span', {}, lg); h('i', {}, b).style.background = css('--s1'); b.append('voto decidia o resultado');
  table($('piv-t'), ['Partido', 'sim quando não conta', 'n', 'sim quando decide', 'n'], rows.map(r => [r.u, fmt(r.f.yes), r.f.n, fmt(r.p.yes), r.p.n]));
}
// ---------- support heatmap ----------
function drawSupport() {
  const host = $('sup'); host.replaceChildren(); const A = ['GOV', ...UN], c = 52, L = 44, T = 22;
  const svg = el('svg', {viewBox: '0 0 ' + (L + A.length * c) + ' ' + (T + UN.length * 30 + 4), width: '100%', role: 'img', 'aria-label': 'quem apoia as propostas de quem'}, host); svg.style.maxWidth = '720px';
  const ramp = ['--q1','--q2','--q3','--q4','--q5','--q6','--q7'].map(css);
  A.forEach((a, j) => { const t = el('text', {x: L + j * c + c / 2, y: 14, 'font-size': 11.5, 'text-anchor': 'middle', 'font-weight': 700}, svg); t.textContent = a === 'GOV' ? 'Governo' : a; });
  UN.forEach((u, i) => { const t = el('text', {x: 4, y: T + i * 30 + 19, 'font-size': 11.5, 'font-weight': 700}, svg); t.textContent = u;
    A.forEach((a, j) => { const x = D.support[u]?.[a]; const v = x?.yes; const on = lit(u) || lit(a);
      const r = el('rect', {x: L + j * c + 1, y: T + i * 30 + 1, width: c - 2, height: 28, rx: 3, fill: v == null ? css('--mid') : ramp[Math.min(6, Math.floor(v / 100 * 7))], opacity: on ? 1 : .25}, svg);
      if (v != null) { const tx = el('text', {x: L + j * c + c / 2, y: T + i * 30 + 19, 'font-size': 11, 'text-anchor': 'middle'}, svg); tx.textContent = Math.round(v); tx.style.fill = v >= 57 ? '#fff' : css('--text-primary'); if (!on) tx.setAttribute('opacity', .3);
        hover(r, () => [u + ' nas propostas de ' + (a === 'GOV' ? 'Governo' : a), 'a favor ' + fmt(v), 'contra ' + x.C + ' · abst. ' + x.A + ' · ' + x.n + ' votações']); } }); });
  table($('sup-t'), ['Vota \\ autor', ...A], UN.map(u => [u, ...A.map(a => D.support[u]?.[a] ? fmt(D.support[u][a].yes) : '–')]));
}
// ---------- budget ----------
function drawBudget() {
  const host = $('bud'); host.replaceChildren(); const rows = UN.filter(u => D.budget[u]).map(u => ({u, ...D.budget[u]})).sort((a, b) => b.passed - a.passed);
  const W = 540, rh = 30, L = 46, max = Math.max(...rows.map(r => r.passed)), X = v => (W - L - 150) * v / max;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 6), width: '100%', role: 'img', 'aria-label': 'propostas de alteração aprovadas'}, host);
  rows.forEach((r, i) => { const y = i * rh + 4, g = el('g', {opacity: lit(r.u) ? 1 : .3}, svg); const t = el('text', {x: 4, y: y + 16, 'font-size': 12, 'font-weight': 700}, g); t.textContent = r.u;
    el('rect', {x: L, y: y + 3, width: Math.max(2, X(r.passed)), height: 18, rx: 3, fill: css('--muted')}, g);
    const need = r.u === 'AD' ? r.neededCH : r.u === 'CH' ? r.neededPS + r.neededAD : r.neededCH; // the main helper
    const helper = r.u === 'AD' ? 'CH' : r.u === 'CH' ? 'PS/AD' : 'CH';
    el('rect', {x: L, y: y + 3, width: Math.max(0, X(Math.min(need, r.passed))), height: 18, rx: 3, fill: css('--s1')}, g);
    const tx = el('text', {x: L + X(r.passed) + 6, y: y + 16, 'font-size': 11.5}, g); tx.textContent = r.passed + ' de ' + r.n + ' · ' + need + ' só com ' + helper;
    hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), () => [r.u + ': ' + r.passed + ' aprovadas de ' + r.n, 'só passaram com o CH: ' + r.neededCH, 'só com o PS: ' + r.neededPS, 'só com a AD: ' + r.neededAD, 'AD a favor ' + fmt(r.adYesRate) + ' · CH ' + fmt(r.chYesRate) + ' · PS ' + fmt(r.psYesRate)]); });
  const lg = h('div', {class: 'legend'}, host); const a = h('span', {}, lg); h('i', {}, a).style.background = css('--s1'); a.append('aprovadas só com o voto do parceiro indicado'); const b = h('span', {}, lg); h('i', {}, b).style.background = css('--muted'); b.append('restantes aprovadas');
  table($('bud-t'), ['Proponente', 'aprovadas', 'propostas', 'só com CH', 'só com PS', 'só com AD', 'AD a favor', 'CH a favor', 'PS a favor'], rows.map(r => [r.u, r.passed, r.n, r.neededCH, r.neededPS, r.neededAD, fmt(r.adYesRate), fmt(r.chYesRate), fmt(r.psYesRate)]));
}
// ---------- monthly ----------
function drawMonthly() {
  const host = $('mon'); host.replaceChildren(); const M = D.monthly.filter(m => m.n >= 20), K = [['PSD-CH','AD–CH','--s1'],['PSD-PS','AD–PS','--s2'],['CH-PS','CH–PS','--s3']];
  const W = 540, H = 220, L = 30, R = 64, T = 10, B = 26, X = i => L + (W - L - R) * i / (M.length - 1), Y = v => T + (H - T - B) * (1 - v / 70);
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': 'acordo mensal entre pares'}, host);
  for (const t of [0, 20, 40, 60]) { el('line', {x1: L, x2: W - R, y1: Y(t), y2: Y(t), stroke: css('--grid')}, svg); const tx = el('text', {x: L - 4, y: Y(t) + 3, 'font-size': 10, 'text-anchor': 'end', class: 'sec'}, svg); tx.textContent = t; }
  const EV = [['2025-10','autárq.'],['2025-12','OE26'],['2026-01','pres.'],['2026-11','OE27']];
  for (const [m, l] of EV) { let i = M.findIndex(x => x.m >= m); if (i < 0) i = M.length - 1; el('line', {x1: X(i), x2: X(i), y1: T, y2: H - B, stroke: css('--axis'), 'stroke-dasharray': '3 3'}, svg); const tx = el('text', {x: X(i) + 3, y: T + 9, 'font-size': 9.5, class: 'sec'}, svg); tx.textContent = l; }
  M.forEach((m, i) => { if (i % 2 === 0) { const tx = el('text', {x: X(i), y: H - 8, 'font-size': 9.5, 'text-anchor': 'middle', class: 'sec'}, svg); tx.textContent = m.m.slice(2).replace('-', '/'); } });
  const ends = []; for (const [k, l, c] of K) { const pts = M.map((m, i) => [i, m[k]]).filter(p => p[1] != null);
    el('polyline', {points: pts.map(p => X(p[0]) + ',' + Y(p[1])).join(' '), fill: 'none', stroke: css(c), 'stroke-width': 2}, svg);
    ends.push({l, c, y: Y(pts.at(-1)[1]) + 4, x: X(pts.at(-1)[0]) + 6}); }
  ends.sort((a, b) => a.y - b.y); for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
  for (const e of ends) { el('line', {x1: e.x, x2: e.x + 9, y1: e.y - 4, y2: e.y - 4, stroke: css(e.c), 'stroke-width': 3}, svg); const tx = el('text', {x: e.x + 12, y: e.y, 'font-size': 11, 'font-weight': 700}, svg); tx.textContent = e.l; }
  M.forEach((m, i) => hover(el('rect', {x: X(i) - 10, y: T, width: 20, height: H - T - B, fill: 'transparent'}, svg), () => [m.m, ...K.map(([k, l]) => l + ': ' + fmt(m[k])), m.n + ' votações divididas']));
  table($('mon-t'), ['Mês', 'votações', ...K.map(k => k[1])], M.map(m => [m.m, m.n, ...K.map(([k]) => fmt(m[k]))]));
}
// ---------- own bills ----------
function drawGaveta() {
  const host = $('gav'); host.replaceChildren(); const rows = [...UN, 'GOV'].map(u => ({u, ...D.gaveta[u]})).filter(r => r.n);
  const W = 540, rh = 30, L = 46, max = Math.max(...rows.map(r => r.n)), X = v => (W - L - 175) * v / max;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 6), width: '100%', role: 'img', 'aria-label': 'destino das iniciativas próprias'}, host);
  const parts = [['approved','aprovadas','--s1'],['rej','rejeitadas','--muted'],['waiting','à espera','--q1'],['out','retiradas / sem votação','--neg']];
  rows.forEach((r, i) => { const y = i * rh + 4, g = el('g', {opacity: lit(r.u === 'GOV' ? 'AD' : r.u) ? 1 : .3}, svg); const t = el('text', {x: 4, y: y + 16, 'font-size': 12, 'font-weight': 700}, g); t.textContent = r.u === 'GOV' ? 'Gov.' : r.u;
    const v = {approved: r.approved, rej: r.voted - r.approved, waiting: r.waiting, out: r.withdrawn + r.noVote}; let x = L;
    for (const [k, , c] of parts) { const w = X(v[k]); if (w > 0) { el('rect', {x: x, y: y + 3, width: Math.max(0, w - 2), height: 18, fill: css(c), rx: 2}, g); x += w; } }
    const tx = el('text', {x: x + 6, y: y + 16, 'font-size': 11}, g); tx.textContent = r.n + ' · ' + Math.round(r.recShare) + '% recomendações';
    hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), () => [r.u + ': ' + r.n + ' iniciativas', 'aprovadas ' + v.approved + ' · rejeitadas ' + v.rej, 'à espera ' + r.waiting + ' · retiradas ' + r.withdrawn + ' · comissão sem votação ' + r.noVote, Math.round(r.recShare) + '% são recomendações ao Governo (não obrigam)', 'repetidas de legislaturas anteriores: ' + fmt(r.refiledShare) + ' (' + r.refiledAfterRejection + ' depois de chumbadas)', 'dia com mais entradas: ' + (r.burst ? r.burst[0] + ' (' + r.burst[1] + ')' : '–')]); });
  const lg = h('div', {class: 'legend'}, host); for (const [, l, c] of parts) { const s = h('span', {}, lg); h('i', {}, s).style.background = css(c); s.append(l); }
  table($('gav-t'), ['Autor', 'n', 'recomendações', 'votadas', 'aprovadas', 'à espera', 'retiradas', 'sem votação', 'repetidas', 'repetidas após chumbo', 'dia de pico'], rows.map(r => [r.u, r.n, fmt(r.recShare), r.voted, r.approved, r.waiting, r.withdrawn, r.noVote, fmt(r.refiledShare), r.refiledAfterRejection, r.burst ? r.burst.join(': ') : '–']));
}
// ---------- dissent ----------
function drawDissent() {
  const host = $('dis'); host.replaceChildren(); const G = ['PS','PSD','IL','CH','CDS-PP'], L3 = ['XV','XVI','XVII'];
  const W = 540, rh = 26, L = 96, max = Math.max(...L3.flatMap(l => G.map(g => D.dissent[l][g] || 0))), X = v => (W - L - 60) * v / max;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (G.length * (rh * 3 + 10)), width: '100%', role: 'img', 'aria-label': 'votações com deputados a romper'}, host);
  G.forEach((g, k) => { const y0 = k * (rh * 3 + 10), gg = el('g', {opacity: lit(g === 'PSD' || g === 'CDS-PP' ? 'AD' : g) ? 1 : .3}, svg); const t = el('text', {x: 4, y: y0 + 16, 'font-size': 12, 'font-weight': 700}, gg); t.textContent = g;
    L3.forEach((l, i) => { const v = D.dissent[l][g] || 0, y = y0 + i * rh; const lb = el('text', {x: L - 6, y: y + 16, 'font-size': 10, 'text-anchor': 'end', class: 'sec'}, gg); lb.textContent = YRS[l];
      el('rect', {x: L, y: y + 5, width: Math.max(1.5, X(v)), height: 15, rx: 2, fill: css('--s1')}, gg); const tx = el('text', {x: L + X(v) + 5, y: y + 16, 'font-size': 11}, gg); tx.textContent = v;
      hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, gg), () => [g + ' · ' + YRS[l], v + ' votações com pelo menos um deputado a votar diferente do grupo']); }); });
  const p = h('p', {class: 'sub'}, host, 'CH, PCP, BE, L, PAN: zero nas três legislaturas. Deputados dos Açores e da Madeira: ' + D.islands.seatShare + '% dos lugares, ' + D.islands.share + '% das ruturas com nome (desde 2025).');
  table($('dis-t'), ['Grupo', ...L3.map(l => YRS[l])], G.map(g => [g, ...L3.map(l => D.dissent[l][g] || 0)]));
}
// ---------- questions ----------
function drawQuestions() {
  const host = $('qs'); host.replaceChildren(); const rows = UN.map(u => ({u, ...D.questions[u]})).sort((a, b) => b.perSeat - a.perSeat);
  const W = 1140, rh = 30, L = 46, max = Math.max(...rows.map(r => Math.sqrt(r.perSeat))), X = v => 300 * Math.sqrt(v) / max;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 6), width: '100%', role: 'img', 'aria-label': 'perguntas ao governo por deputado'}, host);
  rows.forEach((r, i) => { const y = i * rh + 4, g = el('g', {opacity: lit(r.u) ? 1 : .3}, svg); const t = el('text', {x: 4, y: y + 16, 'font-size': 12, 'font-weight': 700}, g); t.textContent = r.u;
    el('rect', {x: L, y: y + 3, width: X(r.perSeat), height: 18, rx: 3, fill: css('--s1')}, g);
    const tx = el('text', {x: L + X(r.perSeat) + 6, y: y + 16, 'font-size': 11}, g); tx.textContent = r.perSeat + '/deputado · ' + r.n + ' no total · ' + fmt(r.answered) + ' respondidas';
    const wd = el('text', {x: 740, y: y + 16, 'font-size': 11.5, class: 'sec'}, g); wd.textContent = r.words.slice(0, 9).join(' · ');
    hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), () => [r.u, r.n + ' perguntas, ' + r.perSeat + ' por deputado', 'Governo respondeu ' + fmt(r.answered) + ' · mediana ' + r.days + ' dias', 'palavras próprias: ' + r.words.join(', ')]); });
  h('p', {class: 'sub'}, host, 'Comprimento das barras em raiz quadrada (o BE tem 1 deputado e 620 perguntas). As palavras saem de um cálculo (log-odds ponderado), não de leitura.');
  table($('qs-t'), ['Partido', 'perguntas', 'por deputado', 'respondidas', 'mediana dias', 'palavras'], rows.map(r => [r.u, r.n, r.perSeat, fmt(r.answered), r.days, r.words.join(', ')]));
}
// ---------- tables ----------
const posChips = (host, pos) => UN.forEach(u => { const s = h('span', {class: 'pos ' + (pos[u] || ''), title: u + ': ' + (POS[pos[u]] || 'sem voto')}, host, u); if (!lit(u)) s.style.opacity = .35; });
function drawSame() {
  const host = $('same'); host.replaceChildren(); const L = D.same.filter(p => !S.party || p.a.by.includes(S.party) || p.b.by.includes(S.party) || p.bias.includes(S.party) || p.own.includes(S.party));
  const t = h('table', {}, host); const hr = h('tr', {}, h('thead', {}, t)); ['Proposta', 'Autor', 'Resultado', 'Votos'].forEach(x => h('th', {}, hr, x)); const tb = h('tbody', {}, t);
  for (const p of L) { for (const [k, s] of [['a', p.a], ['b', p.b]]) { const r = h('tr', {}, tb); h('td', {}, r, s.t + (k === 'b' && p.diff ? ' (diferença: ' + p.diff + ')' : '')); h('td', {}, r, s.by.join('+')); h('td', {}, r, s.r); posChips(h('td', {}, r), s.pos); if (k === 'b') r.style.borderBottom = '2px solid ' + css('--axis'); }
    const n = h('tr', {}, tb); const c = h('td', {colspan: 4, class: 'ev'}, n, 'Votaram diferente consoante o autor: ' + ([...p.own, ...p.bias].join(', ') || '–') + ' · votações ' + p.a.vote + ' e ' + p.b.vote); }
}
function drawTurns() {
  const host = $('turns'); host.replaceChildren(); const L = D.turns.filter(x => !S.party || x.g === S.party || (S.party === 'AD' && (x.g === 'PSD' || x.g === 'CDS-PP')));
  if (!L.length) { h('p', {class: 'sub'}, host, 'Nenhuma viragem confirmada para este partido.'); return; }
  const t = h('table', {}, host); const hr = h('tr', {}, h('thead', {}, t)); ['Grupo', 'Antes', 'Depois (desde 2025)', 'Proposta', 'Mudou de lugar?'].forEach(x => h('th', {}, hr, x)); const tb = h('tbody', {}, t);
  for (const x of L) { const r = h('tr', {}, tb); h('td', {}, r, x.g); h('td', {}, r, POS[x.from] + ' (' + YRS[x.bLeg] + ', ' + (x.bDate || '').slice(0, 7) + ', de ' + x.bBy.join('+') + ')'); h('td', {}, r, POS[x.to] + ' (' + (x.nDate || '').slice(0, 7) + ', de ' + x.nBy.join('+') + ')'); h('td', {}, r, x.nT + (x.note ? ' · ' + x.note : '')); h('td', {}, r, x.role ? 'sim: mudou entre Governo e oposição' : 'não'); }
}
// ---------- shares: one bar per party, same layout for all ----------
function stack100(host, rows, parts, unit) {
  const W = 540, rh = 30, L = 46, BW = 330, svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 6), width: '100%', role: 'img'}, host);
  rows.forEach((r, i) => { const y = i * rh + 4, g = el('g', {opacity: lit(r.u) ? 1 : .3}, svg); const tx = el('text', {x: 4, y: y + 16, 'font-size': 12, 'font-weight': 700}, g); tx.textContent = r.u;
    let x = L; for (const [k, , c] of parts) { const w = r.tot ? BW * r.v[k] / r.tot : 0; if (w > 0) { el('rect', {x, y: y + 3, width: Math.max(1, w - 2), height: 18, rx: 2, fill: css(c)}, g);
      if (w >= 30) { const s = el('text', {x: x + w / 2 - 1, y: y + 16, 'font-size': 10.5, 'text-anchor': 'middle'}, g); s.textContent = Math.round(100 * r.v[k] / r.tot) + '%'; s.style.fill = c === '--muted' || c === '--q2' || c === '--mid' ? css('--text-primary') : '#fff'; } x += w; } }
    const n = el('text', {x: L + BW + 8, y: y + 16, 'font-size': 11, class: 'sec'}, g); n.textContent = 'de ' + r.tot + ' ' + unit;
    hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), () => [r.u + ' · ' + r.tot + ' ' + unit, ...parts.map(([k, l]) => l + ': ' + r.v[k] + ' (' + fmt(r.tot ? 100 * r.v[k] / r.tot : null) + ')')]); });
  const lg = h('div', {class: 'legend'}, host); for (const [, l, c] of parts) { const s = h('span', {}, lg); h('i', {}, s).style.background = css(c); s.append(l); }
}
function drawProm() {
  const host = $('prom'); host.replaceChildren(); const P = [['coerente', 'em linha', '--s1'], ['meio', 'a meio', '--muted'], ['contradiz', 'contra', '--s2']];
  stack100(host, Object.entries(D.prom).map(([u, x]) => ({u, v: x, tot: x.coerente + x.meio + x.contradiz})), P, 'promessas');
  const E = $('ent'); E.replaceChildren(); const Q = [['cumpre', 'cumpre', '--s1'], ['parcial', 'em parte', '--q2'], ['nao', 'faz outra coisa', '--s2']];
  stack100(E, Object.entries(D.ent).map(([u, x]) => ({u, v: x, tot: x.cumpre + x.parcial + x.nao})), Q, 'promessas');
  const L = $('plist'); L.replaceChildren(); const u = S.party; if (!u || !D.prom[u]) { h('p', {class: 'sub'}, L, u ? 'Sem programa analisado para ' + u + '.' : 'Nenhum partido escolhido.'); return; }
  const V = {cumpre: 'cumpre', parcial: 'em parte', nao: 'faz outra coisa'};
  const tb = (head, rows) => { const t = h('table', {}, L); const hr = h('tr', {}, h('thead', {}, t)); head.forEach(x => h('th', {}, hr, x)); const b = h('tbody', {}, t); rows.forEach(cells => { const r = h('tr', {}, b); cells.forEach(c => typeof c === 'function' ? c(h('td', {}, r)) : h('td', {}, r, c)); }); };
  h('h3', {}, L, u + ': votou contra a própria promessa (' + D.prom[u].list.length + ')');
  if (D.prom[u].list.length) tb(['Promessa (programa 2025)', 'O que foi a votos', 'Voto de ' + u, 'Leitura'], D.prom[u].list.map(x => ['«' + x.p + '» (p. ' + x.page + ')', x.t + ' · proposta de ' + x.by.join('+') + ' · ' + x.res, POS[x.me], x.why]));
  const e = D.ent[u]; if (!e) return; h('h3', {}, L, u + ': promessas com lei publicada (' + e.list.length + ')').style.marginTop = '14px';
  tb(['Promessa (programa 2025)', 'Lei publicada', 'Leitura', 'Votos na lei', 'Porquê'], e.list.map(x => ['«' + x.p + '» (p. ' + x.page + ')', x.t + ' · de ' + x.by.map(b => b === 'GOV' ? 'Governo' : b).join('+'), V[x.verdict], td => posChips(td, x.pos), x.why]));
}
// ---------- lobbies ----------
const LT = [['empresa','Empresas e patrões'],['sindicato','Sindicatos'],['ordem','Ordens profissionais'],['ong','Associações e ONG'],['autarquia','Autarquias e regiões'],['publico','Organismos públicos'],['academico','Académicos'],['pessoa','Particulares']];
function drawLobby() {
  const X = D.lobby, host = $('lob'); host.replaceChildren(); if (!X) return;
  const c = 44, L = 132, T = 22, rh = 30, svg = el('svg', {viewBox: '0 0 ' + (L + UN.length * c + 4) + ' ' + (T + LT.length * rh + 4), width: '100%', role: 'img', 'aria-label': 'Partido vota como o remetente pede'}, host);
  const ramp = ['--q1','--q2','--q3','--q4','--q5','--q6','--q7'].map(css);
  UN.forEach((u, j) => { const t = el('text', {x: L + j * c + c / 2, y: 14, 'font-size': 11.5, 'text-anchor': 'middle', 'font-weight': 700, opacity: lit(u) ? 1 : .3}, svg); t.textContent = u; });
  LT.forEach(([k, l], i) => { const tx = el('text', {x: 4, y: T + i * rh + 19, 'font-size': 12}, svg); tx.textContent = l;
    UN.forEach((u, j) => { const a = X.agree[k][u], ok = a && a.n >= 3, on = lit(u);
      const r = el('rect', {x: L + j * c + 2, y: T + i * rh + 2, width: c - 4, height: rh - 4, rx: 3, fill: ok ? ramp[Math.min(6, Math.floor(a.with / a.n * 7))] : css('--mid'), opacity: on ? 1 : .25}, svg);
      if (ok) { const v = el('text', {x: L + j * c + c / 2, y: T + i * rh + 19, 'font-size': 10.5, 'text-anchor': 'middle'}, svg); v.textContent = a.with + '/' + a.n; v.style.fill = a.with / a.n >= .57 ? '#fff' : css('--text-primary'); if (!on) v.setAttribute('opacity', .3);
        hover(r, () => [l + ' · ' + u, 'votou como pediam: ' + a.with + ' de ' + a.n + ' propostas (' + fmt(100 * a.with / a.n) + ')', 'ao contrário: ' + a.against + ' · absteve-se: ' + a.abst]); } }); });
  const lg = h('div', {class: 'legend'}, host); h('span', {}, lg, 'claro = poucas vezes como pediam · escuro = quase sempre · cinzento = menos de 3 propostas');
  const S2 = $('lob-st'); S2.replaceChildren(); h('h3', {}, S2, 'O que pedem: ' + X.docs + ' documentos sobre ' + X.inis + ' propostas');
  const P = [['a_favor', 'a favor', '--s1'], ['alteracoes', 'pede mudanças', '--q2'], ['contra', 'contra', '--s2'], ['neutro', 'sem posição', '--muted']];
  const W = 460, BW = 250, L2 = 132, sv = el('svg', {viewBox: '0 0 ' + W + ' ' + (LT.length * 28 + 6), width: '100%', role: 'img'}, S2); sv.style.maxWidth = '500px';
  LT.forEach(([k, l], i) => { const y = i * 28 + 4, b = X.byType[k], tot = P.reduce((s, [q]) => s + b[q], 0), tx = el('text', {x: 4, y: y + 15, 'font-size': 12}, sv); tx.textContent = l; let x = L2;
    for (const [q, , cc] of P) { const w = tot ? BW * b[q] / tot : 0; if (w > 0) { el('rect', {x, y: y + 3, width: Math.max(1, w - 2), height: 16, rx: 2, fill: css(cc)}, sv); if (w >= 28) { const t = el('text', {x: x + w / 2 - 1, y: y + 15, 'font-size': 10, 'text-anchor': 'middle'}, sv); t.textContent = Math.round(100 * b[q] / tot) + '%'; t.style.fill = cc === '--muted' || cc === '--q2' ? css('--text-primary') : '#fff'; } x += w; } }
    const n = el('text', {x: L2 + BW + 6, y: y + 15, 'font-size': 11, class: 'sec'}, sv); n.textContent = 'de ' + tot;
    hover(el('rect', {x: 0, y, width: W, height: 28, fill: 'transparent'}, sv), () => [l + ' · ' + tot + ' documentos', ...P.map(([q, ll]) => ll + ': ' + b[q])]); });
  const lg2 = h('div', {class: 'legend'}, S2); for (const [, ll, cc] of P) { const sp = h('span', {}, lg2); h('i', {}, sp).style.background = css(cc); sp.append(ll); }
  const pb = h('p', {class: 'sub'}, S2); pb.textContent = 'Das ' + X.base.n + ' propostas votadas que receberam documentos, ' + X.base.passed + ' foram aprovadas (' + fmt(100 * X.base.passed / X.base.n) + '): os pareceres chegam sobretudo a propostas que já passaram na generalidade, por isso «contra e mesmo assim aprovada» não mede influência.';
  const E = $('lob-eu'); E.replaceChildren(); h('h3', {}, E, 'No Registo de Transparência da UE (' + X.eu.length + ' remetentes)').style.marginTop = '12px';
  const wr = h('div', {class: 'words'}, E); for (const e of X.eu) { const sp = h('span', {}, wr, e.name + ' · ' + e.n); if (e.com) sp.style.background = css('--q1'); hover(sp, () => [e.name, e.cat, (e.com ? 'empresa ou associação empresarial' : 'outro tipo') + (e.fte ? ' · ' + (Math.round(e.fte * 10) / 10).toLocaleString('pt-PT') + ' pessoas a tempo inteiro' : ''), e.n + ' documentos: ' + e.st.join(', ')]); }
  h('div', {class: 'legend'}, E, 'azul = empresa ou associação empresarial (categoria no registo) · número = documentos enviados');
  table($('lob-t'), ['Remetente', ...UN], LT.map(([k, l]) => [l, ...UN.map(u => { const a = X.agree[k][u]; return a && a.n ? a.with + '/' + a.n + ' (' + fmt(100 * a.with / a.n) + ')' : '–'; })]));
}
// ---------- budget in euros ----------
const OEK = [['despesa', 'gasta mais', '--s1'], ['menos_receita', 'cobra menos', '--s2'], ['mais_receita', 'cobra mais', '--s3']];
const meur = v => v >= 1e9 ? (Math.round(v / 1e8) / 10).toLocaleString('pt-PT') + ' mil M€' : Math.round(v / 1e6).toLocaleString('pt-PT') + ' M€';
function drawOE() {
  const X = D.oe, card = $('oe-card'); if (!X) { card.style.display = 'none'; return; }
  const host = $('oe'); host.replaceChildren(); const P = UN.filter(u => X.by[u]);
  const mx = Math.max(1, ...P.flatMap(u => OEK.map(([k]) => X.by[u][k].eur))), W = 760, L = 46, gw = 230, bh = 13, rh = 3 * (bh + 2) + 10;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (P.length * rh + 8), width: '100%', role: 'img', 'aria-label': 'Euros propostos por partido'}, host);
  P.forEach((u, i) => { const y0 = i * rh + 4, g = el('g', {opacity: lit(u) ? 1 : .3}, svg); const t = el('text', {x: 4, y: y0 + rh / 2, 'font-size': 12, 'font-weight': 700}, g); t.textContent = u;
    OEK.forEach(([k, l, c], j) => { const x = X.by[u][k], y = y0 + j * (bh + 2), w = 420 * x.eur / mx, wo = 420 * x.okEur / mx;
      if (x.eur) { el('rect', {x: L, y, width: Math.max(1, w), height: bh, rx: 2, fill: css(c), opacity: .3}, g); if (x.okEur) el('rect', {x: L, y, width: Math.max(1, wo), height: bh, rx: 2, fill: css(c)}, g); }
      const v = el('text', {x: L + w + 6, y: y + 10.5, 'font-size': 10.5, class: x.eur ? '' : 'sec'}, g); v.textContent = x.eur ? l + ' ' + meur(x.eur) + ' · aprovado ' + meur(x.okEur) : l + ' —';
      hover(el('rect', {x: 0, y, width: W, height: bh + 2, fill: 'transparent'}, g), () => [u + ' · ' + l, meur(x.eur) + ' em ' + x.n + ' propostas com valor', 'aprovado: ' + meur(x.okEur) + ' (' + x.okN + ' propostas)']); }); });
  const lg = h('div', {class: 'legend'}, host); for (const [, l, c] of OEK) { const sp = h('span', {}, lg); h('i', {}, sp).style.background = css(c); sp.append(l); } h('span', {}, lg, 'cheio = aprovado');
  const T = $('oe-top'); T.replaceChildren(); h('h3', {}, T, 'As maiores, pelo valor escrito').style.marginTop = '12px';
  const tb = h('table', {}, T), hr = h('tr', {}, h('thead', {}, tb)); ['Orç.', 'De', 'O que faz', 'Valor', 'Resultado'].forEach(x => h('th', {}, hr, x)); const bd = h('tbody', {}, tb);
  for (const i of X.top.filter(i => !S.party || i.by.includes(S.party))) { const r = h('tr', {}, bd); h('td', {}, r, String(i.y)); h('td', {}, r, i.by.join('+')); h('td', {}, r, i.what + ' (' + (OEK.find(k => k[0] === i.kind)?.[1] || i.kind) + ')'); h('td', {}, r, meur(i.eur)); h('td', {}, r, i.ok ? 'aprovada' : i.state); }
  table($('oe-t'), ['Partido', ...OEK.map(k => k[1] + ' (M€)'), ...OEK.map(k => k[1] + ' aprovado (M€)')], P.map(u => [u, ...OEK.map(([k]) => Math.round(X.by[u][k].eur / 1e6)), ...OEK.map(([k]) => Math.round(X.by[u][k].okEur / 1e6))]));
}
// ---------- topics ----------
const YRS = {XV: '2022–24', XVI: '2024–25', XVII: 'desde 2025'}, LEGS = ['XV', 'XVI', 'XVII'];
S.topic = 'casa'; S.tlist = 'law'; S.tall = false;
for (const tp of D.topics) { const b = h('button', {class: 'chip', 'aria-pressed': String(tp.id === S.topic)}, $('tchips'), tp.icon + ' ' + tp.label); b.style.margin = '2px';
  b.addEventListener('click', () => { S.topic = tp.id; S.tall = false; document.querySelectorAll('#tchips .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); }); }
function drawTopic() {
  const host = $('tem'); host.replaceChildren(); const sm = D.tsum[S.topic], P = UN.filter(u => LEGS.some(l => sm[l]?.parties[u]?.votes));
  const c = 104, L = 46, T = 34, rh = 30, svg = el('svg', {viewBox: '0 0 ' + (L + 3 * c + 4) + ' ' + (T + P.length * rh + 4), width: '100%', role: 'img', 'aria-label': '% a favor por tema e período'}, host); svg.style.maxWidth = '460px';
  const ramp = ['--q1','--q2','--q3','--q4','--q5','--q6','--q7'].map(css);
  LEGS.forEach((l, j) => { const a = el('text', {x: L + j * c + c / 2, y: 13, 'font-size': 11.5, 'text-anchor': 'middle', 'font-weight': 700}, svg); a.textContent = YRS[l];
    const b = el('text', {x: L + j * c + c / 2, y: 27, 'font-size': 10, 'text-anchor': 'middle', class: 'sec'}, svg); b.textContent = 'Gov. ' + D.gov[l] + ' · ' + (sm[l]?.n || 0) + ' votações'; });
  P.forEach((u, i) => { const tx = el('text', {x: 4, y: T + i * rh + 19, 'font-size': 12, 'font-weight': 700}, svg); tx.textContent = u;
    LEGS.forEach((l, j) => { const x = sm[l]?.parties[u], ok = x && x.votes >= 3, gov = D.gov[l] === u, on = lit(u);
      const r = el('rect', {x: L + j * c + 2, y: T + i * rh + 2, width: c - 4, height: rh - 4, rx: 3, fill: ok ? ramp[Math.min(6, Math.floor(x.yes / 100 * 7))] : css('--mid'), stroke: gov ? css('--text-primary') : 'none', 'stroke-width': gov ? 2.5 : 0, opacity: on ? 1 : .25}, svg);
      if (ok) { const v = el('text', {x: L + j * c + c / 2, y: T + i * rh + 19, 'font-size': 11, 'text-anchor': 'middle'}, svg); v.textContent = Math.round(x.yes) + '%'; v.style.fill = x.yes >= 57 ? '#fff' : css('--text-primary'); if (!on) v.setAttribute('opacity', .3);
        hover(r, () => [u + ' · ' + YRS[l] + (gov ? ' (no Governo)' : ''), 'a favor ' + fmt(x.yes) + ' · contra ' + fmt(x.no) + ' · abstenção ' + fmt(x.abst), x.votes + ' votações', 'leis publicadas: votou a favor de ' + x.backedLaws + ', contra ' + x.opposedLaws + ' (de ' + x.lawsVoted + ')']); } }); });
  // own proposals on this topic, all periods
  const O = $('tem-own'); O.replaceChildren(); h('h3', {}, O, 'Propostas próprias sobre o tema, 2022 a hoje');
  const rows = [...P.map(u => [u, u, LEGS]), ['Gov. PS', 'GOV', ['XV']], ['Gov. AD', 'GOV', ['XVI', 'XVII']]].map(([u, k0, ls]) => { const s = {own: 0, ownApproved: 0, ownLaw: 0}; for (const l of ls) { const x = sm[l]?.parties[k0]; if (x) for (const k in s) s[k] += x[k] || 0; } return {u, ...s}; }).filter(r => r.own);
  const W = 420, mx = Math.max(1, ...rows.map(r => r.own)), BW = 220, sv = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * 28 + 6), width: '100%', role: 'img'}, O); sv.style.maxWidth = '420px';
  rows.forEach((r, i) => { const y = i * 28 + 4, g = el('g', {opacity: lit(r.u === 'Gov. AD' ? 'AD' : r.u === 'Gov. PS' ? 'PS' : r.u) ? 1 : .3}, sv); const tx = el('text', {x: 4, y: y + 15, 'font-size': 12, 'font-weight': 700}, g); tx.textContent = r.u;
    el('rect', {x: 62, y: y + 3, width: Math.max(2, BW * r.own / mx), height: 16, rx: 3, fill: css('--mid')}, g);
    if (r.ownApproved) el('rect', {x: 62, y: y + 3, width: Math.max(2, BW * r.ownApproved / mx), height: 16, rx: 3, fill: css('--q3')}, g);
    if (r.ownLaw) el('rect', {x: 62, y: y + 3, width: Math.max(2, BW * r.ownLaw / mx), height: 16, rx: 3, fill: css('--q6')}, g);
    const n = el('text', {x: 62 + BW * r.own / mx + 6, y: y + 15, 'font-size': 11}, g); n.textContent = r.own + ' · ' + r.ownApproved + ' aprov. · ' + r.ownLaw + ' lei';
    hover(el('rect', {x: 0, y, width: W, height: 28, fill: 'transparent'}, g), () => [r.u, r.own + ' propostas votadas', r.ownApproved + ' aprovadas', r.ownLaw + ' publicadas como lei']); });
  const lg = h('div', {class: 'legend'}, O); for (const [l, c] of [['votadas', '--mid'], ['aprovadas', '--q3'], ['viraram lei', '--q6']]) { const s = h('span', {}, lg); h('i', {}, s).style.background = css(c); s.append(l); }
  table($('tem-t'), ['Partido', ...LEGS.map(l => YRS[l] + ' a favor'), ...LEGS.map(l => YRS[l] + ' votações')], P.map(u => [u, ...LEGS.map(l => sm[l]?.parties[u] ? fmt(sm[l].parties[u].yes) : '–'), ...LEGS.map(l => sm[l]?.parties[u]?.votes || 0)]));
  // the list
  const H = $('tem-list'); H.replaceChildren(); const bar = h('div', {}, H); bar.style.margin = '12px 0 4px';
  const F = {law: ['Viraram lei', i => i.law], ok: ['Aprovadas', i => /^Aprovad/.test(i.r)], no: ['Chumbadas', i => /^Rejeitad/.test(i.r)]};
  const all = D.titems.filter(i => i.tp.includes(S.topic));
  for (const [k, [l, fn]] of Object.entries(F)) { const b = h('button', {class: 'chip', 'aria-pressed': String(S.tlist === k)}, bar, l + ' · ' + all.filter(fn).length); b.style.margin = '2px'; b.addEventListener('click', () => { S.tlist = k; S.tall = false; render(); }); }
  const L2 = all.filter(F[S.tlist][1]).sort((a, b) => (b.d || '').localeCompare(a.d || '')), show = S.tall ? L2 : L2.slice(0, 25);
  const t = h('table', {}, H); const hr = h('tr', {}, h('thead', {}, t)); ['Quando', 'Proposta', 'De', 'Votos'].forEach(x => h('th', {}, hr, x)); const tb = h('tbody', {}, t);
  for (const i of show) { const r = h('tr', {}, tb); h('td', {}, r, (i.d || '').slice(0, 7)); h('td', {}, r, i.t + (i.k === 'recomendação' ? ' (recomendação)' : '')); h('td', {}, r, i.by.map(b => b === 'GOV' ? 'Governo' : b).join('+')); const c = h('td', {}, r); if (i.u) h('span', {class: 'pos F'}, c, 'unânime'); else posChips(c, i.pos); }
  if (L2.length > show.length) { const b = h('button', {class: 'tbtn'}, H, 'Mostrar todas (' + L2.length + ')'); b.style.float = 'none'; b.style.marginTop = '6px'; b.addEventListener('click', () => { S.tall = true; render(); }); }
}
function render() { hideTip(); drawAchados(); drawTopic(); drawRole(); drawPivot(); drawSupport(); drawBudget(); drawMonthly(); drawGaveta(); drawDissent(); drawQuestions(); drawSame(); drawTurns(); drawProm(); drawLobby(); drawOE(); }
render(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
</script></body></html>`;
fs.writeFileSync(path.join(DOCS, 'cofre.html'), html);
console.log('cofre.html', Math.round(html.length / 1024), 'KB · same', same.length, '· turns', turns.length, '· promises', Object.keys(PROM).join(','));
