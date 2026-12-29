import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { importTs } from './lib/ts.mjs';

/*
 * «A tua vida primeiro» (docs/arquivo/plano-vida-primeiro.md): the eight life cards are one fixed table (vida.ts). Every topic must exist
 * in the programmes file with enough speakers, every theme pick must be a real sub-theme with laws in the game, and three cards never
 * break the games' limits. Real data: web/public/programas/defendem.json, data/votes.json, data/candidaturas.json.
 */
const V = await importTs('src/app/features/vota-tu/vida.ts');
const PM = await importTs('src/app/features/vota-tu/percurso-prometem.ts');
const D = await importTs('src/app/features/vota-tu/vota-tu-data.ts');
const TH = await importTs('src/app/core/site/themes.ts');
const PUB = path.resolve(import.meta.dirname, '../../web/public');
const read = f => JSON.parse(fs.readFileSync(path.join(PUB, f), 'utf8'));
const def = read('programas/defendem.json');
const cf = read('data/candidaturas.json');
const data = D.buildVotaTuData(read('data/votes.json'), read('data/parties.json'), () => null, undefined, undefined, undefined, undefined, cf.candidaturas);
const units = cf.candidaturas.map(c => c.code);
const progOf = u => cf.candidaturas.find(c => c.code === u)?.programme ?? null;
const CODE = new Map(data.themes.map(t => [t.id, TH.committeeCode(t.name)]));
const inPick = (pick, l) => { const [t, s] = pick.split(':'); const f = TH.readThemeFilter(t, s ?? null); return TH.themeFilterOn(f) && TH.matchesCommittee(CODE.get(l.theme), f); };
const themeOfTopic = id => { const s = TH.THEME_SUBS.find(x => x.key === id.split('.')[0]); return s ? `${s.theme}:${s.key}` : null; };

test('eight cards, unique ids, each with an icon, a label, topics and picks', () => {
  assert.equal(V.VIDA.length, 8);
  assert.equal(new Set(V.VIDA.map(v => v.id)).size, 8);
  for (const v of V.VIDA) { assert.ok(v.icon && v.label, v.id); assert.ok(v.topics.length >= 1, v.id); assert.ok(v.picks.length >= 1, v.id); }
});

test('every topic exists in the programmes file, belongs to one of the card\'s picks, and has at least 2 programmes speaking', () => {
  const ids = new Set(def.themes.flatMap(t => t.topics.map(x => x.id)));
  const sp = PM.topicSpeakers(def, units, progOf);
  for (const v of V.VIDA) for (const t of v.topics) {
    assert.ok(ids.has(t), `${v.id}: ${t} not in defendem.json`);
    assert.ok(v.picks.includes(themeOfTopic(t)), `${v.id}: ${t} outside its picks`);
    assert.ok((sp[t] ?? 0) >= 2, `${v.id}: ${t} has ${sp[t] ?? 0} speakers`);
  }
});

test('every pick is a real sub-theme and every card reaches laws in the game', () => {
  for (const v of V.VIDA) {
    for (const p of v.picks) { const [t, s] = p.split(':'); assert.ok(TH.THEME_SUBS.some(x => x.key === s && x.theme === t), `${v.id}: ${p}`); }
    const n = data.all.filter(l => v.picks.some(p => inPick(p, l))).length;
    assert.ok(n >= 5, `${v.id}: only ${n} laws`);
  }
});

test('toggleLife: tap order, at most 3, unknown ids ignored', () => {
  let s = [];
  for (const id of ['casa', 'saude', 'salario', 'impostos']) s = V.toggleLife(s, id);
  assert.deepEqual(s, ['casa', 'saude', 'salario']);
  assert.deepEqual(V.toggleLife(s, 'saude'), ['casa', 'salario']);
  assert.deepEqual(V.toggleLife(['casa'], 'nada'), ['casa']);
});

