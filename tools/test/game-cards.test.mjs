import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nameTest, cardsOf, namesOfAll, CONTINUES, MIN_WORDS, MAX_WORDS } from '../programas/game-cards.mjs';

const at = p => new URL(p, import.meta.url);
const out = JSON.parse(readFileSync(at('../../web/public/programas/ideias-frases.json'), 'utf8'));
const frozen = Object.fromEntries(readdirSync(at('../frozen/programas/')).filter(f => f.endsWith('.json')).map(f => { const j = JSON.parse(readFileSync(at(`../frozen/programas/${f}`), 'utf8')); return [j.party, j]; }));
const words = s => s.trim().split(/\s+/).length;

test('nameTest: a party is named by its capitalised name or code, never by an everyday word', () => {
  const l = nameTest({ code: 'L', name: 'LIVRE', alsoNamed: ['LIVRE', 'Livre'] });
  assert.ok(l.test('O Livre propõe') && l.test('o LIVRE quer'));
  assert.ok(!l.test('a livre circulação de pessoas'));
  const ch = nameTest({ code: 'CH', name: 'CHEGA', alsoNamed: ['CHEGA', 'Chega'] });
  assert.ok(ch.test('Para o CHEGA') && !ch.test('já chega de impostos'));
  const ad = nameTest({ code: 'AD', name: 'Aliança Democrática (PSD/CDS-PP)', parties: ['PSD', 'CDS-PP'] });
  assert.ok(ad.test('o PSD defende') && ad.test('com o CDS-PP') && !ad.test('os Estados-Membros'));
});

test('every card is the entry\'s quote word for word, in range, and never names its own party', () => {
  for (const c of out.pledges) {
    const e = frozen[c.party].entries.find(x => x.id === c.id);
    assert.ok(e, `${c.id} is not in ${c.party}.json`);
    assert.equal(c.text, e.quote); assert.equal(c.page, e.page);
    assert.ok(words(c.text) >= MIN_WORDS && words(c.text) <= MAX_WORDS, c.id);
    assert.ok(e.subs.includes(c.theme) || (c.theme === 'infraestruturas' && e.subs.includes('habitacao')), `${c.id}: theme ${c.theme} is not one of its sub-themes`);
    assert.ok(!nameTest({ code: c.party, name: frozen[c.party].name, parties: frozen[c.party].parties, alsoNamed: namesOfAll(Object.values(frozen)) }).test(c.text), `${c.id} names a party`);
    assert.equal(!!c.cont, CONTINUES.test(c.text), `${c.id}: the «…» flag must follow the first letter`);
  }
});

test('ids are unique, and a phrase is in exactly one theme', () => {
  assert.equal(new Set(out.pledges.map(c => c.id)).size, out.pledges.length);
  assert.equal(new Set(out.pledges.map(c => c.party + c.text.toLowerCase())).size, out.pledges.length);
});

test('every party has at least 5 cards in every one of the 14 themes (the game never runs short)', () => {
  assert.equal(out.themes.length, 14); assert.equal(out.parties.length, 8);
  for (const p of out.parties) for (const t of out.themes) assert.ok(out.pledges.filter(c => c.party === p.code && c.theme === t.key).length >= 5, `${p.code} ${t.key}`);
});

test('a two-theme phrase goes to the theme with fewer phrases; the same input gives the same cards', () => {
  const f = { party: 'X', name: 'Partido X', parties: ['X'], entries: [
    { id: 'a', page: 1, quote: 'Reforçar os meios de socorro nas aldeias do interior do país', subs: ['saude'] },
    { id: 'b', page: 1, quote: 'Criar uma rede nacional de apoio aos cuidadores de pessoas dependentes', subs: ['saude', 'trabalho'] },
    { id: 'c', page: 2, quote: 'Duplicar o investimento público na rede de transportes coletivos', subs: ['economia'] }
  ] };
  const r = cardsOf(f, ['saude', 'trabalho', 'economia']);
  assert.equal(r.cards.find(c => c.id === 'b').theme, 'trabalho');
  assert.deepEqual(cardsOf(f, ['saude', 'trabalho', 'economia']).cards, r.cards);
  assert.equal(r.dropped.length, 0);
});

