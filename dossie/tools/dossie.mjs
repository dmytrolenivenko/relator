/*
 * Internal party dossier, layer 1: the facts (no AI). For each candidacy (AD = PSD + CDS-PP, CH, PS, IL, L, PCP, BE, PAN, JPP)
 * and each «A tua vida» card (vida.ts, the same TAG rules the games use), everything the published data says:
 * votes, who they vote with, what they propose and how it ends, budget amendments, programme promises, deputies voting apart.
 *
 * Not shown on the site. Readable pages go to docs/ (committed: partidos/, temas/); the bulky intermediate files (facts.json,
 * pack/, temas/*.json) go to .work/ (git-ignored, rebuilt by this script). Layer 2 (AI) reads the packs: tools/prompts/.
 * Run: node tools/dossie.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from '../../relator/tools/test/lib/ts.mjs';

const ROOT = path.resolve(import.meta.dirname, '../../relator'); const HOME = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'web/public/data');
const OUT = path.join(HOME, '.work');
const DOCS = path.join(HOME, 'docs');
const read = f => JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8'));

const V = await importTs('src/app/features/vota-tu/vida.ts');
const votes = read('votes.json').votes;
const act = read('activity.json');
const cand = read('candidaturas.json').candidaturas;
const def = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/programas/defendem.json'), 'utf8'));
const budgets = [2026, 2027].map(y => {
  const b = read('orcamento-alteracoes.json').budgets.find(x => x.year === y);
  const others = read(`orcamento-alteracoes/${y}.json`).others.value;
  return { year: y, items: [...b.approved.value, ...others] };
});

// ---------- units ----------
const UNITS = cand.filter(c => c.groups?.length).map(c => c.code);
const unitOfGroup = Object.fromEntries(cand.flatMap(c => (c.groups ?? []).map(g => [g, c.code])));
const lead = Object.fromEntries(cand.map(c => [c.code, c.groups?.[0]]));
const GOV = cand.filter(c => c.government).map(c => c.code);
const CARDS = [...V.VIDA.map(v => ({ id: v.id, icon: v.icon, label: v.label, topics: v.topics })), { id: 'outros', icon: '📁', label: 'Tudo o resto', topics: [] }];
const tagsOf = title => { const t = V.tagsOfTitle(title || ''); return t.length ? t : ['outros']; };
const unitsOfAuthors = names => [...new Set((names || []).map(n => unitOfGroup[n] ?? (n === 'Governo' ? 'GOV' : null)).filter(Boolean))];

// ---------- votes ----------
const VV = [], EXCLUDED = [];
for (const z of votes) {
  const p = z.vote?.positions; if (!p) continue;
  const pos = {}; for (const u of UNITS) { const x = p[lead[u]]; if (x === 'F' || x === 'C' || x === 'A') pos[u] = x; }
  if (Object.keys(pos).length < UNITS.length - 1) continue;
  const authors = unitsOfAuthors(z.authors?.names);
  // An author voting against (or abstaining on) its own bill means the recorded vote is on another text (a replacement text) or a
  // procedure, not on the bill the title names: left out of everything, and listed.
  const selfNo = (z.authors?.names ?? []).filter(g => p[g] === 'C' || p[g] === 'A');
  if (selfNo.length) { EXCLUDED.push({ id: z.id, title: z.title.value, why: `autor ${selfNo.map(g => `${g}:${p[g]}`).join(',')} na própria iniciativa`, note: z.phaseNote?.value ?? null }); continue; }
  const adSplit = p.PSD && p['CDS-PP'] && p.PSD !== p['CDS-PP'];
  VV.push({ id: z.id, ini: z.iniId, kind: z.kind, title: z.title.value, tags: tagsOf(z.title.value), committee: (z.theme?.name || 'Sem comissão').trim().replace(/^Comissão (de |da |do )?/, ''),
    authors, result: z.finalResult?.value ?? z.result?.value, pos, split: new Set(Object.values(pos)).size > 1, adSplit, dissent: z.vote.dissent ?? [] });
}

function voteStats(list, u) {
  const s = { n: 0, F: 0, A: 0, C: 0 }; for (const v of list) if (v.pos[u]) { s.n++; s[v.pos[u]]++; }
  return s;
}
function agreement(list, u) { // % same position, split votes only
  const out = {};
  for (const w of UNITS) if (w !== u) {
    let same = 0, n = 0; for (const v of list) if (v.split && v.pos[u] && v.pos[w]) { n++; if (v.pos[u] === v.pos[w]) same++; }
    out[w] = n ? Math.round(100 * same / n) : null;
  }
  return Object.entries(out).filter(e => e[1] !== null).sort((a, b) => b[1] - a[1]);
}
const alone = (list, u) => list.filter(v => v.split && v.pos[u] && Object.entries(v.pos).every(([w, x]) => w === u || x !== v.pos[u]));
const onOthers = (list, u, by) => { // how u votes on bills authored by `by`
  const l = list.filter(v => v.authors.includes(by) && !v.authors.includes(u)); return { ...voteStats(l, u), of: l.length };
};
const own = (list, u) => voteStats(list.filter(v => v.authors.includes(u)), u);

// ---------- initiatives (authored) ----------
const INI = Object.values(act.initiatives).map(i => ({ id: i.iniId, type: i.type, number: i.number, title: i.title, tags: tagsOf(i.title),
  units: unitsOfAuthors(i.authors?.groups?.length ? i.authors.groups : [i.authors?.other === 'Governo' ? 'Governo' : null]),
  outcome: i.stage?.end ?? (i.genResult ? `generalidade: ${i.genResult}` : 'em curso'), stage: i.stage?.label ?? i.status }));

// ---------- budget amendments ----------
const BUD = budgets.flatMap(b => b.items.map(x => ({ year: b.year, id: x.id, about: x.about, title: x.title, state: x.state,
  units: [...new Set(String(x.proposer || '').replace(/^deputados:/, '').split(/,\s*/).map(g => unitOfGroup[g.trim()]).filter(Boolean))],
  tags: tagsOf(x.about), approved: /^Aprovad/.test(x.state || '') })));