test('picksOfLife: every card gets its first theme before any card gets a second, never more than 3', () => {
  assert.deepEqual(V.picksOfLife(['salario', 'casa', 'saude']), ['social:trabalho', 'economia:habitacao', 'social:saude']);
  assert.deepEqual(V.picksOfLife(['impostos', 'casa']), ['estado:financas', 'economia:habitacao']);
  assert.deepEqual(V.picksOfLife(['seguranca', 'imigracao']), ['seguranca:justica'], 'one committee, one pick');
  for (const a of V.VIDA) for (const b of V.VIDA) for (const c of V.VIDA) {
    const p = V.picksOfLife([a.id, b.id, c.id]);
    assert.ok(p.length >= 1 && p.length <= 3);
    for (const x of [a, b, c]) assert.ok(x.picks.some(k => p.includes(k)), `${a.id},${b.id},${c.id}: ${x.id} lost`);
  }
});

test('topicsOfLife: round-robin within the act-1 limits (4 topics, 3 themes): every picked card plays', () => {
  const ok = (taken, t) => PM.canPick(taken, t, themeOfTopic);
  assert.deepEqual(V.topicsOfLife(['salario', 'casa', 'saude'], ok), ['trabalho.salarios', 'habitacao.rendas', 'saude.sns', 'habitacao.compra']);
  for (const a of V.VIDA) for (const b of V.VIDA) for (const c of V.VIDA) {
    const ids = [...new Set([a.id, b.id, c.id])], t = V.topicsOfLife(ids, ok);
    assert.ok(t.length <= PM.N_ROUNDS);
    for (const id of ids) assert.ok(V.lifeCard(id).topics.some(x => t.includes(x)), `${ids}: ${id} has no topic`);
  }
});

test('lifeOfLaw: the picked cards a law belongs to, in tap order', () => {
  const law = data.all.find(l => inPick('seguranca:justica', l));
  assert.deepEqual(V.lifeOfLaw(['imigracao', 'casa', 'seguranca'], p => inPick(p, law)).map(v => v.id), ['imigracao', 'seguranca']);
  assert.deepEqual(V.lifeOfLaw(['casa'], p => inPick(p, law)), []);
});

/*
 * The strict filter (plano-percurso-pontos.md, 20-11-2026): «O teu percurso» deals a life card's laws by their TITLE (`match`), not by
 * committee. Pinned on real titles: the immigration card holds immigration and nothing else; every card has enough laws to play.
 */
test('match: every card reaches at least 10 laws of the pool by title, and the reviewed examples land where they should', () => {
  for (const v of V.VIDA) { const n = data.all.filter(l => V.isAbout(v, l.title)).length; assert.ok(n >= 10, `${v.id}: only ${n} laws`); }
  const imm = V.VIDA.find(v => v.id === 'imigracao'), din = V.VIDA.find(v => v.id === 'pensoes');
  for (const l of data.all.filter(l => imm.match.test(l.title))) assert.ok(!/animais|eleitoral|discrimina[çc][ãa]o/i.test(l.title), `immigration took: ${l.title.slice(0, 80)}`);
  assert.ok(data.all.some(l => /Lei da Nacionalidade/i.test(l.title) && imm.match.test(l.title)), 'the nationality law is immigration');
  assert.ok(!din.match.test('Suspensão provisória do processo'), '«suspensão» is not a pension');
  assert.ok(din.match.test('Aumenta o valor das pensões'), 'a pension is');
});
test('cardsOfTitle: the picked cards a title is about, in tap order; unknown ids ignored', () => {
  assert.deepEqual(V.cardsOfTitle(['casa', 'imigracao', 'nada'], 'Altera a Lei da Nacionalidade e o regime do arrendamento urbano').map(v => v.id), ['casa', 'imigracao']);
  assert.deepEqual(V.cardsOfTitle(['imigracao'], 'Proíbe o acorrentamento de animais de companhia'), []);
});

/*
 * The TAGS (the user's eight, 20-11-2026): every law keeps its official theme AND carries zero or more tags read off its title, so a reader who
 * picks a card gets laws that are about it, not every law of a wide committee. Pinned on real titles.
 */
