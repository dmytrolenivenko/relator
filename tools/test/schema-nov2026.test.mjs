// The Portal BASE contract file changed shape on 8 Nov 2026 (parties as objects, CPV as a list, the criterion on each lot, yyyy-mm-dd dates).
// tools/test/new-schema-sample.json holds seven REAL rows of the 2025 file in the new shape (companies and public bodies only, picked to
// cover a direct award, an excluded procedure, a framework call-off, a lot, a multi-factor tender and a tender whose lots disagree).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BODY_6, COMPANY_A, COMPANY_B, PERSON_2, contract } from './fixtures.mjs';
import {
  compactRow, criterionOf, dayIso, documentsUrl, frameworkNameText, isCompetitive, namesLots, nifOf, normaliseContract, parseParties, readContracts, schemaProblem
} from '../lib/base.mjs';
import { b16 } from '../lib/barometro.mjs';
import { EntityCollector } from '../lib/entities.mjs';
import { isoDay } from '../lib/base.mjs';

const sample = JSON.parse(fs.readFileSync(new URL('./new-schema-sample.json', import.meta.url), 'utf8'));
const by = k => structuredClone(sample.find(c => c._case === k));
const names = { divisions: {}, codes: {} };

test('new shape: parties, CPV and dates read as the old shape did', () => {
  const c = by('price');
  const r = compactRow(c, 2025);
  assert.equal(r.buyer, '506624200');
  assert.deepEqual(r.supplierNifs, ['500918880']);
  assert.equal(r.noNifSuppliers, 0);
  assert.equal(r.cpv8, '66510000');
  assert.equal(r.division, '66');
  assert.equal(dayIso(r.sign), '2025-01-02');                 // "2025-01-02": yyyy-mm-dd
  assert.equal(r.bidders.length, 2);
  assert.equal(nifOf(c.adjudicante), '506624200');            // the normalised row is the old "NIF - name" text
  assert.equal(parseParties(c.adjudicatarios)[0].nif, '500918880');
  assert.equal(dayIso(compactRow(by('framework'), 2025).closed), '2025-09-08');
  assert.equal(compactRow(by('price'), 2025).closed, null);   // "" = no close reported
  // idempotent: a second normalisation (compactRow after readContracts) changes nothing
  assert.deepEqual(normaliseContract(structuredClone(c)), normaliseContract(normaliseContract(structuredClone(c))));
});

test('new shape: the old and the new form of one contract give the same row', () => {
  const nu = by('price');
  const old = { ...nu, adjudicante: nu.adjudicante.map(p => `${p.nifEntContrato} - ${p.descEntContrato}`), adjudicatarios: nu.adjudicatarios.map(p => `${p.nifEntContrato} - ${p.descEntContrato}`),
    cpv: nu.CPV.map(x => `${x.cpvID} - ${x.cpvdescricao}`), TipoCriterioAdjudicacao: 'Monofator', Lotes: 'Lote 3', dataCelebracaoContrato: '02/01/2025' };
  delete old.CPV;
  const a = compactRow(nu, 2025), b = compactRow(old, 2025);
  for (const k of ['buyer', 'supplierNifs', 'cpv8', 'division', 'sign', 'criterion', 'lots', 'competitive', 'euros', 'direct', 'framework', 'bidders']) assert.deepEqual(a[k], b[k], k);
});

test('CPV: the main code is the one marked Principal; none marked → the first; none at all → no code', () => {
  const c = by('price');
  c.CPV = [{ cpvID: '11111111-1', cpvdescricao: 'a', CPVObjeto: 'Complementar' }, { cpvID: '22222222-2', cpvdescricao: 'b', CPVObjeto: 'Principal' }, { cpvID: '33333333-3', cpvdescricao: 'c', CPVObjeto: 'Principal' }];
  assert.equal(compactRow(c, 2025).cpv8, '22222222');
  const d = by('price'); d.CPV = [{ cpvID: '44444444-4', cpvdescricao: 'x', CPVObjeto: 'Complementar' }];
  assert.equal(compactRow(d, 2025).cpv8, '44444444');
  const e = by('price'); e.CPV = null;
  assert.equal(compactRow(e, 2025).cpv8, null);
});