// ---------- programmes ----------
// Programme topic (defendem.json) → life card. vida.ts lists only each card's headline topics (a few per card); a programme sentence about,
// say, social housing or the teachers' career would land in «Tudo o resto». This table widens it to every programme topic that is
// about the card, by hand, one line per card; immigration topics never count as Segurança (the vida.ts rule).
const PROG_CARD = {
  casa: ['habitacao.rendas', 'habitacao.compra', 'habitacao.publica', 'habitacao.alojamento', 'habitacao.solo', 'habitacao.reabilitacao', 'habitacao.semabrigo'],
  saude: ['saude.sns', 'saude.medicos', 'saude.primarios', 'saude.urgencias', 'saude.mental', 'saude.doencas', 'saude.medicamentos', 'saude.idosos', 'saude.reprodutiva', 'saude.oral', 'saude.prevencao', 'saude.digital'],
  salario: ['trabalho.salarios', 'trabalho.contratos', 'trabalho.horario', 'trabalho.desemprego', 'trabalho.carreiras', 'trabalho.pobreza', 'economia.energia', 'economia.consumidores'],
  impostos: ['financas.irs', 'financas.iva', 'financas.patrimonio', 'financas.empresas', 'financas.verde', 'economia.impostos_emp'],
  pensoes: ['trabalho.pensoes', 'trabalho.idosos', 'financas.seguranca', 'saude.idosos'],
  filhos: ['educacao.professores', 'educacao.escola', 'educacao.superior', 'educacao.pre', 'educacao.inclusiva', 'educacao.apoios', 'educacao.escolha', 'educacao.cidadania', 'trabalho.parentalidade'],
  seguranca: ['justica.policia', 'justica.prisoes', 'justica.crime', 'justica.familia', 'justica.armas', 'justica.tribunais', 'justica.acesso', 'justica.corrupcao'],
  imigracao: ['justica.imigracao', 'trabalho.imigracao'],
};
const topicToCard = {}; for (const c of V.VIDA) for (const t of c.topics) (topicToCard[t] = topicToCard[t] || []).push(c.id);
for (const [card, ts] of Object.entries(PROG_CARD)) for (const t of ts) (topicToCard[t] = topicToCard[t] || []).includes(card) || topicToCard[t].push(card);
const progOf = Object.fromEntries(cand.map(c => [c.code, c.programme]));
const progCards = topics => { const c = new Set(topics.flatMap(t => topicToCard[t] ?? [])); if (c.has('imigracao')) c.delete('seguranca'); return [...c]; };
const PROG = def.entries.map(e => ({ id: e.i, p: e.p, q: e.q, page: e.g, cards: progCards(e.a || []), t: e.t ?? [], w: e.n ?? 0 }));

