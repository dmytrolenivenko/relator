import test from 'node:test';
import assert from 'node:assert/strict';
import { PENDING, articleTitles, bucketOf, dayOf, proposerOf, requestsOf, rowOf, summarise, voterOf, votesOf, yearOfFile } from '../lib/amendments.mjs';

const SEATS = ['PSD', 'CH', 'PS', 'L', 'CDS-PP'];
const props = (party, n = 2) => ({ Proponente: Array.from({ length: n }, (_, i) => ({ GP_Partido: party, Deputado: `Deputado ${i}` })) });
const am = (id, field, estado, party = field) => ({
  ID: String(id), Numero: `${id}C`, Titulo: `Artigo ${id}.º`, Data: '07/11/2025 20:00:00', Estado: estado,
  GrupoParlamentar_Partido: field, Proponentes: props(party), Ficheiro: `http://example.test/${id}.pdf`
});

test('file name gives the year; anything else none', () => {
  assert.equal(yearOfFile('OEPropostasAlteracao2026Or_json.txt'), 2026);
  assert.equal(yearOfFile('OE2026Or_json.txt'), null);
});

test('states: fixed lists, empty is pending, unknown stops', () => {
  assert.equal(bucketOf('Aprovado(a) em Comissão'), 'approved');
  assert.equal(bucketOf('Aprovado(a) por Unanimidade em Comissão'), 'approved');
  assert.equal(bucketOf('Aprovado(a) Parcialmente em Comissão'), 'partial');
  assert.equal(bucketOf('Rejeitado(a) em Plenário'), 'rejected');
  assert.equal(bucketOf('Retirado(a)'), 'notVoted');
  assert.equal(bucketOf(null), PENDING);
  assert.equal(bucketOf('  '), PENDING);
  assert.equal(bucketOf('Admitida'), PENDING);
  assert.equal(bucketOf('Entrada (via IPA)'), PENDING);
  // not listed: never stops, never guessed from the wording
  assert.equal(bucketOf('Aprovado(a) com Alterações'), 'other');
  assert.equal(bucketOf('Em votação'), 'other');
});

test('proposer: group, joint, deputies by name, unknown stops', () => {
  assert.deepEqual(proposerOf(am(1, 'CH', ''), SEATS), { key: 'CH', parties: ['CH'], kind: 'group' });
  assert.deepEqual(proposerOf(am(2, 'PSD, CDS-PP', '', 'PSD'), SEATS), { key: 'PSD, CDS-PP', parties: ['PSD', 'CDS-PP'], kind: 'joint' });
  assert.deepEqual(proposerOf(am(3, 'Ana Inventada, Rui Inventado', '', 'PSD'), SEATS), { key: 'deputados:PSD', parties: ['PSD'], kind: 'deputies' });
  assert.deepEqual(proposerOf(am(4, 'XYZ', '', 'XYZ'), SEATS), { key: 'XYZ', parties: [], kind: 'group', unknown: true });
});

test('summary: counts add up, seat order, approved list, repeated id stops', () => {
  const s = summarise([
    am(10, 'PS', 'Rejeitado(a) em Comissão'),
    am(11, 'CH', 'Aprovado(a) em Comissão'),
    am(12, 'CH', 'Retirado(a)'),
    am(13, 'PSD, CDS-PP', 'Aprovado(a) Parcialmente em Comissão', 'PSD'),
    am(14, 'Ana Inventada', 'Rejeitado(a) em Plenário', 'PSD'),
    am(15, 'PSD', 'Aprovado(a) em Plenário'),
    am(16, 'L', null)
  ], SEATS);
  assert.deepEqual(s.groups.map(g => g.key), ['PSD', 'PSD, CDS-PP', 'deputados:PSD', 'CH', 'PS', 'L']);
  assert.deepEqual(s.total, { proposed: 7, approved: 2, partial: 1, rejected: 2, notVoted: 1, pending: 1, other: 0 });
  assert.deepEqual(s.warnings, []);
  for (const g of s.groups) {
    const c = g.counts;
    assert.equal(c.approved + c.partial + c.rejected + c.notVoted + c.pending + c.other, c.proposed, g.key);
    assert.equal(Object.values(g.byState).reduce((a, b) => a + b, 0), c.proposed, g.key);
  }
  assert.deepEqual(s.approved.map(a => a.id), ['15', '13', '11']);
  assert.equal(s.approved[0].date, '2025-11-07');
  assert.throws(() => summarise([am(1, 'PS', ''), am(1, 'PS', '')], SEATS), /repeated ID/);
  assert.throws(() => summarise([], SEATS), /no PropostaDeAlteracao/);
});

