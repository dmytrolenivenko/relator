import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './lib/ts.mjs';

const mod = await importTs('src/app/features/defendem/defendem.ts');
const { seatOrder, drawOrder, measuresOf, search, expand, topicsIn, topicRows, parseChosen, OTHER } = mod;

const e = (i, p, t, q, g, a = [], s) => ({ i, p, t: [t], q, g, a, ...(s ? { s } : {}) });
const all = [
  e('A1', 'A', 'hab', 'Congelar as rendas durante três anos', 3, ['hab.rendas']),
  e('A2', 'A', 'hab', 'Criar habitação pública acessível', 9, ['hab.publica']),
  e('A3', 'A', 'hab', 'Manter o apoio ao arrendamento jovem', 12, ['hab.rendas'], 'mantem'),
  e('B1', 'B', 'hab', 'Teto às rendas nas zonas de pressão', 5, ['hab.rendas']),
  e('B2', 'B', 'hab', 'Reduzir o IMT', 7, ['hab.compra']),
  e('B3', 'B', 'hab', 'Rever o regime geral', 8, []),
  e('C1', 'C', 'hab', 'Habitação pública a custos controlados', 4, ['hab.publica']),
  e('C2', 'C', 'saude', 'Mais médicos de família', 2, ['saude.medicos'])
];
const topics = [{ id: 'hab.rendas', label: 'Rendas' }, { id: 'hab.publica', label: 'Pública' }, { id: 'hab.compra', label: 'Comprar' }, { id: 'hab.al', label: 'AL' }];

test('«Principais / Todas»: the curated sentences by default, every one with «Todas»; «+N» counts what «Todas» adds for the chosen parties', () => {
  const xs = [{ i: 'a', c: 2 }, { i: 'b' }, { i: 'c', c: 3 }];
  assert.deepEqual(mod.shownEntries(xs, false).map(x => x.i), ['a', 'c']);
  assert.deepEqual(mod.shownEntries(xs, true).map(x => x.i), ['a', 'b', 'c']);
  assert.equal(mod.moreIn({ counts: { A: 7, B: 3, C: 1 } }, { counts: { A: 4, B: 3 } }, ['A', 'B']), 3, 'C is not chosen');
  assert.equal(mod.moreIn(undefined, undefined, ['A']), 0);
});

test('seatOrder: biggest first, AD = PSD + CDS-PP, no seats last, a tie keeps the file order', () => {
  const ps = ['AD', 'PS', 'CH', 'IL', 'BE', 'PAN', 'ADN'].map(code => ({ code }));
  const got = seatOrder(ps, { PSD: 89, 'CDS-PP': 2, CH: 60, PS: 58, IL: 9, BE: 1, PAN: 1 }).map(p => p.code);
  assert.deepEqual(got, ['AD', 'CH', 'PS', 'IL', 'BE', 'PAN', 'ADN']);
  assert.deepEqual(seatOrder(ps, {}).map(p => p.code), ps.map(p => p.code));
});

test('drawOrder: a permutation, repeatable by seed, different across seeds', () => {
  const xs = ['A', 'B', 'C', 'D', 'E', 'F'];
  assert.deepEqual([...drawOrder(xs, 3)].sort(), xs); assert.deepEqual(drawOrder(xs, 3), drawOrder(xs, 3));
  assert.notDeepEqual(drawOrder(xs, 3), drawOrder(xs, 4)); assert.deepEqual(xs, ['A', 'B', 'C', 'D', 'E', 'F']);
});

test('measuresOf: only that party and theme, by page', () => {
  const ms = measuresOf(all, 'A', 'hab');
  assert.deepEqual(ms.map(m => m.i), ['A1', 'A2', 'A3']);
  assert.deepEqual(measuresOf(all, 'C', 'hab').map(m => m.i), ['C1']);
});

