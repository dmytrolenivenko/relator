import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { parseCneFaq, parsePortalField, parseCaderno, parseGovGuide, buildFacts, buildCards, checkPool } from '../lib/primeira-vez.mjs';
import { pdfText } from '../lib/pdf-text.mjs';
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
    ['Posso mudar de morada?', '<p>Sim.</p>', 'Voto postal'],
    [Q('mudeiMorada'), '<p>Deve atualizar a residência no seu documento de identificação, o que vai permitir a transferência automática da sua inscrição.</p>']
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
    ['Posso votar pela internet?', '<p>Não. Só presencialmente.</p>'],
    [Q('local'), '<p>Não. O voto é exercido na assembleia de voto correspondente ao local onde o eleitor está recenseado.</p>'],
    [Q('assinalar'), '<p>Com uma cruz no quadrado a seguir ao símbolo.</p>'],
    [Q('enganar'), '<p>Peça outro boletim de voto ao presidente da mesa.</p>'],
    [Q('prioridade'), '<p>As pessoas com deficiência, pessoas idosas, grávidas e pessoas acompanhadas de crianças de colo.</p>'],
    [Q('segredo'), '<p>Não, se estiver na assembleia. Ninguém pode ser obrigado a revelar o voto.</p>']
  ]))
});
const portalPages = () => ({
  'pe-onde-se-vota': parsePortalField(portalPage('<div>​<br></div><div><div>Pode obter esta informação em <a href="x">www.recenseamento.pt</a> ou SMS grátis para <strong>3838</strong>.</div></div>')),
  'pe-voto-antecipado': parsePortalField(portalPage('<div>Saiba como votar.</div><div><strong>EM MOBILIDADE</strong> - pode votar no sétimo dia anterior ao dia das eleições. Requerimento entre o <strong>14.º e o 10.º dia anterior ao dia da eleição</strong>.<br></div><div><strong>PRESOS</strong> - outro.</div>'))
});
// the CNE «Esclarecimentos» as pdf-text.mjs gives it: an index line with a page number, then the body headings alone on their line
const CADERNO = [
  'VII. VOTO ACOMPANHADO: VOTO DAS PESSOAS COM DEFICIÊNCIA FÍSICA 8', 'IX. OMISSÃO DO ELEITOR NOS CADERNOS ELEITORAIS 9',
  'VII. VOTO ACOMPANHADO:', 'VOTO DAS PESSOAS COM DEFICIÊNCIA FÍSICA',
  'Excecionalmente, os cidadãos eleitores afetados por doença ou deficiência física notórias podem votar acompanhados de outro eleitor por si escolhido, que fica obrigado a absoluto sigilo.', '(artigo 97.º, n.º 1)',
  'IX. OMISSÃO DO ELEITOR NOS CADERNOS ELEITORAIS',
  'Não podem ser admitidos a votar os cidadãos eleitores que no dia da eleição não constem dos cadernos eleitorais.',
  'Caso se verifique na Base de Dados do Recenseamento Eleitoral (BDRE) que está inscrito, por erro grosseiro da admi-', 'nistração eleitoral, deve o cidadão ser admitido a votar.',
  'ESCLARECIMENTOS DIA DA ELEIÇÃO EM TERRITÓRIO NACIONAL 9', 'Para tanto, devem as mesas ter cautela.', '(Deliberações da CNE de 13-09-2005)'
].join('\n');
// the gov.pt guide in the shape of the real page: headings and list items, the early-vote site as a link
const GOV = `<div><h3>Presencialmente</h3><p>No dia marcado para a eleição ou referendo, dirija-se ao seu local de voto e apresente o seu documento de identificação (Cartão de Cidadão, Passaporte) . Se quiser, pode mostrar a versão digital do seu documento de identificação na <a href="https://x">aplicação móvel gov.pt</a> na mesa do voto.</p>
<h3>Voto nulo</h3><p>O voto é considerado nulo nas seguintes situações:</p><ul><li>quando é assinalado mais do que um quadrado</li><li>quando foi escrita qualquer palavra</li></ul><h4>Nota</h4><p>: Caso se engane, deve comunicar à mesa. Ser-lhe-á entregue um novo boletim para votar.</p>
<h3>Voto em branco</h3><p>O boletim de voto que não tenha qualquer tipo de marca é considerado voto em branco.</p><h3>Validade dos votos</h3><p>Os votos em branco não contam.</p>
<ul><li>Online, <a href="https://www.votoantecipado.pt/">no site Voto Antecipado</a></li><li>Por correio, para Praça do Comércio, Ala Oriental - 1149-015, Lisboa.</li></ul><p>Na carta tem de indicar:</p><ul><li>Nome completo</li><li>Município onde quer votar antecipadamente</li><li>Email e/ou número de telefone</li></ul>
<p>No dia da eleição, dirija-se à mesa de voto escolhida, com o seu documento de identificação (Cartão de Cidadão ou Bilhete de Identidade) e indique a freguesia onde está recenseado.</p></div>`;
const pages = () => ({ faq: faqPages(), portal: portalPages(), caderno: parseCaderno(CADERNO), gov: parseGovGuide(GOV) });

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
  assert.equal(Object.keys(f).length, 21);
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