test('brokenWord: words the PDF split at the end of a line are caught, real compounds are not (F11)', async () => {
  const { brokenWord, corpusOf } = await import('../programas/game-cards.mjs');
  const q = t => ({ entries: [{ quote: t }] });
  const corpus = corpusOf([q('os centros e a nacional segurança do bem-estar bem-estar bem-estar recém-nascidos o que se traduz traduz-se')]);
  for (const bad of ['os cen-tros', 'a nacio-nal', 'monu-mento', 'congela-mentos']) assert.equal(brokenWord(bad, corpus), true, bad);
  for (const ok of ['o bem-estar', 'recém-nascidos', 'traduz-se', 'ibero-americana', 'sub-representados']) assert.equal(brokenWord(ok, corpus), false, ok);
});

/* ---- «Diz e faz» quote rules (plan «Máscaras Fora» §10.1) ---- */
const G = await import('../programas/game-cards.mjs');
const play = out.pledges.filter(c => c.play);

test('play rule: whole sentences only (nothing that starts in the middle of a list)', () => {
  assert.equal(G.playBlock('a isenção de custas judiciais para os sinistrados do trabalho'), null); // a clean list item (rule B)
  assert.equal(G.playBlock('com a isenção de custas judiciais para os sinistrados do trabalho'), 'cont');
  assert.equal(G.playBlock('Garantir a recolha seletiva de biorresíduos em todos os municípios do país'), null);
  // Only a clean list item (rule B, `list: 1`) may start in lowercase and be shown with a capital first letter.
  for (const c of play) assert.ok(c.list === 1 ? CONTINUES.test(c.text) && c.cont === 1 : !CONTINUES.test(c.text) && !c.cont, c.id);
});

test('play rule: 8 to 22 words', () => {
  assert.equal(G.PLAY_MAX_WORDS, 22);
  assert.equal(G.playBlock('Criar uma rede pública de apoio'), 'length');
  const long = 'Criar ' + Array(22).fill('palavra').join(' ');
  assert.equal(G.playBlock(long), 'length');
  assert.equal(G.playBlock('Criar ' + Array(21).fill('palavra').join(' ')), null);
  for (const c of play) assert.ok(words(c.text) >= 8 && words(c.text) <= 22, c.id);
});

test('play rule: none that needs its paragraph (Estes, Esta medida, Os mesmos, Para isso, Neste sentido, a loose gerund…)', () => {
  for (const t of [
    'Estes investimentos são prioritários face à criação de gratuidades nos transportes públicos',
    'Esta medida permitirá reduzir de forma significativa os tempos de espera nas urgências',
    'Os mesmos devem ser acompanhados por uma avaliação independente de resultados anual',
    'Para isso, será criada uma estrutura de missão com autonomia administrativa e financeira',
    'Neste sentido, serão promovidas as operações que visam a saída do Estado das empresas',
    'Criando um estatuto de proteção do património geológico em todo o território nacional',
    'Também o funcionamento da Fundação para a Ciência e a Tecnologia carece de reavaliação',
    'O programa referido anteriormente será financiado através do Orçamento do Estado de cada ano',
    'Que o Estado garanta a todos os cidadãos o acesso a cuidados de saúde mental gratuitos',
    'Poderá ponderar-se tratamento semelhante aos rendimentos prediais e de capitais do agregado',
    'Deve ser estudada, ainda este ano, formas de os integrar plenamente nos regimes de parentalidade'
  ]) assert.equal(G.playBlock(t), 'paragraph', t);
  for (const t of ['Quando o Estado falha, as famílias pagam a conta de uma escola que fecha na aldeia', 'Garantir a existência de uma rede nacional de apoio às vítimas de violência doméstica']) assert.equal(G.playBlock(t), null, t);
  for (const c of play) assert.ok(!G.needsParagraph(c.text), c.id);
});

test('play rule: no PDF hyphen, no two measures run together, nothing cut short', () => {
  assert.equal(G.pdfHyphen('Estudar a aplicação de um teto máximo para o valor da propi-'), true);
  assert.equal(G.pdfHyphen('Aumentar o número de casas-abrigo com implementa- ção em todo o território'), true);
  assert.equal(G.pdfHyphen('Clarificar a lei de maus- -tratos a animais para tornar inequívoco o conceito'), true);
  assert.equal(G.pdfHyphen('Promover o bem-estar animal e o apoio aos cuidadores de pessoas dependentes'), false);
  assert.equal(G.playBlock('Reforçar a fiscalização do cumprimento das regras de bem-estar animal nos centros de'), 'cut');
  assert.equal(G.playBlock('Melhorar a condição estrutural e o reforço de segurança sísmica dos equipamentos transferidos;'), 'cut');
  assert.equal(G.playBlock('Repor as Reservas de Guerra. 274. Incentivar uma Economia de Defesa nacional forte'), 'runson');
  for (const c of play) assert.ok(!G.pdfHyphen(c.text) && !G.runsOn(c.text) && !G.danglingEnd(c.text), c.id);
});

