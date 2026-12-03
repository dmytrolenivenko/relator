import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «Às claras» (web/src/app/features/vota-tu/claras-rules.ts, docs/ToDo/plano-diz-propoe-vota.md): the points (at most 2), what may be dealt
 * face-down, and the Votam deal. Then the real data, as the game builds it (vota-tu-claras.ts `material`): on every life card every
 * candidacy with a programme has a sentence that names no party and is on the card, a proposal that does not name its author when it has one,
 * and the parties split on enough proposals to fill the Votam round.
 */
const C = await importTs('src/app/features/vota-tu/claras-rules.ts');
const V = await importTs('src/app/features/vota-tu/vida.ts');
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const PP = await importTs('src/app/features/vota-tu/percurso-pontos.ts');
const PUB = path.resolve(import.meta.dirname, '../../web/public');
const read = f => JSON.parse(fs.readFileSync(path.join(PUB, f), 'utf8'));

const law = (o = {}) => ({ id: '1', num: 'Projeto de Lei 1/XVII', title: 'Altera o regime do arrendamento urbano', date: '2026-01-01', res: 'Aprovado', auth: 'PS', solo: 'PS', theme: 't', note: null, phase: null, pos: {}, link: '', iniId: '1', stage: '', end: null, ...o });
const act = (o = {}, l = {}) => ({ law: law(l), kind: 'lei', fate: 'curso', by: [], pos: {}, ...o });

test('points: a sentence ±1, a proposal ±2, a vote ±1 and its proposer ±2; never more than 2', () => {
  const f = ['A', 'B', 'C', 'D'];
  assert.deepEqual(C.dizMoves('A', true, f), { A: 1, B: null, C: null, D: null });
  assert.deepEqual(C.dizMoves('A', false, f), { A: -1, B: null, C: null, D: null });
  assert.deepEqual(C.propMoves('B', true, f), { A: null, B: 2, C: null, D: null });
  assert.deepEqual(C.propMoves('B', false, f), { A: null, B: -2, C: null, D: null });
  const a = act({ by: ['A'], pos: { A: 'F', B: 'C', C: 'A', D: null } });
  assert.deepEqual(C.voteMoves(a, true, f), { A: 2, B: -1, C: 0, D: null });
  assert.deepEqual(C.voteMoves(a, false, f), { A: -2, B: 1, C: 0, D: null });
  assert.ok(Math.max(C.W_DIZ, C.W_PROP, C.W_VOTE) <= 2);
});

test('kind and fate: a resolution is «rec» and passes as «aprovada»; a law is «lei» only when published', () => {
  assert.equal(C.kindOf(law({ num: 'Projeto de Resolução 5/XVII' })), 'rec');
  assert.equal(C.fateOf(law({ num: 'Projeto de Resolução 5/XVII', res: 'Aprovado' })), 'aprovada');
  assert.equal(C.fateOf(law({ num: 'Projeto de Resolução 5/XVII', res: 'Rejeitado' })), 'rejeitada');
  assert.equal(C.fateOf(law({ end: 'publicada' })), 'lei');
  assert.equal(C.fateOf(law({ res: 'Rejeitado' })), 'rejeitada');
  assert.equal(C.fateOf(law({ res: 'Aprovado', end: null })), 'curso');
});

test('the dealt proposal: a law that passed, never one that names the Government as its author', () => {
  const gov = act({ fate: 'lei' }, { id: 'g', title: 'Autoriza o Governo a rever o licenciamento urbanístico' });
  const passed = act({ fate: 'lei' }, { id: 'p', title: 'Pune a ocupação ilegal de imóveis' });
  const newest = act({ fate: 'rejeitada' }, { id: 'n', title: 'Limita as rendas' });
  assert.equal(C.dealtAct([gov, newest, passed]).law.id, 'p');
  assert.equal(C.dealtAct([gov, newest]).law.id, 'n');
  assert.equal(C.dealtAct([gov]), null, 'only a self-naming one: nothing is dealt face-down');
  const rec = act({ kind: 'rec', fate: 'aprovada' }, { id: 'r', title: 'Recomenda ao Governo um programa de habitação' });
  assert.equal(C.dealtAct([rec]).law.id, 'r', '«Recomenda ao Governo» names who is asked, not who asks');
  assert.equal(C.dealtAct([rec, newest]).law.id, 'n', 'a law before a recomendação');
});