test('topicRows: counts by party in the topics\' own order, then the proposals that fit no topic', () => {
  const rows = topicRows(all, 'hab', topics, ['A', 'B', 'C']);
  assert.deepEqual(rows.map(r => r.id), ['hab.rendas', 'hab.publica', 'hab.compra', 'hab.al', `hab.${OTHER}`]);
  assert.deepEqual(rows[0].counts, { A: 2, B: 1, C: 0 }); assert.deepEqual(rows[0].holders, ['A', 'B']);
  assert.deepEqual(rows[0].quotes.A.map(m => m.i), ['A1', 'A3']);
  assert.deepEqual(rows[3].holders, []);
  assert.deepEqual(rows[4].quotes.B.map(m => m.i), ['B3']);
  assert.deepEqual(topicsIn(all[0], 'hab'), ['hab.rendas']); assert.deepEqual(topicsIn(all[0], 'saude'), []);
});

test('topicRows leaves out the parties that were not chosen', () => {
  const rows = topicRows(all, 'hab', topics, ['A', 'C']);
  assert.ok(rows.every(r => !('B' in r.counts)));
  assert.deepEqual(rows[4].holders, []);
});

test('parseChosen: keeps valid codes once, in written order; fewer than two = the fallback', () => {
  const valid = ['AD', 'PS', 'CH', 'L'];
  assert.deepEqual(parseChosen('PS,AD,PS,XX', valid, valid), ['PS', 'AD']);
  assert.deepEqual(parseChosen('PS', valid, valid), valid); assert.deepEqual(parseChosen(null, valid, valid), valid); assert.deepEqual(parseChosen('XX,YY', valid, ['AD', 'PS']), ['AD', 'PS']);
});

test('parsePicked: at most two faces, once each, in the order tapped, only among the cast', () => {
  const { parsePicked } = mod;
  assert.deepEqual(parsePicked('PS', ['PS', 'AD', 'L']), ['PS']);
  assert.deepEqual(parsePicked('AD,PS,PS,L', ['PS', 'AD', 'L']), ['AD', 'PS']);
  assert.deepEqual(parsePicked('XX,L', ['PS', 'L']), ['L']);
  assert.deepEqual(parsePicked(null, ['PS']), []);
});

test('search: accents and case ignored, every word, stems and synonyms', () => {
  assert.deepEqual(search(all, 'RENDAS').map(m => m.i).sort(), ['A1', 'A3', 'B1']);
  assert.deepEqual(search(all, 'arrendamento').map(m => m.i).sort(), ['A1', 'A3', 'B1']);
  assert.deepEqual(search(all, 'habitacao publica').map(m => m.i).sort(), ['A2', 'C1']);
  assert.deepEqual(search(all, ''), []);
  assert.ok(expand('rendas').includes('arrend'));
});

test('search (playtest 2026-12-18): whole words from their start, IRS is not IRC, plural = singular, the word itself before its family', () => {
  const { searchTiers } = mod;
  const xs = [
    e('P1', 'A', 'trab', 'Aumentar as pensões mínimas', 1, []), e('P2', 'B', 'trab', 'Rever a pensão de velhice', 2, []),
    e('P3', 'A', 'amb', 'Executar o PENSAARP 2030', 3, []), e('P4', 'B', 'edu', 'Reformular o ensino de adultos', 4, []),
    e('P5', 'C', 'trab', 'Proteger os pensionistas', 5, []), e('I1', 'A', 'fin', 'Baixar o IRS', 6, []), e('I2', 'B', 'fin', 'Baixar o IRC', 7, []),
    e('I3', 'C', 'fin', 'Aliviar a primeira casa', 8, [])
  ];
  const ids = r => ({ exact: r.exact.map(m => m.i), near: r.near.map(m => m.i) });
  assert.deepEqual(ids(searchTiers(xs, 'pensões')), { exact: ['P1', 'P2'], near: ['P5'] }, 'not «PENSAARP», not «Reformular»; «pensionistas» is family');
  assert.deepEqual(ids(searchTiers(xs, 'IRS')), { exact: ['I1'], near: [] }, 'a 3-letter word matches only itself (not «primeira», not IRC)');
  assert.deepEqual(ids(searchTiers(xs, 'irc')), { exact: ['I2'], near: [] });
});