test('the file marks which quotes are dealable, and which themes are offered', () => {
  assert.ok(play.length > 1000);
  assert.deepEqual(G.offeredThemes(out.pledges, out.parties.map(p => p.code), out.themes.map(({ key, label }) => ({ key, label }))).map(({ key, min, offered }) => ({ key, min, offered })), out.themes.map(({ key, min, offered }) => ({ key, min, offered })));
});

test('D: a theme is offered when at least 5 of the 8 candidacies keep 6 or more dealable quotes in it; a thin one sits out', () => {
  assert.equal(G.PLAY_MIN_PER_THEME, 6); assert.equal(G.PLAY_MIN_CANDIDACIES, 5);
  const offered = out.themes.filter(t => t.offered);
  assert.ok(offered.length >= 9, `offered ${offered.length} of 14`);
  for (const t of out.themes) {
    const per = out.parties.map(p => play.filter(c => c.party === p.code && c.theme === t.key).length);
    const thin = out.parties.filter((p, i) => per[i] < G.PLAY_MIN_PER_THEME).map(p => p.code);
    assert.equal(t.offered, per.length - thin.length >= 5, t.key);
    assert.equal(t.min, Math.min(...per), t.key);
    assert.deepEqual(t.sitsOut, thin, t.key); assert.equal(t.playing, per.length - thin.length, t.key);
  }
});

const mkPledges = (counts, theme = 't') => Object.entries(counts).flatMap(([party, n]) => Array.from({ length: n }, (_, i) => ({ party, theme, id: `${party}${i}`, play: 1 })));
const EIGHT = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

test('D: a theme with 5 candidacies at 6+ is offered, with 4 it is not; the thin ones are named', () => {
  const themes = [{ key: 't', label: 'T' }];
  const five = G.offeredThemes(mkPledges({ A: 6, B: 9, C: 6, D: 7, E: 6, F: 5, G: 0, H: 2 }), EIGHT, themes)[0];
  assert.equal(five.offered, true); assert.equal(five.playing, 5); assert.deepEqual(five.sitsOut, ['F', 'G', 'H']); assert.equal(five.min, 0);
  const four = G.offeredThemes(mkPledges({ A: 6, B: 9, C: 6, D: 7, E: 5, F: 5, G: 0, H: 2 }), EIGHT, themes)[0];
  assert.equal(four.offered, false); assert.equal(four.playing, 4);
  const all = G.offeredThemes(mkPledges(Object.fromEntries(EIGHT.map(c => [c, 6]))), EIGHT, themes)[0];
  assert.equal(all.offered, true); assert.deepEqual(all.sitsOut, []);
});

/* ---- «Diz e faz» rule B: a clean list item may be dealt (word for word, capitalised on screen) ---- */
test('B: the four examples (two pass, one list item newly passes, one stays out) and the one that is over 22 words', () => {
  assert.equal(G.playBlock('Impõe-se o aumento geral dos salários de 15% (mínimo de 150 euros) no imediato'), null);
  assert.equal(G.playBlock('o aumento do salário mínimo para 1000€, já em Julho de 2025'), null);
  assert.equal(G.playBlock('assim com a universalização do abono de família'), 'cont');
  // 26 words: over the 22-word cap that every dealable quote keeps, list item or not.
  const long = 'uma actualização extraordinária das reformas garantindo já em 2025 um aumento, com efeitos a partir de Janeiro, em 5% e um valor mínimo de 70 euros';
  assert.equal(words(long), 26); assert.equal(G.playBlock(long), 'length');
});

test('B: a list item that opens with a noun phrase or an infinitive stands alone; any pointer or connective as first word does not', () => {
  const tail = 'aumento geral dos salários e das pensões nos próximos dois anos no país';
  for (const ok of [`o ${tail}`, `a promoção de ${tail}`, `os ${tail}`, `as ${tail}`, `um ${tail}`, `uma ${tail}`, `uns ${tail}`, `umas ${tail}`, `garantir o ${tail}`, `reforçar o ${tail}`, `reduzir o ${tail}`]) assert.equal(G.playBlock(ok), null, ok);
  for (const first of ['assim', 'bem como', 'e', 'ou', 'mas', 'também', 'ainda', 'ou seja', 'nomeadamente', 'designadamente', 'quer', 'tal como', 'assim como', 'com', 'sem', 'por', 'para', 'de', 'em', 'no', 'na', 'que', 'cujo', 'cuja', 'sendo', 'incluindo', 'garantindo', 'esse', 'este', 'essa', 'esta', 'esses', 'estes', 'o mesmo', 'os seus', 'as suas'])
    assert.notEqual(G.playBlock(`${first} ${tail}`), null, first);
});