// programme proposals that fit no life card: the best 4 of each programme theme
function outrosProg(u) {
  const by = {}; for (const e of PROG) if (e.p === progOf[u] && !e.cards.length) for (const t of (e.t.length ? e.t : ['sem-tema'])) (by[t] = by[t] || []).push(e);
  return Object.entries(by).flatMap(([t, l]) => l.sort((a, b) => b.w - a.w).slice(0, 4).map(e => ({ ...e, theme: t })));
}

// ---------- build ----------
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
const facts = { generatedAt: new Date().toISOString(), units: UNITS, government: GOV, cards: CARDS, excluded: EXCLUDED, parties: {} };
for (const u of UNITS) {
  const P = { unit: u, overall: {}, cards: {} };
  P.overall.votes = voteStats(VV, u);
  P.overall.agreement = agreement(VV, u);
  P.overall.alone = alone(VV, u).length;
  P.overall.onGovernmentBills = onOthers(VV, u, 'GOV');
  P.overall.onOwnBills = own(VV, u);
  P.overall.dissentVotes = VV.filter(v => v.dissent.some(d => unitOfGroup[d.party] === u)).map(v => ({ id: v.id, title: v.title, who: v.dissent.filter(d => unitOfGroup[d.party] === u).length }));
  if (u === 'AD') P.overall.psdCdsSplit = VV.filter(v => v.adSplit).length;
  const mine = INI.filter(i => i.units.includes(u));
  P.overall.initiatives = { n: mine.length, byOutcome: mine.reduce((o, i) => (o[i.outcome] = (o[i.outcome] || 0) + 1, o), {}) };
  const bud = BUD.filter(b => b.units.includes(u));
  P.overall.budget = { proposed: bud.length, approved: bud.filter(b => b.approved).length };
  P.overall.programme = { n: PROG.filter(e => e.p === progOf[u]).length, programme: progOf[u] };

  for (const c of CARDS) {
    const vl = VV.filter(v => v.tags.includes(c.id));
    const im = mine.filter(i => i.tags.includes(c.id));
    const bd = bud.filter(b => b.tags.includes(c.id));
    const pg = c.id === 'outros' ? outrosProg(u) : PROG.filter(e => e.p === progOf[u] && e.cards.includes(c.id)).sort((a, b) => b.w - a.w);
    P.cards[c.id] = {
      votes: { ...voteStats(vl, u), splitN: vl.filter(v => v.split).length },
      agreement: agreement(vl, u).slice(0, 9),
      alone: alone(vl, u).map(v => ({ id: v.id, title: v.title, pos: v.pos[u], authors: v.authors, result: v.result })),
      onGovernmentBills: onOthers(vl, u, 'GOV'),
      // what u voted against while (almost) everyone else was for, and the reverse: the sharpest positions
      againstTheRoom: vl.filter(v => v.pos[u] === 'C' && Object.values(v.pos).filter(x => x === 'F').length >= UNITS.length - 3).map(v => ({ id: v.id, title: v.title, me: 'C', authors: v.authors, result: v.result })),
      forAlone: vl.filter(v => v.pos[u] === 'F' && Object.values(v.pos).filter(x => x === 'F').length <= 2).map(v => ({ id: v.id, title: v.title, me: 'F', authors: v.authors, result: v.result })),
      proposed: { n: im.length, approved: im.filter(i => /aprovad|publicad|lei/i.test(i.outcome + ' ' + i.stage)).length,
        items: im.map(i => ({ id: i.id, type: i.type, number: i.number, title: i.title, stage: i.stage })) },
      budget: { proposed: bd.length, approved: bd.filter(b => b.approved).length, items: bd.map(b => ({ year: b.year, about: b.about, state: b.state })) },
      programme: { n: pg.length, top: pg.slice(0, c.id === 'outros' ? 60 : 12).map(e => ({ id: e.id, page: e.page, q: e.q, ...(e.theme ? { theme: e.theme } : {}) })) },
      votesDetail: vl.filter(v => v.split).map(v => ({ id: v.id, title: v.title, committee: v.committee, pos: v.pos[u], authors: v.authors, result: v.result, room: v.pos })),
    };
  }
  facts.parties[u] = P;
}