/* ---------- the subject board (heat) ---------- */
const board = await importTs('src/app/features/defendem/defendem.ts');
const he = (i, p, t, h) => ({ i, p, t: [t], q: 'x ' + i, g: 1, a: [t + '.x'], ...(h ? { h } : {}) });

test('mergeHot: a hot quote also belongs to the subject, after its own theme; the others are the same objects', () => {
  const all = [he('1', 'A', 'saude'), he('2', 'A', 'justica', ['imigracao.entrada', 'seguranca.crimes']), he('3', 'B', 'justica', ['imigracao.asilo'])];
  const m = board.mergeHot(all, [{ key: 'imigracao' }, { key: 'seguranca' }]);
  assert.equal(m[0], all[0]);
  assert.deepEqual(m[1].t, ['justica', 'imigracao', 'seguranca']);
  assert.deepEqual(m[1].a, ['justica.x', 'imigracao.entrada', 'seguranca.crimes']);
  assert.deepEqual(m[2].t, ['justica', 'imigracao']);
  assert.deepEqual(all[1].t, ['justica'], 'the original is not changed');
  // the compare view reads the merged quotes like any theme
  assert.equal(board.topicRows(m, 'imigracao', [{ id: 'imigracao.entrada', label: 'Entrada' }, { id: 'imigracao.asilo', label: 'Asilo' }], ['A', 'B']).map(r => r.holders.join('')).join('|'), 'A|B|');
});

test('actTest: stems at the start of a word, accents and case ignored, and the words that fence a stem out', () => {
  const t = board.actTest({ acts: 'nacionalidade|imigra|vistos?\\b', actsNot: 'tribunal de contas' });
  assert.ok(t('Altera a Lei da NACIONALIDADE') && t('Regime de imigração'));
  assert.ok(!t('Recupera o visto prévio do Tribunal de Contas'));
  assert.ok(!t('Cria o Código da Estrada'));
});

test('heatBoard: bills of the last 180 days per theme (by committee) and per hot subject (by title), hottest first; unknown without bills', () => {
  const today = new Date('2026-11-17');
  const themes = [{ key: 'saude', label: 'Saúde' }, { key: 'justica', label: 'Justiça' }], hot = [{ key: 'imigracao', label: 'Imigração', topics: [], acts: 'imigra|nacionalidade' }];
  const ents = [he('1', 'A', 'saude'), he('2', 'A', 'justica', ['imigracao.entrada']), he('3', 'B', 'justica')];
  const acts = [
    { title: 'Altera o SNS', date: '2026-10-01', committee: 'CS' }, { title: 'Outro do SNS', date: '2026-09-01', committee: 'CS' }, { title: 'Velho do SNS', date: '2025-01-01', committee: 'CS' },
    { title: 'Lei da Nacionalidade', date: '2026-10-05', committee: 'CJ' }, { title: 'Regime de imigração', date: '2026-08-01', committee: null }
  ];
  const themeOf = c => ({ CS: 'saude', CJ: 'justica' })[c] ?? null;
  const b = board.heatBoard(themes, hot, board.mergeHot(ents, hot), acts, themeOf, today);
  assert.deepEqual(b.map(s => [s.key, s.recent, s.total]), [['saude', 2, 3], ['imigracao', 2, 2], ['justica', 1, 1]]);
  assert.equal(b[0].hot, false); assert.equal(b[1].hot, true);
  assert.equal(b[1].quotes, 1); assert.deepEqual(b[2].per, { A: 1, B: 1 });
  // the same heat on another day: the window moves
  assert.equal(board.heatBoard(themes, hot, ents, acts, themeOf, new Date('2027-06-01')).every(s => s.recent === 0), true);
  // no bills loaded: heat unknown (never invented), ordered by what the programmes write, all small
  const u = board.heatBoard(themes, hot, board.mergeHot(ents, hot), null, themeOf, today);
  assert.ok(u.every(s => s.recent === null && s.total === null));
  assert.deepEqual(u.map(s => s.key), ['justica', 'saude', 'imigracao']);
});

