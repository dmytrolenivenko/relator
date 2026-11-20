import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';
import { readFileSync } from 'node:fs';

const S = await importTs('src/app/features/vota-tu/ideias/ideias-scoring.ts');
const K = await importTs('src/app/features/vota-tu/candidaturas.ts');
const { tally, rankOf, finalistsOf, standings, closest, closeSentence, guessHit, shareText, joinNames, buildActs, readable, unusableTitle, isBudget, rng, saidAndDid, MAX_IMPORTANT, FINALISTS } = S;
const fx = JSON.parse(readFileSync(new URL('../../web/public/demo/ideias-demo.json', import.meta.url), 'utf8'));
const cf = JSON.parse(readFileSync(new URL('../../web/public/data/candidaturas.json', import.meta.url), 'utf8')).candidaturas;
const P = fx.parties.map(p => p.code);
const sc = (s, m) => ({ s, m, pct: m ? Math.round((100 * s) / m) : null });

test('tally: yes = 1, doubled = 2 in points and in answered, «nenhuma» counts nothing, pct null without answers', () => {
  const t = tally(['A', 'B', 'C'], [
    { party: 'A', yes: true }, { party: 'A', yes: false }, { party: 'A', yes: true, double: true }, { party: 'A', yes: null },
    { party: 'B', yes: null }]);
  assert.deepEqual(t.A, { s: 3, m: 4, pct: 75 });
  assert.equal(t.B.pct, null); assert.equal(t.C.pct, null);
});

test('the game is capped at 3 «importa-me muito» and 4 finalists', () => { assert.equal(MAX_IMPORTANT, 3); assert.equal(FINALISTS, 4); });

test('finalistsOf: the four that rank highest, a seeded coin for ties and for the unmeasured, never the name', () => {
  const ps = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const w = { A: sc(2, 2), B: sc(1, 2), C: sc(0, 2), D: sc(2, 2), E: sc(1, 2), F: sc(0, 2), G: sc(1, 2), H: sc(0, 0) };
  const f = finalistsOf(ps, w, 7);
  assert.equal(f.length, 4); assert.deepEqual(f.slice(0, 2).sort(), ['A', 'D']);
  assert.ok(!f.includes('H') && !f.includes('C') && !f.includes('F'), f.join());
  assert.deepEqual(finalistsOf(ps, w, 7), f);
  // Three in a tie for the last two places: every one of them gets a turn over many games.
  const seen = new Set(); for (let s = 0; s < 200; s++) finalistsOf(ps, w, s).slice(2).forEach(c => seen.add(c));
  assert.deepEqual([...seen].sort(), ['B', 'E', 'G']);
  assert.equal(finalistsOf(['A', 'B', 'C'], { A: sc(1, 2), B: sc(0, 2), C: sc(0, 0) }, 1).length, 3);
});

test('standings: furthest first, closest last; 1 of 1 does not beat 5 of 6; fully equal ones are a tie, settled by the mask order', () => {
  const diz = { A: sc(1, 1), B: sc(5, 6), C: sc(0, 2), D: sc(0, 0) }, none = { A: sc(0, 0), B: sc(0, 0), C: sc(0, 0), D: sc(0, 0) };
  const st = standings(['A', 'B', 'C', 'D'], diz, none, ['A', 'B', 'C', 'D']);
  assert.deepEqual(st.map(x => x.code), ['D', 'C', 'A', 'B']);
  assert.ok(rankOf(sc(1, 1)) < rankOf(sc(5, 6)));
  // Same sum, different split: the one with the better quotes is nearer.
  const a = standings(['X', 'Y'], { X: sc(2, 2), Y: sc(1, 2) }, { X: sc(0, 3), Y: sc(1, 3) }, ['X', 'Y']);
  assert.equal(a.length, 2);
  const eq = standings(['X', 'Y'], { X: sc(1, 2), Y: sc(1, 2) }, { X: sc(1, 3), Y: sc(1, 3) }, ['Y', 'X']);
  assert.deepEqual(closest(eq).sort(), ['X', 'Y']);
  assert.deepEqual(eq.map(x => x.code), ['X', 'Y']);
});