// ---------- write ----------
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'facts.json'), JSON.stringify(facts));
const f3 = s => `F ${pct(s.F, s.n)}% · A ${pct(s.A, s.n)}% · C ${pct(s.C, s.n)}% (n=${s.n})`;
for (const u of UNITS) {
  const P = facts.parties[u], o = P.overall, L = [];
  L.push(`# Dossiê interno · ${u}`, '', `_Gerado ${facts.generatedAt.slice(0, 10)} · camada 1 (factos, sem IA) · INTERNO, não publicar_`, '');
  L.push('## Visão geral', '', `- Votações: ${f3(o.votes)}`, `- Mais perto de: ${o.agreement.slice(0, 3).map(([w, p]) => `${w} ${p}%`).join(', ')} · mais longe de: ${o.agreement.slice(-3).map(([w, p]) => `${w} ${p}%`).join(', ')}`,
    `- Sozinho num lado da votação: ${o.alone} vezes`, `- Nas propostas do Governo: ${f3(o.onGovernmentBills)}`, `- Iniciativas próprias: ${o.initiatives.n} · ${Object.entries(o.initiatives.byOutcome).map(([k, n]) => `${k} ${n}`).join(' · ')}`,
    `- Orçamento (2026+2027): ${o.budget.proposed} propostas de alteração, ${o.budget.approved} aprovadas`, `- Programa: ${o.programme.n} propostas`,
    `- Votações com deputados a votar diferente do partido: ${o.dissentVotes.length}`, ...(o.psdCdsSplit != null ? [`- PSD e CDS votaram diferente: ${o.psdCdsSplit} vezes`] : []), '');
  for (const c of CARDS) {
    const x = P.cards[c.id];
    L.push(`## ${c.icon} ${c.label}`, '', `- Votações: ${f3(x.votes)} · ${x.votes.splitN} com partidos divididos`,
      `- Vota como: ${x.agreement.slice(0, 3).map(([w, p]) => `${w} ${p}%`).join(', ')} · menos como: ${x.agreement.slice(-2).map(([w, p]) => `${w} ${p}%`).join(', ')}`,
      `- Propôs ${x.proposed.n} iniciativas (${x.proposed.approved} aprovadas/publicadas) · orçamento: ${x.budget.proposed} propostas, ${x.budget.approved} aprovadas · programa: ${x.programme.n} propostas`);
    if (x.alone.length) L.push(`- **Sozinho** (${x.alone.length}): ${x.alone.slice(0, 5).map(v => `${v.pos} «${v.title.slice(0, 90)}»`).join(' · ')}`);
    if (x.againstTheRoom.length) L.push(`- **Contra quando quase todos a favor** (${x.againstTheRoom.length}): ${x.againstTheRoom.slice(0, 5).map(v => `«${v.title.slice(0, 90)}» (${v.authors.join('+')})`).join(' · ')}`);
    if (x.programme.top.length) L.push(`- Programa, exemplos: ${x.programme.top.slice(0, 3).map(e => `«${e.q.slice(0, 140)}» (p. ${e.page})`).join(' · ')}`);
    if (x.proposed.items.length) L.push(`- Propostas próprias, exemplos: ${x.proposed.items.slice(0, 4).map(i => `${i.number} «${i.title.slice(0, 90)}» — ${i.stage}`).join(' · ')}`);
    L.push('');
  }
  fs.mkdirSync(path.join(DOCS, 'partidos'), { recursive: true });
  fs.writeFileSync(path.join(DOCS, 'partidos', `${u}.md`), L.join('\n'));
}
// ---------- reading packs for layer 2 (one per unit, compact: what an AI reader needs, with ids to cite) ----------
const RES = read('resumos.json').items;
const gist = ini => (RES[ini]?.sentences ?? []).slice(0, 2).map(s => s.text).join(' ').slice(0, 400) || null;
const iniOfVote = Object.fromEntries(VV.map(v => [v.id, v.ini]));
const compact = v => ({ id: v.id, t: v.title.slice(0, 110), me: v.pos, by: v.authors.join('+'), r: v.result, F: Object.entries(v.room).filter(e => e[1] === 'F').map(e => e[0]).join(','), C: Object.entries(v.room).filter(e => e[1] === 'C').map(e => e[0]).join(',') });
fs.mkdirSync(path.join(OUT, 'pack'), { recursive: true });
for (const u of UNITS) {
  const P = facts.parties[u];
  const pack = { unit: u, government: GOV.includes(u), programme: progOf[u], overall: { ...P.overall, dissentVotes: P.overall.dissentVotes.length }, cards: {} };
  for (const c of CARDS) {
    const x = P.cards[c.id];
    pack.cards[c.id] = { label: c.label, votes: x.votes, agreement: x.agreement, onGovernmentBills: x.onGovernmentBills,
      alone: x.alone.slice(0, 25).map(v => ({ ...v, gist: gist(iniOfVote[v.id]) })),
      againstTheRoom: x.againstTheRoom.map(v => ({ ...v, gist: gist(iniOfVote[v.id]) })),
      forAlone: x.forAlone,
      ownProposals: x.proposed.items.slice(0, 40).map(i => ({ ...i, gist: c.id === 'outros' ? null : gist(i.id) })),
      budget: { proposed: x.budget.proposed, approved: x.budget.approved, abouts: [...new Set(x.budget.items.map(b => b.about))].slice(0, 30) },
      programme: c.id === 'outros' ? x.programme.top : PROG.filter(e => e.p === progOf[u] && e.cards.includes(c.id)).sort((a, b) => b.w - a.w).slice(0, 40).map(e => ({ id: e.id, page: e.page, q: e.q })),
      ...(c.id === 'outros' ? { votes_byCommittee: x.votesDetail.reduce((o, v) => ((o[v.committee] = o[v.committee] || []).push(compact(v)), o), {}) } : { votes_split: x.votesDetail.map(compact) }) };
  }
  fs.writeFileSync(path.join(OUT, 'pack', `${u}.json`), JSON.stringify(pack));
}

