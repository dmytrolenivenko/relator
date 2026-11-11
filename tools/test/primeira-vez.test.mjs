import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCneFaq, parsePortalField, buildFacts, buildCards, checkPool } from '../lib/primeira-vez.mjs';
import { PRIMEIRA_VEZ_QUESTIONS } from '../lib/constants.mjs';

// Invented pages in the shape of the real ones (CNE: Drupal Views rows; Portal do Eleitor: SharePoint rich-text field).
const row = (q, a, sub = '') => `<li class="views-row views-row-1">
  <div class="views-field views-field-field-sub-titulo">        <div class="field-content">${sub}</div>  </div>
  <div class="views-field views-field-title">        <span class="field-content">${q}</span>  </div>
  <div class="views-field views-field-body">        <div class="field-content">${a}</div>  </div></li>`;
const cnePage = rows => `<h1>x</h1><div class="view-content"><ol>${rows.map(r => row(...r)).join('')}</ol></div>`;
const portalPage = inner => `<div class="ms-rtestate-field" style="display:inline">${inner}</div></div><div class="footer">fora</div>`;

const Q = k => PRIMEIRA_VEZ_QUESTIONS[k].q;
const A_HORARIO = '<p>Após as 8 horas e até às 19 horas. Depois desta hora, só podem votar os eleitores que se encontrem na assembleia de voto.<br />\nLogo que constituída, às 8 horas, a mesa verifica.</p>';
const faqPages = () => ({
  95: parseCneFaq(cnePage([
    [Q('registo'), '<p>Nada. A inscrição é automática para todos os maiores de 17 anos.</p>'],
    [Q('dezoito'), '<p>Sim, uma vez que foi inscrito a título provisório.</p>'],
    ['Quem pode votar nas eleições legislativas?', '<p>Sim, os cidadãos.</p>'],
    ['Posso mudar de morada?', '<p>Sim.</p>', 'Voto postal']
  ])),
  106: parseCneFaq(cnePage([
    [Q('antecipado'), '<p>É o voto antecipado em local escolhido pelo eleitor.</p>'],
    ['Estou internado num lar. Posso votar antecipadamente?', '<p>Não.</p>']
  ])),
  108: parseCneFaq(cnePage([
    [Q('documentos'), '<p>Leve o cartão de cidadão, o passaporte ou a carta de condução.</p>'],
    [Q('semDocumento'), '<p>Sim. Podem identificá-lo dois eleitores.</p>'],
    [Q('horario'), A_HORARIO],
    ['Posso votar por correspondência?', '<p>Não.</p>'],
    ['Posso votar pela internet?', '<p>Não. Só presencialmente.</p>']
  ]))
});
const portalPages = () => ({
  'pe-onde-se-vota': parsePortalField(portalPage('<div>​<br></div><div><div>Pode obter esta informação em <a href="x">www.recenseamento.pt</a> ou SMS grátis para <strong>3838</strong>.</div></div>')),
  'pe-voto-antecipado': parsePortalField(portalPage('<div>Saiba como votar.</div><div><strong>EM MOBILIDADE</strong> - pode votar no sétimo dia anterior ao dia das eleições. Requerimento entre o <strong>14.º e o 10.º dia anterior ao dia da eleição</strong>.<br></div><div><strong>PRESOS</strong> - outro.</div>'))
});
const pages = () => ({ faq: faqPages(), portal: portalPages() });

test('FAQ rows: question and answer parsed, a subtitle never ends up in an answer, U+200B stripped', () => {
  const rows = parseCneFaq(cnePage([
    ['Pergunta​ um?', '<p>Resposta um.<br />\nSegunda linha.</p>'],
    ['Pergunta dois?', '<p>Resposta dois.</p>', 'Voto postal']
  ]));
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(r => r.q), ['Pergunta um?', 'Pergunta dois?']);
  assert.equal(rows[0].a, 'Resposta um.\nSegunda linha.');
  assert.equal(rows[1].a, 'Resposta dois.');
  assert.equal(rows[1].sub, 'Voto postal');
  assert.ok(!rows[0].a.includes('Voto postal'));
  assert.deepEqual(rows.map(r => r.pos), [1, 2]);
});

test('FAQ stops: no rows, a question with no answer, an undecodable entity', () => {
  assert.throws(() => parseCneFaq('<div>redesenhado</div>'), /no FAQ rows/);
  assert.throws(() => parseCneFaq(cnePage([['Pergunta?', '']])), /has no answer/);
  assert.throws(() => parseCneFaq(cnePage([['Pergunta?', '<p>Isto &xyz; não existe.</p>']])), /Undecoded HTML entity/);
});

test('Portal field: paragraphs by div, the nested one found, the footer left out; a renamed field stops', () => {
  const p = portalPages();
  assert.equal(p['pe-onde-se-vota'].length, 1);
  assert.match(p['pe-onde-se-vota'][0], /recenseamento\.pt.*3838/);
  assert.ok(p['pe-voto-antecipado'].every(x => !x.includes('fora')));
  assert.throws(() => parsePortalField('<div class="outra">x</div>'), /not found/);
  assert.throws(() => parsePortalField('<div class="ms-rtestate-field"><div>x'), /never closes/);
  assert.throws(() => parsePortalField('<div class="ms-rtestate-field"><div><br></div></div>'), /empty/);
});

