/*
 * «Para que lado», step 3: where each party pushes on each dividing line. Inputs: temas.json (initiatives, decisive vote, law) and
 * the AI sides in ai-out/rumo-*.json (checked by verifica.mjs). Side a = −1, b = +1; forte counts 1, fraca ½; neutro/incerto out.
 *   propõe: weighted mean side of a party's own initiatives.
 *   vota:   weighted mean over non-unanimous decisive votes: yes = the item's side, no = the opposite side, abstention = 0.
 *           Weight = strength × the law's weight when the vote made a law (alto 3, médio 2, baixo 1), so a vote on the IRS
 *           counts three times a vote on a small fix; a bill that did not pass counts as baixo.
 *   orçamento: the same reading on State Budget amendments 2026–2027 (ai-out/oerumo-*.json, oe-rumo-pack.mjs): what each party
 *           proposed, how it voted on the others' amendments, and which passed.
 *   lei:    published laws per side and per government (PS 2022–24, AD 2024–), with who voted for, abstained, against.
 *   pergunta: XVII questions to the Government: share of a party's questions on the line vs share of its own initiatives on it.
 * → .work/cofre/rumo.json. No AI here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HOME, WORK, RAW, readJson, write, norm, tagsOf, UNIT, UNITS } from './lib.mjs';
import { EXTRA } from './temas-regras.mjs';
import { LINES, linesOf, aiLine } from './rumo-regras.mjs';
import { lineTopics } from './oe-rumo-pack.mjs';
import { data } from './lib.mjs';

const T = readJson(path.join(WORK, 'temas.json'));
const AI = {};
const dir = path.join(WORK, 'ai-out');
const packs = fs.readdirSync(dir).filter(f => /^rumo-\d+\.json$/.test(f));
for (const f of packs) for (const r of readJson(path.join(dir, f))) AI[r.key] = r;
// Weight of each published law (rumo-peso: alto 3, médio 2, baixo 1).
const PF = path.join(dir, 'rumo-peso.json'), PESO = fs.existsSync(PF) ? Object.fromEntries(readJson(PF).map(r => [r.key, r])) : {};
const PW = { alto: 3, medio: 2, baixo: 1 };
// Hand review (docs/cofre/rumo-revisao.json) overrides an inconsistent AI weight, with its reason.
const REV = path.join(HOME, 'docs/cofre/rumo-revisao.json'); // from HOME, not WORK: the daily run works in a temp folder (tools/cofre.mjs)
if (fs.existsSync(REV)) for (const [k, r] of Object.entries(readJson(REV).peso || {})) PESO[k] = { ...PESO[k], peso: r.peso, why: r.porque };
const GOVOF = { XV: 'PS', XVI: 'AD', XVII: 'AD' };
const PER = { XV: '2022–24', XVI: '2024–', XVII: '2024–' };
const S = r => r && (r.side === 'a' ? -1 : r.side === 'b' ? 1 : 0);
const W = r => r?.strength === 'forte' ? 1 : 0.5;
const r2 = x => Math.round(x * 100) / 100;
const mean = a => { const w = a.reduce((s, x) => s + x.w, 0); return w ? r2(a.reduce((s, x) => s + x.v * x.w, 0) / w) : null; };

// The published text: bills merged into one law share the publication's text id.
const LAWKEY = {};
for (const leg of ['XV', 'XVI', 'XVII']) for (const x of (j => Array.isArray(j) ? j : Object.values(j)[0])(readJson(RAW[leg])))
  { const e = (x.IniEventos || []).find(e => /Lei \(Publicação DR\)|Decreto \(Publicação\)/.test(e.Fase)); if (e) LAWKEY[x.IniId] = e.OevTextId || x.IniId; }
const lawKey = x => LAWKEY[x.id] || x.id;
// Questions (XVII): line share per party.
const REQ = (j => Array.isArray(j) ? j : Object.values(j)[0])(readJson(RAW.REQ));
const qTopics = s => [...tagsOf(s).filter(t => t !== 'outros'), ...EXTRA.filter(t => t.re.test(norm(s)) && !(t.not && t.not.test(norm(s)))).map(t => t.id)];
const Q = Object.fromEntries(UNITS.map(u => [u, { n: 0, line: {} }]));
// One subject counts once per party: the same question sent to many bodies («… - Câmara Municipal de X») is one ask.
const seenQ = new Set();
for (const q of REQ) {
  const us0 = [...new Set((q.Autores || []).map(a => UNIT[a.GP]).filter(Boolean))], subj = norm((q.Assunto || '').split(/ - | – /)[0]).trim();
  const us = us0.filter(u => !seenQ.has(u + '|' + subj)); us.forEach(u => seenQ.add(u + '|' + subj)); if (!us.length) continue;
  const ls = linesOf(qTopics(q.Assunto || ''));
  for (const u of us) { Q[u].n++; for (const l of ls) Q[u].line[l] = (Q[u].line[l] || 0) + 1; }
}
// Own XVII initiatives on each line (for asks vs acts).
const OWN17 = Object.fromEntries(UNITS.map(u => [u, { n: 0, line: {} }]));
for (const x of T.items) if (x.leg === 'XVII') for (const u of x.by) if (OWN17[u]) { OWN17[u].n++; for (const l of linesOf(x.topics)) OWN17[u].line[l] = (OWN17[u].line[l] || 0) + 1; }

// State Budget amendments (2026, 2027): proposer, result, last vote.
const OEAI = {}; let oePacks = 0;
for (const f of fs.readdirSync(dir).filter(f => /^oerumo-\d+\.json$/.test(f))) { oePacks++; for (const r of readJson(path.join(dir, f))) OEAI[r.key] = r; }
const OE = [];
for (const y of [2026, 2027]) { const b = data('orcamento-alteracoes.json').budgets.find(x => x.year === y);
  for (const a of [...b.approved.value, ...data(`orcamento-alteracoes/${y}.json`).others.value]) { if (/Retirad/i.test(a.state || '')) continue;
    const pos = {}; for (const p of a.votes?.at(-1)?.positions || []) { const u = UNIT[p.code]; if (u && !(u in pos)) pos[u] = p.vote; }
    OE.push({ key: `${y}-${a.id}`, y, nr: a.number, title: a.title, about: a.about, by: [...new Set((a.proposer || '').split(/,\s*/).map(g => UNIT[g]).filter(Boolean))], ok: /^Aprovad/i.test(a.state || ''), pos, lines: lineTopics(a) }); } }
