// Escolhe, das frases dos programas, as que «O que defendem» e os jogos mostram por omissão (aplicada a 2026-12-18, docs/frases-curadoria-2026-12-18.md).
// Só escreve em .tmp-programas/curadoria/, com --write em tools/programas/curadoria-camadas.json (que defendem-data.mjs e game-cards.mjs leem) e com --html em docs/prototipos/
// Parte da auditoria (tools/programas/audit-frases.mjs, docs/frases-programas-auditoria-2026-12-18.md): usa o nível suave dela.
//   node tools/programas/curadoria-frases.mjs          → contagens no terminal + .tmp-programas/curadoria/*.json
//   node tools/programas/curadoria-frases.mjs --html   → também a página de revisão docs/prototipos/curadoria-grelha.html
//   node tools/programas/curadoria-frases.mjs --write  → também tools/programas/curadoria-camadas.json, o ficheiro que defendem-data.mjs e game-cards.mjs leem
//   node tools/programas/curadoria-frases.mjs --ler    → também .tmp-programas/curadoria/ler-grelha.txt (as escolhas da grelha, para ler)
// Três camadas, sempre as frases do programa palavra por palavra (CARD_RULES):
//   1 Arquivo       todas (defendem.json, como hoje).
//   2 O que defendem as melhores por partido × tópico: CAP_DEFENDEM (CAP_DEFENDEM_VIDA nos tópicos de «A tua vida»);
//                    as que não têm tópico entram como «Outras» do tema, OUTRAS por partido × tema.
//   3 Jogos          só tópicos dos jogos (os de «A tua vida» + os TOPICOS_POR_AREA mais partilhados de cada área do Parlamento),
//                    frases limpas (nível estrito também), ≤ 22 palavras, sem nome de partido; CAP_JOGO (CAP_JOGO_VIDA) por partido × tópico.
//                    A 1.ª de cada célula é a da grelha (1 frase por partido e tópico).
// A leitura de uma pessoa só pode trocar uma escolha por outra frase da MESMA célula, ou tirar uma frase: fica em curadoria-escolhas.json.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { results, final, groupKeep, PARTIES } from './audit-frases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const OUT = path.join(root, '.tmp-programas', 'curadoria');
const read = p => JSON.parse(readFileSync(path.join(root, p), 'utf8'));
const defendem = read('web/public/programas/defendem.json');
const CHOICES = path.join(here, 'curadoria-escolhas.json');
const choices = existsSync(CHOICES) ? JSON.parse(readFileSync(CHOICES, 'utf8')) : { swaps: [], out: [] };

/* ================= LIMIARES ================= */
const ENV = (process.env.CURADORIA_CAPS ?? '').split(',').map(Number); // só para comparar tamanhos: CURADORIA_CAPS=4,8,3
export const CAP_DEFENDEM = ENV[0] || 4, CAP_DEFENDEM_VIDA = ENV[1] || 8, OUTRAS = ENV[2] || 3;
export const CAP_JOGO = 3, CAP_JOGO_VIDA = 5, TOPICOS_POR_AREA = 3, PLAY_MAX_WORDS = 22, MAX_WORDS = 35, MIN_PARTIDOS = 6;
/** Tópicos que entram sempre nos jogos (assunto quente de defendem.json → hot), mesmo que outro da área tenha mais partidos. */
export const FIXOS = ['justica.corrupcao'];
export const GAME_PARTIES = PARTIES.filter(p => p !== 'ADN'); // NOT_IN_GAMES (game-cards.mjs)
/** Os tópicos das cartas de «A tua vida» (web/src/app/features/vota-tu/vida.ts), pela ordem dos cartões. */
export const VIDA = {
  casa: ['habitacao.rendas', 'habitacao.compra'], saude: ['saude.sns', 'saude.primarios', 'saude.urgencias'],
  salario: ['trabalho.salarios', 'economia.energia', 'economia.consumidores'], impostos: ['financas.irs'], pensoes: ['trabalho.pensoes'],
  filhos: ['educacao.pre', 'educacao.escola'], seguranca: ['justica.policia'], imigracao: ['justica.imigracao']
};
const VIDA_TOPICS = new Set(Object.values(VIDA).flat());
export const THEMES = defendem.themes.map(t => ({ key: t.key, label: t.label, topics: t.topics.map(x => ({ id: x.id, label: x.label })) }));
const TOPIC_LABEL = new Map(THEMES.flatMap(t => t.topics.map(x => [x.id, x.label])));