test('Caderno: sections cut from their own heading to the first citation, hyphenated words and footers repaired; a moved heading stops', () => {
  const c = parseCaderno(CADERNO);
  assert.match(c.omissao, /^Não podem ser admitidos a votar/);
  assert.match(c.omissao, /erro grosseiro da administração eleitoral, deve o cidadão/);
  assert.ok(!c.omissao.includes('Para tanto') && !c.omissao.includes('ESCLARECIMENTOS'));
  assert.match(c.acompanhado, /^Excecionalmente.*por si escolhido/);
  assert.ok(!c.acompanhado.includes('VOTO DAS PESSOAS'));
  assert.throws(() => parseCaderno(CADERNO.replace('IX. OMISSÃO DO ELEITOR NOS CADERNOS ELEITORAIS\n', 'IX. OUTRO TÍTULO\n')), /was not found/);
  const lost = pages(); lost.caderno = { ...lost.caderno, omissao: 'Não podem ser admitidos a votar.' };
  assert.throws(() => buildFacts(lost), /erro grosseiro/);
});

test('PDF text: Flate streams read in order, kerning gaps and escapes resolved, a file with no text stops', () => {
  const stream = 'BT /F1 9 Tf 1 0 0 1 50 700 Tm [(Ol)-12(\\341 mun)5(do)] TJ 1 0 0 1 50 688 Tm (Segunda \\(linha\\))Tj ET';
  const body = zlib.deflateSync(Buffer.from(stream, 'latin1'));
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode >>\nstream\n'), body, Buffer.from('\nendstream\nendobj\n')]);
  assert.equal(pdfText(pdf), 'Olá mundo\nSegunda (linha)');
  assert.throws(() => pdfText(Buffer.from('not a pdf')), /no text could be read/);
});

test('gov.pt guide: each passage cut between its fixed markers; the site read from the link; a moved heading stops', () => {
  const g = parseGovGuide(GOV);
  assert.match(g.votoNulo, /mais do que um quadrado/);
  assert.match(g.votoNota, /^Caso se engane/);
  assert.match(g.votoBranco, /qualquer tipo de marca/);
  assert.match(g.cartaPedido, /^Por correio, para Praça do Comércio/);
  assert.match(g.cartaPedido, /Município onde quer votar antecipadamente/);
  assert.match(g.antecipadoDia, /freguesia onde está recenseado/);
  assert.match(g.documentoDia, /Passaporte\)\. Se quiser, pode mostrar a versão digital .* gov\.pt na mesa do voto\.$/);
  assert.equal(g.votoSite, 'votoantecipado.pt');
  assert.throws(() => parseGovGuide(GOV.replace('<h3>Voto em branco</h3>', '<h3>Outro</h3>')), /was not found/);
  const lost = pages(); lost.gov = { ...lost.gov, votoBranco: 'O boletim.' };
  assert.throws(() => buildFacts(lost), /qualquer tipo de marca/);
});