test('summary: a new state or proposer never stops the run, is counted as other, kept word for word, and reported', () => {
  const s = summarise([am(1, 'PS', 'Aprovado(a) com Alterações'), am(2, 'XYZ', 'Admitida'), am(3, 'PS', 'Rejeitado(a) em Comissão')], SEATS);
  assert.equal(s.total.proposed, 3);
  assert.equal(s.total.other, 1);
  assert.equal(s.total.approved, 0, 'an unlisted "Aprovado(a)…" is not published as approved');
  assert.equal(s.approved.length, 0);
  assert.equal(s.groups.find(g => g.key === 'PS').byState['Aprovado(a) com Alterações'], 1);
  assert.equal(s.groups.find(g => g.key === 'XYZ').counts.pending, 1);
  assert.equal(s.warnings.length, 2);
});

test('article titles: distinct, one or many, none', () => {
  assert.equal(articleTitles({ Iniciativas_Artigos: { Iniciativa_Artigo: { Titulo: 'Transferências orçamentais' } } }), 'Transferências orçamentais');
  assert.equal(articleTitles({ Iniciativas_Artigos: { Iniciativa_Artigo: [{ Titulo: 'A' }, { Titulo: 'B' }, { Titulo: 'A' }] } }), 'A; B');
  assert.equal(articleTitles({ Iniciativas_Artigos: null }), null);
});

test('dayOf', () => {
  assert.equal(dayOf('21/11/2025 00:00:00'), '2025-11-21');
  assert.equal(dayOf(null), null);
});

const NAMES = { PSD: 'Partido Social Democrata', CH: 'Chega', PS: 'Partido Socialista', L: 'Livre', 'CDS-PP': 'Centro Democrático Social - Partido Popular', BE: 'Bloco De Esquerda' };
const votacao = (groups, votes, extra = {}) => ({
  Descricoes: { Descricao: 'Artigo 1.º' }, SubDescricao: null, Data: '21/11/2025 00:00:00', ResultadoCompleto: 'Aprovado(a) em Comissão', Resultado: 'Aprovado(a)',
  GruposParlamentares: { GrupoParlamentar: groups, Voto: votes }, ...extra
});

test('waiting for its committee vote is not voted yet, not "other"', () => {
  assert.equal(bucketOf('Aguarda Voto em Comissão'), PENDING);
});

test('voter: full name to code (case and accents aside), deputy by name, unknown kept', () => {
  assert.deepEqual(voterOf('Partido Social Democrata', NAMES), { code: 'PSD' });
  assert.deepEqual(voterOf('Bloco de Esquerda', NAMES), { code: 'BE' });
  assert.deepEqual(voterOf('Centro Democratico Social - Partido Popular', NAMES), { code: 'CDS-PP' });
  assert.deepEqual(voterOf('Ana Inventada(PSD)', NAMES), { code: 'PSD', name: 'Ana Inventada' });
  assert.deepEqual(voterOf('Partido Inventado', NAMES), { code: null, name: 'Partido Inventado' });
});