test('award criterion on lots: one kind → that kind; lots that disagree → mixed; no criterion → null; an unknown text → unknown', () => {
  assert.equal(compactRow(by('price'), 2025).criterion, 'price');
  assert.equal(compactRow(by('lots'), 2025).criterion, 'multi');
  assert.equal(compactRow(by('multi'), 2025).criterion, 'multi');
  assert.equal(compactRow(by('mixed'), 2025).criterion, 'mixed');
  assert.equal(compactRow(by('direct'), 2025).criterion, null);
  const u = by('price'); u.Lotes[0].criterioAdjudicacaoTipo = 'Sorteio';
  assert.equal(criterionOf(u), 'unknown');
  const old = contract({ TipoCriterioAdjudicacao: 'Preço ou custo' });
  assert.equal(criterionOf(old), 'price');
});

test('lots: an entry with a lot number other than 0, or a name, names a lot; the factors of a tender (all "0") do not', () => {
  assert.equal(compactRow(by('lots'), 2025).lots, true);
  assert.equal(compactRow(by('direct'), 2025).lots, false);
  assert.equal(namesLots({ Lotes: [{ numLot: '0', designacaoLote: null }, { numLot: '0', designacaoLote: null }] }), false);
  assert.equal(namesLots({ Lotes: [{ numLot: null, designacaoLote: null }] }), false);
  assert.equal(namesLots({ Lotes: 'Lote 1' }), true);
  assert.equal(namesLots({ Lotes: null }), false);
});

test('competitive: a contest only (QA audit A); B16 counts them, mixed and no-criterion lots apart', () => {
  assert.equal(isCompetitive('Concurso público', false), true);
  assert.equal(isCompetitive('Consulta Prévia', false), true);
  assert.equal(isCompetitive('Contratação excluída II', false), false);
  assert.equal(isCompetitive('Setores especiais – isenção parte II', false), false);
  assert.equal(isCompetitive('Ao abrigo de acordo-quadro (art.º 258.º)', false), false);   // some carry no framework number
  assert.equal(isCompetitive('Concurso público', true), false);
  assert.equal(isCompetitive('Ajuste direto regime geral', false), false);
  const rows = ['direct', 'lots', 'price', 'multi', 'excluded', 'framework', 'mixed'].map(k => compactRow(by(k), 2025));
  const all = b16(new Map([[2025, rows]]), names, [2025]).values.find(v => v.division === '*');
  // lots, multi (several factors), price, mixed: 4 contests. direct, excluded and the call-off are out.
  assert.deepEqual([all.contracts, all.price.n, all.multi.n, all.mixed.n, all.none.n], [4, 1, 2, 1, 0]);
  assert.equal(all.price.n + all.multi.n + all.none.n + all.mixed.n, all.contracts);
});

