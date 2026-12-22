// «Diz e faz» quote cards: node tools/programas/game-cards.mjs
// Reads tools/frozen/programas/<PARTY>.json (all of them) → web/public/programas/ideias-frases.json.
// Not in run.mjs: a programme does not change after an election, and run.mjs replaces web/public/data/ whole.
// Run it again only when a frozen file changes. Rules: CARD_RULES below, shown on the page's «Regras» (RULE_PALAVRAS).
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const MIN_WORDS = 8, MAX_WORDS = 35, MIN_PER_THEME = 5;
/** «Diz e faz» (plan «Máscaras Fora» §10.1): a quote that may be dealt in a duel is a whole sentence of at most this many words, and a theme is offered only when every candidacy keeps this many. */
export const PLAY_MAX_WORDS = 22, PLAY_MIN_PER_THEME = 6;
/** Rule D: a theme is offered when this many of the 8 candidacies have PLAY_MIN_PER_THEME dealable quotes in it; a thinner one sits out that theme's duels. */
export const PLAY_MIN_CANDIDACIES = 5;

/** The card rules, in the order they are applied; each is also pinned by tools/test/game-cards.test.mjs. */
export const CARD_RULES = [
  'Só a frase do programa, palavra por palavra (o resumo de IA nunca entra no jogo).',
  `Entre ${MIN_WORDS} e ${MAX_WORDS} palavras: mais curta não se percebe sozinha, mais longa não cabe num cartão.`,
  'Sem o nome de nenhum partido (sigla ou nome por extenso, o do próprio e os dos outros, PSD, CDS-PP e JPP incluídos): o jogo é às cegas, e um nome dava a resposta ou apontava o adversário.',
  'Sem palavras partidas pela extração do PDF («pú-blicos») nem parênteses ou aspas por fechar: a frase tem de se ler.',
  'Uma frase que começa a meio de uma lista aparece com maiúscula inicial: as palavras são as do programa, palavra por palavra, só a primeira letra passa a maiúscula no ecrã. Vale para todos os partidos.',
  'Um só tema por frase: a que tem dois vai para aquele em que o partido tem menos frases, e nunca sai duas vezes.',
  `Para o duelo do jogo («Diz e faz»): só frases inteiras (que não começam a meio de uma lista), de ${MIN_WORDS} a ${PLAY_MAX_WORDS} palavras, que se percebem sem o parágrafo à volta (nenhuma começa por «Estes», «Esta medida», «Os mesmos», «Para isso», «Neste sentido»…, nem por um gerúndio solto), que acabam inteiras e sem palavra partida pelo PDF («propi-»). Um item de lista que se lê sozinho (abre por um nome ou por um infinitivo, nunca por «assim», «bem como», «com», «para»…) também entra, com maiúscula inicial e palavra por palavra. Um tema só é oferecido se pelo menos ${PLAY_MIN_CANDIDACIES} das 8 candidaturas ficarem com ${PLAY_MIN_PER_THEME} frases nele; a que ficar com menos não joga esse tema e não perde por isso.`,
  `Os duelos só tiram frases das escolhidas para os jogos (as melhores de cada partido em cada tópico, docs/frases-curadoria-2026-12-18.md); se um partido ficar com menos de ${PLAY_MIN_PER_THEME} num tema, completa-se com as melhores de «O que defendem». As outras continuam no programa, em «Ver todas».`,
  'A comissão de «Infraestruturas e habitação» dá dois temas do jogo: «Habitação» (frases com palavras de casa, renda, arrendamento, solo, construção…) e «Transportes e infraestruturas» (o resto), para quem escolhe habitação não levar portos e aeroportos.'
];

/** A phrase that starts in lowercase carries on from the lead of its list: the card shows «…» before it (`cont`). */
export const CONTINUES = /^\p{Ll}/u;