test('closest: nothing measured gives nobody', () => {
  const st = standings(['A', 'B'], { A: sc(0, 0), B: sc(0, 0) }, { A: sc(0, 0), B: sc(0, 0) }, ['A', 'B']);
  assert.deepEqual(closest(st), []);
  assert.deepEqual(closest(standings(['A', 'B', 'C'], { A: sc(2, 2), B: sc(1, 2), C: sc(0, 2) }, {}, ['A', 'B', 'C'])), ['A']);
});

test('closeSentence: the plan sentences, with counts only', () => {
  assert.equal(closeSentence(sc(3, 4), sc(1, 3)), 'O que escreveu ficou perto de ti (3 de 4); o que propôs, menos (1 de 3).');
  assert.match(closeSentence(sc(3, 4), sc(2, 3)), /^Diz e faz: perto de ti nas duas \(3 de 4 nas frases, 2 de 3 nas propostas\)\.$/);
  assert.match(closeSentence(sc(1, 4), sc(3, 3)), /O que propôs ficou mais perto de ti \(3 de 3\) do que o que escreveu \(1 de 4\)/);
  assert.match(closeSentence(sc(1, 4), sc(1, 3)), /mais perto, mas pouco/);
  assert.match(closeSentence(sc(2, 2), sc(0, 0)), /Sem propostas respondidas: só contam as frases/);
  assert.match(closeSentence(sc(0, 0), sc(2, 3)), /Sem frases aplaudidas/);
  assert.match(closeSentence(sc(0, 0), sc(0, 0)), /Faltaram respostas/);
  assert.doesNotMatch(closeSentence(sc(3, 4), sc(1, 3)), /%/);
});

test('guessHit and shareText: the bet is right when it is among the closest; the share never carries an answer', () => {
  assert.equal(guessHit('A', ['A', 'B']), true); assert.equal(guessHit('C', ['A']), false); assert.equal(guessHit(null, ['A']), null); assert.equal(guessHit('A', []), null);
  assert.match(shareText('X.', true, 'u'), /^Diz e faz: X\. Apostei.*acertei\. E tu\? u$/); assert.match(shareText('X.', false, 'u'), /enganei-me/); assert.doesNotMatch(shareText('X.', null, 'u'), /Apostei/);
});

test('joinNames and rng are seeded and plain', () => {
  assert.equal(joinNames(['A', 'B', 'C']), 'A, B e C'); assert.equal(joinNames(['A']), 'A'); assert.equal(joinNames([]), '');
  const a = rng(5), b = rng(5); assert.equal(a(), b()); assert.notEqual(rng(5)(), rng(6)());
});

const raw = (id, authors, title, committee = 'Comissão de Saúde', date = '2026-01-01', outcome = 'curso') => ({ id, type: authors.includes('Governo') ? 'Proposta de Lei' : 'Projeto de Lei', num: id + '/XVII', date, outcome, authors, committee, title, url: null });
const ownerOf = a => K.candOfAuthors(cf, a);
const themeOf = c => (c === 'Comissão de Saúde' ? 'saude' : null);
const leadOf = r => ({ text: 'Cria ' + r.id, ai: true });

test('buildActs: the candidacy and the theme by the rules; the Government counts for AD; no Budget, no «Governo» in the title, nothing with no short text', () => {
  const acts = buildActs([
    raw('1', ['PAN'], 'Cria o registo nacional'), raw('2', ['Governo'], 'Reforça o Serviço Nacional de Saúde'), raw('3', ['PSD'], 'Cria um plano'), raw('4', ['CDS-PP'], 'Cria outro plano'),
    raw('5', ['PS'], 'Cria um plano', 'Comissão de Transparência'), raw('6', ['PS', 'L'], 'Cria uma linha de apoio'),
    raw('7', ['Governo'], 'Orçamento do Estado para 2027'), raw('8', ['Governo'], 'Autoriza o Governo a alterar o Código'), raw('9', ['Governo'], 'Aprova a Lei das Grandes Opções para 2026-2029'),
    raw('10', ['JPP'], 'Cria um plano'), raw('11', ['PSD', 'CDS-PP'], 'Cria um plano comum')
  ], ownerOf, themeOf, r => (r.id === '10' ? null : leadOf(r)));
  assert.deepEqual(acts.map(a => [a.id, a.party, a.kind, a.by]), [['1', 'PAN', 'own', 'PAN'], ['2', 'AD', 'gov', 'Governo'], ['3', 'AD', 'own', 'PSD'], ['4', 'AD', 'own', 'CDS-PP'], ['11', 'AD', 'own', 'PSD e CDS-PP']]);
  assert.ok(isBudget('Orçamento do Estado para 2027') && isBudget('Aprova a Lei das Grandes Opções para 2026-2029') && !isBudget('Cria um plano'));
});

