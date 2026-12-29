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
const RJ = fs.existsSync(path.join(WORK, 'rumo.json')) ? W('rumo.json') : null;
const RUMO = RJ && RJ.judged ? RJ.lines.map(l => ({ id: l.id, label: l.label, icon: l.icon, a: l.a, b: l.b, n: l.n, sides: l.sides, parties: l.parties, period: l.period,
  budget: l.budget && { n: l.budget.n, a: l.budget.a, b: l.budget.b, parties: l.budget.parties, ok: l.budget.ok.map(x => ({ side: x.side, strength: x.strength, why: x.why, title: x.title, by: x.by, y: x.y })) },
  laws: l.laws.map(x => ({ id: x.id, leg: x.leg, date: x.date, title: x.title, side: x.side, strength: x.strength, why: x.why, peso: x.peso, pesoWhy: x.pesoWhy, by: x.by, unanimous: x.unanimous, pos: x.pos })) })) : null;
// «Tu vs a IA»: a fixed blind sample (5 per line, laws and budget mixed, sides and neutral) the user labels by hand; the AI's label
// is shown only after. Saved answers (docs/cofre/rumo-calibra.json, downloaded from the page) come back as the agreement score.
const CAL = (() => { const out = [], pick = (inF, outF) => { const o = aiOut(outF); if (!o) return []; const m = new Map(o.map(r => [r.key, r])); return aiIn(inF).map(x => ({ x, r: m.get(x.key) })).filter(z => z.r); };
  const pool = [...fs.readdirSync(path.join(WORK, 'ai-in')).filter(f => /^(oe)?rumo-\d+\.json$/.test(f)).flatMap(f => pick(f, f))];
  const lines = [...new Set(pool.map(z => z.x.line))];
  for (const l of lines) { const P = pool.filter(z => z.x.line === l && (z.x.text || '').length > 120); const bySide = s => P.filter(z => z.r.side === s);
    const take = [...bySide('a').filter((_, i) => i % 37 === 3).slice(0, 2), ...bySide('b').filter((_, i) => i % 29 === 2).slice(0, 2), ...bySide('neutro').filter((_, i) => i % 41 === 5).slice(0, 1)];
    for (const z of take) out.push({ key: z.x.key, line: l, a: z.x.a, b: z.x.b, kind: z.x.kind, title: z.x.title, text: (z.x.text || '').replace(/\s+/g, ' ').slice(0, 700), ai: z.r.side, why: z.r.why }); }
  return out.sort((p, q) => (p.key.split('').reduce((t, c) => t * 31 + c.charCodeAt(0) | 0, 7) & 1023) - (q.key.split('').reduce((t, c) => t * 31 + c.charCodeAt(0) | 0, 7) & 1023)); })();