/* ================= IMPORTÂNCIA (só sinais que o código verifica) ================= */
const frozen = Object.fromEntries(PARTIES.map(p => { const f = read(`tools/frozen/programas/${p}.json`); return [p, f.entries]; }));
const headingOf = new Map(PARTIES.flatMap(p => frozen[p].map(x => [x.id, x.heading ?? ''])));
/** As secções de resumo que o próprio partido pôs à frente (as suas medidas-bandeira). Só cinco programas as têm. */
export const RESUMO = { AD: /^Medidas emblemáticas/, PS: /^2\.2\. Cenário Macroeconómico e as Opções de Política/, PCP: /^(?:Soluções para problemas urgentes|Compromisso Eleitoral do PCP)/, BE: /^Fazer o que nunca foi feito/, CH: /^AS NOSSAS PRIORIDADES/ };
/** Quantas vezes o partido escreveu a mesma promessa (cópias exatas R2 + quase-duplicados lidos R9): conta na que fica. */
const repeats = new Map();
for (const r of results) { const k = r.suave.hits.R2; if (k) repeats.set(k, (repeats.get(k) ?? 0) + 1); }
for (const g of groupKeep.suave) repeats.set(g.keep, (repeats.get(g.keep) ?? 0) + g.drop.length);
export const ACTION = /^(?:Criar|Abolir|Acabar|Eliminar|Extinguir|Proibir|Reduzir|Baixar|Aumentar|Subir|Isentar|Duplicar|Construir|Contratar|Revogar|Legalizar|Descriminalizar|Fixar|Limitar|Congelar|Introduzir|Instituir|Alargar|Taxar|Tributar|Privatizar|Nacionalizar|Garantir que|Tornar (?:obrigatóri|gratuit)|Pôr fim|Repor|Recuperar|Atualizar|Generalizar|Universalizar|Implementar|Lançar|Assegurar a gratuitidade|Estabelecer)\b/u;
const UNIT_VALUE = /\d+(?:[.,]\d+)?\s*(?:%|€|euros?|milhões|mil\b|anos?\b|dias?\b|horas?\b|meses\b|semanas\b)|€\s*\d/giu;
const nWords = q => q.trim().split(/\s+/).length;
/** Uma frase que não se lê sozinha (playtest 2026-12-18): começa a meio («e que…», «ou com…», «a promoção…», «criando…»; uma lista em minúsculas que começa por um verbo, «criar…», lê-se sozinha), aponta para a anterior
 *  («Para concretizar esta redução…», «Assim,…») ou só anuncia («A Iniciativa Liberal propõe, assim, …»). Fica no programa e em «Todas»;
 *  aqui só desce na ordem, e nunca abre uma célula (LEAD_OK). */