test('schema stop: a shape it does not know says so, not "100% without a NIF"', () => {
  const oneRow = c => Buffer.from(JSON.stringify([c]));
  const c = by('price');
  assert.equal(schemaProblem(c), null);
  assert.equal(schemaProblem(contract()), null);                       // the old shape, as the fixtures write it
  const noParties = { ...c }; delete noParties.adjudicante;
  assert.match(schemaProblem(noParties), /adjudicante/);
  const noCpv = { ...c }; delete noCpv.CPV;
  assert.match(schemaProblem(noCpv), /neither cpv nor CPV/);
  const odd = { ...c, adjudicatarios: [{ cnpj: '1' }] };
  assert.match(schemaProblem(odd), /adjudicatarios holds neither/);
  assert.throws(() => [...readContracts(oneRow(odd), undefined, 'BASE 2025')], /BASE 2025: the file's shape changed \(adjudicatarios holds neither/);
  assert.throws(() => normaliseContract({ idcontrato: '9', adjudicante: ['x', { y: 1 }] }), /the file's shape changed: contract 9, adjudicante/);
  assert.equal([...readContracts(oneRow(c))].length, 1);
});

test('documentsUrl: no login, no e-mail typed as a link, no session id; never rewritten (QA audit C)', () => {
  assert.equal(documentsUrl('https://community.vortal.biz/Public/public-tender-documents/Nm50'), 'https://community.vortal.biz/Public/public-tender-documents/Nm50');
  assert.equal(documentsUrl('https://jfsaomiguelacha@gmail.com'), null);
  assert.equal(documentsUrl('https://www.ODCORREIA@CHTMAD.MIN-SAUDE.PT'), null);
  assert.equal(documentsUrl('https://user:pass@example.pt/x'), null);
  assert.equal(documentsUrl('https://gagov.sg.pcm.gov.pt/ords/r/wks_gagov/gagov/61?p61_nec_id=18081&clear=RP,61&session=934365034206'), null);
  assert.equal(documentsUrl('https://example.pt/x;jsessionid=ABC'), null);
  assert.equal(documentsUrl('https://example.pt/x?lang=pt&id=3'), 'https://example.pt/x?lang=pt&id=3');
  assert.equal(documentsUrl('javascript:alert(1)'), null);
  assert.equal(documentsUrl(''), null);
});

test('framework name: the file\'s words, cut, dropped when it may name a person (QA audit B)', () => {
  assert.equal(frameworkNameText('PRC_0094/2022_CLG - Aquisição de material elétrico'), 'PRC_0094/2022_CLG - Aquisição de material elétrico');
  // the shape of contract 15265983: a product, a line with a personal NIF, then a name (the NIF and name here are invented)
  assert.equal(frameworkNameText('LU -  Óleo Hidráulicos 5 Lt \nNIF: 123456789\nNOME INVENTADO DA SILVA (CASA EXEMPLO)'), null);
  assert.equal(frameworkNameText('a'.repeat(300)).length, 200);
  assert.equal(frameworkNameText(null), null);
  assert.equal(frameworkNameText('null'), null);
});

test('entities: the framework name and tender link follow the personal-data and takedown rules (QA audit B, D)', () => {
  const at = isoDay('2026-10-18');
  const doc = 'https://community.vortal.biz/Public/x';
  const person = contract({ idcontrato: '1', adjudicante: `${BODY_6} - Município de Exemplo`, numAcordoQuadro: '77', DescrAcordoQuadro: 'Óleo\nNIF: 123456789\nNOME INVENTADO', linkPecasProc: doc });
  const fine = contract({ idcontrato: '2', adjudicante: `${BODY_6} - Município de Exemplo`, numAcordoQuadro: '78', DescrAcordoQuadro: 'Acordo de papel', linkPecasProc: doc, precoContratual: 500 });
  const withTakedown = contract({ idcontrato: '3', adjudicante: `${BODY_6} - Município de Exemplo`, adjudicatarios: `${COMPANY_B} - Beta, Lda`, numAcordoQuadro: '79', DescrAcordoQuadro: 'Acordo da empresa removida', linkPecasProc: doc, precoContratual: 400 });
  const run = (takedown) => {
    const ec = new EntityCollector({ takedown, cpvNames: names, years: [2025, 2026], asOfDay: at });
    for (const c of [person, fine, withTakedown]) ec.add(c, compactRow(c, 2025));
    return ec.finish({ 2025: 'a', 2026: 'b' }).pages.get(BODY_6).buyer.biggest;
  };
  const rows = Object.fromEntries(run(new Set()).map(r => [r.id, r]));
  assert.equal(rows['1'].frameworkName, undefined);              // may name a person: dropped
  assert.equal(rows['1'].documents, doc);                        // the link is still the contract's
  assert.equal(rows['2'].frameworkName, 'Acordo de papel');
  assert.equal(rows['3'].frameworkName, 'Acordo da empresa removida');
  const removed = Object.fromEntries(run(new Set([COMPANY_B])).map(r => [r.id, r]));
  assert.equal(removed['3'].counterpart.removed, true);          // the counterpart is out on request: so are the name and the link
  assert.equal(removed['3'].frameworkName, undefined);
  assert.equal(removed['3'].documents, undefined);
  assert.equal(removed['2'].documents, doc);
});

test('entities: the price-only tile counts contests only', () => {
  const buyer = `${BODY_6} - Município de Exemplo`;
  const ec = new EntityCollector({ takedown: new Set(), cpvNames: names, years: [2025, 2026], asOfDay: isoDay('2026-10-18') });
  for (const [i, over] of [
    { tipoprocedimento: 'Concurso público', TipoCriterioAdjudicacao: 'Monofator', precoContratual: 100 },
    { tipoprocedimento: 'Concurso público', TipoCriterioAdjudicacao: 'Multifator', precoContratual: 300 },
    { tipoprocedimento: 'Contratação excluída II', TipoCriterioAdjudicacao: 'Monofator', precoContratual: 1000 },
    { tipoprocedimento: 'Ao abrigo de acordo-quadro (art.º 258.º)', TipoCriterioAdjudicacao: 'Monofator', precoContratual: 1000 }
  ].entries()) { const c = contract({ idcontrato: String(i), adjudicante: buyer, ...over }); ec.add(c, compactRow(c, 2025)); }
  const b = ec.finish({ 2025: 'a', 2026: 'b' }).pages.get(BODY_6).buyer;
  assert.deepEqual([b.priceOnly.contracts, b.priceOnly.ofContracts, b.priceOnly.euros, b.priceOnly.ofEuros], [1, 2, 100, 400]);
  void COMPANY_A; void PERSON_2;
});