/**
 * The words that make a phrase of the Infraestruturas e habitação committee a housing one; the rest is transport and infrastructure.
 * The same pattern is in the game (ideias-scoring.ts, HOUSING) for the bills; tools/test/game-cards.test.mjs checks the two are equal.
 */
export const HOUSING = /habita|arrend|\brendas?\b|inquilin|senhori|imóve|imove|\bcasas?\b|\bIMT\b|\bIMI\b|alojamentos? (?:local|locais|estudantil|estudantis|acess[ií]vel|a custos)|residên|condomín|solos? urbanos?|urbaní|reabilit|despej|hipotec|prédio|fogos|devolut|alugu|bairro/iu;
export const HOUSING_THEME = 'habitacao', OTHER_THEME = 'infraestruturas';
/** A sub-theme of the app as a game theme: «habitacao» splits in two by the words of the text. */
export const refineTheme = (sub, text) => (sub === HOUSING_THEME && !HOUSING.test(text) ? OTHER_THEME : sub);

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/**
 * Every way a party can be named: its codes and its names, whole words, in the case a programme writes them. Case matters:
 * «livre» (free), «chega» (enough) and «bloco» (block) are everyday words, and only the capitalised forms name a party.
 */
export function nameTest(party) {
  const all = [party.code, ...(party.parties ?? []), party.name, ...(party.alsoNamed ?? [])].filter(n => n && n.length > 1);
  return new RegExp(`(?<![\\p{L}\\d-])(?:${[...new Set(all)].map(esc).join('|')})(?![\\p{L}\\d-])`, 'u');
}
const words = s => s.trim().split(/\s+/).length;

/** How often every word, and every lowercase hyphenated word, is written in all the frozen quotes: to tell «efeti-vos» from «bem-estar». */
export function corpusOf(frozen) {
  const plain = new Map(), hyph = new Map();
  const add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const j of frozen) for (const e of j.entries) {
    for (const w of e.quote.toLowerCase().match(/\p{L}+(?:-\p{L}+)*/gu) ?? []) { if (w.includes('-')) add(hyph, w); else add(plain, w); }
  }
  return { plain, hyph };
}
/** Prefixes that really join a word with a hyphen: «ibero-americana» is not a split word. A quote with any other lowercase hyphen token is judged below. */
const COMBINING = new Set(['ibero', 'israelo', 'luso', 'semi', 'recém', 'sócio', 'étnico', 'científico', 'quasi', 'euro', 'afro', 'anglo', 'franco', 'hispano', 'greco', 'indo', 'sino', 'norte', 'sub', 'inter', 'ex', 'pré', 'pós', 'anti', 'vice', 'auto', 'co', 'não', 'timor']);
/**
 * A word the PDF extraction split with a hyphen at the end of a line («cen-tros», «nacio-nal»). Left out of the game when in doubt (leaving a quote out never changes
 * a word of it): (1) the two halves joined are a common word and the hyphenated form is rare next to it, so a word the PDF splits the same way again and again
 * is still caught; (2) the joined form is written elsewhere and the hyphenated one at most twice; (3) neither half is a word of its own and the first is no combining prefix
 * («monu-mento», «congela-mentos»), or the first half is no word at all, not even a combining prefix («submari-nas»). A real compound («bem-estar», «traduz-se») has a word on at least one side and no common joined form.
 */
export function brokenWord(text, corpus) {
  const word = x => (corpus.plain.get(x) ?? 0) > 0;
  for (const t of text.match(/\p{L}{2,}-\p{L}{2,}/gu) ?? []) {
    const w = t.toLowerCase(), [a, b] = w.split('-'), joined = corpus.plain.get(a + b) ?? 0, hy = corpus.hyph.get(w) ?? 0;
    if (joined >= 3 && hy <= Math.max(2, joined / 10)) return true;
    if (joined >= 1 && hy <= 2) return true;
    if (hy <= 2 && !word(a) && !COMBINING.has(a)) return true;
  }
  return false;
}
/** Every bracket and quotation mark closed: an opening one with no closing one means the phrase was cut. */
export function balanced(text) {
  const n = (c) => text.split(c).length - 1;
  return n('(') === n(')') && n('«') === n('»') && n('“') === n('”') && n('[') === n(']');
}