export const LEANS = /^(?:(?:a|o|as|os|um|uma|uns|umas|e|ou|mas|que|com|sem|de|da|do|das|dos|em|na|no|nas|nos|num|numa|ao|aos|à|às|para|por|pela|pelo|pelas|pelos|se|é|são|foi|cujo|cuja|onde|quando|como|sendo|nomeadamente|designadamente|incluindo|bem|seja|tal|tais|isto|isso|esta|este|estas|estes|essa|esse)(?![\p{L}\d])|\p{Ll}\p{L}*(?:ando|endo|indo)(?![\p{L}])|(?:E|Ou|Mas|Que|Assim|Também|Além disso|Por isso|Para isso|Deste modo|Desta forma|Neste|Nesta|Nesse|Nessa|Nestes|Nestas|Tal|Tais|Isto|Isso|Esta|Este|Estas|Estes|Essa|Esse|Essas|Esses|Para concretizar|Nesse sentido|Neste sentido|Nesta linha|Neste âmbito|Neste contexto|Em particular|Por outro lado|Por último|Finalmente|Igualmente)(?![\p{L}\d]))/u;
const BACKREF = /\b(?:esta|estas|este|estes|essa|essas|esse|esses|tal|tais)\s+(?:redução|reduções|medida|medidas|proposta|propostas|reforma|reformas|fase|fases|mudança|mudanças|alteração|alterações|transição|estratégia|abordagem|visão|lógica|solução|soluções|via|forma|revogação|revogações|meta|metas|ideia|opção|iniciativa|iniciativas)\b|\b(?:propõe|propomos|defende|defendemos|pretende|pretendemos),\s*(?:assim|por isso|portanto)\b/iu;
export const leans = q => LEANS.test(q.trim()) || BACKREF.test(q);
/** O texto que a página mostra (defendem.json), que pode ser o original sem as reparações da auditoria: é esse que tem de se ler sozinho. */
const SHOWN = new Map(defendem.entries.map(e => [e.i, e.q]));
const leansShown = r => leans(r.suave.shown) || leans(SHOWN.get(r.id) ?? r.suave.shown);
/** A nota de cada frase: os sinais, para a tabela e a página de revisão mostrarem porquê. */
export function score(r) {
  const q = r.suave.shown, s = {};
  const rep = repeats.get(r.id) ?? 0; if (rep) s.repete = 3;
  if (RESUMO[r.p]?.test(headingOf.get(r.id) ?? '')) s.resumo = 2;
  const vals = q.match(UNIT_VALUE)?.length ?? 0; if (vals) s.valores = 2 * Math.min(vals, 2);
  if (ACTION.test(q)) s.acao = 1;
  if (/^\p{Lu}/u.test(q)) s.inteira = 0.5;
  if (leansShown(r)) s.remete = -4;
  if (!final(r, 'estrito')) s.naoEstrito = -2;
  if (r.suave.fixes.R8) s.estuda = -3;
  if (nWords(q) > 35) s.longa = -1;
  return { total: Object.values(s).reduce((a, b) => a + b, 0), s };
}

/** O encaixe no tópico, por célula: as palavras do próprio tópico (defendem.json, as mesmas da página) na frase, e +1 se é o 1.º tópico dela.
 *  Sem nenhuma palavra do tópico, a frase só lá está pelo contexto (p. ex. «plásticos» no SNS): −2. */
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const TOPIC_RX = new Map(defendem.themes.flatMap(t => t.topics.filter(x => x.s).map(x => [x.id, new RegExp('(?<![a-z0-9])(?:' + fold(x.s) + ')', 'gu')])));
export function fit(r, t) {
  const rx = TOPIC_RX.get(t); if (!rx) return { total: 0, s: {} };
  const s = {}, n = new Set((fold(r.suave.shown).match(rx) ?? []).map(m => m.slice(0, 6))).size;
  if (n) s.tema = Math.min(n, 2); else s.foraDoTema = -2;
  // A palavra do tópico logo no começo: a frase é sobre o tópico, não o refere de passagem (IRC no fim de uma frase sobre finanças locais).
  rx.lastIndex = 0; if (n && rx.test(fold(r.suave.shown).split(/\s+/).slice(0, 10).join(' '))) s.cedo = 1; rx.lastIndex = 0;
  if (r.a[0] === t) s.principal = 1;
  return { total: Object.values(s).reduce((a, b) => a + b, 0), s };
}