test('the dealt sentence: names no party and is on the card; otherwise none', () => {
  const es = [
    { i: '1', p: 'IL', q: 'A Iniciativa Liberal propõe um teto às rendas', g: 3, a: ['habitacao.rendas'] },
    { i: '2', p: 'IL', q: 'Reforçar a vigilância das redes contra forças estrangeiras', g: 4, a: ['habitacao.rendas'] },
    { i: '3', p: 'IL', q: 'Baixar as rendas com mais casas no mercado', g: 9, a: ['habitacao.rendas'] }
  ];
  const qs = C.quotesOf(es, 'IL', ['habitacao.rendas'], q => /rendas/.test(q), ['Iniciativa Liberal', 'IL']);
  assert.equal(C.dealtQuote(qs).id, '3');
  assert.equal(C.dealtQuote(C.quotesOf(es.slice(0, 1), 'IL', ['habitacao.rendas'], () => true, ['Iniciativa Liberal'])), null);
  // «livre» is a word, «Livre» a party: case-sensitive, whole words.
  const l = C.quotesOf([{ i: '9', p: 'L', q: 'Garantir o acesso livre às praias', g: 1, a: ['x'] }], 'L', ['x'], () => true, ['Livre', 'LIVRE']);
  assert.equal(l[0].blind, true);
});

test('Votam: only proposals where the field splits, laws first, one per vote pattern first, dealt ones left out', () => {
  const f = ['A', 'B'];
  const same = act({}, { id: 's' }); same.pos = { A: 'F', B: 'F' };
  const r1 = act({ kind: 'rec' }, { id: 'r1', date: '2026-05-01' }); r1.pos = { A: 'F', B: 'C' };
  const l1 = act({}, { id: 'l1', date: '2026-01-01' }); l1.pos = { A: 'F', B: 'C' };
  const l2 = act({}, { id: 'l2', date: '2026-02-01' }); l2.pos = { A: 'C', B: 'F' };
  const l3 = act({}, { id: 'l3', date: '2026-03-01' }); l3.pos = { A: 'F', B: 'C' };
  const out = C.splitActs([same, r1, l1, l2, l3], f, new Set(['l3']), 3).map(a => a.law.id);
  assert.deepEqual(out, ['l2', 'l1', 'r1']);
});

test('gap lines are counts only', () => {
  const f = C.factsOf('X', 31, [act({ kind: 'rec', by: ['X'] })]);
  assert.equal(C.gapLine(f, 'Imigração'), 'Escreve 31 frases sobre Imigração. Nenhuma lei: só 1 recomendação ao Governo.');
  assert.equal(C.gapLine(C.factsOf('X', 6, []), 'Imigração'), 'Escreve 6 frases sobre Imigração. Não propôs nenhuma lei nem recomendação.');
  assert.equal(C.readerGap(1, 1, 3), 'Concordaste com o que escreve; votou ao contrário de ti em 3 de 4.');
  assert.equal(C.readerGap(1, 1, 0), '', 'one vote is not enough to say anything');
});

/* ---------- Real data, as the game builds it ---------- */
const def = read('programas/defendem.json');
const cf = read('data/candidaturas.json');
const data = D.buildVotaTuData(read('data/votes.json'), read('data/parties.json'), () => null, undefined, undefined, undefined, undefined, cf.candidaturas);
const UNITS = data.units, cands = cf.candidaturas;
const unitOf = c => UNITS.find(u => u === c || (data.unitGroups[u] ?? [u]).includes(c)) ?? c;
const GOV = cands.find(c => c.government)?.code ?? null;
const progOf = u => { const p = cands.find(c => c.code === u)?.programme ?? null; return p && def.parties.some(x => x.code === p) ? p : null; };
// The same names the game passes (vota-tu-claras.ts allNames): all from the data files.
const NAMES = C.partyNames([...def.parties.flatMap(p => [p.name, p.short, p.code]), ...cands.flatMap(c => [c.code, c.ballotName, c.ballotCode, ...c.groups]), ...data.parties, ...data.parties.map(p => data.names[p])]);

test('party names come from the data: pieces, acronyms, a one-word ballot name in title case; never one letter or a lone word', () => {
  const n = C.partyNames(['AD — COLIGAÇÃO PSD/CDS', 'CHEGA', 'CDU — Coligação Democrática Unitária', 'L']);
  for (const x of ['PSD', 'CDS', 'AD', 'Chega', 'CHEGA', 'CDU', 'Coligação Democrática Unitária']) assert.ok(n.includes(x), x);
  assert.ok(!n.includes('L'), 'one letter is not a name');
  assert.ok(!n.includes('Coligação'), 'a piece word on its own is not a name');
});
const ANY_PARTY = /(Iniciativa Liberal|Partido Socialista|\bLivre\b|\bLIVRE\b|\bChega\b|\bCHEGA\b|Bloco de Esquerda|\bPAN\b|\bPCP\b|\bCDU\b|\bPSD\b|\bCDS\b|Aliança Democrática)/;
function material(card) {
  const acts = [], seen = new Set();
  for (const l of [...data.all, ...data.resolutions]) {
    if (seen.has(l.id) || !V.isAbout(card, l.title)) continue;
    seen.add(l.id);
    const pos = {}; for (const u of UNITS) { const v = l.pos[u]; pos[u] = typeof v === 'string' && v.includes('|') ? (new Set(v.split('|')).size === 1 ? v[0] : null) : v ?? null; }
    acts.push({ law: l, kind: C.kindOf(l), fate: C.fateOf(l), by: PP.authorUnits(l, unitOf, GOV), pos });
  }
  const quotes = {};
  for (const u of UNITS) {
    const code = progOf(u);
    quotes[u] = code ? C.quotesOf(def.entries, code, card.topics, q => V.isAbout(card, q), NAMES) : [];
  }
  return { acts, quotes };
}
const playing = UNITS.filter(u => progOf(u));