/* ---------- «Debate» ---------- */
test('leadOf: head + rest is the quote as shown; bold up to the first comma/colon within 70 characters, else six words', () => {
  for (const q of ['Rever a lei de estrangeiros, a lei de asilo e a regulamentação dos centros', 'Aprofundar os canais regulados e seguros de imigração com visto consular prévio', 'Sim', 'Dois espaços  no   meio, e mais', 'É indispensável o reforço dos meios dos organismos públicos de intervenção nesta área, designadamente da AIMA']) {
    const l = board.leadOf(q);
    assert.equal(l.head + l.rest, q, 'nothing added, removed or changed');
  }
  // Owner 21-12-2026: a list item starts with a capital on screen; a PDF bullet dash and a space before a comma go; the words stay.
  { const l = board.leadOf('aumento do salário mínimo para 1.100€ até 2028'); assert.equal(l.head + l.rest, 'Aumento do salário mínimo para 1.100€ até 2028'); }
  { const l = board.leadOf('- Renegociação das dívidas dos Estados-membros.'); assert.equal(l.head + l.rest, 'Renegociação das dívidas dos Estados-membros.'); }
  { const l = board.leadOf('jovens até aos 25 anos , pessoas com 65 ou mais anos'); assert.equal(l.head + l.rest, 'Jovens até aos 25 anos, pessoas com 65 ou mais anos'); }
  assert.deepEqual(board.leadOf('Rever a lei de estrangeiros, a lei de asilo'), { head: 'Rever a lei de estrangeiros,', rest: ' a lei de asilo' });
  assert.equal(board.leadOf('Aprofundar os canais regulados e seguros de imigração com visto').head, 'Aprofundar os canais regulados e seguros');
  assert.equal(board.leadOf('Uma frase com uma vírgula muito, muito depois dos setenta caracteres de limite aqui mesmo').head, 'Uma frase com uma vírgula muito,');
  assert.deepEqual(board.leadOf('Sim'), { head: 'Sim', rest: '' });
});

test('sortDebate: most programmes first, then most proposals, then the topics\' own order; empty rows dropped; «Outras» last', () => {
  const row = (id, counts) => ({ id, label: id, counts, quotes: {}, holders: Object.keys(counts).filter(p => counts[p]) });
  const rows = [row('t.a', { X: 1, Y: 0, Z: 0 }), row('t.b', { X: 2, Y: 2, Z: 0 }), row('t.c', { X: 1, Y: 1, Z: 1 }), row('t.d', { X: 0, Y: 0, Z: 0 }), row('t.e', { X: 1, Y: 1, Z: 0 }), row('t.outros', { X: 5, Y: 0, Z: 0 })];
  assert.deepEqual(board.sortDebate(rows).map(r => r.id), ['t.c', 't.b', 't.e', 't.a', 't.outros']);
  assert.deepEqual(board.sortDebate([row('t.outros', { X: 0, Y: 0, Z: 0 })]), [], 'an empty «Outras» is dropped too');
});

/* ---------- «Escreveu / Votou» ---------- */
test('euActs: regulations and directives named in a title, each with its CELEX number; none when it names none', () => {
  const t = 'Assegura a execução dos Regulamentos (UE) 2024/1349 e 2024/1356, relativos ao procedimento de regresso, transpõe a Diretiva (UE) 2024/1233 e altera a Lei n.º 23/2007';
  assert.deepEqual(board.euActs(t), [
    { kind: 'Regulamento', ref: '2024/1349', celex: '32024R1349' }, { kind: 'Regulamento', ref: '2024/1356', celex: '32024R1356' }, { kind: 'Diretiva', ref: '2024/1233', celex: '32024L1233' }
  ]);
  assert.deepEqual(board.euActs('Altera a Lei n.º 37/81, de 3 de outubro, que aprova a Lei da Nacionalidade'), []);
  assert.deepEqual(board.euActs('Altera o Código Penal 2025/12 e a Lei 2024/1234'), [], 'a year/number without «Regulamento» or «Diretiva» before it is no EU act');
});