// ---------- cross-party view, one per theme (.work/temas/<card>.json + .md) ----------
// The same facts turned sideways: all nine parties on one theme, who votes with whom, which votes split the room most evenly,
// and the A/B question each party's layer-2 dossier proposed for this theme (when that dossier exists).
const abOf = (u, label) => {
  const f = path.join(DOCS, 'ia', `${u}.md`); if (!fs.existsSync(f)) return null;
  const t = fs.readFileSync(f, 'utf8'); const i = t.search(new RegExp(`^###.*${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'mi')); if (i < 0) return null;
  const sec = t.slice(i, (t.slice(i + 4).search(/^#{2,3} /m) + i + 4) || undefined);
  return sec.split('\n').find(l => /Pergunta que (o )?separa/i.test(l))?.replace(/^\s*-\s*/, '').trim() ?? null;
};
function camps(M) { // average-linkage clustering of the parties on agreement %; returns the merge steps
  let cl = UNITS.map(u => [u]); const steps = [];
  const sim = (a, b) => { let s = 0, n = 0; for (const x of a) for (const y of b) if (M[x][y] != null) { s += M[x][y]; n++; } return n ? s / n : 0; };
  while (cl.length > 1) {
    let best = null; for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) { const s = sim(cl[i], cl[j]); if (!best || s > best[0]) best = [s, i, j]; }
    steps.push({ join: [cl[best[1]].join('+'), cl[best[2]].join('+')], at: Math.round(best[0]) });
    cl[best[1]] = cl[best[1]].concat(cl[best[2]]); cl.splice(best[2], 1);
  }
  return steps;
}
fs.mkdirSync(path.join(OUT, 'temas'), { recursive: true });
for (const c of CARDS) {
  const vl = VV.filter(v => v.tags.includes(c.id) && v.split);
  const M = Object.fromEntries(UNITS.map(u => [u, Object.fromEntries(UNITS.map(w => {
    if (u === w) return [w, 100]; let s = 0, n = 0; for (const v of vl) if (v.pos[u] && v.pos[w]) { n++; if (v.pos[u] === v.pos[w]) s++; } return [w, n ? Math.round(100 * s / n) : null];
  }))]));
  const side = (v, x) => UNITS.filter(u => v.pos[u] === x);
  const dividers = vl.map(v => ({ v, bal: Math.min(side(v, 'F').length, side(v, 'C').length) })).filter(d => d.bal >= 2)
    .sort((a, b) => b.bal - a.bal || (side(b.v, 'A').length - side(a.v, 'A').length) * -1).slice(0, 40)
    .map(({ v }) => ({ id: v.id, t: v.title, by: v.authors.join('+'), r: v.result, committee: v.committee, F: side(v, 'F'), A: side(v, 'A'), C: side(v, 'C'), gist: gist(v.ini) }));
  const all = vl.map(v => ({ id: v.id, t: v.title.slice(0, 120), by: v.authors.join('+'), r: v.result, F: side(v, 'F'), A: side(v, 'A'), C: side(v, 'C') }));
  const T = { card: c, nVotes: VV.filter(v => v.tags.includes(c.id)).length, nSplit: vl.length, matrix: M, camps: camps(M), dividers, all, parties: {} };
  for (const u of UNITS) {
    const x = facts.parties[u].cards[c.id];
    T.parties[u] = { votes: x.votes, onGovernmentBills: x.onGovernmentBills, proposed: { n: x.proposed.n, approved: x.proposed.approved },
      budget: { proposed: x.budget.proposed, approved: x.budget.approved }, programmeN: x.programme.n,
      programme: x.programme.top.slice(0, c.id === 'outros' ? 12 : 8), ownProposals: x.proposed.items.slice(0, 10).map(i => ({ id: i.id, title: i.title, stage: i.stage })),
      alone: x.alone.slice(0, 8).map(v => ({ id: v.id, title: v.title, me: v.pos })), ab: abOf(u, c.label) };
  }
  if (c.id === 'outros') T.byCommittee = Object.entries(vl.reduce((o, v) => ((o[v.committee] = o[v.committee] || []).push(v), o), {}))
    .sort((a, b) => b[1].length - a[1].length).map(([k, l]) => ({ committee: k, nSplit: l.length,
      top: l.map(v => ({ v, bal: Math.min(side(v, 'F').length, side(v, 'C').length) })).sort((a, b) => b.bal - a.bal).slice(0, 6)
        .map(({ v }) => ({ id: v.id, t: v.title.slice(0, 120), by: v.authors.join('+'), F: side(v, 'F'), A: side(v, 'A'), C: side(v, 'C') })) }));
  fs.writeFileSync(path.join(OUT, 'temas', `${c.id}.json`), JSON.stringify(T));
  // the facts page: matrix, stats, camps, the most even splits
  const L = [`# ${c.icon} ${c.label} · os nove partidos lado a lado`, '', `_Camada 1, factos, sem IA · INTERNO · ${T.nVotes} votações neste tema, ${T.nSplit} com partidos divididos_`, '',
    '## Quem vota com quem (% de votações divididas com a mesma posição)', '', `| | ${UNITS.join(' | ')} |`, `|---|${UNITS.map(() => '---:').join('|')}|`,
    ...UNITS.map(u => `| **${u}** | ${UNITS.map(w => u === w ? '·' : (M[u][w] ?? '–')).join(' | ')} |`), '',
    '## Os campos (agrupados por voto, do par mais próximo ao último a juntar-se)', '', ...T.camps.map(s => `- ${s.join[0]} ⟷ ${s.join[1]} · ${s.at}%`), '',
    '## Números por partido', '', '| | a favor | abst. | contra | n | propostas do Governo: a favor | iniciativas (aprov.) | orçamento (aprov.) | programa |', '|---|---:|---:|---:|---:|---:|---|---|---:|',
    ...UNITS.map(u => { const p = T.parties[u], s = p.votes, g = p.onGovernmentBills; return `| **${u}** | ${pct(s.F, s.n)}% | ${pct(s.A, s.n)}% | ${pct(s.C, s.n)}% | ${s.n} | ${g.n ? pct(g.F, g.n) + '%' : '–'} | ${p.proposed.n} (${p.proposed.approved}) | ${p.budget.proposed} (${p.budget.approved}) | ${p.programmeN} |`; }), '',
    '## As votações que mais dividem a sala', '', ...dividers.slice(0, 15).map(d => `- [v:${d.id}] «${d.t.slice(0, 110)}» (${d.by || '?'}, ${d.r}) · **a favor** ${d.F.join(', ')} · **contra** ${d.C.join(', ')}${d.A.length ? ` · abst. ${d.A.join(', ')}` : ''}`), ''];
  if (T.byCommittee) L.push('## Por comissão', '', ...T.byCommittee.map(b => `- **${b.committee}**: ${b.nSplit} votações divididas`), '');
  fs.mkdirSync(path.join(DOCS, 'temas'), { recursive: true });
  fs.writeFileSync(path.join(DOCS, 'temas', `${c.id}.md`), L.join('\n'));
}
// ---------- base for the metrics (tools/metricas.mjs): the same units, exclusions and tags, compact ----------
const seatsOf = Object.fromEntries(read('parties.json').parties.filter(p => p.inParliament).map(p => [p.code, p.seats?.value ?? 0]));
fs.writeFileSync(path.join(OUT, 'base.json'), JSON.stringify({
  generatedAt: facts.generatedAt, units: UNITS, government: GOV, cards: CARDS.map(c => ({ id: c.id, icon: c.icon, label: c.label })),
  seats: Object.fromEntries(cand.filter(c => c.groups?.length).map(c => [c.code, c.groups.reduce((s, g) => s + (seatsOf[g] ?? 0), 0)])),
  progOf, excluded: EXCLUDED,
  votes: VV.map(v => ({ id: v.id, kind: v.kind, t: v.title, tags: v.tags, by: v.authors, r: v.result, pos: v.pos, split: v.split })),
  initiatives: INI.map(i => ({ id: i.id, type: i.type, tags: i.tags, units: i.units, outcome: i.outcome, stage: i.stage })),
  budget: BUD.map(b => ({ year: b.year, tags: b.tags, units: b.units, approved: b.approved })),
  programme: PROG.map(e => ({ p: e.p, cards: e.cards, t: e.t })),
  dissent: Object.fromEntries(UNITS.map(u => [u, facts.parties[u].overall.dissentVotes.length])) }));
console.log(`excluded ${EXCLUDED.length} vote(s): ${EXCLUDED.map(e => e.id).join(', ')}`);

console.log(`.work/: facts.json + ${UNITS.length} dossiers · ${VV.length} votes · ${INI.length} initiatives · ${BUD.length} budget amendments · ${PROG.length} programme proposals`);