test('tagsOfTitle: the reviewed examples land on the right cards, several tags allowed, none when nothing fits', () => {
  assert.deepEqual(V.tagsOfTitle('Altera o regime do arrendamento urbano'), ['casa']);
  assert.deepEqual(V.tagsOfTitle('Consagra o acesso à pensão de velhice aos 65 anos ou aos 40 anos de carreira contributiva'), ['pensoes']);
  assert.deepEqual(V.tagsOfTitle('Reduz o IRC e elimina o primeiro escalão da Derrama Estadual'), ['impostos']);
  assert.deepEqual(V.tagsOfTitle('Procede à redução da taxa de IVA aplicável aos atos médicos veterinários'), ['impostos']); // not Saúde: animals
  assert.deepEqual(V.tagsOfTitle('Cria o Programa Nacional de Deseucaliptização'), []);
  assert.ok(V.tagsOfTitle('Aprova a Carta dos Direitos da Pessoa Idosa').includes('pensoes'));
  assert.ok(!V.tagsOfTitle('Assegura a execução do Regulamento (UE) 2024/886, no que diz respeito às transferências a crédito imediatas em euro').includes('salario'), 'a bank transfer is not the cost of living');
});
/*
 * The panel run (20-11-2026, five testers, plano-percurso-pontos.md §6c): laws they flagged as NOT about the card they picked. Each one
 * now lands off that card, and the right ones stay on.
 */