test('voteGroups: three groups in the order given; AD votes as PSD; a party not on the line (ADN) is in none', () => {
  const pos = { PSD: 'F', 'CDS-PP': 'F', IL: 'F', CH: 'A', PAN: 'A', PS: 'C', L: 'C', PCP: 'C', BE: 'C', JPP: 'A' };
  const g = board.voteGroups(pos, ['PS', 'AD', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN', 'ADN']);
  assert.deepEqual(g, [{ k: 'F', parties: ['AD', 'IL'] }, { k: 'A', parties: ['CH', 'PAN'] }, { k: 'C', parties: ['PS', 'L', 'PCP', 'BE'] }]);
  assert.deepEqual(board.voteGroups(null, ['AD']), []);
  assert.deepEqual(board.voteGroups({ PS: 'X' }, ['PS']), [], 'an absence is no vote');
});

const bill = (id, number, title, committee, date = '2026-01-01', positions = { PS: 'F' }) => ({ id, number, title, authors: ['PS'], result: 'Aprovado', date, committee, positions });
test('subjectBills: a theme by its committee, a hot subject by its title words; with a vote only, once each, newest first', () => {
  const themeOf = c => ({ CS: 'saude' })[c] ?? null;
  const v = [
    bill('1', '1/XVII', 'Altera o SNS', 'CS', '2026-03-01'), bill('2', '2/XVII', 'Outra do SNS', 'CS', '2026-05-01'), bill('2b', '2/XVII', 'Outra do SNS', 'CS', '2026-05-01'),
    bill('3', '3/XVII', 'Lei da Nacionalidade', null, '2026-04-01'), bill('4', '4/XVII', 'Sem votação do SNS', 'CS', '2026-06-01', null), bill('5', '5/XVII', 'Código da Estrada', 'CJ')
  ];
  assert.deepEqual(board.subjectBills(v, { key: 'saude', hot: false }, themeOf).map(b => b.id), ['2', '1']);
  assert.deepEqual(board.subjectBills(v, { key: 'imigracao', hot: true, acts: 'nacionalidade' }, themeOf).map(b => b.id), ['3']);
});

test('billsByTopic: a law goes under every topic its title has words for, else «Outras propostas do tema»', () => {
  const topics = [{ id: 'imi.vistos', label: 'Vistos', s: 'vistos?\\b' }, { id: 'imi.nac', label: 'Nacionalidade', s: 'nacionalidade', n: 'tribunal' }];
  const by = board.billsByTopic([bill('1', '1', 'Elimina os vistos gold e altera a Lei da Nacionalidade', null), bill('2', '2', 'Lei da Nacionalidade e Tribunal', null), bill('3', '3', 'Outra coisa', null)], topics, 'imi');
  assert.deepEqual(Object.keys(by).sort(), ['imi.nac', 'imi.outros', 'imi.vistos']);
  assert.deepEqual(by['imi.vistos'].map(b => b.id), ['1']);
  assert.deepEqual(by['imi.nac'].map(b => b.id), ['1']);
  assert.deepEqual(by['imi.outros'].map(b => b.id), ['2', '3']);
});

/* ---------- Comparar and Frente a frente ---------- */
const v2 = await importTs('src/app/features/defendem/defendem.ts');

test('posOf: AD votes as PSD (CDS-PP if PSD is missing); a party not on the line, or an absence, is null', () => {
  assert.equal(v2.posOf({ PSD: 'F', PS: 'C' }, 'AD'), 'F');
  assert.equal(v2.posOf({ 'CDS-PP': 'A' }, 'AD'), 'A');
  assert.equal(v2.posOf({ PS: 'C' }, 'PS'), 'C');
  assert.equal(v2.posOf({ PS: 'C' }, 'ADN'), null);
  assert.equal(v2.posOf({ PS: 'X' }, 'PS'), null);
  assert.equal(v2.posOf(null, 'PS'), null);
});

test('duel: topics both write on first, then one; «Outras» never a row; neither lists the silent topics; order never by party', () => {
  const rows = topicRows(all, 'hab', topics, ['A', 'B']);
  const d = v2.duel(rows, 'A', 'B');
  assert.deepEqual(d.rows.map(r => r.id), ['hab.rendas', 'hab.publica', 'hab.compra']);
  assert.equal(d.both, 1);
  assert.deepEqual(d.neither.map(r => r.id), ['hab.al']);
  assert.deepEqual(v2.duel(topicRows(all, 'hab', topics, ['B', 'A']), 'B', 'A').rows.map(r => r.id), d.rows.map(r => r.id), 'swapping the two moves no row');
});

test('voteMatch: only laws one of the two voted on; same only when both voted alike; AD as PSD', () => {
  const b = (id, positions) => ({ id, number: id, title: 't', authors: [], result: null, date: null, committee: null, positions });
  const m = v2.voteMatch([b('1', { PSD: 'F', PS: 'F' }), b('2', { PSD: 'F', PS: 'C' }), b('3', { CH: 'C' }), b('4', { PSD: 'A' })], 'AD', 'PS');
  assert.deepEqual(m.rows.map(r => [r.bill.id, r.a, r.b, r.same]), [['1', 'F', 'F', true], ['2', 'F', 'C', false], ['4', 'A', null, false]]);
  assert.equal(m.same, 1);
});

test('tallyAnswers: +1 agreed, −1 not, most points first; names no one under 5 answers or at zero', () => {
  const { tallyAnswers } = mod;
  const party = { a: 'PS', b: 'PS', c: 'AD', d: 'AD', e: 'L', f: 'L' };
  const few = tallyAnswers({ a: true, c: false }, id => party[id], ['AD', 'PS', 'L']);
  assert.deepEqual(few.rows.map(r => [r.c, r.net]), [['PS', 1], ['AD', -1]]);
  assert.deepEqual(few.top, [], 'under 5 answers, nobody is named');
  const many = tallyAnswers({ a: true, b: true, c: true, d: false, e: true, f: false }, id => party[id], ['AD', 'PS', 'L']);
  assert.equal(many.total, 6);
  assert.deepEqual(many.top, ['PS']);
  const tie = tallyAnswers({ a: true, c: true, e: true, b: false, d: false }, id => party[id], ['L', 'AD', 'PS']);
  assert.deepEqual(tie.rows.map(r => r.c), ['L', 'AD', 'PS'], 'a tie keeps the visit order');
  assert.deepEqual(tie.top, [], 'L leads by one point only: not a result yet');
  const spread = tallyAnswers({ a: true, c: true, e: true, x1: true, x2: true }, id => ({ ...party, x1: 'BE', x2: 'IL' })[id], []);
  assert.deepEqual(spread.top, [], 'five parties on +1 each: nobody named');
  assert.deepEqual(tallyAnswers({ a: false, b: false, c: false, d: false, e: false }, id => party[id], []).top, [], 'nobody at or below zero');
  assert.deepEqual(tallyAnswers({ zz: true }, id => party[id], []).total, 0, 'an unknown quote is skipped');
});

test('parseChosen with min 1 (the page, 2026-12-02): one party is a choice of its own', () => {
  const valid = ['AD', 'PS', 'L'];
  assert.deepEqual(parseChosen('PS', valid, valid, 1), ['PS']);
  assert.deepEqual(parseChosen('XX', valid, valid, 1), valid);
  assert.deepEqual(parseChosen('PS', valid, valid), valid, 'the default floor stays 2');
});

test('topicRowsOf: a life card gathers its topics from several themes, no «Outras propostas» row', () => {
  const rows = mod.topicRowsOf(all, [{ id: 'hab.rendas', label: 'Rendas' }, { id: 'saude.medicos', label: 'Médicos' }], ['A', 'B', 'C']);
  assert.deepEqual(rows.map(r => r.id), ['hab.rendas', 'saude.medicos']);
  assert.deepEqual(rows[0].counts, { A: 2, B: 1, C: 0 });
  assert.deepEqual(rows[1].holders, ['C']);
  assert.deepEqual(rows[0].quotes.A.map(q => q.i), ['A1', 'A3']);
});