test('votes: one entry per published vote (never merged), seat order, words to letters, unknowns kept and reported', () => {
  const a = { ID: '7', Votacoes: { Votacao: [
    votacao(['Livre', 'Chega', 'Partido Social Democrata', 'Ana Inventada(PSD)', 'Partido Socialista'], ['Favor', 'Contra', 'Abstenção', 'Favor', 'Ausente']),
    votacao(['Partido Socialista', 'Partido Inventado'], ['Contra', 'Talvez'], { Descricoes: { Descricao: ['N.º 1', 'N.º 2'] }, ResultadoCompleto: 'Rejeitado(a) em Comissão' })
  ] } };
  const { list, warnings } = votesOf(a, NAMES, SEATS);
  assert.equal(list.length, 2, 'two votes stay two');
  assert.deepEqual(list[0].positions, [
    { code: 'PSD', vote: 'A' }, { code: 'CH', vote: 'C' }, { code: 'PS', vote: 'X' }, { code: 'L', vote: 'F' }, { code: 'PSD', name: 'Ana Inventada', vote: 'F' }
  ]);
  assert.equal(list[0].date, '2025-11-21');
  assert.equal(list[0].what, 'Artigo 1.º');
  assert.equal(list[1].what, 'N.º 1; N.º 2');
  assert.equal(list[1].result, 'Rejeitado(a) em Comissão');
  assert.deepEqual(list[1].positions, [{ code: 'PS', vote: 'C' }, { code: null, name: 'Partido Inventado', vote: '?', text: 'Talvez' }]);
  assert.deepEqual(warnings, ['votante desconhecido "Partido Inventado"', 'voto desconhecido "Talvez"']);
});

test('votes: one group alone (not a list), no groups (Prejudicado), none at all, mismatched lists stop', () => {
  assert.deepEqual(votesOf({ ID: '1', Votacoes: { Votacao: votacao('Chega', 'Favor') } }, NAMES, SEATS).list[0].positions, [{ code: 'CH', vote: 'F' }]);
  const none = votesOf({ ID: '2', Votacoes: { Votacao: { Data: '20/11/2025 00:00:00', ResultadoCompleto: 'Aprovado(a) Parcialmente em Comissão', GruposParlamentares: null,
    DiplomasTerceirosouPropostasDeLeiMapas: { Diploma: ['S1VP41243', 'N.º 7, Artigo 12.º do Código do IRS'] } } } }, NAMES, SEATS).list[0];
  assert.deepEqual(none.positions, []);
  assert.equal(none.what, 'N.º 7, Artigo 12.º do Código do IRS', 'the internal id is left out');
  assert.deepEqual(votesOf({ ID: '3', Votacoes: null }, NAMES, SEATS).list, []);
  assert.throws(() => votesOf({ ID: '4', Votacoes: { Votacao: votacao(['Chega', 'Livre'], ['Favor']) } }, NAMES, SEATS), /2 votantes e 1 votos/);
});

test('summary: approved rows carry their themes and votes; the others are a list of their own', () => {
  const s = summarise([
    { ...am(20, 'CH', 'Aprovado(a) em Comissão'), Tema: 'Saúde; Educação e Ciência; ', Votacoes: { Votacao: votacao(['Chega', 'Livre'], ['Favor', 'Contra']) } },
    { ...am(21, 'PS', 'Rejeitado(a) em Comissão'), Votacoes: { Votacao: votacao(['Chega'], ['Contra']) } }
  ], SEATS, SEATS, NAMES);
  assert.equal(s.approved.length, 1);
  assert.deepEqual(s.approved[0].themes, ['Saúde', 'Educação e Ciência']);
  assert.deepEqual(s.approved[0].votes[0].positions, [{ code: 'CH', vote: 'F' }, { code: 'L', vote: 'C' }]);
  assert.deepEqual(s.others.map(a => a.id), ['21']);
  assert.deepEqual(s.warnings, []);
});