test('Facts: every number read by its rule (8/19, 17, sétimo → 7, 14/10)', () => {
  const f = buildFacts(pages());
  assert.deepEqual(f.horario.value, { abre: 8, fecha: 19 });
  assert.equal(f.horario.text, 'Após as 8 horas e até às 19 horas. Depois desta hora, só podem votar os eleitores que se encontrem na assembleia de voto.');
  assert.deepEqual(f.registo.value, { idade: 17 });
  assert.deepEqual(f.antecipadoDatas.value, { dia: 7, pedidoDe: 14, pedidoAte: 10 });
  assert.match(f.antecipadoDatas.text, /^EM MOBILIDADE/);
  assert.equal(f.horario.url, 'https://www.cne.pt/faq2/108/3');
  assert.equal(f.horario.src.source, 'cne-faq-108');
  assert.equal(f.verificar.src.source, 'pe-onde-se-vota');
  assert.equal(Object.keys(f).length, 8);
});

test('Facts stop: unknown ordinal, changed question, missing word, lost sentence', () => {
  const unknown = pages();
  unknown.portal['pe-voto-antecipado'] = parsePortalField(portalPage('<div><strong>EM MOBILIDADE</strong> - no vigésimo dia anterior ao dia das eleições, entre o 14.º e o 10.º dia anterior.</div>'));
  assert.throws(() => buildFacts(unknown), /unknown ordinal word «vigésimo»/);

  const reworded = pages();
  reworded.faq[108] = reworded.faq[108].map(r => r.q === Q('horario') ? { ...r, q: 'A que horas se vota?' } : r);
  assert.throws(() => buildFacts(reworded), /not on the CNE page/);

  const noWord = pages();
  noWord.faq[108] = noWord.faq[108].map(r => r.q === Q('semDocumento') ? { ...r, a: 'Sim. Peça ajuda.' } : r);
  assert.throws(() => buildFacts(noWord), /dois eleitores/);

  const noRule = pages();
  noRule.faq[108] = noRule.faq[108].map(r => r.q === Q('horario') ? { ...r, a: 'Após as 8 horas e até às 19 horas. Vote à vontade.' } : r);
  assert.throws(() => buildFacts(noRule), /only electors already at the polling station/);

  const noNumber = pages();
  noNumber.faq[95] = noNumber.faq[95].map(r => r.q === Q('registo') ? { ...r, a: 'Nada. A inscrição é automática.' } : r);
  assert.throws(() => buildFacts(noNumber), /number was not found/);

  const noPortal = pages();
  noPortal.portal['pe-voto-antecipado'] = ['Sem o parágrafo certo.'];
  assert.throws(() => buildFacts(noPortal), /parágrafo «EM MOBILIDADE» not found/);
});

test('Card rule: first-person + Sim/Não is in; «Nada.» and third-person questions are out', () => {
  const cards = buildCards(faqPages());
  const ids = cards.map(c => c.id);
  assert.ok(ids.includes('95-2'), 'Posso votar se fizer 18 anos: Sim');
  assert.ok(!ids.includes('95-1'), 'Sou cidadão… answer starts «Nada.»');
  assert.ok(!ids.includes('95-3'), '«Quem pode votar…»: not first person');
  assert.equal(cards.find(c => c.q.startsWith('Estou internado')).verdict, 'nao');
  assert.equal(cards.find(c => c.q === 'Posso votar pela internet?').verdict, 'nao');
  assert.equal(cards.find(c => c.id === '95-2').a, 'Sim, uma vez que foi inscrito a título provisório.');
  assert.match(cards[0].url, /^https:\/\/www\.cne\.pt\/faq2\/\d+\/3$/);
  // «Não» is read with its accent: a word starting «Nada» or «Nós» is not a verdict.
  assert.equal(buildCards({ 95: parseCneFaq(cnePage([['Posso votar?', '<p>Nós achamos que sim.</p>']])) }).length, 0);
});

test('Pool stops: 7 cards, only 2 «Não»; a pool that shrank by a third is a warning, not a stop', () => {
  const card = (n, verdict) => ({ id: String(n), verdict });
  const pool = (sim, nao) => [...Array.from({ length: sim }, (_, i) => card(`s${i}`, 'sim')), ...Array.from({ length: nao }, (_, i) => card(`n${i}`, 'nao'))];
  assert.throws(() => checkPool(pool(4, 3), null), /only 7 \(minimum 8\)/);
  assert.throws(() => checkPool(pool(8, 2), null), /only 2 «Não»/);
  assert.throws(() => checkPool(pool(2, 8), null), /only 2 «Sim»/);
  assert.equal(checkPool(pool(4, 4), null), null);
  assert.equal(checkPool(pool(5, 4), { cards: pool(7, 6) }), null); // 9 of 13: within a third
  assert.match(checkPool(pool(4, 4), { cards: pool(10, 9) }), /8 now against 19/);
});