/* ================= CAMADA 2: O que defendem ================= */
const OUT_IDS = new Set((choices.out ?? []).map(o => o.id));
for (const o of choices.out ?? []) if (!results.some(r => r.id === o.id)) throw new Error('id em falta em «out»: ' + o.id);
/**
 * Dono, 21-12-2026 («verifica que estão todas boas para produção»): o que «Principais» e os jogos mostram tem de se ler sozinho e sem
 * defeitos do PDF. Antes só descia na ordem (−4), e 178 frases assim estavam à vista («promovendo também…», «à inclusão dos militares…»).
 * Agora ficam só em «Todas»: (1) começa a meio (LEANS, menos o artigo: «a criação de contas…» é um item de lista e lê-se com a
 * maiúscula que a página lhe põe, `showQuote`); (2) uma palavra partida pelo PDF («Coordena- dor», «Esta-do»).
 */
const ARTICLE = /^(?:a|o|as|os|um|uma|uns|umas)\s/iu;
export const midSentence = q => leans(q) && !ARTICLE.test(q.trim()) || /^\p{L}+(?:ando|endo|indo)(?![\p{L}])/u.test(q.trim());
const VOCAB = new Set(defendem.entries.flatMap(e => e.q.toLowerCase().match(/\p{L}+/gu) ?? []));
const CLITIC = /^(?:se|lhe|lhes|o|a|os|as|lo|la|los|las|no|na|nos|nas|me|te|vos)$/u;
export const pdfSplit = q => /\p{L}- (?!e |ou )\p{Ll}/u.test(q)
  || [...q.matchAll(/(\p{L}+)-(\p{Ll}+)/gu)].some(([, a, b]) => !CLITIC.test(b) && VOCAB.has((a + b).toLowerCase()));
/** Só para os jogos: abre com um bocado em maiúsculas («REDUÇÃO CORRESPONDENTE DA DÍVIDA…»), que num cartão parece um grito. */
export const shouts = q => /^[\p{Lu}\d\s,.%€()–-]{20,}/u.test(q.trim());
const shownOk = r => ![r.suave.shown, SHOWN.get(r.id) ?? r.suave.shown].some(q => midSentence(q) || pdfSplit(q));
const soft = results.filter(r => final(r, 'suave') && !OUT_IDS.has(r.id) && shownOk(r));
for (const r of soft) r.nota = score(r);
/** A nota de uma frase numa célula: a sua nota + o encaixe no tópico da célula. */
export const cellNote = (r, t) => r.nota.total + fit(r, t).total;
/** As células partido × tópico (uma frase entra em todos os seus tópicos, como na página) e partido × «Outras» do tema. */
function cells(rows, topicsOf) { const m = new Map(); for (const r of rows) for (const t of topicsOf(r)) { const k = `${r.p}|${t}`; (m.get(k) ?? m.set(k, []).get(k)).push(r); }
  for (const [k, v] of m) { const t = k.split('|')[1]; v.sort((a, b) => cellNote(b, t) - cellNote(a, t) || a.g - b.g || a.id.localeCompare(b.id));
    let j = v.findIndex(r => leadOk(r, t)); if (j < 0) j = v.findIndex(r => !leansShown(r)); if (j > 0) v.unshift(...v.splice(j, 1)); } return m; }
/** Pode abrir uma célula (ser a 1.ª frase que se lê do partido no tópico): lê-se sozinha e tem uma palavra do próprio tópico.
 *  Sem nenhuma assim, abre a melhor que pelo menos se lê sozinha. */