test('tags: the panel\'s off-topic laws leave the card, the right ones stay', () => {
  const off = [
    ['seguranca', 'Criminaliza a prática da zoofilia reforçando a proteção animal e a tutela penal e contraordenacional'],
    ['seguranca', 'Confere mais justiça ao IRS jovem - nenhum jovem para trás'],
    ['seguranca', 'Estabelece medidas de apoio e indemnizações às vítimas de incêndios'],
    ['seguranca', 'Lei de prevenção e proteção contra a violência obstétrica'],
    ['seguranca', 'Proíbe o Estado de recorrer à arbitragem para resolução de litígios em matéria administrativa e fiscal'],
    ['seguranca', 'Proíbe a detenção de pessoas particularmente vulneráveis em Centros de Instalação Temporária e Espaços Equiparados'],
    ['impostos', 'Reforça o regime de representação equilibrada entre mulheres e homens nos órgãos de administração e de fiscalização das entidades do setor público empresarial e das empresas cotadas em bolsa'],
    ['impostos', 'Reconhece os guias de atletas com deficiência como agentes desportivos e atualiza a isenção de IRS das bolsas de formação desportiva'],
    ['impostos', 'Cria a tramitação simplificada dos processos judiciais tributários de reduzido valor'],
    ['saude', 'Alteração ao Estatuto da Ordem dos Nutricionistas'],
    ['saude', 'Direito à dispensa ao trabalho no dia da dádiva de sangue, alterando o Estatuto do Dador de Sangue'],
    ['saude', 'Obrigatoriedade da inclusão de advertências sobre o potencial de adição em todos os jogos de azar'],
    ['saude', 'Garante o pagamento a 100% do subsídio de doença nas situações de doença oncológica'],
    ['salario', 'Valoriza a dádiva regular de sangue através da atribuição de dias adicionais de férias'],
    ['salario', 'Cria incentivos para que as empresas atribuam seguros de saúde aos animais de companhia dos seus trabalhadores'],
    ['salario', 'Eliminação de portagens e fim da PPP na Ponte 25 de Abril e Ponte Vasco da Gama'],
    ['salario', 'Reposicionamento Justo na Carreira Docente e Garantia de Princípios Constitucionais e Europeus de Igualdade Profissional'],
    ['salario', 'Estabelece os termos e as condições de integração dos trabalhadores contratados ao abrigo do PRR ou de outros programas operacionais na Administração Pública'],
    ['salario', 'Agrava as coimas aplicáveis às contraordenações aeronáuticas civis e proíbe os voos noturnos'],
    ['pensoes', 'Reforma para a construção e aumento de oferta de habitação'],
    ['pensoes', 'Garante o acesso dos trabalhadores-estudantes ao abono de família, a bolsas de ensino superior e a pensões de sobrevivência'],
    ['casa', 'Autoriza o Governo a criar Processo Especial de Venda de Coisa Imóvel Indivisa e a alterar o Código Civil e o Código de Processo Civil'],
    ['casa', 'Isenta de mais valia o investimento em habitação em cooperativa de propriedade coletiva'],
    // resolutions, tagged since «Às claras» (2026-11-23): «imposto» as a participle, the State paying its suppliers, blood donors
    ['impostos', 'Recomenda ao Governo que condene o bloqueio imposto a Cuba e denuncie o recrudescimento da instabilidade na ilha'],
    ['impostos', 'Recomenda ao Governo a rejeição do plano de intervenção e transição imposto pelos Estados Unidos da América na Venezuela'],
    ['impostos', 'Recomenda ao Governo que Acelere o Objetivo de Pagamento de Faturas a 30 Dias por Parte do Estado'],
    ['impostos', 'Recomenda ao Governo que adote um plano de emergência para a reforma estrutural da jurisdição administrativa e fiscal'],
    ['filhos', 'Recomenda ao Governo a criação de mecanismos de fidelização de dadores jovens para a revitalização das reservas de sangue'],
    ['filhos', 'Recomenda ao Governo o reforço do modelo de sensibilização dos jovens para a Defesa Nacional']
  ];
  for (const [id, t] of off) assert.ok(!V.tagsOfTitle(t).includes(id), `${id} took: ${t.slice(0, 70)}`);
  const on = [
    ['seguranca', 'Aumenta a moldura penal do crime de incêndio florestal e equipara os incendiários a terroristas'],
    ['seguranca', 'Reforça os mecanismos de proteção das vítimas de violência doméstica e autonomiza o crime de feminicídio'],
    ['casa', 'Introduz medidas de celeridade no julgamento de processos relacionados com a ocupação ilegal de imóveis'],
    ['impostos', 'Adequa o regime fiscal aplicável aos rendimentos das pessoas com deficiência'],
    ['salario', 'Consagra o direito ao pagamento do subsídio de refeição no Código do Trabalho'],
    ['salario', 'Reduz o IVA do gás para 6%'],
    ['saude', 'Valorização da carreira médica no Serviço Nacional de Saúde'],
    // the owner, 20-11-2026: sick pay is paid for time off work, so it is Trabalho, not Saúde; veterans' pensions stay in Reforma
    ['salario', 'Garante o pagamento a 100% do subsídio de doença nas situações de doença oncológica'],
    ['salario', 'Acresce direitos laborais aos trabalhadores com doença oncológica'],
    ['salario', 'Reforça os direitos laborais em matéria de parentalidade, saúde, bem-estar e conciliação da vida profissional, pessoal e familiar, incluindo a prestação de cuidados a animais de companhia'],
    ['pensoes', 'Aumenta o valor relativo ao Complemento Especial de Pensão dos Antigos Combatentes'],
    ['imigracao', 'Cria a Unidade Nacional de Estrangeiros e Fronteiras, na Polícia de Segurança Pública']
  ];
  for (const [id, t] of on) assert.ok(V.tagsOfTitle(t).includes(id), `${id} missed: ${t.slice(0, 70)}`);
});

/*
 * Owner 21-12-2026: a card's laws are the laws its title rule tags, in ANY committee (the game dropped the committee filter), so every law
 * a card holds must be about it and the misses are fixed in the words. Pinned on real titles of the game's pool.
 */