/* ---- «Diz e faz» quote rules (each pinned by tools/test/game-cards.test.mjs) ---- */

const NOT_LETTER = String.raw`(?![\p{L}\d])`;
const starts = src => new RegExp(src.replace(/\$W/g, NOT_LETTER), 'u');
/**
 * A sentence that leans on the one before it: a demonstrative, «os mesmos», «para isso», «neste sentido», a bare connective, a relative
 * pronoun, a gerund that opens a clause, or a reference back («acima referido»). On its own card it asks «estes quê?». The list was built from the
 * quotes the testers flagged and from a read of 100 random ones (16 Nov 2026); a quote left out never changes a word of any other.
 */
export const NEEDS_PARAGRAPH = [
  starts(String.raw`^(?:Est[aeo]s?|Ess[aeo]s?|Aquel[aeo]s?|Isto|Isso|Aquilo)$W`),
  starts(String.raw`^(?:O|A|Os|As)\s+(?:mesm[oa]s?|referid[oa]s?|seus?|suas?)$W`),
  starts(String.raw`^(?:Para\s+(?:isso|tal|isto|este|esse|o\s+efeito|o\s+mesmo)|Com\s+(?:isto|isso|est[ea]|ess[ea])|Por\s+(?:isso|isto|est[ea]|ess[ea])|Nest[aeo]s?|Ness[aeo]s?|Dest[aeo]s?|Dess[aeo]s?|Disto|Disso|Daí|Naquel\p{L}+|Em\s+consequência|Como\s+tal|No\s+mesmo|Do\s+mesmo|Da\s+mesma)$W`),
  starts(String.raw`^(?:Também|Contudo|Todavia|Porém|Portanto|Assim|Adicionalmente|Além|Ainda|Igualmente|Entretanto|Depois|Aliás|Ademais|Ou|E|Mas|Pois|Logo|Então|Já|Sempre|Tal|Tais|Quanto|Seguidamente|Finalmente|Por\s+(?:outro|sua|fim|último)|Em\s+(?:contrapartida|alternativa|particular|especial|suma|síntese)|No\s+entanto|Bem\s+como|Assim\s+como)$W`),
  starts(String.raw`^(?:Que|Cujo|Cuja|Cujos|Cujas|Onde|Qual|Quais|Quem)$W`),
  // A modal that points back to something said before («Poderá ponderar-se tratamento semelhante…», «Deve ser estudada… formas de os integrar…»).
  starts(String.raw`^(?:Poderá|Poderão|Pode|Podem|Deverá|Deverão|Devem?\s+ser\s+estudad\p{L}+)$W`),
  // A bare preposition or a year opens a fragment of a longer sentence («Da gestão de…», «2027, …»).
  starts(String.raw`^(?:Da|Do|Das|Dos|De|Numa?|Através|Sobre|Entre|Com)$W`),
  starts(String.raw`^\d{4}[,:]?\s`),
  starts(String.raw`^(?!Quando$W)\p{Lu}\p{Ll}+(?:ando|endo|indo|ondo)$W`),
  starts(String.raw`(?<![\p{L}])(?:supra|acima\s+(?:referid|mencionad|citad)\p{L}*|anteriormente\s+(?:referid|mencionad|citad)\p{L}*|referid[oa]s?)$W`)
];
export const needsParagraph = text => NEEDS_PARAGRAPH.some(r => r.test(text.trim()));