test('real data: every card deals, for every candidacy with a programme, a sentence that names no party and is on the card', () => {
  assert.ok(playing.length >= 8, 'eight candidacies with a programme');
  for (const card of V.VIDA) {
    const m = material(card);
    for (const u of playing) {
      // Both laps: a sentence each time, and the two are different.
      const qs = C.dealtQuotes(m.quotes[u]);
      assert.equal(qs.length, C.LAPS, `${card.id}/${u}: ${qs.length} sentences to deal (${m.quotes[u].length} in all)`);
      assert.equal(new Set(qs.map(q => q.id)).size, qs.length, `${card.id}/${u}: the same sentence twice`);
      for (const q of qs) assert.ok(!ANY_PARTY.test(q.q), `${card.id}/${u}: dealt sentence names a party: ${q.q.slice(0, 80)}`);
      assert.ok(qs[0].on, `${card.id}/${u}: first dealt sentence off the card: ${qs[0].q.slice(0, 80)}`);
    }
  }
});

test('real data: two laps of proposals, none twice, none naming its author; ten split votes on every card', () => {
  for (const card of V.VIDA) {
    const m = material(card), used = new Set(), got = Object.fromEntries(playing.map(u => [u, []]));
    // As the game deals (vota-tu-claras.ts deal): lap by lap, one per party, a joint bill to one party only.
    for (let lap = 0; lap < C.LAPS; lap++) for (const u of playing) { const a = C.dealtActs(m.acts.filter(x => x.by.includes(u)), 1, used)[0]; if (a) { got[u].push(a); used.add(a.law.id); } }
    const dealt = Object.values(got).flat();
    for (const a of dealt) assert.ok(!C.namesAuthor(a.law.title), `${card.id}: ${a.law.title.slice(0, 80)}`);
    assert.equal(new Set(dealt.map(a => a.law.id)).size, dealt.length, `${card.id}: a proposal dealt twice`);
    assert.ok(playing.filter(u => got[u].length >= 1).length >= 7, `${card.id}: too few parties with a proposal`);
    assert.ok(playing.filter(u => got[u].length >= 2).length >= 6, `${card.id}: too few parties with a second proposal`);
    const votes = C.splitActs(m.acts, playing, used, C.N_VOTES * C.LAPS);
    assert.equal(votes.length, C.N_VOTES * C.LAPS, `${card.id}: ${votes.length} split proposals`);
    assert.ok(votes.slice(0, C.N_VOTES).filter(a => a.kind === 'lei').length >= 3, `${card.id}: the first Votam is mostly laws`);
  }
});

test('dealtActs: laws that passed first, then laws, then recomendações; skips what is already dealt', () => {
  const passed = act({ fate: 'lei' }, { id: 'p' }), law = act({ fate: 'rejeitada' }, { id: 'l' }), rec = act({ kind: 'rec', fate: 'aprovada' }, { id: 'r' });
  assert.deepEqual(C.dealtActs([rec, law, passed], 3).map(a => a.law.id), ['p', 'l', 'r']);
  assert.deepEqual(C.dealtActs([rec, law, passed], 2, new Set(['p'])).map(a => a.law.id), ['l', 'r']);
});