const CALF = path.join(DOCS, 'rumo-calibra.json'), CALSAVED = fs.existsSync(CALF) ? readJson(CALF) : null;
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
  same, turns, prom: PROM, ent: ENT, lobby: LOBBY, oe: OE, rumo: RUMO, cal: CAL, calSaved: CALSAVED,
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
.q{font-weight:700;font-size:15px;margin:0;cursor:pointer;list-style:none}.q::-webkit-details-marker{display:none}.q::before{content:'▸ ';color:var(--text-secondary)}details[open]>.q::before{content:'▾ '}details[open]>.q{margin-bottom:6px}.ach{padding:8px 0}.a{font-size:14px;line-height:1.5;margin:0 0 6px}
.tag{display:inline-block;font-size:11px;border-radius:999px;padding:1px 8px;margin-right:6px;border:1px solid var(--axis);color:var(--text-secondary)}
.tag.prova{border-color:var(--s1);color:var(--s1)}.tag.pista{border-style:dashed}
.ev{font-size:11.5px;color:var(--text-secondary)}.ev a{color:var(--text-secondary)}
.pos{display:inline-block;min-width:34px;font-size:11px;border-radius:4px;padding:1px 4px;margin:1px;text-align:center;border:1px solid var(--grid)}
.pos.F{background:var(--q2);color:#0e3d7e}.pos.C{background:var(--neg);color:#fff}.pos.A{background:var(--mid);color:var(--text-primary)}
.big{font-size:34px;font-weight:700;line-height:1}.stat{display:inline-block;margin:0 28px 8px 0}.stat .sub{margin:2px 0 0}
a{color:var(--s1)}.toc a{margin-right:12px;font-size:13px}
.qnav{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin:0 0 14px}
.qt{display:flex;gap:8px;align-items:center;text-align:left;font:inherit;font-size:13.5px;font-weight:700;line-height:1.25;background:var(--surface-1);color:var(--text-primary);border:2px solid transparent;border-radius:12px;padding:10px 12px;cursor:pointer}
.qt span{font-size:22px}.qt[aria-current="true"]{border-color:var(--text-primary)}
.qh{font-size:24px;margin:4px 0 12px}.qh span{font-size:28px}
.qnext{display:block;width:100%;font:inherit;font-size:15px;font-weight:700;background:var(--surface-1);color:var(--text-primary);border:1px dashed var(--axis);border-radius:12px;padding:14px;cursor:pointer;margin:4px 0 0}
@media (max-width:600px){.qnav{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}.qt{flex:0 0 46%;scroll-snap-align:start;font-size:12.5px;padding:8px}.qt span{font-size:18px}}
.ans{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:14px}.ans button{font:inherit;font-size:16px;font-weight:700;border-radius:12px;padding:16px 6px;cursor:pointer;background:var(--surface-2);color:var(--text-primary);border:2px solid var(--grid)}
.hl{font-size:16px;font-weight:700;line-height:1.35;margin:0 0 10px}
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}.tile{background:var(--surface-2);border-radius:12px;padding:12px}.tile.wide{grid-column:1/-1}
.tq{font-size:13px;font-weight:700;color:var(--text-secondary);margin:0 0 4px}.tbig{font-size:34px;font-weight:800;line-height:1.05}
.opt{font:inherit;font-size:16px;font-weight:700;text-align:left;line-height:1.3;border-radius:12px;padding:14px;cursor:pointer;background:var(--surface-2);color:var(--text-primary);border:2px solid var(--grid)}.opt:hover{border-color:var(--text-primary)}.opt.sm{font-size:12px;font-weight:400;color:var(--text-secondary);padding:8px 10px}
.words span{display:inline-block;font-size:12px;background:var(--mid);border-radius:999px;padding:1px 8px;margin:2px}
</style></head><body>
<div class="viz-root"><div class="wrap">
<h1>O cofre</h1>
<p class="sub">Interno · 2022–hoje · <span id="gen"></span></p>
<div class="bar" role="toolbar" aria-label="Partido"><span class="sub" style="margin:0">Partido:</span><span id="parties"></span><button class="chip" id="theme" aria-pressed="false" title="Modo claro/escuro">◐</button></div>
<nav class="qnav" id="qnav"><button class="qt" data-s="dossie"><span>📇</span>Cada partido num ecrã</button><button class="qt" data-s="puxam"><span>🧭</span>Para que lado puxam?</button><button class="qt" data-s="tu"><span>🙋</span>E tu: esquerda ou direita?</button><button class="qt" data-s="prometem"><span>📜</span>Fazem o que prometeram?</button><button class="qt" data-s="dinheiro"><span>💶</span>Para onde querem o dinheiro?</button><button class="qt" data-s="temas"><span>🗂️</span>Em que temas votam a favor?</button><button class="qt" data-s="trabalho"><span>🛠️</span>As propostas deles passam?</button><button class="qt" data-s="lobby"><span>✉️</span>Quem lhes escreve?</button><button class="qt" data-s="ia"><span>🤖</span>Dá para confiar na leitura da IA?</button></nav>
<section class="qs" data-s="dossie" hidden><h2 class="qh"><span>📇</span> Cada partido num ecrã</h2>
<div class="card"><div id="dos-pick" style="margin:0 0 12px"></div><div id="dos"></div></div>
<button class="qnext" data-go="puxam">🧭 Para que lado puxam? →</button></section>
<section class="qs" data-s="puxam" hidden><h2 class="qh"><span>🧭</span> Para que lado puxam?</h2>
<div class="card" id="rumo-card"><button class="tbtn" data-t="rumo">Ver tabela</button><h2>Para que lado puxam</h2><div id="rumo"></div><div id="rumo-det"></div><div id="rumo-t"></div></div>
<button class="qnext" data-go="tu">🙋 E tu: esquerda ou direita? →</button></section>
<section class="qs" data-s="tu" hidden><h2 class="qh"><span>🙋</span> E tu: esquerda ou direita?</h2>
<div class="card" id="quiz-card"><div id="quiz"></div></div>
<button class="qnext" data-go="prometem">📜 Fazem o que prometeram? →</button></section>
<section class="qs" data-s="prometem" hidden><h2 class="qh"><span>📜</span> Fazem o que prometeram?</h2>
<div class="grid2"><div class="card"><h2>Promessa e voto</h2><div id="prom"></div></div><div class="card"><h2>Promessa entregue</h2><div id="ent"></div></div></div><details class="card"><summary class="q">Cada promessa ao lado do que aconteceu</summary><div id="plist"></div></details><details class="card"><summary class="q">Viragens: o mesmo, votado ao contrário</summary><div id="turns"></div></details><details class="card"><summary class="q">Mesma ideia, outro autor</summary><div id="same"></div></details>
<button class="qnext" data-go="dinheiro">💶 Para onde querem o dinheiro? →</button></section>
<section class="qs" data-s="dinheiro" hidden><h2 class="qh"><span>💶</span> Para onde querem o dinheiro?</h2>
<div class="card" id="oe-card"><button class="tbtn" data-t="oe">Ver tabela</button><h2>Euros nas alterações ao Orçamento</h2><div id="oe"></div><div id="oe-top"></div><div id="oe-t"></div></div><div class="card"><button class="tbtn" data-t="bud">Ver tabela</button><h2>Orçamento: quem precisou de quem</h2><p class="sub">alterações aprovadas, 2026 e 2027</p><div id="bud"></div><div id="bud-t"></div></div>
<button class="qnext" data-go="temas">🗂️ Em que temas votam a favor? →</button></section>
<section class="qs" data-s="temas" hidden><h2 class="qh"><span>🗂️</span> Em que temas votam a favor?</h2>
<div class="card"><button class="tbtn" data-t="tem">Ver tabela</button><h2>Por tema</h2><p class="sub">% de «sim» a todas as propostas do tema, de qualquer autor · 2022–hoje</p><div id="tchips" style="margin:0 0 10px"></div><div class="grid2"><div id="tem"></div><div id="tem-own"></div></div><div id="tem-t"></div><div id="tem-list"></div></div>
<button class="qnext" data-go="trabalho">🛠️ As propostas deles passam? →</button></section>
<section class="qs" data-s="trabalho" hidden><h2 class="qh"><span>🛠️</span> As propostas deles passam?</h2>
<div class="card"><button class="tbtn" data-t="gav">Ver tabela</button><h2>O que fazem às próprias propostas</h2><p class="sub">desde 2025</p><div id="gav"></div><div id="gav-t"></div></div><div class="card"><button class="tbtn" data-t="qs">Ver tabela</button><h2>O que perguntam ao Governo</h2><div id="qs"></div><div id="qs-t"></div></div>
<button class="qnext" data-go="lobby">✉️ Quem lhes escreve? →</button></section>
<section class="qs" data-s="lobby" hidden><h2 class="qh"><span>✉️</span> Quem lhes escreve?</h2>
<div class="card"><button class="tbtn" data-t="lob">Ver tabela</button><h2>Quem escreve ao Parlamento</h2><p class="sub">quem envia pareceres e quantas vezes cada partido votou como pediam</p><div id="lob"></div><div id="lob-st"></div><div id="lob-eu"></div><div id="lob-t"></div></div>
<button class="qnext" data-go="ia">🤖 Dá para confiar na leitura da IA? →</button></section>
<section class="qs" data-s="ia" hidden><h2 class="qh"><span>🤖</span> Dá para confiar na leitura da IA?</h2>
<div class="card" id="cal-card"><h2>Tu vs a IA</h2><p class="sub">tu escolhes o lado · depois vês o da IA</p><div id="cal"></div></div><p class="sub">Fontes: Assembleia da República (Iniciativas 2022–hoje, Requerimentos desde 2025, Orçamento 2026 e 2027), programas eleitorais de 2025. Cores dos partidos do Relator.pt.</p>
</section>
</div><div class="tip" id="tip" role="tooltip"></div></div>
<script>
const D = ${json};
const UN = ['AD','CH','PS','IL','L','PCP','BE','PAN','JPP'];
const S = {party: '', tag: 'tudo', tables: {}, open: new Set()};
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
  const host = $('achados'); if (!host) return; host.replaceChildren();
  for (const sec of D.achados.secoes || []) {
    const items = sec.itens.filter(a => !S.party || (a.partidos || []).includes(S.party)); if (!items.length) continue;
    h('h3', {}, host, sec.titulo).style.marginTop = '12px';
    for (const a of items) { const d = h('details', {class: 'ach'}, host); if (S.open.has(a.pergunta)) d.open = true; d.addEventListener('toggle', () => d.open ? S.open.add(a.pergunta) : S.open.delete(a.pergunta));
      const q = h('summary', {class: 'q'}, d); h('span', {class: 'tag ' + a.forca}, q, a.forca); q.append(a.pergunta);
      h('p', {class: 'a'}, d, a.resposta); if (a.ressalva) h('p', {class: 'ev'}, d, 'Ressalva: ' + a.ressalva);
      if (a.provas?.length) { const e = h('p', {class: 'ev'}, d, 'Provas: '); a.provas.forEach((p, i) => { if (i) e.append(' · '); e.append(p); }); } }
  }
  if (!host.children.length) h('p', {class: 'sub'}, host, 'Sem achados para este partido.');
}
// ---------- role ----------
// ---------- shared pieces: one row per party, party colour, one number ----------
const NM = u => u === 'GOV' ? 'Governo' : u === 'PSD' ? 'AD' : u;
const headline = (host, t) => h('div', {class: 'hl'}, host, t);
const pc = v => Math.round(v) + '%';
// «from ○ → ● to» per party on a 0–100% axis; a row with only one value shows one dot.
function arrowRows(host, rows, o) {
  const W = 540, rh = 32, L = 44, R = 46, X = v => L + (W - L - R) * v / 100, svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 22), width: '100%', role: 'img'}, host);
  for (const t of [0, 50, 100]) { el('line', {x1: X(t), x2: X(t), y1: 0, y2: rows.length * rh, stroke: css('--grid')}, svg); const tx = el('text', {x: X(t), y: rows.length * rh + 14, 'font-size': 10, 'text-anchor': 'middle', class: 'sec'}, svg); tx.textContent = t + '%'; }
  const mk = el('marker', {id: 'ah' + host.id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse'}, el('defs', {}, svg)); el('path', {d: 'M0,0L10,5L0,10z', fill: css('--text-primary')}, mk);
  rows.forEach((r, i) => { const y = i * rh + rh / 2, g = el('g', {opacity: lit(r.u) ? 1 : .2}, svg), c = col(r.u);
    const t = el('text', {x: 4, y: y + 4, 'font-size': 12.5, 'font-weight': 700}, g); t.textContent = NM(r.u);
    if (r.a != null && r.b != null) { const dir = r.b >= r.a ? 1 : -1, gap = Math.abs(X(r.b) - X(r.a));
      if (gap > 16) el('line', {x1: X(r.a) + dir * 7, x2: X(r.b) - dir * 9, y1: y, y2: y, stroke: css('--text-primary'), 'stroke-width': 2, 'marker-end': 'url(#ah' + host.id + ')'}, g); }
    if (r.a != null) el('circle', {cx: X(r.a), cy: y, r: 6, fill: css('--surface-1'), stroke: c, 'stroke-width': 2.5}, g);
    if (r.b != null) el('circle', {cx: X(r.b), cy: y, r: 7.5, fill: c, stroke: css('--ring'), 'stroke-width': 1.5}, g);
    const lo = Math.min(r.a ?? 1e9, r.b ?? 1e9), hi = Math.max(r.a ?? -1e9, r.b ?? -1e9);
    if (r.a != null && r.b != null) { const la = el('text', {x: X(lo) - 11, y: y + 4, 'font-size': 11, 'text-anchor': 'end', class: 'sec'}, g); la.textContent = pc(lo);
      const lb = el('text', {x: X(hi) + 11, y: y + 4.5, 'font-size': 13, 'font-weight': 700}, g); lb.textContent = pc(hi); if ((r.b < r.a)) { la.textContent = pc(r.b); la.removeAttribute('class'); la.setAttribute('font-weight', 700); la.setAttribute('font-size', 13); lb.textContent = pc(r.a); lb.setAttribute('class', 'sec'); lb.setAttribute('font-weight', 400); lb.setAttribute('font-size', 11); } }
    else { const v = r.a ?? r.b, lb = el('text', {x: X(v) + 11, y: y + 4, 'font-size': 12}, g); lb.textContent = pc(v); }
    if (r.tip) hover(el('rect', {x: 0, y: y - rh / 2, width: W, height: rh, fill: 'transparent'}, g), r.tip); });
  const lg = h('div', {class: 'legend'}, host); h('span', {}, lg, '○ ' + o.a); h('span', {}, lg, '→ ● ' + o.b);
}
// one bar per party, its colour, value at the end
function barRows(host, rows, o = {}) {
  const W = 540, rh = 28, L = o.L || 70, mx = o.max || Math.max(1, ...rows.map(r => r.v)), BW = W - L - 60, svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 4), width: '100%', role: 'img'}, host); svg.style.maxWidth = '640px';
  rows.forEach((r, i) => { const y = i * rh + 2, g = el('g', {opacity: r.dim ? .25 : 1}, svg), t = el('text', {x: 4, y: y + 17, 'font-size': 12.5, 'font-weight': 700}, g); t.textContent = r.label || NM(r.u);
    el('rect', {x: L, y: y + 5, width: BW, height: 16, rx: 4, fill: css('--mid'), opacity: .6}, g);
    el('rect', {x: L, y: y + 5, width: Math.max(2, BW * r.v / mx), height: 16, rx: 4, fill: col(r.u)}, g);
    const v = el('text', {x: L + BW + 8, y: y + 17.5, 'font-size': 13, 'font-weight': 700}, g); v.textContent = r.txt ?? pc(r.v);
    if (r.tip) hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), r.tip); });
}
// ---------- the seat ----------
// ---------- budget: who needed whom ----------
function drawBudget() {
  const host = $('bud'); host.replaceChildren(); const rows = UN.filter(u => D.budget[u]).map(u => ({u, ...D.budget[u]})).sort((a, b) => b.passed - a.passed);
  const top = rows.filter(r => r.passed >= 20).map(r => ({r, k: ['CH', 'PS', 'AD'].map(k => [k, r['needed' + k]]).sort((p, q) => q[1] - p[1])[0]})).sort((p, q) => q.k[1] - p.k[1])[0];
  if (top) headline(host, top.r.u + ': ' + top.k[1] + ' de ' + top.r.passed + ' alterações aprovadas só passaram com o ' + top.k[0]);
  const W = 540, rh = 30, L = 46, max = Math.max(...rows.map(r => r.passed)), X = v => (W - L - 120) * v / max;
  const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 6), width: '100%', role: 'img', 'aria-label': 'alterações aprovadas e quem foi preciso'}, host); svg.style.maxWidth = '640px';
  rows.forEach((r, i) => { const y = i * rh + 4, g = el('g', {opacity: lit(r.u) ? 1 : .25}, svg); const t = el('text', {x: 4, y: y + 16, 'font-size': 12.5, 'font-weight': 700}, g); t.textContent = r.u;
    let x = L; for (const [k, c] of [['CH', '#4b4b4b'], ['PS', '#7a7a7a'], ['AD', '#a3a3a3'], ['rest', css('--mid')]]) { const v = k === 'rest' ? r.passed - r.neededCH - r.neededPS - r.neededAD : r['needed' + k]; if (v <= 0) continue; el('rect', {x, y: y + 4, width: Math.max(1.5, X(v) - 1.5), height: 18, rx: 3, fill: c}, g);
      if (k !== 'rest' && X(v) > 46) { const lt = el('text', {x: x + 6, y: y + 17, 'font-size': 11, 'font-weight': 700}, g); lt.textContent = 'com ' + k + ' ' + v; lt.style.fill = '#fff'; } x += X(v); }
    const tx = el('text', {x: x + 6, y: y + 17, 'font-size': 13, 'font-weight': 700}, g); tx.textContent = r.passed;
    const tn = el('text', {x: x + 12 + String(r.passed).length * 8, y: y + 17, 'font-size': 11, class: 'sec'}, g); tn.textContent = 'de ' + r.n;
    hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), () => [r.u + ': ' + r.passed + ' aprovadas de ' + r.n, 'só passaram com o CH: ' + r.neededCH, 'só com o PS: ' + r.neededPS, 'só com a AD: ' + r.neededAD]); });
  const lg = h('div', {class: 'legend'}, host); for (const [l, c] of [['só passou com o CH', '#4b4b4b'], ['só com o PS', '#7a7a7a'], ['só com a AD', '#a3a3a3'], ['passou sem precisar deles', css('--mid')]]) { const sp = h('span', {}, lg); h('i', {}, sp).style.background = c; sp.append(l); }
  table($('bud-t'), ['Proponente', 'aprovadas', 'propostas', 'só com CH', 'só com PS', 'só com AD'], rows.map(r => [r.u, r.passed, r.n, r.neededCH, r.neededPS, r.neededAD]));
}
// ---------- own bills: what happens to them ----------
function drawGaveta() {
  const host = $('gav'); host.replaceChildren(); const rows = [...UN, 'GOV'].map(u => ({u, ...D.gaveta[u]})).filter(r => r.n).map(r => ({...r, v: {ok: r.approved, rej: r.voted - r.approved, wait: r.waiting, out: r.withdrawn + r.noVote}})).sort((p, q) => q.approved / q.n - p.approved / p.n);
  const P = rows.filter(r => r.u !== 'GOV'); h('div', {class: 'ev', style: 'margin:0 0 6px'}, host, 'Quem governa ou tem maioria aprova mais por isso.'); headline(host, 'Aprovadas: ' + NM(P[0].u) + ' ' + pc(100 * P[0].approved / P[0].n) + ' · ' + P.at(-1).u + ' ' + pc(100 * P.at(-1).approved / P.at(-1).n));
  const W = 540, rh = 30, L = 50, BW = 330, svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 4), width: '100%', role: 'img'}, host);
  const parts = [['ok', 'aprovadas', '--s3'], ['rej', 'chumbadas', '--text-secondary'], ['wait', 'à espera', '--mid'], ['out', 'retiradas ou sem voto', '--muted']];
  rows.forEach((r, i) => { const y = i * rh + 2, g = el('g', {opacity: lit(r.u === 'GOV' ? 'AD' : r.u) ? 1 : .25}, svg), t = el('text', {x: 4, y: y + 17, 'font-size': 12.5, 'font-weight': 700}, g); t.textContent = r.u === 'GOV' ? 'Gov.' : r.u;
    const tot = r.v.ok + r.v.rej + r.v.wait + r.v.out; let x = L; for (const [k, , c] of parts) { const w = BW * r.v[k] / tot; if (w > 0) { el('rect', {x, y: y + 4, width: Math.max(1, w - 1.5), height: 18, rx: 2, fill: css(c)}, g); x += w; } }
    const v = el('text', {x: L + BW + 8, y: y + 17.5, 'font-size': 13, 'font-weight': 700}, g); v.textContent = pc(100 * r.approved / r.n);
    const n = el('text', {x: L + BW + 50, y: y + 17.5, 'font-size': 11, class: 'sec'}, g); n.textContent = 'de ' + r.n;
    hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), () => [NM(r.u) + ': ' + r.n + ' propostas próprias (desde 2025)', 'aprovadas ' + r.v.ok + ' · chumbadas ' + r.v.rej + ' · à espera ' + r.v.wait + ' · retiradas/sem voto ' + r.v.out, Math.round(r.recShare) + '% são só recomendações ao Governo']); });
  const lg = h('div', {class: 'legend'}, host); for (const [, l, c] of parts) { const sp = h('span', {}, lg); h('i', {}, sp).style.background = css(c); sp.append(l); }
  table($('gav-t'), ['Autor', 'n', 'recomendações', 'votadas', 'aprovadas', 'à espera', 'retiradas', 'sem votação', 'repetidas', 'repetidas após chumbo', 'dia de pico'], rows.map(r => [r.u, r.n, fmt(r.recShare), r.voted, r.approved, r.waiting, r.withdrawn, r.noVote, fmt(r.refiledShare), r.refiledAfterRejection, r.burst ? r.burst.join(': ') : '–']));
}
// ---------- dossier: the same tiles for every party ----------
S.dosU = 'AD';
function rankStrip(host, vals, U, o = {}) {
  const E = Object.entries(vals).filter(([, v]) => v != null && isFinite(v)); if (!E.find(([u]) => u === U)) return;
  const lo = o.min ?? Math.min(...E.map(e => e[1])), hi = o.max ?? Math.max(...E.map(e => e[1])), W = 260, X = v => 10 + (W - 20) * (hi === lo ? .5 : (v - lo) / (hi - lo));
  const svg = el('svg', {viewBox: '0 0 ' + W + ' 30', width: '100%'}, host); el('line', {x1: 10, x2: W - 10, y1: 15, y2: 15, stroke: css('--grid'), 'stroke-width': 6, 'stroke-linecap': 'round'}, svg);
  for (const [u, v] of E) if (u !== U) { const c = el('circle', {cx: X(v), cy: 15, r: 4.5, fill: css('--muted')}, svg); hover(c, () => [NM(u), o.f ? o.f(v) : String(v)]); }
  el('circle', {cx: X(vals[U]), cy: 15, r: 8, fill: col(U), stroke: css('--ring'), 'stroke-width': 2}, svg);
  // rank with ties: 1 + how many are higher; a tie says so
  const v = vals[U], n = E.length, k = 1 + E.filter(e => e[1] > v).length, tie = E.filter(e => e[1] === v).length - 1, low = !E.some(e => e[1] < v), row = h('div', {class: 'ev', style: 'display:flex;justify-content:space-between'}, host);
  h('span', {}, row, '◄ menos'); h('b', {style: 'color:var(--text-primary)'}, row, (k === 1 ? 'o mais alto de ' + n : low ? 'o mais baixo de ' + n : k + '.º de ' + n) + (tie ? ' · empatado com ' + tie : '')); h('span', {}, row, 'mais ►');
}
function drawDossie() {
  const host = $('dos'); if (!host) return; host.replaceChildren(); const pk = $('dos-pick'); pk.replaceChildren(); const U = S.party || S.dosU;
  for (const u of UN) { const b = h('button', {class: 'chip', 'aria-pressed': String(u === U)}, pk, u); b.style.cssText = 'margin:2px;font-size:15px;padding:7px 14px;font-weight:700;border-width:2px;border-color:' + col(u); b.addEventListener('click', () => { S.dosU = u; if (S.party) { S.party = ''; document.querySelectorAll('#parties .chip').forEach(x => x.setAttribute('aria-pressed', String(x.textContent === 'todos'))); } render(); }); }
  const g = h('div', {class: 'tiles'}, host);
  const tile = (icon, q, big, sub, tag, wide) => { const t = h('div', {class: 'tile' + (wide ? ' wide' : '')}, g); const hd = h('div', {class: 'tq'}, t, icon + ' ' + q); h('span', {class: 'tag ' + tag, style: 'float:right;margin:0'}, hd, tag === 'prova' ? '✓ contado' : '≈ leitura IA');
    if (big != null) { const b = h('div', {class: 'tbig'}, t, big); b.style.color = col(U); } if (sub) h('div', {class: 'sub', style: 'margin:0 0 4px'}, t, sub); return t; };
  const by = f => Object.fromEntries(UN.map(u => [u, f(u)]));
  const two = (t, vals, big, label, f) => { const r = h('div', {style: 'display:flex;gap:8px;align-items:baseline;margin-top:6px'}, t); h('b', {style: 'font-size:24px;color:' + col(U)}, r, big); h('span', {class: 'sub', style: 'margin:0'}, r, label); rankStrip(t, vals, U, {f}); };
  // 1. where it pulls (votes ● and own bills ○), wide
  { const t = tile('🧭', 'Para que lado puxa', null, null, 'pista', true), R = D.rumo || [], W = Math.max(300, Math.min(900, t.clientWidth - 24 || 900)), ends = W >= 600, E = ends ? 150 : 0, L = 30, X = v => L + E + (W - L - 2 * E - 10) * (v + 1) / 2, sv = el('svg', {viewBox: '0 0 ' + W + ' ' + (R.length * 24 + 4), width: '100%'}, t);
    R.forEach((ln, i) => { const y = i * 24 + 13, p = ln.parties[U]; const ic = el('text', {x: 2, y: y + 5, 'font-size': 14}, sv); ic.textContent = ln.icon;
      if (ends) { const a = el('text', {x: L + E - 8, y: y + 4, 'font-size': 12, 'text-anchor': 'end', class: 'sec'}, sv); a.textContent = ln.a; const b = el('text', {x: W - E + 2, y: y + 4, 'font-size': 12, class: 'sec'}, sv); b.textContent = ln.b; }
      el('line', {x1: X(-1), x2: X(1), y1: y, y2: y, stroke: css('--grid'), 'stroke-width': 6, 'stroke-linecap': 'round'}, sv); el('line', {x1: X(0), x2: X(0), y1: y - 6, y2: y + 6, stroke: css('--axis')}, sv);
      if (p?.own.n >= 3 && p.own.mean != null) el('circle', {cx: X(p.own.mean), cy: y, r: 5.5, fill: css('--surface-1'), stroke: col(U), 'stroke-width': 2.2}, sv);
      if (p?.vote.n >= 5 && p.vote.mean != null) { const c = el('circle', {cx: X(p.vote.mean), cy: y, r: 6.5, fill: col(U)}, sv); hover(c, () => [U + ' · ' + ln.label, '◄ ' + ln.a + ' · ' + ln.b + ' ►', 'vota: ' + p.vote.mean + ' (' + p.vote.n + ' votações)', p.own.n >= 3 ? 'propõe: ' + p.own.mean + ' (' + p.own.n + ')' : 'propõe: poucos casos']); } });
    h('div', {class: 'legend', style: 'margin:0'}, t, ends ? '● vota · ○ propõe' : '◄ mais Estado, aberto · mais mercado, duro ► · ● vota · ○ propõe'); }
  // 2. promises
  const prom = by(u => { const x = D.prom[u]; return x && x.coerente + x.meio + x.contradiz ? 100 * x.coerente / (x.coerente + x.meio + x.contradiz) : null; });

  const ent = by(u => { const x = D.ent[u]; return x && x.n ? 100 * (x.cumpre + x.parcial) / x.n : null; });
  { const x = D.prom[U], y = D.ent[U], t = tile('📜', 'Fazem o que prometeram?', null, null, 'pista');
    if (!x && !y) h('div', {class: 'sub'}, t, 'sem programa analisado');
    if (x) two(t, prom, pc(prom[U]), 'votou como prometeu · ' + x.coerente + ' de ' + (x.coerente + x.meio + x.contradiz) + ', contra ' + x.contradiz, pc);
    if (y) two(t, ent, pc(ent[U]), 'promessas cumpridas por lei · ' + y.cumpre + ' no todo + ' + y.parcial + ' em parte, de ' + y.n, pc); }
  // 3. the seat and the deciding vote
  const G = u => u === 'AD' ? 'PSD' : u, role = by(u => D.role[G(u)]?.XVII?.yes);
  { const t = tile('🪑', '«Sim» às propostas dos outros', role[U] == null ? '—' : pc(role[U]), 'desde 2025' + (D.role[G(U)]?.XVII?.k === 'governing' ? ' · no Governo' : ''), 'prova'); rankStrip(t, role, U, {f: pc}); }
  // 4. friends
  { const o = ['GOV', ...UN].filter(a => a !== U && !(a === 'GOV' && U === 'AD') && D.support[U]?.[a]).map(a => [a, D.support[U][a].yes]).sort((p, q) => q[1] - p[1]), t = tile('🤝', 'Apoia mais · apoia menos', null, null, 'prova');
    const w = h('div', {style: 'display:grid;grid-template-columns:1fr 1fr;gap:6px'}, t);
    const dz = by(u => u === 'AD' ? (D.dissent.XVII.PSD || 0) + (D.dissent.XVII['CDS-PP'] || 0) : D.dissent.XVII[u] || 0);
    for (const [lab, L] of [['mais', o.slice(0, 3)], ['menos', o.slice(-3).reverse()]]) { const c = h('div', {}, w); h('div', {class: 'ev'}, c, lab); for (const [a, v] of L) { const r = h('div', {style: 'display:flex;align-items:center;gap:6px;margin:3px 0'}, c); h('span', {class: 'sw', style: 'background:' + col(a)}, r); h('b', {}, r, NM(a)); h('span', {class: 'sec'}, r, pc(v)); } }
    h('div', {class: 'ev', style: 'margin-top:8px'}, t, '🧱 deputados que votaram contra o próprio grupo desde 2025: ' + dz[U] + (dz[U] ? '' : ' · como ' + (UN.filter(u => !dz[u]).length - 1) + ' outros')); }
  // 5. dissent and own bills

  const gav = by(u => D.gaveta[u]?.n ? 100 * D.gaveta[u].approved / D.gaveta[u].n : null);

  // 6. budget
  const bud = by(u => D.budget[u]?.n ? 100 * D.budget[u].passed / D.budget[u].n : null);
  { const x = D.gaveta[U], y = D.budget[U], t = tile('📄', 'As propostas passam?', null, null, 'prova');
    if (x) two(t, gav, pc(gav[U]), 'propostas próprias · ' + x.approved + ' de ' + x.n + ', ' + Math.round(x.recShare) + '% só recomendam', pc);
    if (y) two(t, bud, pc(bud[U]), 'alterações ao Orçamento · ' + y.passed + ' de ' + y.n, pc); }
  // 7. questions
  const qs = by(u => D.questions[u]?.perSeat);
  { const x = D.questions[U], t = tile('❓', 'Perguntas ao Governo por deputado', x ? String(x.perSeat).replace('.', ',') : '—', x ? x.n + ' perguntas · ' + pc(x.answered) + ' respondidas' : '', 'prova'); rankStrip(t, qs, U, {f: v => String(v)});
 }
  // 8. lobbies: as companies asked vs as unions asked
  const big = D.lobby ? LT.filter(([k]) => D.lobby.agree[k]?.[U]?.n >= LMIN) : [];
  if (big.length) { const a = D.lobby.agree, t = tile('✉️', 'Votou como pediam', null, null, 'pista');
    for (const [k, l] of big) { const vals = by(u => a[k]?.[u]?.n >= LMIN ? 100 * a[k][u].with / a[k][u].n : null); const r = h('div', {style: 'display:flex;gap:8px;align-items:baseline;margin-top:4px'}, t);
      h('b', {style: 'font-size:22px;color:' + col(U)}, r, vals[U] == null ? '—' : pc(vals[U])); h('span', {class: 'sub', style: 'margin:0'}, r, l + (a[k]?.[U] ? ' · ' + a[k][U].with + ' de ' + a[k][U].n : '')); rankStrip(t, vals, U, {f: pc}); } }
  // 9. U-turns and author bias
  const tn = by(u => D.turns.filter(x => x.g === u || (u === 'AD' && (x.g === 'PSD' || x.g === 'CDS-PP'))).length);
  { const t = tile('🔄', 'Viragens: o mesmo, votado ao contrário', String(tn[U]), 'confirmadas, 2022–hoje', 'pista'); rankStrip(t, tn, U, {f: String}); }
}
// ---------- questions ----------
function chooser(host, opts, cur, set) { const w = h('div', {style: 'margin:0 0 10px'}, host); for (const [id, l] of opts) { const b = h('button', {class: 'chip', 'aria-pressed': String(id === cur)}, w, l); b.style.margin = '2px'; b.addEventListener('click', () => { set(id); render(); }); } }
S.qsU = 'BE';
function drawQuestions() {
  const host = $('qs'); host.replaceChildren(); const rows = UN.map(u => ({u, ...D.questions[u]})).sort((a, b) => b.perSeat - a.perSeat);
  headline(host, 'Por deputado: ' + rows[0].u + ' ' + String(rows[0].perSeat).replace('.', ',') + ' perguntas · ' + rows.at(-1).u + ' ' + String(rows.at(-1).perSeat).replace('.', ','));
  const g = h('div', {class: 'grid2'}, host), A = h('div', {}, g), B = h('div', {}, g);
  h('h3', {}, A, 'Perguntas por deputado'); h('div', {class: 'ev'}, A, 'BE e PCP têm poucos deputados: o mesmo trabalho conta por menos pessoas.'); barRows(A, rows.map(r => ({u: r.u, v: r.perSeat, txt: String(r.perSeat).replace('.', ','), dim: !lit(r.u), tip: () => [r.u, r.n + ' perguntas, ' + r.perSeat + ' por deputado', 'respondidas ' + fmt(r.answered) + ' · mediana ' + r.days + ' dias']})));
  const ans = [...rows].sort((a, b) => b.answered - a.answered); h('h3', {}, B, 'O Governo respondeu');
  barRows(B, ans.map(r => ({u: r.u, v: r.answered, dim: !lit(r.u), tip: () => [r.u, fmt(r.answered) + ' respondidas', 'mediana ' + r.days + ' dias até à resposta']})), {max: 100});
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
  const host = $('prom'); host.replaceChildren(); const P = [['coerente', 'votou como prometeu', '--s3'], ['meio', 'em parte', '--muted'], ['contradiz', 'votou contra', '--neg']];
  const pr = Object.entries(D.prom).map(([u, x]) => ({u, v: x, tot: x.coerente + x.meio + x.contradiz})).sort((p, q) => q.v.coerente / q.tot - p.v.coerente / p.tot);
  headline(host, 'Mais vezes como prometeu: ' + pr[0].u + ' ' + pc(100 * pr[0].v.coerente / pr[0].tot) + ' · menos: ' + pr.at(-1).u + ' ' + pc(100 * pr.at(-1).v.coerente / pr.at(-1).tot)); stack100(host, pr, P, 'promessas');
  const E = $('ent'); E.replaceChildren(); const Q = [['cumpre', 'lei cumpre', '--s3'], ['parcial', 'em parte', '--muted'], ['nao', 'lei faz outra coisa', '--neg']];
  stack100(E, Object.entries(D.ent).map(([u, x]) => ({u, v: x, tot: x.cumpre + x.parcial + x.nao})).sort((p, q) => q.v.cumpre / q.tot - p.v.cumpre / p.tot), Q, 'promessas');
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
const LMIN = 20; S.lobT = 'ong';
function drawLobby() {
  const X = D.lobby, host = $('lob'); host.replaceChildren(); if (!X) return; const ok = LT.filter(([t]) => UN.some(u => X.agree[t]?.[u]?.n >= LMIN)); if (!ok.some(t => t[0] === S.lobT)) S.lobT = ok[0]?.[0]; const k = S.lobT, l = (LT.find(t => t[0] === k) || [, ''])[1];
  if (ok.length > 1) chooser(host, ok, k, t => S.lobT = t);
  const rows = UN.map(u => ({u, a: X.agree[k]?.[u]})).filter(r => r.a && r.a.n >= LMIN).map(r => ({u: r.u, v: 100 * r.a.with / r.a.n, txt: r.a.with + ' de ' + r.a.n, dim: !lit(r.u), tip: () => [l + ' · ' + r.u, 'votou como pediam: ' + r.a.with + ' de ' + r.a.n, 'ao contrário: ' + r.a.against + ' · absteve-se: ' + r.a.abst]})).sort((p, q) => q.v - p.v);
  if (rows.length) headline(host, l + ': ' + rows[0].u + ' votou como pediam ' + pc(rows[0].v) + ' das vezes · ' + rows.at(-1).u + ' ' + pc(rows.at(-1).v));
  barRows(host, rows, {max: 100});
  h('div', {class: 'ev', style: 'margin-top:4px'}, host, 'Coincidência, não prova de influência. Só mostramos quem tem pelo menos ' + LMIN + ' votações. Ainda com poucas: ' + LT.filter(t => !ok.includes(t)).map(([t, n]) => n.toLowerCase() + ' (' + Math.max(0, ...UN.map(u => X.agree[t]?.[u]?.n || 0)) + ')').join(', ') + '.');
  // what each sender type asks for: one 100% bar per type
  const S0 = $('lob-st'); S0.replaceChildren(); const S2 = h('details', {class: 'card', style: 'margin:10px 0 0;padding:10px;background:var(--surface-2)'}, S0); if (S.lopen) S2.open = true; S2.addEventListener('toggle', () => S.lopen = S2.open); h('summary', {class: 'q'}, S2, 'O que pedem (' + X.docs + ' documentos)');
  const P = [['a_favor', 'a favor', '--s3'], ['alteracoes', 'pedem mudanças', '--muted'], ['contra', 'contra', '--neg'], ['neutro', 'sem posição', '--mid']];
  const W = 540, BW = 300, L2 = 150, sv = el('svg', {viewBox: '0 0 ' + W + ' ' + (LT.length * 28 + 4), width: '100%', role: 'img'}, S2); sv.style.maxWidth = '640px';
  LT.forEach(([t, n], i) => { const y = i * 28 + 2, b = X.byType[t], tot = P.reduce((s, [q]) => s + b[q], 0), g = el('g', {opacity: t === k ? 1 : .55}, sv), tx = el('text', {x: 4, y: y + 17, 'font-size': 12.5, 'font-weight': t === k ? 700 : 400}, g); tx.textContent = n; let x = L2;
    for (const [q, , c] of P) { const w = tot ? BW * b[q] / tot : 0; if (w > 0) { el('rect', {x, y: y + 4, width: Math.max(1, w - 1.5), height: 18, rx: 2, fill: css(c)}, g); if (w >= 30) { const v = el('text', {x: x + w / 2, y: y + 17, 'font-size': 10.5, 'text-anchor': 'middle'}, g); v.textContent = Math.round(100 * b[q] / tot) + '%'; v.style.fill = c === '--s3' || c === '--neg' ? '#fff' : css('--text-primary'); } x += w; } }
    const m = el('text', {x: L2 + BW + 8, y: y + 17, 'font-size': 11, class: 'sec'}, g); m.textContent = tot;
    hover(el('rect', {x: 0, y, width: W, height: 28, fill: 'transparent'}, g), () => [n + ' · ' + tot + ' documentos', ...P.map(([q, ll]) => ll + ': ' + b[q])]); });
  const lg = h('div', {class: 'legend'}, S2); for (const [, ll, c] of P) { const sp = h('span', {}, lg); h('i', {}, sp).style.background = css(c); sp.append(ll); }
  const E = $('lob-eu'); E.replaceChildren(); const dt = h('details', {class: 'card', style: 'margin:10px 0 0;padding:10px;background:var(--surface-2)'}, E); h('summary', {class: 'q'}, dt, 'No Registo de Transparência da UE (' + X.eu.length + ')');
  const wr = h('div', {class: 'words'}, dt); for (const e of X.eu) { const sp = h('span', {}, wr, e.name + ' · ' + e.n); if (e.com) sp.style.background = css('--q1'); hover(sp, () => [e.name, e.cat, e.n + ' documentos']); }
  table($('lob-t'), ['Remetente', ...UN], LT.map(([t, n]) => [n, ...UN.map(u => { const a = X.agree[t][u]; return a && a.n ? a.with + '/' + a.n + ' (' + fmt(100 * a.with / a.n) + ')' : '–'; })]));
}
// ---------- budget in euros ----------
const OEK = [['despesa', '💸 gastar mais'], ['menos_receita', '✂️ cobrar menos'], ['mais_receita', '🧾 cobrar mais']];
const meur = v => v >= 1e6 ? Math.round(v / 1e6).toLocaleString('pt-PT') + ' milhões €' : v > 0 ? Math.round(v / 1e3).toLocaleString('pt-PT') + ' mil €' : '0 €';
S.oeK = 'despesa';
function drawOE() {
  const X = D.oe, card = $('oe-card'); if (!X) { card.style.display = 'none'; return; } const host = $('oe'); host.replaceChildren(); const k = S.oeK, kl = OEK.find(o => o[0] === k)[1];
  chooser(host, OEK, k, v => S.oeK = v);
  const rows = UN.filter(u => X.by[u]?.[k]?.eur).map(u => ({u, x: X.by[u][k]})).sort((p, q) => q.x.eur - p.x.eur);
  if (rows.length) { const ok = rows.filter(r => r.x.okEur).sort((p, q) => q.x.okEur - p.x.okEur); headline(host, kl.slice(3) + ': ' + rows[0].u + ' pediu ' + meur(rows[0].x.eur) + (ok.length ? ' · mais aprovado: ' + ok[0].u + ' ' + meur(ok[0].x.okEur) : ' · nada aprovado')); }
  const W = 540, rh = 44, L = 50, BW = 280, mx = Math.max(1, ...rows.map(r => r.x.eur)), svg = el('svg', {viewBox: '0 0 ' + W + ' ' + (rows.length * rh + 4), width: '100%', role: 'img', 'aria-label': 'euros pedidos e aprovados'}, host); svg.style.maxWidth = '680px';
  rows.forEach((r, i) => { const y = i * rh + 2, g = el('g', {opacity: lit(r.u) ? 1 : .25}, svg), t = el('text', {x: 4, y: y + 24, 'font-size': 14, 'font-weight': 700}, g); t.textContent = r.u;
    el('rect', {x: L, y: y + 10, width: Math.max(2, BW * r.x.eur / mx), height: 22, rx: 4, fill: css('--mid')}, g);
    if (r.x.okEur) el('rect', {x: L, y: y + 10, width: Math.max(4, BW * r.x.okEur / mx), height: 22, rx: 4, fill: col(r.u)}, g);
    const v = el('text', {x: L + BW * r.x.eur / mx + 8, y: y + 18, 'font-size': 15, 'font-weight': 700}, g); v.textContent = meur(r.x.eur);
    const o = el('text', {x: L + BW * r.x.eur / mx + 8, y: y + 34, 'font-size': 12.5, class: 'sec'}, g); o.textContent = r.x.okEur ? 'aprovado ' + meur(r.x.okEur) + ' (' + (r.x.okEur / r.x.eur < .01 ? 'menos de 1' : Math.round(100 * r.x.okEur / r.x.eur)) + '%)' : 'nada aprovado';
    hover(el('rect', {x: 0, y, width: W, height: rh, fill: 'transparent'}, g), () => [r.u + ' · ' + kl.slice(3), meur(r.x.eur) + ' em ' + r.x.n + ' propostas com valor', 'aprovado: ' + meur(r.x.okEur) + ' (' + r.x.okN + ' propostas)']); });
  const lg = h('div', {class: 'legend'}, host); const a = h('span', {}, lg); h('i', {}, a).style.background = css('--mid'); a.append('pedido'); const b = h('span', {}, lg); h('i', {}, b).style.background = css('--text-secondary'); b.append('aprovado (cor do partido)'); h('span', {}, lg, 'Orçamentos 2026 e 2027 · só alterações com valor escrito');
  const T = $('oe-top'); T.replaceChildren(); const dt = h('details', {class: 'card', style: 'margin:10px 0 0;padding:10px;background:var(--surface-2)'}, T); h('summary', {class: 'q'}, dt, 'As 15 maiores, pelo valor escrito');
  const tb = h('table', {}, dt), hr = h('tr', {}, h('thead', {}, tb)); ['Orç.', 'De', 'O que faz', 'Valor', 'Resultado'].forEach(x => h('th', {}, hr, x)); const bd = h('tbody', {}, tb);
  for (const i of X.top.filter(i => !S.party || i.by.includes(S.party))) { const r = h('tr', {}, bd); h('td', {}, r, String(i.y)); h('td', {}, r, i.by.join('+')); h('td', {}, r, i.what + ' (' + (OEK.find(o => o[0] === i.kind)?.[1].slice(3) || i.kind) + ')'); h('td', {}, r, meur(i.eur)); h('td', {}, r, i.ok ? 'aprovada' : i.state); }
  table($('oe-t'), ['Partido', ...OEK.map(o => o[1].slice(3) + ' (M€)'), ...OEK.map(o => o[1].slice(3) + ' aprovado (M€)')], UN.filter(u => X.by[u]).map(u => [u, ...OEK.map(([q]) => Math.round(X.by[u][q].eur / 1e6)), ...OEK.map(([q]) => Math.round(X.by[u][q].okEur / 1e6))]));
}
// ---------- para que lado ----------
S.rline = 'imigracao';
// Lanes by the space each dot and its label take (labels flip to the left near the right edge).
function lanes(items, Wd) { const used = []; for (const it of items.sort((p, q) => p.x - q.x)) { const w = 12 + 6.6 * (it.gov ? 7 : it.u.length); it.flip = it.x > Wd - 80;
    const a = it.flip ? it.x - w : it.x - 8, b = it.flip ? it.x + 8 : it.x + w; let k = 0; while ((used[k] || []).some(([p, q]) => a < q + 4 && b > p - 4)) k++; (used[k] ||= []).push([a, b]); it.lane = k; } return Math.max(1, used.length); }
// Lanes: each has its own colour, icon and name; its band, label and dot rings use it.
const LANE = {own: {c: '#7c5cff', i: '✍️', l: 'propõe', s: 'propõe', d: 'o que escrevem'}, vote: {c: '#0e9f9a', i: '🗳️', l: 'vota', s: 'vota', d: 'como votam'}, oe: {c: '#c08a00', i: '💶', l: 'Orçamento', s: 'Orç.', d: 'o que pedem no Orçamento'}};
function drawRumo() {
  const R = D.rumo, card = $('rumo-card'); if (!R) { card.style.display = 'none'; return; }
  const host = $('rumo'); host.replaceChildren(); const W = Math.min(760, Math.max(320, host.clientWidth || 760)), narrow = W < 560, L = narrow ? 64 : 104, Rr = narrow ? 8 : 20, X = v => L + (W - L - Rr) * (v + 1) / 2;
  for (const ln of R) {
    const box = h('div', {}, host); box.style.cssText = 'border-top:1px solid var(--grid);padding:8px 0;cursor:pointer;border-radius:8px' + (S.rline === ln.id ? ';background:var(--surface-2)' : '');
    box.addEventListener('click', () => { S.rline = ln.id; render(); });
    const P = Object.entries(ln.parties);
    const own = P.filter(([u, p]) => p.own.n >= 3 && p.own.mean != null).map(([u, p]) => ({u, x: X(p.own.mean), p, gov: u.startsWith('GOV:')}));
    const vot = P.filter(([u, p]) => p.vote.n >= 5 && p.vote.mean != null).map(([u, p]) => ({u, x: X(p.vote.mean), p, thin: p.vote.n < 15}));
    own.forEach(it => it.thin = it.p.own.n < 8);
    const BP = Object.entries(ln.budget?.parties || {}), oeo = BP.filter(([u, p]) => p.own.n >= 3 && p.own.mean != null).map(([u, p]) => ({u, x: X(p.own.mean), p, thin: p.own.n < 8}));
    const lo = lanes(own, W - Rr), lv = lanes(vot, W - Rr), lb = oeo.length ? lanes(oeo, W - Rr) : 0, lh = 17, top = narrow ? 38 : 22, y1 = top + 6, h1 = lo * lh + 8, y2 = y1 + h1 + 6, h2 = lv * lh + 8,
      yb = y2 + h2 + 6, hb = lb ? lb * lh + 8 : 0, y3 = (lb ? yb + hb : y2 + h2) + 8, nOk = ln.budget?.ok.length ? 1 : 0, H = y3 + (2 + nOk) * 18 + 6;
    const svg = el('svg', {viewBox: '0 0 ' + W + ' ' + H, width: '100%', role: 'img', 'aria-label': ln.label + ': para que lado'}, box);
    const t = el('text', {x: 4, y: 15, 'font-size': 14, 'font-weight': 700}, svg); t.textContent = ln.icon + ' ' + ln.label;
    const ea = el('text', {x: narrow ? L : 190, y: narrow ? 33 : 16, 'font-size': narrow ? 13.5 : 15, 'font-weight': 800}, svg); ea.textContent = '◄ ' + ln.a; ea.style.fill = css('--s1');
    const eb = el('text', {x: W - Rr, y: narrow ? 33 : 16, 'font-size': narrow ? 13.5 : 15, 'font-weight': 800, 'text-anchor': 'end'}, svg); eb.textContent = ln.b + ' ►'; eb.style.fill = css('--s2');
    el('line', {x1: X(0), x2: X(0), y1: y1 - 2, y2: y3 - 4, stroke: css('--axis'), 'stroke-dasharray': '3 3'}, svg);
    [[y1, h1, 'own'], [y2, h2, 'vote'], ...(lb ? [[yb, hb, 'oe']] : [])].forEach(([y, hh, k]) => { const c = LANE[k].c; el('rect', {x: L, y, width: W - L - Rr, height: hh, rx: 5, fill: k === 'vote' ? css('--mid') : c, opacity: k === 'vote' ? .55 : .06}, svg);
      const tx = el('text', {x: 4, y: y + hh / 2 + 4, 'font-size': narrow ? 10.5 : 12, 'font-weight': 600}, svg); tx.textContent = LANE[k].i + ' ' + (narrow ? LANE[k].s : LANE[k].l); tx.setAttribute('class', 'sec'); });
    const dot = (it, y0, kind) => { const y = y0 + 4 + it.lane * lh + lh / 2, g = el('g', {opacity: lit(it.u.replace('GOV:', '')) || (it.gov && S.party === it.u.slice(4)) ? 1 : .22}, svg), c = it.gov ? css('--text-secondary') : col(it.u);
      if (it.gov) el('rect', {x: it.x - 6, y: y - 6, width: 12, height: 12, transform: 'rotate(45 ' + it.x + ' ' + y + ')', fill: c, 'fill-opacity': it.thin ? .35 : 1, stroke: 'none'}, g);
      else if (kind === 'oe') el('rect', {x: it.x - 6.5, y: y - 6.5, width: 13, height: 13, rx: 2.5, fill: c, 'fill-opacity': it.thin ? .35 : 1, stroke: css('--ring'), 'stroke-width': 1.5}, g);
      else el('circle', {cx: it.x, cy: y, r: 6.5, fill: c, 'fill-opacity': it.thin ? .35 : 1, stroke: css('--ring'), 'stroke-width': 1.5}, g);
      const flip = it.flip, lb = el('text', {x: flip ? it.x - 9 : it.x + 9, y: y + 4, 'font-size': 10.5, 'font-weight': 700, 'text-anchor': flip ? 'end' : 'start'}, g); lb.textContent = it.gov ? 'Gov. ' + it.u.slice(4) : it.u;
      hover(g, () => kind === 'oe' ? [it.u + ' · no Orçamento 2026–27', it.p.own.n + ' alterações com lado: ' + it.p.own.a + ' ◄, ' + it.p.own.b + ' ►', it.p.own.ok + ' aprovadas'] : kind === 'own' ? [(it.gov ? 'Governo ' + it.u.slice(4) : it.u) + ' · propõe', it.p.own.n + ' propostas com lado: ' + it.p.own.a + ' «' + ln.a + '», ' + it.p.own.b + ' «' + ln.b + '»', it.p.own.laws + ' viraram lei']
        : [it.u + ' · vota', it.p.vote.n + ' votações não unânimes', 'a favor de propostas «' + ln.a + '»: ' + it.p.vote.yesA + ' de ' + it.p.vote.nA, 'a favor de propostas «' + ln.b + '»: ' + it.p.vote.yesB + ' de ' + it.p.vote.nB]); return y; };
    const ys = {}; own.forEach(it => ys['o' + it.u] = dot(it, y1, 'own')); vot.forEach(it => ys['v' + it.u] = dot(it, y2, 'vote')); oeo.forEach(it => dot(it, yb, 'oe'));
    if (S.party) { const o = own.find(i => i.u === S.party), v = vot.find(i => i.u === S.party); if (o && v) el('line', {x1: o.x, y1: ys['o' + o.u] + 7, x2: v.x, y2: ys['v' + v.u] - 7, stroke: col(S.party), 'stroke-width': 2, 'stroke-dasharray': '4 3'}, svg); }
    // Each law is one block; its width is its weight (alto 3, médio 2, baixo 1), biggest next to the centre line.
    const PW = {alto: 3, medio: 2, baixo: 1}, pw = x => PW[x.peso] || 1, PERI = {XV: '2022–24', XVI: '2024–', XVII: '2024–'};
    const mxw = Math.max(1, ...R.flatMap(l => Object.values(l.period).flatMap(p => [p.aW || p.a, p.bW || p.b]))), half = (W - L - Rr) / 2 - 34, unit = half / mxw;
    Object.entries(ln.period).forEach(([per, p], j) => { const y = y3 + j * 18, cx = X(0);
      const tx = el('text', {x: 4, y: y + 11, 'font-size': 11, class: 'sec'}, svg); tx.textContent = narrow ? '📜 ' + p.gov : '📜 lei · Gov. ' + p.gov;
      const g = el('g', {opacity: !S.party || S.party === p.gov ? 1 : .35}, svg);
      for (const [side, sign] of [['a', -1], ['b', 1]]) { const ls = ln.laws.filter(x => PERI[x.leg] === per && x.side === side).sort((p, q) => pw(q) - pw(p)); if (!ls.length) continue;
        let off = 0; const c = css(side === 'a' ? '--s1' : '--s2');
        for (const x of ls) { const w = unit * pw(x); const r = el('rect', {x: sign < 0 ? cx - off - w + 1 : cx + off + 1, y, width: Math.max(2, w - 2), height: 13, rx: 2, fill: c, opacity: x.peso === 'baixo' ? .45 : x.peso === 'medio' ? .72 : 1}, g); off += w;
          hover(r, () => [x.title, (side === 'a' ? '◄ ' + ln.a : ln.b + ' ►') + ' · peso ' + (x.peso === 'medio' ? 'médio' : x.peso || '?'), x.pesoWhy || x.why, x.date.slice(0, 4) + ' · de ' + x.by.map(b => b === 'GOV' ? 'Governo' : b).join('+')]); }
        const v = el('text', {x: sign < 0 ? cx - off - 5 : cx + off + 5, y: y + 10.5, 'font-size': 10.5, 'font-weight': 700, 'text-anchor': sign < 0 ? 'end' : 'start'}, g); v.textContent = ls.length; }
      if (!p.a && !p.b) { const v = el('text', {x: cx + 6, y: y + 10.5, 'font-size': 10.5, class: 'sec'}, g); v.textContent = '—'; } });
    // Approved budget amendments with a side: one thin block each (forte full, fraca light).
    if (nOk) { const y = y3 + 2 * 18, cx = X(0), mx = Math.max(1, ...R.flatMap(l => ['a', 'b'].map(s => (l.budget?.ok || []).filter(x => x.side === s).length))), u2 = Math.min(9, half / mx);
      const tx = el('text', {x: 4, y: y + 11, 'font-size': 11, class: 'sec'}, svg); tx.textContent = narrow ? '💶 ✓' : '💶 aprovado';
      for (const [side, sign] of [['a', -1], ['b', 1]]) { const ls = ln.budget.ok.filter(x => x.side === side && (!S.party || x.by.includes(S.party))).sort((p, q) => (q.strength === 'forte') - (p.strength === 'forte')); let off = 0;
        for (const x of ls) { const r = el('rect', {x: sign < 0 ? cx - off - u2 + 1 : cx + off + 1, y, width: Math.max(1.5, u2 - 1.5), height: 13, rx: 1.5, fill: css(side === 'a' ? '--s1' : '--s2'), opacity: x.strength === 'forte' ? 1 : .45}, svg); off += u2;
          hover(r, () => [x.title, (side === 'a' ? '◄ ' + ln.a : ln.b + ' ►') + ' · ' + (x.strength || ''), x.why, 'OE ' + x.y + ' · de ' + x.by.join('+')]); }
        if (ls.length) { const v = el('text', {x: sign < 0 ? cx - off - 5 : cx + off + 5, y: y + 10.5, 'font-size': 10.5, 'font-weight': 700, 'text-anchor': sign < 0 ? 'end' : 'start'}, svg); v.textContent = ls.length; } } }
  }
  const lg0 = h('div', {class: 'legend', style: 'font-size:13px'}, host); for (const k of ['own', 'vote', 'oe']) { const sp = h('span', {}, lg0); sp.textContent = LANE[k].i + ' ' + LANE[k].l + ' = ' + LANE[k].d; }
  const lg = h('div', {class: 'legend'}, host); for (const [c, l] of [['--s1', '📜 lei para o lado ◄'], ['--s2', '📜 lei para o lado ►']]) { const sp = h('span', {}, lg); h('i', {}, sp).style.background = css(c); sp.append(l); }
  h('span', {}, lg, '▮ largo = lei de mais peso'); h('span', {}, lg, 'claro = poucos casos'); h('span', {}, lg, '■ = Orçamento'); h('span', {}, lg, '◆ = Governo');
  // detail of the chosen line
  const ln = R.find(l => l.id === S.rline), det = $('rumo-det'); det.replaceChildren(); if (!ln) return;
  h('h3', {}, det, ln.icon + ' ' + ln.label + ': as leis e quem as deixou passar').style.marginTop = '14px';
  const tb = h('table', {}, h('div', {style: 'overflow-x:auto'}, det)), hr = h('tr', {}, h('thead', {}, tb)); ['Lado', 'Lei', 'Ano', ...UN].forEach(x => h('th', {}, hr, x)); const bd = h('tbody', {}, tb);
  for (const x of ln.laws.filter(x => !S.party || x.pos[S.party]).sort((p, q) => q.date.localeCompare(p.date))) { const r = h('tr', {}, bd);
    const sd = h('td', {}, r, (x.side === 'a' ? '◄ ' + ln.a : ln.b + ' ►') + (x.peso ? ' · peso ' + (x.peso === 'medio' ? 'médio' : x.peso) : '')); sd.style.color = css(x.side === 'a' ? '--s1' : '--s2'); sd.style.whiteSpace = 'nowrap';
    const tt = h('td', {}, r); h('div', {}, tt, x.title); h('div', {class: 'ev'}, tt, x.why + (x.unanimous ? ' · unânime' : '') + ' · de ' + x.by.map(b => b === 'GOV' ? 'Governo' : b).join('+'));
    h('td', {}, r, x.date.slice(0, 4)); for (const u of UN) { const c = h('td', {}, r); if (x.pos[u]) h('span', {class: 'pos ' + x.pos[u]}, c, x.pos[u] === 'F' ? 'sim' : x.pos[u] === 'C' ? 'não' : 'abst'); } }
  // asks vs acts on this line
  h('h3', {}, det, '❓ pergunta  vs  ✍️ propõe').style.marginTop = '14px';
  const A = UN.map(u => ({u, a: ln.parties[u]?.ask})).filter(r => r.a && r.a.qN >= 20);
  const mxa = Math.max(.05, ...A.flatMap(r => [r.a.qShare, r.a.ownShare])), WA = 760, LA = 46, BW = 300, rh = 30;
  const sv = el('svg', {viewBox: '0 0 ' + WA + ' ' + (A.length * rh + 6), width: '100%', role: 'img', 'aria-label': 'perguntas e propostas por partido'}, det);
  A.forEach((r, i) => { const y = i * rh + 3, g = el('g', {opacity: lit(r.u) ? 1 : .25}, sv), gap = r.a.qShare >= 2 * r.a.ownShare && r.a.q >= 5;
    const t = el('text', {x: 4, y: y + 17, 'font-size': 12, 'font-weight': 700}, g); t.textContent = r.u;
    el('rect', {x: LA, y, width: Math.max(1, BW * r.a.qShare / mxa), height: 11, rx: 2, fill: css('--muted')}, g);
    el('rect', {x: LA, y: y + 13, width: Math.max(1, BW * r.a.ownShare / mxa), height: 11, rx: 2, fill: col(r.u)}, g);
    if (gap) el('rect', {x: LA - 3, y: y - 2, width: BW + 6, height: 28, rx: 4, fill: 'none', stroke: css('--s2'), 'stroke-width': 1.5}, g);
    const v = el('text', {x: LA + BW + 12, y: y + 17, 'font-size': 11}, g); v.textContent = 'pergunta ' + Math.round(100 * r.a.qShare) + '% (' + r.a.q + ' de ' + r.a.qN + ') · propõe ' + Math.round(100 * r.a.ownShare) + '% (' + r.a.own + ' de ' + r.a.ownN + ')'; });
  const lg2 = h('div', {class: 'legend'}, det); for (const [c, l] of [['--muted', 'perguntas'], [null, 'propostas (cor do partido)']]) { const sp = h('span', {}, lg2); const i = h('i', {}, sp); i.style.background = c ? css(c) : 'linear-gradient(90deg,#257de0,#f47230)'; sp.append(l); }
  table($('rumo-t'), ['Linha', 'Partido', 'Propõe (−1 a +1)', 'n', 'Vota (−1 a +1)', 'n', '% perguntas', '% propostas'], R.flatMap(l => Object.entries(l.parties).map(([u, p]) => [l.label, u, p.own.mean ?? '–', p.own.n, p.vote.mean ?? '–', p.vote.n, p.ask ? Math.round(100 * p.ask.qShare) : '–', p.ask ? Math.round(100 * p.ask.ownShare) : '–'])));
}
// ---------- Tu vs a IA ----------
const CK = 'cofre-cal-v1', CS = JSON.parse(localStorage.getItem(CK) || '{}');
function drawCal() {
  const host = $('cal'); if (!host || !D.cal?.length) { $('cal-card') && ($('cal-card').style.display = 'none'); return; } host.replaceChildren();
  const done = D.cal.filter(c => CS[c.key]), agree = done.filter(c => CS[c.key] === c.ai).length;
  // score strip: one square per item
  const W = Math.min(760, host.clientWidth || 760), sq = Math.min(16, (W - 4) / D.cal.length - 2), sv = el('svg', {viewBox: '0 0 ' + W + ' ' + (sq + 26), width: '100%'}, host);
  D.cal.forEach((c, i) => { const m = CS[c.key], r = el('rect', {x: 2 + i * (sq + 2), y: 2, width: sq, height: sq, rx: 3, fill: !m ? css('--mid') : m === c.ai ? css('--s3') : css('--neg')}, sv);
    if (m) hover(r, () => [c.title, 'tu: ' + (m === 'a' ? '◄' : m === 'b' ? '►' : '•') + '  IA: ' + (c.ai === 'a' ? '◄' : c.ai === 'b' ? '►' : '•'), c.why]); });
  const t = el('text', {x: 2, y: sq + 22, 'font-size': 13, 'font-weight': 700}, sv); t.textContent = done.length ? Math.round(100 * agree / done.length) + '% igual à IA · ' + done.length + '/' + D.cal.length : '0/' + D.cal.length;
  if (D.calSaved) { const t2 = el('text', {x: W - 2, y: sq + 22, 'font-size': 12, 'text-anchor': 'end', class: 'sec'}, sv); t2.textContent = 'guardado: ' + D.calSaved.agree + '% em ' + D.calSaved.n; }
  const c = D.cal.find(c => !CS[c.key]);
  if (c) { const ln = (D.rumo || []).find(l => l.id === c.line) || {icon: '', label: c.line};
    const box = h('div', {style: 'border:1px solid var(--grid);border-radius:10px;padding:12px;margin-top:6px'}, host);
    h('div', {style: 'font-size:22px;font-weight:700'}, box, (ln.icon || (c.line === 'publico' ? '🩺🎒' : '')) + ' ' + (ln.label || 'Serviço público'));
    h('div', {style: 'font-weight:700;margin:6px 0 4px'}, box, c.title);
    const tx = h('div', {style: 'font-size:13px;line-height:1.45;color:var(--text-secondary);max-height:9.5em;overflow:auto'}, box, c.text);
    const bt = h('div', {style: 'display:grid;grid-template-columns:1fr auto 1fr;gap:8px;margin-top:10px'}, box);
    for (const [v, l] of [['a', '◄ ' + c.a], ['neutro', '•'], ['b', c.b + ' ►']]) { const b = h('button', {class: 'chip', style: 'padding:12px 10px;font-size:14px;font-weight:700;' + (v === 'a' ? 'border-color:var(--s1);color:var(--s1)' : v === 'b' ? 'border-color:var(--s2);color:var(--s2)' : '')}, bt, l);
      b.addEventListener('click', () => { CS[c.key] = v; localStorage.setItem(CK, JSON.stringify(CS)); drawCal(); }); } }
  const row = h('div', {style: 'margin-top:8px;display:flex;gap:8px'}, host);
  if (done.length) { const sb = h('button', {class: 'tbtn', style: 'float:none'}, row, '⬇ rumo-calibra.json');
    sb.addEventListener('click', () => { const out = {n: done.length, agree: Math.round(100 * agree / done.length), at: new Date().toISOString().slice(0, 10), items: done.map(c => ({key: c.key, tu: CS[c.key], ia: c.ai}))};
      const a = h('a', {href: URL.createObjectURL(new Blob([JSON.stringify(out, null, 1)], {type: 'application/json'})), download: 'rumo-calibra.json'}); a.click(); });
    const rb = h('button', {class: 'tbtn', style: 'float:none'}, row, '↺'); rb.addEventListener('click', () => { for (const k of Object.keys(CS)) delete CS[k]; localStorage.removeItem(CK); drawCal(); }); }
}
// ---------- sections ----------
S.sec = (location.hash || '').slice(1) || 'dossie';
function showSec(id, scroll) { if (!document.querySelector('.qs[data-s="' + id + '"]')) id = 'puxam'; S.sec = id;
  document.querySelectorAll('.qs').forEach(x => x.hidden = x.dataset.s !== id); document.querySelectorAll('.qt').forEach(x => x.setAttribute('aria-current', String(x.dataset.s === id)));
  history.replaceState(null, '', '#' + id); document.querySelector('.qt[aria-current="true"]').scrollIntoView({block: 'nearest', inline: 'nearest'}); render(); if (scroll) document.querySelector('.qs[data-s="' + id + '"]').scrollIntoView({behavior: 'smooth', block: 'start'}); }
document.querySelectorAll('.qt').forEach(b => b.addEventListener('click', () => showSec(b.dataset.s, true)));
document.querySelectorAll('.qnext').forEach(b => b.addEventListener('click', () => showSec(b.dataset.go, true)));
// ---------- E tu? A values test, not a vote game ----------
// 18 everyday questions that never name a law or a party (9 economia, 9 sociedade; every rumo line has at least one). Each has
// 5 short answers, written from radical left (−2) to radical right (+2) in o, but SHOWN in a fixed mixed order, so where an
// answer sits on screen says nothing about its side. «Tanto faz» leaves the question out of the result.
// Side label: the mean of your answers per axis, −1…+1. The line places parties where political scientists do: Chapel Hill
// Expert Survey 2024 (chesdata.eu, CHES_2024_final_v2.csv, country 12; lrecon → economia, galtan → sociedade, 0–10 → −1…+1;
// AD = PPD/PSD + CDS-PP by seats). Their votes are not used here: on taxes and security the vote lines pick up cheap tax cuts
// and animal-cruelty penalties, and they put CH in the centre.
// Nearest parties: each party's own answer to each question on the same 5 points (PANS), our reading of programmes 2025 and
// votes 2022–hoje; match = 1 − |you − party| / 4, averaged over the questions both answered. This is how voting-advice apps
// match; coordinates alone put every left-leaning voter next to BE and PCP, never PS. JPP is not in the survey.
const TQ = [
 {ax: 'eco', q: 'O Estado tem mais 1000 € por pessoa para gastar.', o: ['Contrata médicos e professores e sobe salários no Estado.', 'Melhora os serviços públicos que já existem.', 'Paga dívida.', 'Baixa o IRS da classe média.', 'Baixa o IRS a todos e corta na despesa.']},
 {ax: 'soc', q: 'Para haver menos assaltos num bairro, o que resulta mais?', o: ['Emprego, escola e casas dignas: o resto vem por si.', 'Mais apoio social e polícia de proximidade.', 'Polícia e apoio social em partes iguais.', 'Mais polícia na rua.', 'Polícia com mais poderes e penas mais duras.']},
 {ax: 'eco', q: 'Uma empresa quer poder despedir com menos custos.', o: ['Não: devia ser mais difícil despedir do que é hoje.', 'Não: as regras de hoje estão bem.', 'Só em empresas pequenas ou em crise.', 'Sim, se o trabalhador receber uma boa indemnização.', 'Sim: quem contrata deve poder despedir.']},
 {ax: 'soc', q: 'Portugal precisa de gente para trabalhar.', o: ['Portas abertas: quem vem trabalhar deve poder ficar.', 'Facilitar a entrada legal e legalizar quem já cá está.', 'Entra quem vier com contrato ou visto de trabalho.', 'Só pequenas quotas, onde faltam pessoas.', 'Travar a imigração e mandar embora quem está ilegal.']},
 {ax: 'eco', q: 'Sobra dinheiro nas contas do Estado.', o: ['Sobe já salários e pensões.', 'Investe em casas, hospitais e escolas.', 'Uma parte investe, outra paga dívida.', 'Paga dívida.', 'Baixa impostos.']},
 {ax: 'soc', q: 'Alguém rouba pela terceira vez.', o: ['Ajuda a sair da pobreza ou da droga, sem prisão.', 'Pena curta, com programa de reinserção.', 'A pena que a lei já prevê.', 'Pena mais pesada por ser reincidente.', 'Prisão longa, sem saídas antecipadas.']},
 {ax: 'eco', q: 'Alguém herda 1 milhão de euros.', o: ['Imposto alto: ninguém deve herdar fortunas sem pagar.', 'Imposto moderado acima de um certo valor.', 'Só paga se não for para filhos ou cônjuge.', 'Sem imposto na família; os outros pagam pouco.', 'Nunca: esse dinheiro já pagou impostos.']},
 {ax: 'soc', q: 'Uma pessoa com doença terminal quer morrer com ajuda médica.', o: ['A decisão é dela, e o SNS deve garantir.', 'Sim, com regras apertadas e vários médicos.', 'Primeiro cuidados paliativos para todos; depois logo se vê.', 'Não: dar cuidados paliativos, não a morte.', 'Nunca: a vida é sagrada.']},
 {ax: 'eco', q: 'As rendas sobem 30% num ano.', o: ['Pôr um teto às rendas.', 'Muitas mais casas públicas a renda barata.', 'Apoio à renda para quem precisa.', 'Menos regras e impostos para construir.', 'Deixar o mercado funcionar: o preço acerta.']},
 {ax: 'soc', q: 'Um imigrante vive cá há 5 anos, trabalha e paga impostos.', o: ['Já devia ser português, sem mais condições.', 'Deve poder pedir a nacionalidade.', 'Mais alguns anos e um teste de português.', 'Dez anos, teste de língua e de cultura.', 'Ser português é só para filhos de portugueses.']},
 {ax: 'eco', q: 'Um hospital privado opera mais depressa, pago pelo Estado.', o: ['Não: o dinheiro do SNS é só para o SNS.', 'Só em último caso, enquanto o SNS não chega.', 'Sim, se ficar mais barato ao Estado.', 'Sim: o doente escolhe onde é operado.', 'O Estado paga um seguro e cada um escolhe o hospital.']},
 {ax: 'soc', q: 'Um adulto fuma um charro em casa.', o: ['É lá com ele: a canábis devia ser legal e vendida.', 'É lá com ele: nem crime nem multa.', 'Não é crime, mas não se deve facilitar.', 'Devia pagar multa.', 'Devia voltar a ser crime.']},
 {ax: 'eco', q: 'Uma família quer o filho numa escola privada.', o: ['Paga a família, e devia haver menos privadas.', 'Paga a família: o dinheiro público é da escola pública.', 'O Estado paga só onde não houver escola pública.', 'O Estado paga uma parte.', 'Cada família recebe um cheque para a escola que quiser.']},
 {ax: 'soc', q: 'Prisão perpétua para os crimes mais graves?', o: ['Não, e as penas máximas já são longas demais.', 'Não: toda a pena tem de ter fim.', 'Não, mas a pena toda, sem saídas antes do fim.', 'Sim, nos casos mais graves, com revisão.', 'Sim, e sem revisão.']},
 {ax: 'eco', q: 'A partir de 2035 deixam de se vender carros novos a gasolina e gasóleo.', o: ['Bem, e devia ser antes, com transportes públicos grátis.', 'Bem: é preciso para o clima.', 'Sim, mas com mais tempo e apoio a quem precisa.', 'Mal: deve escolher quem compra.', 'Mal: as regras do clima já foram longe demais.']},
 {ax: 'soc', q: 'Educação sexual e temas LGBT nas aulas.', o: ['Para todos os alunos, desde a primária.', 'Fazem parte das aulas, adaptadas à idade.', 'Na escola, mas os pais podem dispensar o filho.', 'Só educação sexual básica; o resto é com os pais.', 'Ficam fora da escola: isso é com os pais.']},
 {ax: 'eco', q: 'O Estado pode pedir dinheiro emprestado para investir?', o: ['Sim, também para subir salários e pensões.', 'Sim, para casas, transportes e hospitais.', 'Só um pouco, e com a dívida sempre a descer.', 'Não: primeiro equilibrar as contas.', 'Não: o Estado deve ter excedente e baixar impostos.']},
 {ax: 'soc', q: 'Touradas.', o: ['Proibir.', 'Continuam, mas sem dinheiro público.', 'Cada município decide.', 'Manter como estão: são tradição.', 'Apoiar com dinheiro público: são cultura.']},
];
// the order the 5 answers are shown in, mixed and different per question (index into o)
const TORD = TQ.map((x, i) => [0, 1, 2, 3, 4].map(k => [k, Math.sin(i * 12.9898 + k * 78.233) * 43758.5453 % 1]).sort((p, q) => p[1] - q[1]).map(p => p[0]));
const TK = 'cofre-valores-v4', TA = JSON.parse(localStorage.getItem(TK) || '{}');
const tval = a => a == null || a === 'x' ? null : (a - 2) / 2;   // answer index 0…4 → −1…+1
const LEFTRIGHT = v => v < -0.8 ? 'esquerda radical' : v < -0.55 ? 'esquerda' : v < -0.15 ? 'centro-esquerda' : v <= 0.15 ? 'centro' : v <= 0.55 ? 'centro-direita' : v <= 0.8 ? 'direita' : 'direita radical';
// Chapel Hill Expert Survey 2024, Portugal: [lrecon, galtan], 0 = esquerda … 10 = direita
const CHES = {AD: [6.74, 6.77], CH: [8.09, 9.64], IL: [8.09, 3.36], PS: [4.18, 2.82], L: [3.40, 1.33], PCP: [0.60, 3.50], BE: [1.27, 0.73], PAN: [3.40, 1.67]};
// each party's answer per question in TQ order: A = −2 … C = 0 … E = +2, «.» = split or no clear position
const PANS = {AD: 'DDDCDCCDDDDCDCCDDD', CH: 'EECE.EEEDEDDDEEEDE', IL: 'ECECECEBEDEAEBDBEC', PS: 'BBBBCBCBBBCBBBBBCC', L: 'AAAABBBAAAAABBAABA', PCP: 'AAABABBDABACABCBAD', BE: 'AAAAABAAAAAAAABAAB', PAN: 'BBBBBBBABBBABBABBA'};
const pv = (u, i) => { const c = PANS[u][i]; return c === '.' ? null : ('ABCDE'.indexOf(c) - 2) / 2; };
const match = u => { let s = 0, n = 0; TQ.forEach((x, i) => { const me = tval(TA[i]), p = pv(u, i); if (me != null && p != null) { s += 1 - Math.abs(me - p) / 2; n++; } }); return n ? Math.round(100 * s / n) : null; };
// parties on the line by their own 18 answers, on the same scale as yours; CHES is the outside check (same order: BE, L/PCP, PAN, PS · AD/IL, CH)
const pax = (u, ax) => { const v = TQ.map((x, i) => x.ax === ax ? pv(u, i) : null).filter(v => v != null); return v.reduce((s, x) => s + x, 0) / v.length; };
function partyPlace() { return Object.keys(PANS).map(u => ({u, eco: pax(u, 'eco'), soc: pax(u, 'soc'), ches: (CHES[u][0] + CHES[u][1] - 10) / 10})); }
function drawQuiz() {
  const host = $('quiz'); if (!host) return; host.replaceChildren(); const Q = TQ, done = Q.filter((x, i) => TA[i] != null).length, ci = Q.findIndex((x, i) => TA[i] == null);
  const W = Math.min(760, host.clientWidth || 760), sq = Math.min(24, (W - 4) / Q.length - 3), sv = el('svg', {viewBox: '0 0 ' + W + ' ' + (sq + 6), width: '100%'}, host);
  Q.forEach((x, i) => el('rect', {x: 2 + i * (sq + 3), y: 2, width: sq, height: sq, rx: 5, fill: TA[i] == null ? css('--mid') : css('--text-secondary'), opacity: TA[i] == null ? 1 : .55, stroke: i === ci ? css('--text-primary') : 'none', 'stroke-width': 2}, sv));
  const save = (i, v) => { TA[i] = v; localStorage.setItem(TK, JSON.stringify(TA)); drawQuiz(); };
  if (ci >= 0) { const x = Q[ci], box = h('div', {style: 'margin-top:14px'}, host);
    h('div', {class: 'sub', style: 'margin:0 0 6px'}, box, (ci + 1) + ' / ' + Q.length);
    h('div', {style: 'font-size:23px;font-weight:700;line-height:1.3;margin:0 0 14px'}, box, x.q);
    for (const k of TORD[ci]) { const b1 = h('button', {class: 'opt', style: 'display:block;width:100%;margin:0 0 8px'}, box, x.o[k]); b1.addEventListener('click', () => save(ci, k)); }
    const b0 = h('button', {class: 'opt', style: 'display:block;width:100%;margin:0 0 8px;text-align:center;opacity:.75'}, box, 'Tanto faz'); b0.addEventListener('click', () => save(ci, 'x'));
    if (done) { const b = h('button', {class: 'tbtn', style: 'float:none;margin:4px 0 0 8px'}, box, '← voltar'); b.addEventListener('click', () => { const k = Math.max(...Object.keys(TA).map(Number)); delete TA[k]; localStorage.setItem(TK, JSON.stringify(TA)); drawQuiz(); }); }
    return; }
  // ---- result ----
  const axis = ax => { const v = Q.map((x, i) => x.ax === ax ? tval(TA[i]) : null).filter(v => v != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; };
  const eco = axis('eco'), soc = axis('soc'), all = (eco + soc) / 2;
  const tint = v => v < -0.15 ? 'var(--s1)' : v > 0.15 ? 'var(--s2)' : 'var(--text-primary)';
  const hd = h('div', {style: 'text-align:center;margin:16px 0 6px'}, host); h('div', {class: 'sub', style: 'margin:0'}, hd, 'Pelas tuas respostas, és de');
  const big = h('div', {style: 'font-size:40px;font-weight:800;line-height:1.1'}, hd, LEFTRIGHT(all)); big.style.color = tint(all);
  // the one left–right line: you and the parties
  const P = partyPlace().map(p => ({...p, all: (p.eco + p.soc) / 2})), LW = Math.min(760, W), X = v => 20 + (LW - 40) * (v + 1) / 2;
  const ls = el('svg', {viewBox: '0 -14 ' + LW + ' 122', width: '100%', role: 'img', 'aria-label': 'esquerda e direita'}, host);
  const gr = el('linearGradient', {id: 'lrg'}, el('defs', {}, ls)); el('stop', {offset: '0', 'stop-color': css('--s1')}, gr); el('stop', {offset: '.5', 'stop-color': css('--mid')}, gr); el('stop', {offset: '1', 'stop-color': css('--s2')}, gr);
  el('rect', {x: 20, y: 40, width: LW - 40, height: 10, rx: 5, fill: 'url(#lrg)', opacity: .6}, ls);
  for (const [v, t, an] of [[-1, 'esquerda radical', 'start'], [0, 'centro', 'middle'], [1, 'direita radical', 'end']]) { const e = el('text', {x: X(v), y: 102, 'font-size': 12, 'text-anchor': an, class: 'sec'}, ls); e.textContent = t; }
  P.sort((a, b) => a.all - b.all); for (const p of P) {
    const g = el('g', {opacity: lit(p.u) ? 1 : .2}, ls); el('circle', {cx: X(p.all), cy: 45, r: 6, fill: col(p.u), stroke: css('--ring'), 'stroke-width': 1.5}, g); hover(g, () => [p.u, 'pelas respostas: ' + LEFTRIGHT(p.all), 'especialistas Chapel Hill 2024: ' + LEFTRIGHT(p.ches), '💶 economia: ' + LEFTRIGHT(p.eco), '🏛️ sociedade: ' + LEFTRIGHT(p.soc)]); }
  { let last = -99, up = false; for (const p of P) { const x = X(p.all); up = x - last < 28 ? !up : false; last = x; const t = el('text', {x, y: up ? 82 : 68, 'font-size': 11, 'font-weight': 700, 'text-anchor': 'middle', opacity: lit(p.u) ? 1 : .2}, ls); t.textContent = p.u; } }
  const st = el('text', {x: X(all), y: 26, 'font-size': 26, 'text-anchor': 'middle'}, ls); st.textContent = '▼'; st.style.fill = css('--text-primary');
  const tu = el('text', {x: X(all), y: -2, 'font-size': 12, 'font-weight': 800, 'text-anchor': 'middle'}, ls); tu.textContent = 'tu';
  // per axis, with the answers that pulled hardest
  const MEAN = {eco: {L: 'Na economia dás mais peso à igualdade: o Estado deve corrigir diferenças, com impostos que sobem com o rendimento e serviços públicos fortes.', R: 'Na economia dás mais peso ao mérito e à liberdade: cada um fica com o que ganha, menos impostos, mais escolha e mercado.', C: 'Na economia ficas no meio: umas vezes igualdade, outras mérito.'},
    soc: {L: 'Na sociedade dás mais peso à liberdade de cada um e à mudança: prevenir e reinserir mais do que punir, portas abertas.', R: 'Na sociedade dás mais peso à ordem e à tradição: segurança, regras claras, controlo de quem entra.', C: 'Na sociedade ficas no meio: umas vezes liberdade, outras ordem.'}};
  const g2 = h('div', {class: 'grid2', style: 'margin-top:10px'}, host);
  for (const [ax, v, lab] of [['eco', eco, '💶 Economia'], ['soc', soc, '🏛️ Sociedade']]) { const c = h('div', {style: 'background:var(--surface-2);border-radius:12px;padding:12px'}, g2);
    const t = h('div', {style: 'display:flex;justify-content:space-between;align-items:baseline'}, c); h('b', {}, t, lab); const w = h('b', {style: 'font-size:18px'}, t, LEFTRIGHT(v)); w.style.color = tint(v);
    h('p', {class: 'a', style: 'margin:6px 0'}, c, MEAN[ax][v < -0.15 ? 'L' : v > 0.15 ? 'R' : 'C']);
    const pulls = Q.map((x, i) => ({x, i, v: tval(TA[i])})).filter(r => r.x.ax === ax && r.v != null && Math.abs(r.v) >= .5 && Math.sign(r.v) === Math.sign(v || 1)).sort((p, q) => Math.abs(q.v) - Math.abs(p.v)).slice(0, 2);
    for (const r of pulls) { const d = h('div', {class: 'ev', style: 'margin-top:4px'}, c); d.textContent = '«' + r.x.o[TA[r.i]] + '»'; } }
  // the nearest parties, by the same answers
  const near = P.map(p => ({...p, k: match(p.u)})).filter(p => p.k != null).sort((a, b) => b.k - a.k);
  h('h3', {style: 'margin:16px 0 6px'}, host, 'Os partidos que responderiam como tu');
  const top = h('div', {style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px'}, host);
  near.slice(0, 3).forEach((p, k) => { const c = h('div', {style: 'border-radius:12px;padding:10px;text-align:center;border:2px solid ' + col(p.u)}, top); h('div', {style: 'font-size:22px'}, c, ['🥇', '🥈', '🥉'][k]); const n = h('div', {style: 'font-size:24px;font-weight:800'}, c, p.u); n.style.color = col(p.u); h('div', {style: 'font-size:15px;font-weight:700'}, c, p.k + '%'); h('div', {class: 'ev'}, c, LEFTRIGHT(p.all)); });
  barRows(host, near.slice(3).map(p => ({u: p.u, v: p.k, txt: p.k + '%', dim: !lit(p.u)})), {max: 100});
  const f = h('div', {class: 'legend'}, host); h('span', {class: 'tag pista'}, f, '≈ estimativa'); h('span', {}, f, Q.length + ' perguntas sobre valores · respostas dos partidos: leitura nossa, conferida com os especialistas Chapel Hill 2024 · JPP fora');
  const b = h('button', {class: 'tbtn', style: 'float:none;margin-top:8px'}, host, '↺ outra vez'); b.addEventListener('click', () => { for (const k in TA) delete TA[k]; localStorage.removeItem(TK); drawQuiz(); });
}
// ---------- topics ----------
const YRS = {XV: '2022–24', XVI: '2024–25', XVII: 'desde 2025'}, LEGS = ['XV', 'XVI', 'XVII'];
S.topic = 'casa'; S.tlist = 'law'; S.tall = false;
for (const tp of D.topics) { const b = h('button', {class: 'chip', 'aria-pressed': String(tp.id === S.topic)}, $('tchips'), tp.icon + ' ' + tp.label); b.style.margin = '2px';
  b.addEventListener('click', () => { S.topic = tp.id; S.tall = false; document.querySelectorAll('#tchips .chip').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render(); }); }
function drawTopic() {
  const host = $('tem'); host.replaceChildren(); const sm = D.tsum[S.topic], tp = D.topics.find(t => t.id === S.topic);
  const pool = u => { let n = 0, F = 0; for (const l of LEGS) { const x = sm[l]?.parties[u]; if (x?.votes) { n += x.votes; F += x.votes * x.yes / 100; } } return n >= 5 ? {n, yes: 100 * F / n} : null; };
  const rows = UN.map(u => ({u, p: pool(u)})).filter(r => r.p).map(r => ({u: r.u, v: r.p.yes, dim: !lit(r.u), tip: () => [r.u + ' · ' + tp.label, 'a favor ' + fmt(r.p.yes) + ' de ' + r.p.n + ' votações (2022–hoje)', ...LEGS.filter(l => sm[l]?.parties[r.u]?.votes).map(l => YRS[l] + ': ' + fmt(sm[l].parties[r.u].yes))]})).sort((p, q) => q.v - p.v);
  if (rows.length) headline(host, tp.icon + ' ' + tp.label + ': de ' + rows[0].u + ' ' + pc(rows[0].v) + ' a ' + rows.at(-1).u + ' ' + pc(rows.at(-1).v) + ' de «sim»');
  h('h3', {}, host, 'Vota a favor'); barRows(host, rows, {max: 100});
  // own proposals that became law
  const O = $('tem-own'); O.replaceChildren(); h('h3', {}, O, 'Propostas próprias que viraram lei');
  const own = [...UN.map(u => [u, u, LEGS]), ['GOV', 'GOV', LEGS]].map(([u, k0, ls]) => { const r = {u, own: 0, law: 0}; for (const l of ls) { const x = sm[l]?.parties[k0]; if (x) { r.own += x.own || 0; r.law += x.ownLaw || 0; } } return r; }).filter(r => r.own).sort((p, q) => q.law - p.law || q.own - p.own);
  const zero = own.filter(r => !r.law); barRows(O, own.filter(r => r.law).map(r => ({u: r.u, v: r.law, txt: r.law + ' de ' + r.own, dim: !lit(r.u === 'GOV' ? 'AD' : r.u), tip: () => [NM(r.u), r.own + ' propostas votadas', r.law + ' publicadas como lei']})), {max: Math.max(1, ...own.map(r => r.law))}); if (zero.length) { const z = h('div', {class: 'legend', style: 'align-items:center'}, O); h('span', {}, z, '0 leis:'); for (const r of zero) h('span', {class: 'pos', style: 'border-color:' + col(r.u), title: r.own + ' propostas'}, z, NM(r.u) + ' · ' + r.own); }
  table($('tem-t'), ['Partido', ...LEGS.map(l => YRS[l] + ' a favor'), ...LEGS.map(l => YRS[l] + ' votações')], UN.map(u => [u, ...LEGS.map(l => sm[l]?.parties[u] ? fmt(sm[l].parties[u].yes) : '–'), ...LEGS.map(l => sm[l]?.parties[u]?.votes || 0)]));
  // the list, folded
  const H = $('tem-list'); H.replaceChildren(); const dt = h('details', {class: 'card', style: 'margin:10px 0 0;padding:10px;background:var(--surface-2)'}, H); if (S.topen) dt.open = true; dt.addEventListener('toggle', () => S.topen = dt.open);
  const F = {law: ['Viraram lei', i => i.law], ok: ['Aprovadas', i => /^Aprovad/.test(i.r)], no: ['Chumbadas', i => /^Rejeitad/.test(i.r)]}, all = D.titems.filter(i => i.tp.includes(S.topic));
  h('summary', {class: 'q'}, dt, 'A lista: ' + all.filter(F.law[1]).length + ' leis, ' + all.filter(F.no[1]).length + ' chumbadas');
  const bar = h('div', {style: 'margin:8px 0 4px'}, dt);
  for (const [k, [l, fn]] of Object.entries(F)) { const b = h('button', {class: 'chip', 'aria-pressed': String(S.tlist === k)}, bar, l + ' · ' + all.filter(fn).length); b.style.margin = '2px'; b.addEventListener('click', () => { S.tlist = k; S.tall = false; render(); }); }
  const L2 = all.filter(F[S.tlist][1]).sort((a, b) => (b.d || '').localeCompare(a.d || '')), show = S.tall ? L2 : L2.slice(0, 25);
  const t = h('table', {}, dt); const hr = h('tr', {}, h('thead', {}, t)); ['Quando', 'Proposta', 'De', 'Votos'].forEach(x => h('th', {}, hr, x)); const tb = h('tbody', {}, t);
  for (const i of show) { const r = h('tr', {}, tb); h('td', {}, r, (i.d || '').slice(0, 7)); h('td', {}, r, i.t + (i.k === 'recomendação' ? ' (recomendação)' : '')); h('td', {}, r, i.by.map(b => b === 'GOV' ? 'Governo' : b).join('+')); const c = h('td', {}, r); if (i.u) h('span', {class: 'pos F'}, c, 'unânime'); else posChips(c, i.pos); }
  if (L2.length > show.length) { const b = h('button', {class: 'tbtn'}, dt, 'Mostrar todas (' + L2.length + ')'); b.style.float = 'none'; b.style.marginTop = '6px'; b.addEventListener('click', () => { S.tall = true; render(); }); }
}
function render() { hideTip(); drawDossie(); drawAchados(); drawTopic(); drawBudget(); drawGaveta(); drawQuestions(); drawSame(); drawTurns(); drawProm(); drawLobby(); drawOE(); drawRumo(); drawCal(); drawQuiz(); }
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(render, 150); });
showSec(S.sec); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', render);
</script></body></html>`;
fs.writeFileSync(path.join(DOCS, 'cofre.html'), html);
console.log('cofre.html', Math.round(html.length / 1024), 'KB · same', same.length, '· turns', turns.length, '· promises', Object.keys(PROM).join(','));