/** A word the PDF broke at the end of a line and left a hyphen (and often a space) in: «propi-» at the end, «maus- -tratos», «implementa- ção». */
export const pdfHyphen = text => /\p{L}-$/u.test(text.trim()) || /\p{L}-\s/u.test(text);
/** A quote the PDF ran into the next measure («… Guerra. 274. Incentivar …»): the number of the next one got in. */
export const runsOn = text => /[.!?]\s+\d{1,3}\.\s/.test(text);
/** Words a sentence cannot end on: it was cut. */
export const OPEN_END = new Set('a o as os um uma uns umas de do da dos das em no na nos nas e ou com para por que ao aos à às pelo pela pelos pelas sobre entre como se ainda mais menos não num numa até sem sob ser seja bem tal cujo estado tenham tinham sejam seja haja houver estejam possa possam deve devem foram sido foi é são'.split(' '));
/** Ends on a comma, colon, semicolon or dash, or (with no full stop) on a word that needs another after it: the sentence goes on somewhere else. */
export function danglingEnd(text) {
  const s = text.trim();
  if (/[,:;–—-]$/.test(s)) return true;
  const last = s.split(/\s+/).pop().toLowerCase().replace(/[.!?»”")\]]+$/u, '');
  if (/[.!?]["»”)]?$/.test(s)) return false;
  // «garantir que os geossítios»: a verb of wanting, «que», a subject and nothing after it.
  return OPEN_END.has(last) || /(?:garantir|assegurar|prever|permitir|impor|exigir|promover|determinar|estabelecer)\s+que\s+(?:o|a|os|as|um|uma)\s+\p{L}+$/u.test(s);
}
/**
 * Rule B (16 Nov 2026): a list item (it starts in lowercase: the lead-in of its list is missing and the card shows «…» before it) may be dealt when it
 * opens like something that stands alone: an article or indefinite («o aumento…», «uma actualização…») or an infinitive («garantir…», «reforçar…») or
 * a noun made from a verb («reforço», «promoção»). A pronoun that points back («esse», «os seus»), a connective or a preposition («assim», «bem como»,
 * «com», «para», «de», «em», «que»…), a gerund («garantindo», «sendo», «incluindo») and a participle never open one. Every other dealable-quote rule still applies.
 */
export const LIST_ARTICLE = /^(?:o|a|os|as|um|uma|uns|umas)$/u;
/** The first words that point back or join: never the opening of a list item, whatever follows (the article rule above would let «o mesmo» through). */
export const LIST_CONNECTOR = /^(?:assim|bem\s+como|e|ou|mas|também|ainda|ou\s+seja|nomeadamente|designadamente|quer|tal\s+como|assim\s+como|com|sem|por|para|de|em|no|na|nos|nas|do|da|dos|das|que|cujo|cuja|cujos|cujas|sendo|incluindo|garantindo|esse|essa|esses|essas|este|esta|estes|estas|aquele|aquela|aqueles|aquelas|isto|isso|aquilo)(?![\p{L}\d])/iu;
/** Nouns that end like an infinitive («mulher», «valor») and so would pass as one. */
const NOT_INFINITIVE = new Set('qualquer quaisquer mulhermulheres lugar lugares militar militares particular particulares popular populares regular regulares singular setor setores sector sectores valor valores senhor senhores motor motores calor amor pior melhor maior menor exterior interior superior inferior anterior posterior trabalhador trabalhadores professor professores doutor investidor investidores consumidor consumidores produtor produtores operador operadores condutor condutores agricultor agricultores credor devedor locador locatário mar ar par pares cor cores dor dores alvar colar lar lares suar saber poder dever haver prazer lazer mister caber ser ter ver vir'.split(' '));
const capitalised = text => { const t = text.trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
/** A list item that points back from the middle («os respetivos procedimentos», «destas entidades») or stops on an adverb («…inteiramente»): its lead-in or its end is elsewhere. */
export const LIST_POINTS_BACK = /(?<![\p{L}])(?:respet?ivo|respectiv|dest[aeo]s?|dess[aeo]s?|nest[aeo]s?|ness[aeo]s?|aquel\p{L}+|supracitad|referid|mesm[oa]s?)\p{L}*/iu;
/** «a sua criação», «conferir-lhe»: a possessive or a pronoun that needs the lead-in to say whose or whom. */
export const LIST_PRONOUN = /(?<![\p{L}])(?:seus?|suas?)(?![\p{L}])|-lhes?(?![\p{L}])/iu;
export const listPointsBack = text => LIST_POINTS_BACK.test(text) || LIST_PRONOUN.test(text) ||/\p{L}{4,}mente\.?$/u.test(text.trim());
export function listItemOpens(text) {
  const t = text.trim(), first = (t.match(/^\p{L}+/u) ?? [''])[0].toLowerCase();
  if (!first || LIST_CONNECTOR.test(t) || listPointsBack(t)) return false;
  // «a integrar os nutricionistas…»: a bare «a» before an infinitive is the preposition of a clause, not an article.
  if (LIST_ARTICLE.test(first)) return !(first === 'a' && /^a\s+\p{L}{4,}(?:ar|er|ir|or)(?![\p{L}])/u.test(t) && !/^a\s+(?:mulher|valor|lugar|setor|sector|senhor)/u.test(t));
  if (first.length >= 5 && /(?:ar|er|ir|or)$/.test(first) && !NOT_INFINITIVE.has(first)) return true;
  return /(?:ção|ções|mento|mentos|dade|dades|agem|agens|ância|ências?)$/.test(first);
}

/**
 * Why a quote may not be dealt in a «Diz e faz» duel, or null when it may: it starts mid-list, is outside 8 to 22 words, has a PDF hyphen,
 * runs two measures together, leans on its paragraph or is cut short. In this order; the reason is what the report counts.
 */
export function playBlock(text) {
  const n = words(text), cont = CONTINUES.test(text.trim());
  if (cont && !listItemOpens(text)) return 'cont';
  if (n < MIN_WORDS || n > PLAY_MAX_WORDS) return 'length';
  if (!balanced(text)) return 'unbalanced';
  if (pdfHyphen(text)) return 'hyphen';
  if (runsOn(text)) return 'runson';
  if (needsParagraph(cont ? capitalised(text) : text)) return 'paragraph';
  if (danglingEnd(text)) return 'cut';
  return null;
}

/**
 * The themes with how many dealable quotes (`play`) the thinnest candidacy keeps in each, and whether the theme is offered: when at least
 * PLAY_MIN_CANDIDACIES candidacies have PLAY_MIN_PER_THEME (rule D); the thinner ones are `sitsOut` and do not play that theme's duels. (A theme is not offered = not
 * on the game's cover; its quotes stay in the file for the other screens that read it.)
 */
export function offeredThemes(pledges, partyCodes, themes) {
  return themes.map(t => {
    const per = Object.fromEntries(partyCodes.map(c => [c, pledges.filter(p => p.party === c && p.theme === t.key && p.play).length]));
    const min = Math.min(...Object.values(per)), sitsOut = partyCodes.filter(c => per[c] < PLAY_MIN_PER_THEME), playing = partyCodes.length - sitsOut.length;
    return { ...t, min, playing, sitsOut, offered: playing >= PLAY_MIN_CANDIDACIES, per };
  });
}

/**
 * The curation (tools/programas/curadoria-camadas.json): a card is dealt in a duel (`play`) only when it is a game sentence (`c: 3`); a candidacy
 * left with fewer than PLAY_MIN_PER_THEME in a theme is topped up with its best «O que defendem» sentences (`c: 2`, highest note first, then page).
 * Every other card stays in the file for the screens that read it, never dealt. Changes `pledges` in place; returns how many were topped up.
 */
export function curatePlay(pledges, layers) {
  const games = new Set(layers.jogos);
  for (const p of pledges) { const c = games.has(p.id) ? 3 : p.id in layers.defendem ? 2 : 0; if (c) p.c = c; }
  const cells = new Map();
  for (const p of pledges) if (p.play) { const k = `${p.party}|${p.theme}`; (cells.get(k) ?? cells.set(k, []).get(k)).push(p); }
  let topped = 0;
  for (const list of cells.values()) {
    const top = list.filter(p => p.c === 2).sort((a, b) => layers.defendem[b.id] - layers.defendem[a.id] || a.page - b.page || a.id.localeCompare(b.id));
    const keep = new Set([...list.filter(p => p.c === 3), ...top.slice(0, Math.max(0, PLAY_MIN_PER_THEME - list.filter(p => p.c === 3).length))].map(p => p.id));
    for (const p of list) if (!keep.has(p.id)) { delete p.play; delete p.list; } else if (p.c === 2) topped++;
  }
  return topped;
}

/** The cards of one frozen party file, with the number dropped by each rule (for the report). */
export function cardsOf(frozen, themeKeys, everyName = [], corpus = null) {
  const named = nameTest({ code: frozen.party, name: frozen.name, parties: frozen.parties, alsoNamed: [...(ALSO[frozen.party] ?? []), ...everyName] });
  const seen = new Set(), dropped = { theme: 0, length: 0, named: 0, broken: 0, repeated: 0 }, kept = [];
  for (const e of frozen.entries) {
    const subs = (e.subs ?? []).map(s => refineTheme(s, e.quote)).filter(s => themeKeys.includes(s));
    if (!subs.length) { dropped.theme++; continue; }
    const n = words(e.quote);
    if (n < MIN_WORDS || n > MAX_WORDS) { dropped.length++; continue; }
    if (named.test(e.quote)) { dropped.named++; continue; }
    if (!balanced(e.quote) || pdfHyphen(e.quote) || runsOn(e.quote) || (corpus && brokenWord(e.quote, corpus))) { dropped.broken++; continue; }
    const key = e.quote.toLowerCase();
    if (seen.has(key)) { dropped.repeated++; continue; }
    seen.add(key);
    kept.push({ e, subs });
  }
  // A phrase has one theme. One with two goes to the one this party has fewer phrases in, so no theme is left bare by an order of listing.
  const count = Object.fromEntries(themeKeys.map(k => [k, 0]));
  for (const { subs } of kept) if (subs.length === 1) count[subs[0]]++;
  const cards = kept.map(({ e, subs }) => {
    const theme = subs.length === 1 ? subs[0] : subs.reduce((a, b) => (count[b] < count[a] ? b : a));
    if (subs.length > 1) count[theme]++;
    return { id: e.id, party: frozen.party, theme, text: e.quote, page: e.page, ...(CONTINUES.test(e.quote) ? { cont: 1 } : {}), ...(playBlock(e.quote) === null ? { play: 1, ...(CONTINUES.test(e.quote.trim()) ? { list: 1 } : {}) } : {}) };
  });
  return { cards, dropped };
}
/** Other names a programme uses for its own party that the codes and full name do not cover. */
const ALSO = { L: ['LIVRE', 'Livre'], CH: ['CHEGA', 'Chega'], BE: ['Bloco', 'Bloco de Esquerda'], PS: ['Partido Socialista'], PCP: ['Partido Comunista Português', 'PCP-PEV', 'CDU'], PAN: ['Pessoas-Animais-Natureza'], AD: ['PSD', 'CDS', 'CDS-PP', 'Partido Social Democrata', 'Aliança Democrática'], IL: ['Iniciativa Liberal'] };

/** Every name a party goes by in any programme: the codes, names and spellings of all frozen parties, plus the parties that ran inside AD and JPP. */
export function namesOfAll(frozen) {
  return [...new Set([...frozen.flatMap(j => [j.party, ...(j.parties ?? []), j.name, ...(ALSO[j.party] ?? [])]), 'PSD', 'CDS-PP', 'CDS', 'JPP', 'Juntos pelo Povo'].filter(n => n && n.length > 1))];
}

/** The 13 sub-themes of the app (core/site/themes.ts) as the game's 14 themes: «habitacao» is Habitação, and «infraestruturas» takes the rest of its committee. */
export function themesFromApp(src) {
  const out = [];
  for (const m of src.matchAll(/\{ key: '([a-z-]+)', theme: '[a-z]+', label: '([^']+)', committees: \[[^\]]*\], area: [^}]*\}/g)) {
    if (m[1] === HOUSING_THEME) out.push({ key: HOUSING_THEME, label: 'Habitação' }, { key: OTHER_THEME, label: 'Transportes e infraestruturas' });
    else out.push({ key: m[1], label: m[2] });
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const themes = themesFromApp(readFileSync(path.join(here, '..', '..', 'web', 'src', 'app', 'core', 'site', 'themes.ts'), 'utf8'));
  if (themes.length !== 14) throw new Error(`expected 13 sub-themes in core/site/themes.ts (14 game themes), read ${themes.length}`);
  const dir = path.join(here, '..', 'frozen', 'programas');
  const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  const parties = [], pledges = [], report = {}, thin = [];
  // Frozen programmes of parties with no seat in Parliament (no votes to set a promise against) are kept for other
  // features and never dealt as cards: ADN, added 2026-11-17.
  const NOT_IN_GAMES = new Set(['ADN']);
  const frozen = files.map(f => JSON.parse(readFileSync(path.join(dir, f), 'utf8'))).filter(j => !NOT_IN_GAMES.has(j.party));
  const everyName = namesOfAll(frozen), corpus = corpusOf(frozen);
  for (const j of frozen) {
    const { cards, dropped } = cardsOf(j, themes.map(t => t.key), everyName, corpus);
    parties.push({ code: j.party, name: j.name, pages: j.document.lastPageWithText, url: j.document.url, title: j.document.title });
    pledges.push(...cards);
    const per = Object.fromEntries(themes.map(t => [t.key, cards.filter(c => c.theme === t.key).length]));
    report[j.party] = { frozen: j.entries.length, cards: cards.length, broken: dropped.broken, ...per };
    for (const t of themes) if (per[t.key] < MIN_PER_THEME) thin.push(`${j.party} ${t.key} ${per[t.key]}`);
  }
  const topped = curatePlay(pledges, JSON.parse(readFileSync(path.join(here, 'curadoria-camadas.json'), 'utf8')));
  console.log(`Curadoria: ${pledges.filter(p => p.play && p.c === 3).length} frases dos jogos nos duelos, mais ${topped} de «O que defendem» para chegar a ${PLAY_MIN_PER_THEME} por tema`);
  const gameThemes = offeredThemes(pledges, parties.map(p => p.code), themes);
  const out = { generatedFrom: 'tools/frozen/programas/*.json', rules: CARD_RULES, parties, themes: gameThemes.map(({ per, ...t }) => t), pledges };
  const file = path.join(here, '..', '..', 'web', 'public', 'programas', 'ideias-frases.json');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(out) + '\n');
  console.table(report);
  // «Diz e faz»: the dealable quotes (`play`) per candidacy and theme, and which themes are offered.
  console.log('Dealable quotes per candidacy and theme (play = 1):');
  console.table(Object.fromEntries(gameThemes.map(t => [t.key + (t.offered ? ' (offered)' : ''), t.per])));
  console.log(`Offered themes (at least ${PLAY_MIN_CANDIDACIES} candidacies have ${PLAY_MIN_PER_THEME}): ${gameThemes.filter(t => t.offered).map(t => t.key).join(', ') || 'none'}`);
  // Not an error: the game lists a party with no phrase in a theme («Sem frase neste tema»). Printed so a thin theme is seen.
  console.log(`Fewer than ${MIN_PER_THEME} cards (party theme count): ${thin.join('; ') || 'none'}`);
  console.log(JSON.stringify({ file: path.relative(process.cwd(), file), cards: pledges.length, kb: Math.round(readFileSync(file).length / 1024) }));
}