export const leadOk = (r, t) => !leansShown(r) && (t.endsWith('.outras') || !fit(r, t).s.foraDoTema);
/** As trocas da leitura (só células dos jogos): a «in» vai para o lugar da «out»; se a «out» saiu de vez («out»), a «in» passa a 1.ª. */
const swapIn = (cell, list) => { for (const sw of choices.swaps ?? []) if (sw.cell === cell) { const j = list.findIndex(r => r.id === sw.in), i = OUT_IDS.has(sw.out) ? 0 : list.findIndex(r => r.id === sw.out); if (i < 0 || j < 0) throw new Error(`troca inválida em ${cell}: ${sw.out} → ${sw.in}`); const [x] = list.splice(j, 1); list.splice(i, 0, x); } return list; };
const defCells = cells(soft, r => r.a.length ? r.a : [`${r.t[0]}.outras`]);
export const camada2 = new Set();
for (const [k, list] of defCells) { const t = k.split('|')[1]; const cap = t.endsWith('.outras') ? OUTRAS : VIDA_TOPICS.has(t) ? CAP_DEFENDEM_VIDA : CAP_DEFENDEM; for (const r of list.slice(0, cap)) camada2.add(r.id); }

/* ================= CAMADA 3: jogos ================= */
const clean = soft.filter(r => final(r, 'estrito') && !shouts(SHOWN.get(r.id) ?? r.suave.shown) && !r.named && !r.suave.fixes.R8 && nWords(r.suave.shown) <= PLAY_MAX_WORDS && GAME_PARTIES.includes(r.p));
const gameAll = cells(clean, r => r.a);
/** Reserva: célula vazia no nível estrito → a melhor frase do nível suave que cabe no jogo (≤ 22 palavras, sem nome, sem «estuda»). */
const spare = cells(soft.filter(r => !clean.includes(r) && !shouts(SHOWN.get(r.id) ?? r.suave.shown) && !r.named && !r.suave.fixes.R8 && nWords(r.suave.shown) <= PLAY_MAX_WORDS && GAME_PARTIES.includes(r.p)), r => r.a);
/** 2.ª reserva: ainda vazia → a melhor até MAX_WORDS (o limite das cartas, game-cards.mjs), marcada «longa». */
const spareLong = cells(soft.filter(r => !shouts(SHOWN.get(r.id) ?? r.suave.shown) && !r.named && !r.suave.fixes.R8 && nWords(r.suave.shown) > PLAY_MAX_WORDS && nWords(r.suave.shown) <= MAX_WORDS && GAME_PARTIES.includes(r.p)), r => r.a);
const levelOf = k => gameAll.get(k) ? null : spare.get(k) ? 'reserva' : spareLong.get(k) ? 'longa' : null;
const cellList = k => gameAll.get(k) ?? spare.get(k) ?? spareLong.get(k) ?? [];
const partiesIn = t => GAME_PARTIES.filter(p => gameAll.get(`${p}|${t}`)?.length).length;
/** Os tópicos dos jogos: os de «A tua vida» e, em cada área, os TOPICOS_POR_AREA que mais partidos cobrem (≥ MIN_PARTIDOS; empate: mais frases). */
export const GAME_TOPICS = [];
for (const th of THEMES) {
  const ranked = th.topics.map(x => x.id).filter(id => partiesIn(id) >= MIN_PARTIDOS)
    .sort((a, b) => partiesIn(b) - partiesIn(a) || GAME_PARTIES.reduce((n, p) => n + (gameAll.get(`${p}|${b}`)?.length ?? 0) - (gameAll.get(`${p}|${a}`)?.length ?? 0), 0));
  const fixed = th.topics.map(x => x.id).filter(id => VIDA_TOPICS.has(id) || FIXOS.includes(id));
  for (const id of [...fixed, ...ranked.filter(id => !fixed.includes(id)).slice(0, TOPICOS_POR_AREA - fixed.filter(id => FIXOS.includes(id)).length)]) GAME_TOPICS.push({ id, theme: th.key, vida: VIDA_TOPICS.has(id), parties: partiesIn(id) });
}
export const camada3 = new Map(); // id → { cell, rank }
export const grid = {};           // tópico → partido → frase (rank 1) | null
for (const { id: t } of GAME_TOPICS) {
  grid[t] = {};
  for (const p of GAME_PARTIES) {
    const k = `${p}|${t}`, list = swapIn(k, [...cellList(k)]).slice(0, VIDA_TOPICS.has(t) ? CAP_JOGO_VIDA : CAP_JOGO);
    list.forEach((r, i) => { if (!camada3.has(r.id)) camada3.set(r.id, { cell: k, rank: i + 1, ...(levelOf(k) ? { nivel: levelOf(k) } : {}) }); });
    grid[t][p] = list[0] ?? null;
  }
}