test('summary: every amendment is a row; rejected rows carry their votes and type, rows with no vote carry none and keep their state', () => {
  const s = summarise([
    { ...am(30, 'CH', 'Aprovado(a) em Comissão'), Tipo: 'Substituição', Votacoes: { Votacao: votacao(['Chega'], ['Favor']) } },
    { ...am(31, 'PS', 'Rejeitado(a) em Comissão'), Tipo: 'Aditamento (Artigo PPL)', Tema: 'Saúde; ',
      Votacoes: { Votacao: votacao(['Partido Social Democrata', 'Chega', 'Partido Socialista'], ['Contra', 'Favor', 'Abstenção'], { ResultadoCompleto: 'Rejeitado(a) em Comissão' }) } },
    { ...am(32, 'L', 'Retirado(a)'), Tipo: 'Eliminação', Votacoes: null },
    { ...am(33, 'L', null) }
  ], SEATS, SEATS, NAMES);
  assert.deepEqual(s.approved.map(a => a.id), ['30']);
  assert.equal(s.approved[0].type, 'Substituição');
  assert.deepEqual(s.others.map(a => a.id), ['31', '32', '33'], 'seat order of the proposer, then number');
  const [rej, wd, pend] = s.others;
  assert.equal(rej.state, 'Rejeitado(a) em Comissão');
  assert.equal(rej.type, 'Aditamento (Artigo PPL)');
  assert.deepEqual(rej.themes, ['Saúde']);
  assert.deepEqual(rej.votes[0].positions, [{ code: 'PSD', vote: 'C' }, { code: 'CH', vote: 'F' }, { code: 'PS', vote: 'A' }]);
  assert.equal(rej.votes[0].result, 'Rejeitado(a) em Comissão');
  assert.deepEqual(wd.votes, [], 'never voted: no positions');
  assert.equal(wd.state, 'Retirado(a)', 'the state says why');
  assert.equal(pend.state, null);
  assert.equal(pend.type, null);
  assert.equal('requests' in rej, false, 'no requests: no key');
  assert.equal(s.total.proposed, s.approved.length + s.others.length, 'every amendment once');
});

test('avocation requests: title, day, note and PDF word for word; Aprovado read only as True / False', () => {
  const r = requestsOf({ Requerimentos: { Requerimento: [
    { Data: '24/11/2025 21:32:00', Titulo: 'Requerimento de Avocação (L) - Artigo 1.º', Observacoes: null, Aprovado: 'True', Ficheiro: 'http://example.test/r1.pdf' },
    { Data: '21/11/2025 19:03:00', Titulo: 'SUBSTITUÍDO Requerimento de Avocação (PSD)', Observacoes: 'Substitui o anterior', Aprovado: 'False', Ficheiro: 'http://example.test/r2.pdf' },
    { Data: null, Titulo: 'Requerimento de Avocação (CH)', Aprovado: 'Talvez', Ficheiro: null }
  ] } });
  assert.deepEqual(r.list, [
    { date: '2025-11-24', title: 'Requerimento de Avocação (L) - Artigo 1.º', approved: true, pdf: 'http://example.test/r1.pdf' },
    { date: '2025-11-21', title: 'SUBSTITUÍDO Requerimento de Avocação (PSD)', note: 'Substitui o anterior', approved: false, pdf: 'http://example.test/r2.pdf' },
    { date: null, title: 'Requerimento de Avocação (CH)', approved: null, pdf: null }
  ]);
  assert.deepEqual(r.warnings, ['requerimento com Aprovado "Talvez"']);
  assert.equal(requestsOf({ Requerimentos: { Requerimento: { Titulo: 'X', Aprovado: 'True' } } }).list.length, 1, 'one request alone, not a list');
  assert.deepEqual(requestsOf({ Requerimentos: null }).list, []);
  const row = rowOf({ ...am(40, 'L', 'Rejeitado(a) em Plenário'), Requerimentos: { Requerimento: { Titulo: 'Requerimento de Avocação (L)', Aprovado: 'True' } } }, 'L');
  assert.equal(row.requests.length, 1);
});