test('B: a list item must end cleanly, balance its brackets and quotes, and keep every older rule', () => {
  const ok = 'o aumento do salário mínimo nacional para valores mais justos em todo o país';
  assert.equal(G.playBlock(ok), null);
  assert.equal(G.playBlock(ok + ' (e nas ilhas)'), null);
  for (const bad of [ok + ',', 'o aumento do salário mínimo nacional para valores mais justos em todo o', ok.replace('nacional', '(nacional'), ok.replace('nacional', '«nacional'), ok + ' e ainda mais ' + 'palavras '.repeat(8), 'o aumento da propi-', ok + '. 274. Incentivar outra coisa'])
    assert.notEqual(G.playBlock(bad), null, bad);
});

test('B: the text of a list item is never changed, and the file marks it `list: 1` beside `cont: 1` and `play: 1`', () => {
  const quote = 'o aumento do salário mínimo para 1000€, já em Julho de 2025';
  const f = { party: 'X', name: 'Partido X', parties: ['X'], entries: [{ id: 'a', page: 3, quote, subs: ['trabalho'] }] };
  const [card] = G.cardsOf(f, ['trabalho']).cards;
  assert.equal(card.text, quote); assert.deepEqual([card.play, card.list, card.cont], [1, 1, 1]);
  for (const c of out.pledges.filter(x => x.list)) { assert.equal(c.play, 1); assert.equal(c.cont, 1); assert.equal(G.playBlock(c.text), null, c.id); }
  for (const c of out.pledges.filter(x => x.play && !x.list)) assert.ok(!c.cont, c.id);
  // Rule B let 300+ list items into the duels; the curation (curatePlay) keeps only the chosen ones, so fewer remain, and still a real number.
  assert.ok(out.pledges.filter(x => x.list).length > 150, 'rule B adds a real number of quotes');
});

test('curation: duels deal game sentences (c: 3), topped up with the best «O que defendem» ones (c: 2) to 6 per theme, never the archive', () => {
  const p = (id, c, extra = {}) => ({ id, party: 'X', theme: 't', text: id, page: 1, play: 1, ...extra });
  const pledges = [p('g1'), p('g2'), p('d1'), p('d2'), p('d3'), p('d4'), p('d5'), p('a1', 0, { list: 1 })];
  const layers = { jogos: ['g1', 'g2'], defendem: { g1: 5, g2: 5, d1: 1, d2: 9, d3: 3, d4: 7, d5: 0 } };
  const topped = G.curatePlay(pledges, layers);
  assert.deepEqual(pledges.filter(x => x.play).map(x => x.id).sort(), ['d2', 'd3', 'd4', 'd1', 'g1', 'g2'].sort(), 'the two game ones and the four best others');
  assert.equal(topped, 4);
  assert.ok(!pledges.find(x => x.id === 'a1').play && !pledges.find(x => x.id === 'a1').list, 'an archive sentence is never dealt');
  assert.deepEqual(pledges.map(x => x.c ?? 0), [3, 3, 2, 2, 2, 2, 2, 0]);
  // The real file: every dealt quote is curated, and a candidacy below 6 in a theme has no curated quote left over.
  for (const c of out.pledges.filter(x => x.play)) assert.ok(c.c === 2 || c.c === 3, c.id);
  assert.ok(out.pledges.filter(x => x.play && x.c === 3).length > 900, 'the duels are mostly game sentences');
});

test('B (printed, not asserted): the 10 shortest list items newly allowed', () => {
  const shortest = out.pledges.filter(c => c.list).sort((a, b) => words(a.text) - words(b.text) || a.id.localeCompare(b.id)).slice(0, 10);
  console.log('Ten shortest list items newly dealable:\n' + shortest.map(c => `  ${c.party} ${c.theme} (${words(c.text)}): «… ${c.text}»`).join('\n'));
});

test('brokenWord also catches a first half that is no word at all («submari-nas»)', () => {
  const corpus = G.corpusOf([{ entries: [{ quote: 'as unidades de superfície nas marinhas bem-estar bem-estar bem-estar' }] }]);
  assert.equal(G.brokenWord('as unidades submari-nas', corpus), true);
  assert.equal(G.brokenWord('o bem-estar', corpus), false);
});