/** O que aparece num jogo também aparece em «O que defendem» (quem joga e vai ver o partido encontra a frase). */
export const fromGames = [...camada3.keys()].filter(id => !camada2.has(id));
for (const id of fromGames) camada2.add(id);
/** A 1.ª frase de cada partido em cada tópico de «O que defendem»: a da grelha nos tópicos dos jogos (se se lê sozinha); nos outros, a melhor da célula. */
export const lider = {};
for (const [k, list] of defCells) {
  const [p, t] = k.split('|'); if (t.endsWith('.outras')) continue;
  // A da grelha só se se lê sozinha: a grelha só pode usar frases curtas (≤ 22 palavras); a página pode abrir com uma mais longa e inteira.
  const g = grid[t]?.[p], r = g && !leansShown(g) ? g : list.find(x => camada2.has(x.id) && !leansShown(x)) ?? g ?? list.find(x => camada2.has(x.id));
  if (r) (lider[t] ??= {})[p] = r.id;
}

/* ================= CONTAGENS ================= */
const count = (ids, p) => [...ids].filter(id => id.startsWith(p + '-')).length;
export const table = Object.fromEntries([...PARTIES, 'TOTAL'].map(p => {
  const all = p === 'TOTAL' ? results : results.filter(r => r.p === p);
  const c2 = p === 'TOTAL' ? camada2.size : count(camada2, p), c3 = p === 'TOTAL' ? camada3.size : count(camada3.keys(), p);
  const g = p === 'TOTAL' ? Object.values(grid).flatMap(Object.values).filter(Boolean).length : Object.values(grid).filter(row => row[p]).length;
  return [p, { arquivo: all.length, suave: all.filter(r => final(r, 'suave')).length, defendem: c2, '% arq.': Math.round(100 * c2 / all.length) + ' %', jogos: GAME_PARTIES.includes(p) || p === 'TOTAL' ? c3 : '—', grelha: GAME_PARTIES.includes(p) || p === 'TOTAL' ? g : '—' }];
}));
export const themeTable = Object.fromEntries(THEMES.map(th => [th.key, Object.fromEntries(PARTIES.map(p => [p, results.filter(r => r.p === p && r.t[0] === th.key && camada2.has(r.id)).length]))]));
const signals = {}; for (const r of soft) for (const k of Object.keys(r.nota.s)) signals[k] = (signals[k] ?? 0) + 1;
const signals2 = {}; for (const r of soft.filter(r => camada2.has(r.id))) for (const k of Object.keys(r.nota.s)) signals2[k] = (signals2[k] ?? 0) + 1;
export const holes = GAME_TOPICS.flatMap(({ id }) => GAME_PARTIES.filter(p => !grid[id][p]).map(p => ({ topic: id, p, soft: soft.filter(r => r.p === p && r.a.includes(id)).length })));

