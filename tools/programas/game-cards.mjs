// «Diz e faz» quote cards: node tools/programas/game-cards.mjs
// Reads tools/frozen/programas/<PARTY>.json (all of them) → web/public/programas/ideias-frases.json.
// Not in run.mjs: a programme does not change after an election, and run.mjs replaces web/public/data/ whole.
// Run it again only when a frozen file changes. Rules: CARD_RULES below, shown on the page's «Regras» (RULE_PALAVRAS).
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const MIN_WORDS = 8, MAX_WORDS = 35, MIN_PER_THEME = 5;

/** The card rules, in the order they are applied; each is also pinned by tools/test/game-cards.test.mjs. */
export const CARD_RULES = [
  'Só a frase do programa, palavra por palavra (o resumo de IA nunca entra no jogo).',
  `Entre ${MIN_WORDS} e ${MAX_WORDS} palavras: mais curta não se percebe sozinha, mais longa não cabe num cartão.`,
  'Sem o nome de nenhum partido (sigla ou nome por extenso, o do próprio e os dos outros, PSD, CDS-PP e JPP incluídos): o jogo é às cegas, e um nome dava a resposta ou apontava o adversário.',
  'Sem palavras partidas pela extração do PDF («pú-blicos») nem parênteses ou aspas por fechar: a frase tem de se ler.',
  'Uma frase que começa a meio de uma lista aparece com «…» à frente: continua palavra por palavra, e os pontos dizem que é o meio de uma lista. Vale para todos os partidos.',
  'Um só tema por frase: a que tem dois vai para aquele em que o partido tem menos frases, e nunca sai duas vezes.',
  'A comissão de «Infraestruturas e habitação» dá dois temas do jogo: «Habitação» (frases com palavras de casa, renda, arrendamento, solo, construção…) e «Transportes e infraestruturas» (o resto), para quem escolhe habitação não levar portos e aeroportos.'
];

/** A phrase that starts in lowercase carries on from the lead of its list: the card shows «…» before it (`cont`). */
export const CONTINUES = /^\p{Ll}/u;

/**
 * The words that make a phrase of the Infraestruturas e habitação committee a housing one; the rest is transport and infrastructure.
 * The same pattern is in the game (ideias-scoring.ts, HOUSING) for the bills; tools/test/game-cards.test.mjs checks the two are equal.
 */
export const HOUSING = /habita|arrend|\brendas?\b|inquilin|senhori|imóve|imove|\bcasas?\b|\bIMT\b|\bIMI\b|alojament|residên|condomín|\bsolo\b|urbaní|construç|reabilit|despej|hipotec|prédio|fogos|devolut|alugu|bairro/iu;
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
/** A word the PDF extraction split with a hyphen: its two halves joined are a word written elsewhere, and the hyphenated form is not (a real compound is). */
export function brokenWord(text, corpus) {
  for (const w of text.match(/\p{Ll}{2,}-\p{Ll}{2,}/gu) ?? []) {
    if ((corpus.plain.get(w.replace('-', '')) ?? 0) >= 3 && (corpus.hyph.get(w) ?? 0) <= 2) return true;
  }
  return false;
}
/** Every bracket and quotation mark closed: an opening one with no closing one means the phrase was cut. */
export function balanced(text) {
  const n = (c) => text.split(c).length - 1;
  return n('(') === n(')') && n('«') === n('»') && n('“') === n('”') && n('[') === n(']');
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
    if (!balanced(e.quote) || (corpus && brokenWord(e.quote, corpus))) { dropped.broken++; continue; }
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
    return { id: e.id, party: frozen.party, theme, text: e.quote, page: e.page, ...(CONTINUES.test(e.quote) ? { cont: 1 } : {}) };
  });
  return { cards, dropped };
}
/** Other names a programme uses for its own party that the codes and full name do not cover. */
const ALSO = { L: ['LIVRE', 'Livre'], CH: ['CHEGA', 'Chega'], BE: ['Bloco', 'Bloco de Esquerda'], PS: ['Partido Socialista'], PCP: ['Partido Comunista Português', 'PCP-PEV', 'CDU'], PAN: ['Pessoas-Animais-Natureza'], AD: ['PSD', 'CDS', 'CDS-PP', 'Partido Social Democrata', 'Aliança Democrática'], IL: ['Iniciativa Liberal'] };

/** Every name a party goes by in any programme: the codes, names and spellings of all frozen parties, plus the parties that ran inside AD and JPP. */
export function namesOfAll(frozen) {
  return [...new Set([...frozen.flatMap(j => [j.party, ...(j.parties ?? []), j.name, ...(ALSO[j.party] ?? [])]), 'PSD', 'CDS-PP', 'CDS', 'JPP', 'Juntos pelo Povo'].filter(n => n && n.length > 1))];
}

/** The 13 sub-themes of the app (core/themes.ts) as the game's 14 themes: «habitacao» is Habitação, and «infraestruturas» takes the rest of its committee. */
export function themesFromApp(src) {
  const out = [];
  for (const m of src.matchAll(/\{ key: '([a-z-]+)', theme: '[a-z]+', label: '([^']+)', committees: \[[^\]]*\], area: [^}]*\}/g)) {
    if (m[1] === HOUSING_THEME) out.push({ key: HOUSING_THEME, label: 'Habitação' }, { key: OTHER_THEME, label: 'Transportes e infraestruturas' });
    else out.push({ key: m[1], label: m[2] });
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const themes = themesFromApp(readFileSync(path.join(here, '..', '..', 'web', 'src', 'app', 'core', 'themes.ts'), 'utf8'));
  if (themes.length !== 14) throw new Error(`expected 13 sub-themes in core/themes.ts (14 game themes), read ${themes.length}`);
  const dir = path.join(here, '..', 'frozen', 'programas');
  const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort();
  const parties = [], pledges = [], report = {}, thin = [];
  const frozen = files.map(f => JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
  const everyName = namesOfAll(frozen), corpus = corpusOf(frozen);
  for (const j of frozen) {
    const { cards, dropped } = cardsOf(j, themes.map(t => t.key), everyName, corpus);
    parties.push({ code: j.party, name: j.name, pages: j.document.lastPageWithText, url: j.document.url, title: j.document.title });
    pledges.push(...cards);
    const per = Object.fromEntries(themes.map(t => [t.key, cards.filter(c => c.theme === t.key).length]));
    report[j.party] = { frozen: j.entries.length, cards: cards.length, broken: dropped.broken, ...per };
    for (const t of themes) if (per[t.key] < MIN_PER_THEME) thin.push(`${j.party} ${t.key} ${per[t.key]}`);
  }
  const out = { generatedFrom: 'tools/frozen/programas/*.json', rules: CARD_RULES, parties, themes, pledges };
  const file = path.join(here, '..', '..', 'web', 'public', 'programas', 'ideias-frases.json');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(out) + '\n');
  console.table(report);
  // Not an error: the game lists a party with no phrase in a theme («Sem frase neste tema»). Printed so a thin theme is seen.
  console.log(`Fewer than ${MIN_PER_THEME} cards (party theme count): ${thin.join('; ') || 'none'}`);
  console.log(JSON.stringify({ file: path.relative(process.cwd(), file), cards: pledges.length, kb: Math.round(readFileSync(file).length / 1024) }));
}