test('tags without the committee filter: the misses are in, the wrong words stay out, a law may carry two tags', () => {
  const on = [
    ['pensoes', 'Aprova a Carta dos Direitos da Cidadania Sénior'],
    ['seguranca', 'Altera as regras de suspensão provisória do processo relativamente a processos por crime de violência doméstica, garantindo mais direitos à vítima'],
    ['salario', 'Reconhece a profissão de bombeiro como de risco e desgaste rápido'],
    ['salario', 'Cria o suplemento de agente único de transporte coletivos'],
    ['filhos', 'Aproxima o regime de mobilidade por doença à sua natureza de proteção e equipara a prioridade dos docentes cuidadores de filhos com deficiência profunda'],
    ['filhos', 'Aumenta o montante do subsídio de funeral em caso de morte de menor de 18 anos ou de pessoas com deficiência'],
    ['saude', 'Lei de prevenção e proteção contra a violência obstétrica'],
    ['impostos', 'Isenta de mais valia o investimento em habitação em cooperativa de propriedade coletiva'],
    ['casa', 'Facilita a amortização e a transferência do crédito à habitação própria e permanente']
  ];
  for (const [id, t] of on) assert.ok(V.tagsOfTitle(t).includes(id), `${id} missed: ${t.slice(0, 70)}`);
  const off = [
    ['pensoes', 'Limita a acumulação de subvenções e elimina regimes especiais de aposentação dos titulares de cargos políticos e equiparados'],
    ['impostos', 'Cria a contribuição extraordinária sobre as subvenções mensais vitalícias dos ex-titulares de cargos políticos, consignada à Segurança Social'],
    ['impostos', 'Aprova o novo Estatuto do Mecenato Cultural, revogando o artigo 62.º-B, do Estatuto dos Benefícios Fiscais'],
    ['saude', 'Proíbe a venda de bilhetes de lotarias e de lotaria instantânea nos estabelecimentos de saúde'],
    ['salario', 'Autoriza o Governo a aprovar um regime jurídico que regula determinados aspetos da organização do tempo de trabalho dos trabalhadores móveis em atividades de transporte rodoviário'],
    ['salario', 'Reforça e alarga o direito ao esquecimento e as proteções ao consumidor em matéria de contratação de seguros relacionados com créditos']
  ];
  for (const [id, t] of off) assert.ok(!V.tagsOfTitle(t).includes(id), `${id} took: ${t.slice(0, 70)}`);
  assert.deepEqual(V.tagsOfTitle('Reduz o IVA do gás para 6%'), ['salario', 'impostos'], 'two tags');
});
test('tags: every card tags at least 20 laws of the pool and most laws carry a tag', () => {
  for (const v of V.VIDA) { const n = data.all.filter(l => V.isAbout(v, l.title)).length; assert.ok(n >= 20, v.id + ': only ' + n + ' laws'); }
  const tagged = data.all.filter(l => V.tagsOfTitle(l.title).length).length;
  // 60%, not 70%: after the panel run (20-11-2026) a tag must be what the reader means by the card; animals, parish borders, Lusa or
  // defence have no card, and loose words («justiça», «fiscalização», «vítimas») that reached 70% put the wrong laws on the cards.
  assert.ok(tagged / data.all.length >= 0.6,'only ' + tagged + ' of ' + data.all.length + ' laws tagged');
});

const SC = await importTs('src/app/features/vota-tu/scoring.ts');
test('the Funil deal with life cards picked: every card is TAGGED with a picked card (a committee is too wide), the cards taking turns', () => {
  const byDate = (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id);
  const lifeRank = (life, l) => (life.some(id => V.isAbout(V.lifeCard(id), l.title)) ? 2 : 0);
  const env = { byDate, cands: cf.candidaturas, all: data.all, lifeRank, inPick, inPicks: (ps, l) => ps.some(p => inPick(p, l)), lifeTag: (id, l) => V.isAbout(V.lifeCard(id), l.title) };
  for (const life of [['casa'], ['casa', 'saude'], ['impostos', 'pensoes', 'imigracao']]) {
    const deck = SC.dealFunnelDeck(env, V.picksOfLife(life), 8, life);
    assert.equal(deck.length, 8, life.join());
    for (const l of deck) assert.ok(life.some(id => V.isAbout(V.lifeCard(id), l.title)), `${life.join()}: «${l.title.slice(0, 70)}» is not about the card`);
    if (life.length > 1) for (const id of life) assert.ok(deck.some(l => V.isAbout(V.lifeCard(id), l.title)), `${id} never dealt`);
  }
});