const out = { packs: packs.length, oePacks, judged: Object.keys(AI).length, lines: [] };
for (const L of LINES) {
  const its = T.items.filter(x => linesOf(x.topics).includes(L.id)).map(x => ({ ...x, ai: AI[`${x.id}:${aiLine(L.id)}`] }));
  const sided = its.filter(x => S(x.ai));
  const sides = { a: 0, b: 0, neutro: 0, incerto: 0, missing: 0 };
  for (const x of its) sides[x.ai?.side || 'missing']++;
  const parties = {};
  for (const u of [...UNITS, 'GOV:PS', 'GOV:AD']) {
    const own = sided.filter(x => u.startsWith('GOV:') ? x.by.includes('GOV') && GOVOF[x.leg] === u.slice(4) : x.by.includes(u));
    const votes = u.startsWith('GOV:') ? [] : sided.filter(x => !x.unanimous && x.pos[u]);
    const p = {
      own: { n: own.length, a: own.filter(x => x.ai.side === 'a').length, b: own.filter(x => x.ai.side === 'b').length, laws: own.filter(x => x.law).length,
        mean: mean(own.map(x => ({ v: S(x.ai), w: W(x.ai) }))) },
      vote: { n: votes.length, mean: mean(votes.map(x => ({ v: x.pos[u] === 'F' ? S(x.ai) : x.pos[u] === 'C' ? -S(x.ai) : 0, w: W(x.ai) * (x.law ? PW[PESO[x.id]?.peso] || 1 : 1) }))),
        flat: mean(votes.map(x => ({ v: x.pos[u] === 'F' ? S(x.ai) : x.pos[u] === 'C' ? -S(x.ai) : 0, w: W(x.ai) }))),
        yesA: votes.filter(x => x.ai.side === 'a' && x.pos[u] === 'F').length, nA: votes.filter(x => x.ai.side === 'a').length,
        yesB: votes.filter(x => x.ai.side === 'b' && x.pos[u] === 'F').length, nB: votes.filter(x => x.ai.side === 'b').length },
    };
    if (!u.startsWith('GOV:')) {
      p.ask = { q: Q[u].line[L.id] || 0, qN: Q[u].n, own: OWN17[u].line[L.id] || 0, ownN: OWN17[u].n };
      p.ask.qShare = p.ask.qN ? r2(p.ask.q / p.ask.qN) : null; p.ask.ownShare = p.ask.ownN ? r2(p.ask.own / p.ask.ownN) : null;
    }
    if (p.own.n || p.vote.n || p.ask?.q) parties[u] = p;
  }
  // Several bills merged into one text share one final vote: one law.
  const seenV = new Set(), laws = sided.filter(x => x.law && !seenV.has(lawKey(x)) && seenV.add(lawKey(x))).map(x => ({ id: x.id, vote: x.vote, leg: x.leg, date: x.date, title: x.title, side: x.ai.side, strength: x.ai.strength, why: x.ai.why, peso: PESO[x.id]?.peso || null, pesoWhy: PESO[x.id]?.why || null,
    by: x.by, unanimous: x.unanimous, pos: x.pos }));
  const period = {};
  for (const p of ['2022–24', '2024–']) {
    const ls = laws.filter(x => PER[x.leg] === p);
    period[p] = { gov: p === '2022–24' ? 'PS' : 'AD', a: ls.filter(x => x.side === 'a').length, b: ls.filter(x => x.side === 'b').length,
      aStrong: ls.filter(x => x.side === 'a' && x.strength === 'forte').length, bStrong: ls.filter(x => x.side === 'b' && x.strength === 'forte').length,
      aW: ls.filter(x => x.side === 'a').reduce((t, x) => t + (PW[x.peso] || 1), 0), bW: ls.filter(x => x.side === 'b').reduce((t, x) => t + (PW[x.peso] || 1), 0),
      neutralLaws: new Set(its.filter(x => x.law && PER[x.leg] === p && !S(x.ai) && !seenV.has(lawKey(x))).map(lawKey)).size };
    // Who let them pass: per party, on this period's non-unanimous laws of each side.
    period[p].let = {};
    for (const u of UNITS) for (const s of ['a', 'b']) {
      const v = ls.filter(x => x.side === s && !x.unanimous && x.pos[u]); if (!v.length) continue;
      (period[p].let[u] ||= {})[s] = { n: v.length, F: v.filter(x => x.pos[u] === 'F').length, A: v.filter(x => x.pos[u] === 'A').length, C: v.filter(x => x.pos[u] === 'C').length };
    }
  }
  // Budget: own amendments (propõe), votes on everyone's (vota, non-unanimous), approved ones per side.
  const oe = OE.filter(x => x.lines.includes(L.id)).map(x => ({ ...x, ai: OEAI[`${x.key}:${aiLine(L.id)}`] })).filter(x => x.ai);
  const oeS = oe.filter(x => S(x.ai)), uni = x => new Set(Object.values(x.pos)).size <= 1;
  const budget = { n: oe.length, a: oeS.filter(x => x.ai.side === 'a').length, b: oeS.filter(x => x.ai.side === 'b').length, parties: {},
    okA: oeS.filter(x => x.ok && x.ai.side === 'a').length, okB: oeS.filter(x => x.ok && x.ai.side === 'b').length,
    ok: oeS.filter(x => x.ok).map(x => ({ key: x.key, y: x.y, side: x.ai.side, strength: x.ai.strength, why: x.ai.why, title: x.about || x.title, by: x.by, pos: x.pos })) };
  for (const u of UNITS) {
    const own = oeS.filter(x => x.by.includes(u)), vs = oeS.filter(x => x.pos[u] && !uni(x) && !x.by.includes(u));
    const p = { own: { n: own.length, a: own.filter(x => x.ai.side === 'a').length, b: own.filter(x => x.ai.side === 'b').length, ok: own.filter(x => x.ok).length, mean: mean(own.map(x => ({ v: S(x.ai), w: W(x.ai) }))) },
      vote: { n: vs.length, mean: mean(vs.map(x => ({ v: x.pos[u] === 'F' ? S(x.ai) : x.pos[u] === 'C' ? -S(x.ai) : 0, w: W(x.ai) }))) } };
    if (p.own.n || p.vote.n) budget.parties[u] = p;
  }
  // Quiz pool («E tu?»): sided (strong first, weak only as a fallback in the page), split votes (at least 2 parties for and 2 against), with a plain one-line reason.
  const quiz = sided.filter(x => !x.unanimous && (x.ai.why || '').length >= 25).map(x => { const v = Object.values(x.pos);
    return { id: x.id, side: x.ai.side, strength: x.ai.strength, why: x.ai.why, title: x.title, date: x.date, by: x.by, law: x.law, result: x.result, pos: x.pos, split: Math.min(v.filter(p => p === 'F').length, v.filter(p => p === 'C').length) }; })
    .filter(x => x.split >= 2 && Object.keys(x.pos).length >= 6);
  out.lines.push({ id: L.id, budget, label: L.label, icon: L.icon, a: L.a, b: L.b, n: its.length, sides, parties, period, laws, quiz });
}
write('rumo.json', out);
console.log('packs', out.packs, 'judged', out.judged);
for (const l of out.lines) {
  console.log(`\n${l.label} (${l.a} ← → ${l.b}) n ${l.n}`, l.sides);
  console.log('  propõe:', Object.entries(l.parties).filter(([, p]) => p.own.n).map(([u, p]) => `${u} ${p.own.mean}(${p.own.n})`).join(' '));
  console.log('  vota:  ', Object.entries(l.parties).filter(([, p]) => p.vote.n).map(([u, p]) => `${u} ${p.vote.mean}`).join(' '));
  console.log('  orçamento:', l.budget.n, 'a', l.budget.a, 'b', l.budget.b, 'aprov. a', l.budget.okA, 'b', l.budget.okB, '·', Object.entries(l.budget.parties).filter(([, p]) => p.own.n).map(([u, p]) => `${u} ${p.own.mean}(${p.own.n})`).join(' '));
  for (const [p, x] of Object.entries(l.period)) console.log(`  leis ${p} (Gov ${x.gov}): a ${x.a} (peso ${x.aW}) · b ${x.b} (peso ${x.bW}) · neutras ${x.neutralLaws}`);
  console.log('  pergunta/propõe XVII:', Object.entries(l.parties).filter(([, p]) => p.ask).map(([u, p]) => `${u} ${Math.round(100 * p.ask.qShare)}%/${Math.round(100 * p.ask.ownShare)}%`).join(' '));
}