mkdirSync(OUT, { recursive: true });
const pick = (r, t) => ({ id: r.id, p: r.p, g: r.g, t: r.t, a: r.a, q: r.suave.shown, nota: t ? cellNote(r, t) : r.nota.total, sinais: t ? { ...r.nota.s, ...fit(r, t).s } : r.nota.s });
writeFileSync(path.join(OUT, 'camada2-defendem.json'), JSON.stringify({ about: 'Ids de defendem.json que «O que defendem» mostra por omissão.', caps: { CAP_DEFENDEM, CAP_DEFENDEM_VIDA, OUTRAS }, ids: [...camada2].sort() }, null, 1));
writeFileSync(path.join(OUT, 'camada3-jogos.json'), JSON.stringify({ about: 'Frases dos jogos: célula partido|tópico e posição (1 = grelha).', caps: { CAP_JOGO, CAP_JOGO_VIDA, PLAY_MAX_WORDS }, topics: GAME_TOPICS, picks: [...camada3].map(([id, v]) => ({ id, ...v })) }, null, 1));
writeFileSync(path.join(OUT, 'grelha.json'), JSON.stringify(Object.fromEntries(Object.entries(grid).map(([t, row]) => [t, Object.fromEntries(Object.entries(row).map(([p, r]) => [p, r && pick(r, t)]))])), null, 1));
writeFileSync(path.join(OUT, 'tabelas.json'), JSON.stringify({ table, themeTable, signals, signals2, holes }, null, 1));

/** O ficheiro das camadas (versionado): o que os geradores leem. Ids de defendem.json; nada de texto. */
export function layers() {
  const byId = new Map(soft.map(r => [r.id, r]));
  const defendem = Object.fromEntries([...camada2].sort().map(id => [id, byId.get(id).nota.total]));
  const jogos = [...camada3.keys()].sort();
  const grelha = Object.fromEntries(Object.entries(grid).map(([t, row]) => [t, Object.fromEntries(Object.entries(row).filter(([, r]) => r).map(([p, r]) => [p, r.id]))]));
  return { about: 'Gerado por tools/programas/curadoria-frases.mjs --write (docs/frases-curadoria-2026-12-18.md). defendem: ids que «O que defendem» mostra por omissão, com a nota; jogos: ids da camada dos jogos (todos estão também em defendem); grelha: tópico → partido → id (a 1.ª frase de cada célula dos jogos); lider: tópico → partido → id (a 1.ª frase de cada célula de «O que defendem», a da grelha onde há). Não editar à mão: mudar curadoria-escolhas.json e voltar a gerar.', caps: { CAP_DEFENDEM, CAP_DEFENDEM_VIDA, OUTRAS, CAP_JOGO, CAP_JOGO_VIDA }, defendem, jogos, grelha, lider };
}
if (process.argv.includes('--write')) writeFileSync(path.join(here, 'curadoria-camadas.json'), JSON.stringify(layers(), null, 1) + '\n');

if (process.argv.includes('--ler')) {
  const lines = [];
  for (const { id: t, vida, parties } of GAME_TOPICS) {
    lines.push(`\n### ${t} — ${TOPIC_LABEL.get(t)}${vida ? ' [vida]' : ''} (${parties}/8)`);
    for (const p of GAME_PARTIES) { const k = `${p}|${t}`, list = cellList(k), lv = levelOf(k); lines.push(`${p}: ${list.length ? '' : '— sem frase'}`); list.slice(0, 4).forEach((r, i) => lines.push(`  ${i + 1}. [${r.id} ${cellNote(r, t)}${lv ? ' ' + lv.toUpperCase() : ''}] ${r.suave.shown}`)); }
  }
  writeFileSync(path.join(OUT, 'ler-grelha.txt'), lines.join('\n'));
}