test('Palavra dada: the bet of each round, what really happened, the sentence the card shows, the count', () => {
  assert.equal(C.betOf('diz', 0), 'aprovou');
  assert.equal(C.betOf('diz', 1), 'virou');
  assert.equal(C.betOf('prop', 0), 'passou');
  assert.equal(C.betOf('prop', 1), 'passou');
  const lei = act({ by: ['A'], fate: 'lei' }, { id: 'a' }), curso = act({ by: ['A'], fate: 'curso' }, { id: 'b' }), rec = act({ by: ['B'], kind: 'rec', fate: 'aprovada' }, { id: 'c' });
  const fA = C.factsOf('A', 3, [lei, curso, rec]), fB = C.factsOf('B', 5, [lei, curso, rec]), fC = C.factsOf('C', 2, [lei, curso, rec]);
  assert.equal(C.betTruth('aprovou', fA), true);
  assert.equal(C.betTruth('aprovou', fB), false); // a recomendação is not a law
  assert.equal(C.betTruth('aprovou', C.factsOf('A', 3, [act({ by: ['A'], fate: 'rejeitada' })])), false); // proposed, all rejected
  assert.equal(C.betTruth('virou', fA), true);
  assert.equal(C.betTruth('virou', C.factsOf('A', 3, [curso])), false);
  assert.equal(C.betTruth('passou', fA, curso), true); // approved in the first vote, on its way
  assert.equal(C.betTruth('passou', fA, act({ fate: 'rejeitada' })), false);
  assert.equal(C.betFact('aprovou', fA, 'Casa'), 'Propôs 2 leis sobre Casa; 2 aprovadas.');
  assert.equal(C.betFact('aprovou', C.factsOf('A', 3, [act({ by: ['A'], fate: 'rejeitada' })]), 'Casa'), 'Propôs 1 lei sobre Casa; nenhuma foi aprovada.');
  assert.equal(C.betFact('aprovou', fB, 'Casa'), 'Só palavras: nenhuma lei sobre Casa, só 1 recomendação ao Governo.');
  assert.equal(C.betFact('aprovou', fC, 'Casa'), 'Só palavras: nenhuma lei sobre Casa.');
  assert.equal(C.betFact('virou', fA, 'Casa'), '1 lei sua virou lei.');
  assert.equal(C.betFact('virou', C.factsOf('A', 3, [curso]), 'Casa'), 'Propôs 1 lei; nenhuma virou lei.');
  assert.deepEqual(C.betTally([{ bet: true, truth: true }, { bet: true, truth: false }, { bet: false, truth: false }]), { right: 2, of: 3 });
});

test('Passaram das palavras à lei?: the furthest step, the order, the lines and the sentence are counts', () => {
  const lei = act({ by: ['A'], fate: 'lei' }), curso = act({ by: ['B'], fate: 'curso' }), rec = act({ kind: 'rec', by: ['C'], fate: 'aprovada' });
  const acts = [lei, curso, rec];
  const S = u => C.stepsOf(u, C.factsOf(u, { A: 6, B: 3, C: 2, D: 0 }[u], acts));
  assert.deepEqual(['A', 'B', 'C', 'D'].map(u => S(u).reach), ['lei', 'propos', 'escreveu', 'nada']);
  assert.equal(S('C').reach, 'escreveu', 'a recomendação ao Governo is not a law, and never «virou lei»');
  assert.deepEqual(C.orderBySteps(['D', 'C', 'B', 'A'].map(S)).map(x => x.unit), ['A', 'B', 'C', 'D']);
  assert.deepEqual(C.orderBySteps(['B', 'A'].map(u => C.stepsOf(u, C.factsOf(u, 2, [])))).map(x => x.unit), ['B', 'A'], 'a tie keeps the given order');
  assert.equal(C.stepsLine(S('A')), 'escreveu 6 frases · propôs 1 lei · 1 virou lei');
  assert.equal(C.stepsLine(S('B')), 'escreveu 3 frases · propôs 1 lei · nenhuma virou lei');
  assert.equal(C.stepsLine(S('C')), 'escreveu 2 frases · não propôs nenhuma lei');
  assert.equal(C.stepsLine(S('D')), 'não escreveu nada · não propôs nenhuma lei');
  const two = [...Array(2)].map((_, i) => act({ by: ['P' + i], fate: 'lei' }, { id: 'x' + i }));
  assert.equal(C.stepsLine(C.stepsOf('P0', C.factsOf('P0', 6, two))), 'escreveu 6 frases · propôs 1 lei · 1 virou lei');
  assert.equal(C.stepsSentence('Habitação', ['A', 'B', 'C', 'D'].map(S)), 'Em Habitação, 1 de 4 partidos passou das palavras à lei. 1 escreveu e não propôs nenhuma.');
  const none = ['B', 'C', 'D'].map(S);
  assert.equal(C.stepsSentence('Habitação', none), 'Em Habitação, nenhum dos 3 partidos passou das palavras à lei. 1 escreveu e não propôs nenhuma.');
  const many = [{ unit: 'U1', n: 4, leis: 3, lei: 2, reach: 'lei' }, { unit: 'U2', n: 4, leis: 2, lei: 1, reach: 'lei' }, { unit: 'U3', n: 4, leis: 0, lei: 0, reach: 'escreveu' }];
  assert.equal(C.stepsSentence('Saúde', many), 'Em Saúde, 2 de 3 partidos passaram das palavras à lei. 1 escreveu e não propôs nenhuma.');
  assert.ok(![C.stepsSentence('X', many), C.stepsLine(S('A'))].some(t => t.includes('%')));
});