test('buildActs on the real file: no budget, no title with «Governo» from the Government, no bill signed across candidacies, every bill with a short text', () => {
  const acts = JSON.parse(readFileSync(new URL('../../web/public/data/ideias-atos.json', import.meta.url), 'utf8')).acts;
  const out = buildActs(acts, ownerOf, c => (c ? 'saude' : null), r => ({ text: r.title, ai: false }));
  assert.ok(out.length > 300);
  for (const a of out) { assert.ok(!isBudget(a.title), a.id); assert.ok(a.lead); assert.ok(cf.some(c => c.code === a.party), a.id); }
  for (const a of out.filter(x => x.kind === 'gov')) { assert.equal(a.party, 'AD'); assert.ok(!/\bGoverno\b/.test(a.title), a.id); }
  assert.ok(out.some(a => a.kind === 'gov') && out.some(a => a.party === 'AD' && a.kind === 'own'));
});

test('readable and unusableTitle: short, no law cited by number; a bare «Altera o …» or a slogan is no title', () => {
  assert.ok(unusableTitle('Altera o Código do Trabalho')); assert.ok(unusableTitle('Pela revogação - A Ação Social é do Estado'));
  assert.ok(!unusableTitle('Altera o Código do Trabalho para garantir o direito à desconexão fora do horário'));
  assert.ok(!readable('Altera o Decreto-Lei n.º 265/2007')); assert.ok(readable('Revogação do congelamento de rendas'));
  assert.ok(!readable(Array(26).fill('palavra').join(' '))); assert.ok(readable(Array(25).fill('palavra').join(' ')));
});

test('saidAndDid: a quote you applauded beside bills of the same theme; a «muito» quote first; the bills of the round first; null when no theme matches', () => {
  const q = (id, theme) => ({ id, party: 'PS', theme, text: 't', page: 1 });
  const act = (id, theme, date) => ({ id, party: 'PS', theme, date, title: '', num: '', outcome: 'curso', by: 'PS', kind: 'own', lead: id, ai: false });
  const acts = [act('a1', 'saude', '2026-01-01'), act('a2', 'saude', '2026-03-01'), act('a3', 'saude', '2026-02-01'), act('b1', 'trabalho', '2026-01-01')];
  const r = saidAndDid('PS', [{ p: q('q1', 'cultura'), double: false }, { p: q('q2', 'saude'), double: false }, { p: q('q3', 'trabalho'), double: true }], acts, new Set(['a1']));
  assert.equal(r.quote.id, 'q3'); assert.deepEqual(r.acts.map(a => a.id), ['b1']);
  const r2 = saidAndDid('PS', [{ p: q('q2', 'saude'), double: false }], acts, new Set(['a1']));
  assert.deepEqual(r2.acts.map(a => a.id), ['a1', 'a2']);
  assert.equal(saidAndDid('PS', [{ p: q('q1', 'cultura'), double: false }], acts, new Set()), null);
  assert.equal(saidAndDid('AD', [{ p: q('q1', 'saude'), double: false }], acts, new Set()), null);
});

test('the demo fixture says it is invented and every party has pledges in every theme', () => {
  assert.equal(fx.demo, true); assert.match(fx.note, /INVENTADOS/);
  for (const p of P) for (const t of fx.themes) assert.ok(fx.pledges.some(x => x.party === p && x.theme === t.key), `${p} ${t.key}`);
  assert.ok(P.length === 10 && fx.pledges.every(x => x.page > 0 && x.text.length > 20));
});