if (process.argv.includes('--html')) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sig = s => Object.entries(s).map(([k, v]) => `<i class="${v < 0 ? 'neg' : ''}">${k}</i>`).join('');
  const rows = GAME_TOPICS.map(({ id, theme, vida, parties }) => `<tr data-vida="${vida}"><th><b>${esc(TOPIC_LABEL.get(id))}</b><small>${esc(THEMES.find(t => t.key === theme).label)}${vida ? ' · A tua vida' : ''} · ${parties}/8</small></th>${GAME_PARTIES.map(p => { const r = grid[id][p];
    return r ? `<td${camada3.get(r.id)?.nivel ? ` class="res ${camada3.get(r.id).nivel}"` : ''}><p>${esc(r.suave.shown)}</p><small>${r.id} · p. ${r.g} · nota ${cellNote(r, id)}</small><span>${sig({ ...r.nota.s, ...fit(r, id).s })}</span></td>` : '<td class="none">Sem proposta</td>'; }).join('')}</tr>`).join('');
  const sum = Object.entries(table).map(([p, v]) => `<tr><th>${p}</th>${Object.values(v).map(x => `<td>${x}</td>`).join('')}</tr>`).join('');
  const html = `<!DOCTYPE html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Curadoria das frases — grelha dos jogos</title>
<style>body{font:14px/1.4 system-ui,sans-serif;margin:0;color:#1d1d1f;background:#fafafa}header{padding:16px 20px;background:#fff;border-bottom:1px solid #ddd;position:sticky;top:0;z-index:3}h1{font-size:18px;margin:0 0 4px}
.wrap{overflow:auto;max-height:calc(100vh - 90px)}table{border-collapse:collapse}.grid th,.grid td{border:1px solid #e3e3e3;vertical-align:top;padding:8px;background:#fff}
.grid thead th{position:sticky;top:0;background:#f0f0f0;z-index:2}.grid tbody th{position:sticky;left:0;background:#f7f7f7;z-index:1;text-align:left;min-width:150px}.grid th small{display:block;color:#666;font-weight:400}
.grid td{min-width:210px;max-width:240px}.grid td p{margin:0 0 6px}.grid td small{color:#777}.grid td span{display:block;margin-top:4px}.grid i{font-style:normal;font-size:11px;background:#e8f0e8;border-radius:8px;padding:1px 6px;margin-right:3px}.grid i.neg{background:#f6e0e0}
.res{background:#fffbe6!important}.res.longa{background:#fdf0dc!important}.none{color:#a33;background:#fff6f6!important;text-align:center;vertical-align:middle!important}tr[data-vida=true] th{border-left:4px solid #2a7}.sum{margin:12px 20px}.sum td,.sum th{padding:4px 10px;border-bottom:1px solid #ddd;text-align:right}
label{font-size:13px;margin-left:12px}</style></head><body><header><h1>Grelha dos jogos — 1 frase por partido e tópico </h1>
<span>${GAME_TOPICS.length} tópicos · verde à esquerda = «A tua vida» · amarelo = reserva (só nível suave) · laranja = longa (23–35 palavras) · frases do programa palavra por palavra</span><label><input type="checkbox" id="v"> só «A tua vida»</label></header>
<table class="sum"><tr><th></th>${Object.keys(table.TOTAL).map(k => `<th>${k}</th>`).join('')}</tr>${sum}</table>
<div class="wrap"><table class="grid"><thead><tr><th>Tópico</th>${GAME_PARTIES.map(p => `<th>${p}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
<script>document.getElementById('v').onchange=e=>document.querySelectorAll('tr[data-vida=false]').forEach(r=>r.hidden=e.target.checked)</script></body></html>`;
  mkdirSync(path.join(root, 'docs', 'prototipos'), { recursive: true });
  writeFileSync(path.join(root, 'docs', 'prototipos', 'curadoria-grelha.html'), html);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('Por partido:'); console.table(table);
  console.log('O que defendem, por tema:'); console.table(themeTable);
  console.log('Sinais (todas as suaves → escolhidas em O que defendem):', Object.fromEntries(Object.keys(signals).map(k => [k, `${signals[k]} → ${signals2[k] ?? 0}`])));
  console.log(`Frases dos jogos acrescentadas a O que defendem: ${fromGames.length}`);
  console.log(`Tópicos dos jogos: ${GAME_TOPICS.length} (${GAME_TOPICS.filter(t => t.vida).length} de «A tua vida»)`); console.log(GAME_TOPICS.map(t => `${t.id}(${t.parties})`).join(' '));
  console.log(`Buracos na grelha: ${holes.length}`); for (const h of holes) console.log(`  ${h.topic} · ${h.p}: ${h.soft} frases suaves no tópico`);
}
