/**
 * The Opus pass over Gemini's law explanations (tools/explicacoes-opus.mjs), the rules, pure and tested.
 *
 * Opus reads Gemini's package (and the official title), NEVER the law's text. For each law it answers one of:
 *   ok            the package is good enough: kept as it is (a copy goes to opus/Done/, so the law is not looked at again)
 *   fixed         Opus rewrote it to the Vota tu standard (card 15-35 words, neutral words, author secret, six sections at the published length)
 *   needs_source  something is unclear or doubtful and cannot be settled without the law's text: the law goes to opus/ToDoSource/ with the reason
 * Without the text, Opus may reword, tighten and reorder; it must not add a fact, a number or a date, and must not drop a condition. The script
 * enforces the part it can: no number may appear that was not in Gemini's package, and none may vanish from the package as a whole.
 */
import { VOTATU_CARD, checkDraft, checkVotaTuDraft, sectionsText, votaTuIssues, words } from './explicacoes.mjs';

export const VERDICTS = ['ok', 'fixed', 'needs_source'];
export const OPUS_LAWS_PER_RUN = 200; // about 40 calls, 45-50 min; a 200-law run by hand stopped at the old 40-min budget after ~160
export const OPUS_BATCH = 5;
export const OPUS_MAX_TRIES = 3;
export const PACKAGE_FIELDS = ['tituloSimples', 'cardText', 'hoje', 'oQueMudaria', 'quemSeriaAfetado', 'porque', 'quando', 'naPratica'];

export const POLISH_PREAMBLE = `You are the OPUS REVIEWER of the law explanations of Relator.pt (Portuguese Parliament). Gemini wrote an explanation package for each law below
from the official text. You do NOT have the official text and you will not get it in this call: you judge and improve the package as a careful editor.
For EVERY law answer with one verdict:
- "ok": the package is already clear, fair, plain, and meets the rules. Change nothing. Do not rewrite a package that is good enough.
- "fixed": it can be made clearly better by rewording, tightening, reordering or cutting repetition. Return the complete corrected package in "package".
- "needs_source": something is unclear, contradictory, too vague to tell what the law does, or looks wrong, and only the official text can settle it.
  Say in "reason", in one or two sentences of English, exactly what you could not settle. Do not guess and do not rewrite it.
HARD LIMITS for "fixed" (a script checks the first two, you must keep the others):
- Never add a fact, a number, a date, a name or a condition that is not in the package you were given. Never drop a number, date or condition either.
- Keep the strength of the wording: «recomenda» stays a recommendation, «poderia» stays a possibility.
- Write to the PUBLISHED length from the start (the Vota tu rules below): card 15 to 35 words, the six sections together at most the cap given for the law.
- pt-PT, plain words, no legal jargon, no party named, never who proposed it.
Answer with JSON only, no text around it:
{"items":[{"id":"<id>","verdict":"ok"|"fixed"|"needs_source","reason":"<short, English>","package":{"tituloSimples":"…","cardText":"…","hoje":"…","oQueMudaria":["…"],"quemSeriaAfetado":"…","porque":"…","quando":"…","naPratica":"…"|null}}, …]}
"package" only when the verdict is "fixed". One item per law, same ids, same order. The reason is always present (for "ok": one short line saying why it is good).`;

const LENGTH_STRICT = '- Write to the PUBLISHED length from the start (the Vota tu rules below): card 15 to 35 words, the six sections together at most the cap given for the law.';
const LENGTH_RELAXED = '- Keep to the length of the writing rules below: card 12 to 45 words, the six sections together at most the cap given for the law.';
/** The same preamble for the other laws: no Vota tu standard, its looser length (a Vota tu law is the strict tier; every other law is the relaxed one). */
const relax = s => s.replace(LENGTH_STRICT, LENGTH_RELAXED).replace(/the Vota tu standard( below)?/g, 'the writing rules below');

/**
 * The system prompt. strict (a law of the Vota tu pool): the preamble, the shared writing brief, then the Vota tu rules, which override it where they differ.
 * Relaxed (every other law, ~1,900 of them): the same structure and the shared writing brief only: looser, and about 3,000 tokens shorter per call.
 */
export const polishSystem = (briefs, strict = true) => strict
  ? `${POLISH_PREAMBLE}\n\n---- WRITING RULES (BRIEF-writer-v5) ----\n${briefs.write}\n\n---- VOTA TU RULES (BRIEF-votatu.md): they OVERRIDE everything above where they differ. Apply the general part and the part for the WRITER. ----\n${briefs.votatu}`
  : `${relax(POLISH_PREAMBLE)}\n\n---- WRITING RULES (BRIEF-writer-v5) ----\n${briefs.write}`;

const pick = j => Object.fromEntries(PACKAGE_FIELDS.filter(k => j?.[k] !== undefined).map(k => [k, j[k]]));

/** What one law looks like to Opus: the official title (when known), the cap, the script's notes on the Gemini version, and the package. */
export function lawBlock({ id, officialTitle, tier, pkg, notes }) {
  const cap = { 300: 300, 400: 450, 500: 600 }[tier] ?? 300;
  return [`### LEI ${id}`, `Título oficial: ${officialTitle ?? '(não disponível)'}`, `Limite das seis secções juntas: ${cap} palavras.`,
    notes?.length ? `Notas do script sobre a versão do Gemini: ${notes.join(' | ')}` : null, 'Pacote do Gemini:', JSON.stringify(pick(pkg), null, 1)].filter(Boolean).join('\n');
}
export const userMessage = blocks => `Review these ${blocks.length} laws.\n\n${blocks.join('\n\n')}`;

/** The JSON object in an answer, with or without a code fence or words around it. undefined when there is none. */
export function parseAnswer(text) {
  if (typeof text !== 'string') return undefined;
  const t = text.replace(/^﻿/, '').trim();
  for (const s of [t, t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''), t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)]) {
    try { const j = JSON.parse(s); if (j && typeof j === 'object') return j; } catch { /* next */ }
  }
  return undefined;
}

const NUMBER = /\d+(?:[.,]\d+)*/g;
const numbersOf = s => new Set((String(s).match(NUMBER) ?? []).map(n => n.replace(/[.,]$/, '')));
const textOf = p => [p.tituloSimples, p.cardText, sectionsText(p)].filter(Boolean).join(' ');
/** Numbers that Opus added, and numbers it dropped from the whole package: the part of «no new fact, no lost condition» a script can see without the text. */
export function numberDiff(original, fixed) {
  const a = numbersOf(textOf(original)), b = numbersOf(textOf(fixed));
  return { added: [...b].filter(n => !a.has(n)), lost: [...a].filter(n => !b.has(n)) };
}

/** Script notes on a Gemini package against the Vota tu standard (what Opus is told up front, so a "fixed" answer meets them). */
export function scriptNotes(pkg, tier, strict = true) {
  if (!strict) return checkDraft(String(pkg.id ?? ''), pkg, { tier, stage: 'draft', wordRules: false });
  const out = [];
  const n = words(String(pkg.cardText ?? ''));
  if (n < VOTATU_CARD.min || n > VOTATU_CARD.max) out.push(`the card is ${n} words (aim for ${VOTATU_CARD.min}-${VOTATU_CARD.max})`);
  const cap = { 300: 300, 400: 450, 500: 600 }[tier] ?? 300, s = words(sectionsText(pkg));
  if (s > cap) out.push(`the six sections are ${s} words (target ${cap})`);
  for (const x of votaTuIssues(pkg, {}, { round: 0, maxRounds: 99 })) if (x.severity !== 'low') out.push(x.problem);
  return out;
}

/**
 * What to do with one item of the answer. Returns:
 *   { kind: 'done', verdict: 'ok'|'fixed', pkg }   the package to keep (the original for "ok")
 *   { kind: 'todo', reason }                       it needs the law's text
 *   { kind: 'retry', why: [...] }                  refused by the script: ask again (a try is spent)
 */
export function judge(id, item, original, { tier = 300, strict = true } = {}) {
  if (!item || typeof item !== 'object') return { kind: 'retry', why: ['not in the answer'] };
  if (!VERDICTS.includes(item.verdict)) return { kind: 'retry', why: [`verdict "${item.verdict}" is not one of ${VERDICTS.join(', ')}`] };
  const reason = typeof item.reason === 'string' ? item.reason.trim() : '';
  if (item.verdict === 'needs_source') return reason ? { kind: 'todo', reason } : { kind: 'retry', why: ['needs_source without a reason'] };
  if (item.verdict === 'ok') return { kind: 'done', verdict: 'ok', pkg: pick(original), reason };
  const pkg = pick(item.package);
  const why = (strict ? checkVotaTuDraft : checkDraft)(id, { id, ...pkg }, { tier, stage: 'draft' });
  if (!why.length) {
    const d = numberDiff(original, pkg);
    if (d.added.length) why.push(`new number(s) not in Gemini's package: ${d.added.join(', ')}. You do not have the text: never add a number`);
    if (d.lost.length) why.push(`number(s) dropped from the whole package: ${d.lost.join(', ')}. Keep every number, date and condition`);
  }
  return why.length ? { kind: 'retry', why } : { kind: 'done', verdict: 'fixed', pkg, reason };
}

/**
 * The laws to look at in this run, newest first (higher id = newer initiative), at most `limit`.
 * Only a law Gemini finished (a file in gemini/), whose text is still the one it was made from, and that Opus has not yet judged for THAT text:
 * a law in Done/ or ToDoSource/ with the same sha256 is left alone; a law whose text changed (another sha256) comes round again.
 * Laws of the Vota tu pool already made by Opus (votatu-opus/) are never here. A law that has spent OPUS_MAX_TRIES tries waits (state.tries).
 */
export function pickQueue({ geminiIds, opusIds = [], done = {}, todo = {}, laws, resumos, tries = {} }, limit = OPUS_LAWS_PER_RUN) {
  const skip = new Set(opusIds);
  return geminiIds
    .filter(id => {
      if (skip.has(id)) return false;
      const sha = laws[id]?.sha256;
      if (!sha || !resumos[id] || (resumos[id].sha256 && resumos[id].sha256 !== sha)) return false;
      if (done[id]?.sha256 === sha || todo[id]?.sha256 === sha) return false;
      return (tries[id]?.n ?? 0) < OPUS_MAX_TRIES || tries[id]?.sha256 !== sha;
    })
    .sort((a, b) => Number(b) - Number(a))
    .slice(0, limit);
}

/** The hour of day in Lisbon, 0-23. */
export const lisbonHour = (d = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Lisbon', hour: '2-digit', hourCycle: 'h23' }).format(d));
/** The date in Lisbon, YYYY-MM-DD. */
export const lisbonDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
/** The night's window in Lisbon: from 02:00, and no later than 09:59 (GitHub can start a scheduled run hours late; past the morning it would eat the day's allowance). */
export const RUN_FROM = 2, RUN_UNTIL = 10;
/**
 * Should a scheduled run go on now? Once a night: inside the window, and only if no scheduled run has already run this night (state.json `runs`).
 * The workflow has several crons (two seasons, and backups because GitHub may start one late or drop it): the first one that lands in the window works.
 */
export function nightlyRunDue(d, runs = []) {
  const h = lisbonHour(d);
  if (h < RUN_FROM || h >= RUN_UNTIL) return false;
  const today = lisbonDate(d);
  return !runs.some(r => r?.event === 'schedule' && r.on && lisbonDate(new Date(r.on)) === today && lisbonHour(new Date(r.on)) >= RUN_FROM);
}

/** A message that means the run must stop (no more room on the subscription today, or no valid login), not that the answer was bad: no try is spent on the laws. */
export const LIMIT_RE = /usage limit|rate limit|limit reached|quota|too many requests|overloaded|credit balance|not logged in|\/login|invalid (api key|token|bearer)|oauth|unauthori[sz]ed|authentication|\b(401|403|429|529)\b/i;

// ---------------------------------------------------------------- the source lane (2026-12-18)
// Gemini's job is off: the laws Gemini would have written (new ones, ones whose official text changed) and the ones Opus parked in ToDoSource are
// written here from the law's OWN text. Opus gets the text (the script downloads and extracts it), so numbers may be used, but only numbers that are in it.

export const SOURCE_VERDICTS = ['written', 'needs_human'];
export const SOURCE_NEW_PER_RUN = 15;
export const SOURCE_TODO_PER_RUN = 15; // the polish lane parks about 10 laws a night: 5 was too few and ToDoSource only grew
export const SOURCE_BATCH = 2;
/** A text longer than this goes to NeedsHuman instead of one call (the longest laws would not fit a call). */
export const SOURCE_MAX_PAGES = 40;

export const WRITE_PREAMBLE = `You are the OPUS WRITER of the law explanations of Relator.pt (Portuguese Parliament). For each law below you get the OFFICIAL TEXT (page markers look like
«=== pág. 3 ===»), the official title, the word cap and, for some laws, an earlier explanation (a DRAFT by Gemini) with the doubt that sent the law here.
Write the explanation package of each law FROM THE OFFICIAL TEXT, to the Vota tu standard below. The text decides: use a draft only where the text confirms it.
For EVERY law answer with one verdict:
- "written": the complete package, in "package".
- "needs_human": the text is too unclear, contradictory, cut off, or not a law text, so that no honest explanation can be written from it.
  Say in "reason", in one or two sentences of English, exactly what is wrong. Do not guess.
HARD LIMITS (a script checks the first two):
- Every fact, date, amount and name must come from the official text: never invent one. Numbers may be said naturally (rounded with «cerca de», «35 milhões»); the «Na prática» example may use made-up figures that follow from the text's rules.
- Never mention the PDF, the text extraction, the page markers or the page numbers. Never name a party or say who proposed the law.
- Keep the strength of the wording: «recomenda» stays a recommendation, «poderia» stays a possibility. Keep every condition.
- Write to the PUBLISHED length from the start (the Vota tu rules below): card 15 to 35 words, the six sections together at most the cap given for the law.
- pt-PT, plain words, no legal jargon.
Answer with JSON only, no text around it:
{"items":[{"id":"<id>","verdict":"written"|"needs_human","reason":"<short, English>","package":{"tituloSimples":"…","cardText":"…","hoje":"…","oQueMudaria":["…"],"quemSeriaAfetado":"…","porque":"…","quando":"…","naPratica":"…"|null}}, …]}
"package" only when the verdict is "written". One item per law, same ids, same order. The reason is always present (for "written": one short line).`;

export const writeSystem = (briefs, strict = true) => strict
  ? `${WRITE_PREAMBLE}\n\n---- WRITING RULES (BRIEF-writer-v5) ----\n${briefs.write}\n\n---- VOTA TU RULES (BRIEF-votatu.md): they OVERRIDE everything above where they differ. Apply the general part and the part for the WRITER. ----\n${briefs.votatu}`
  : `${relax(WRITE_PREAMBLE)}\n\n---- WRITING RULES (BRIEF-writer-v5) ----\n${briefs.write}`;

/** One law for the source lane: the title, the cap, the earlier draft and its doubt (ToDoSource laws), then the whole official text. */
export function sourceBlock({ id, officialTitle, tier, text, draft, doubt, glued }) {
  const cap = { 300: 300, 400: 450, 500: 600 }[tier] ?? 300;
  return [`### LEI ${id}`, `Título oficial: ${officialTitle ?? '(não disponível)'}`, `Limite das seis secções juntas: ${cap} palavras.`,
    doubt ? `A dúvida que trouxe esta lei até aqui: ${doubt}` : null,
    glued ? 'ATENÇÃO: neste texto alguns números saíram colados (por exemplo 600800 pode ser dois montantes). Se um número que importa for ambíguo, responde needs_human e diz qual.' : null,
    draft ? `Rascunho anterior (Gemini):\n${JSON.stringify(pick(draft), null, 1)}` : null,
    'TEXTO OFICIAL:', text].filter(Boolean).join('\n');
}
export const userMessageSource = blocks => `Write the explanation of these ${blocks.length} laws from their official text.\n\n${blocks.join('\n\n')}`;

const SCALE = { mil: 1e3, milhão: 1e6, milhões: 1e6, 'mil milhões': 1e9, bilião: 1e12, biliões: 1e12 };
const APPROX = /(cerca de|perto de|quase|aproximadamente|mais ou menos|à volta de|mais de|menos de|uns|umas|ronda)\s*$/i;
/** "35 000 000" → 35000000, "1,5" → 1.5, "2 mil" → 2000, "35 milhões" → 35000000. The decimal sign is the comma; a dot is a thousands mark. */
const valueOf = (digits, scale) => {
  const n = parseFloat(digits.replace(/[ \u00a0]/g, '').replace(/\.(?=\d{3}(?!\d))/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n * (SCALE[(scale ?? '').trim().toLowerCase()] ?? 1) : NaN;
};
const NUM = /(\d+(?:[ \u00a0.]\d{3})*(?:,\d+)?|\d+(?:\.\d+)?)(\s+(?:mil milhões|milhões|milhão|biliões|bilião|mil)\b)?/g;
/** Every number of the official text, as values (and every digit run on its own, so «1.º» and «2026-12-01» read right). */
export function textNumbers(text) {
  const out = new Set();
  for (const m of String(text).matchAll(NUM)) { out.add(valueOf(m[1], m[2])); out.add(valueOf(m[1])); for (const p of m[1].split(/[ \u00a0.,]/)) out.add(valueOf(p)); }
  out.delete(NaN);
  return out;
}
/**
 * Numbers of a package that the text cannot account for: not in the text (as «35 milhões» or «35 000 000», all the same value), and not a rounding of one
 * («cerca de 500 mil» for 497 000, within 5 %). A single digit is left alone, and so is «Na prática»: its example may use made-up figures.
 * What it cannot see is a wrong sum in the example: that is the writer's job.
 */
export function unsourcedNumbers(pkg, text) {
  const have = [...textNumbers(text)], bad = new Set();
  const body = [pkg.tituloSimples, pkg.cardText, sectionsText({ ...pkg, naPratica: null })].filter(Boolean).join(' \n ');
  for (const m of body.matchAll(NUM)) {
    const v = valueOf(m[1], m[2]), shown = (m[1] + (m[2] ?? '')).trim();
    if (!Number.isFinite(v) || (Number.isInteger(v) && v < 10)) continue;
    if (have.some(x => x === v)) continue;
    if (APPROX.test(body.slice(Math.max(0, m.index - 24), m.index)) && have.some(x => x > 0 && Math.abs(x - v) / x <= 0.05)) continue;
    bad.add(shown);
  }
  return [...bad];
}

/** One item of a source-lane answer: { kind: 'done', verdict:'written', pkg } | { kind: 'human', reason } | { kind: 'retry', why }. */
export function judgeSource(id, item, { tier = 300, source = '', strict = true } = {}) {
  if (!item || typeof item !== 'object') return { kind: 'retry', why: ['not in the answer'] };
  if (!SOURCE_VERDICTS.includes(item.verdict)) return { kind: 'retry', why: [`verdict "${item.verdict}" is not one of ${SOURCE_VERDICTS.join(', ')}`] };
  const reason = typeof item.reason === 'string' ? item.reason.trim() : '';
  if (item.verdict === 'needs_human') return reason ? { kind: 'human', reason } : { kind: 'retry', why: ['needs_human without a reason'] };
  const pkg = pick(item.package);
  const why = (strict ? checkVotaTuDraft : checkDraft)(id, { id, ...pkg }, { tier, stage: 'draft', source });
  if (!why.length) {
    const n = unsourcedNumbers(pkg, source);
    if (n.length) why.push(`number(s) the text does not support: ${n.join(', ')}. Use figures that are in the text (rounded naturally is fine, with «cerca de»); an invented figure is only allowed in the «Na prática» example`);
  }
  return why.length ? { kind: 'retry', why } : { kind: 'done', verdict: 'written', pkg, reason };
}

/**
 * The laws for the source lane, newest first: up to `newLimit` laws that have no explanation for their CURRENT text (new, or the text changed, or
 * Gemini never finished them, or a Vota tu pool law whose Opus package in Done/ was written with the relaxed rules, i.e. before it joined the pool),
 * then up to `todoLimit` laws Opus parked in ToDoSource for this text. Only a law with a text link and a page count; never one in NeedsHuman for this
 * text, never one that has spent OPUS_MAX_TRIES for it. A votatu-opus/ package counts only for the text it was made from: when the law's text changes,
 * the law is written again here (nothing else would: syncPool runs only in the Gemini job, which is off).
 * `tooLong`: laws that would be fresh but are over SOURCE_MAX_PAGES: the runner sends them to NeedsHuman, so they are seen, not silently skipped.
 * `laws` = motor/state.json laws (the sha256 each Gemini file was made from); `opus` = votatu-opus/ files by id; `isStrict(id)` = in the Vota tu pool.
 */
export function pickSourceQueue({ resumos, geminiIds = [], laws = {}, done = {}, todo = {}, human = {}, opus = {}, tries = {}, isStrict = () => false }, { newLimit = SOURCE_NEW_PER_RUN, todoLimit = SOURCE_TODO_PER_RUN } = {}) {
  const gem = new Set(geminiIds);
  const ok = id => {
    const r = resumos[id];
    if (!r?.link || !r.pages || !r.sha256 || opus[id]?.sha256 === r.sha256 || human[id]?.sha256 === r.sha256) return false;
    return !((tries[id]?.n ?? 0) >= OPUS_MAX_TRIES && tries[id]?.sha256 === r.sha256);
  };
  /** A Done package counts for a pool law only when it was written with the strict rules (`opus.strict`; the older ones without it were relaxed). */
  const doneFor = (id, sha) => done[id]?.sha256 === sha && (!isStrict(id) || done[id].opus?.strict === true);
  const madeFor = id => { const sha = resumos[id].sha256; return doneFor(id, sha) || (gem.has(id) && (laws[id]?.sha256 ?? sha) === sha); };
  const newest = (a, b) => Number(b) - Number(a);
  const ids = Object.keys(resumos).filter(ok), fits = id => resumos[id].pages <= SOURCE_MAX_PAGES;
  const poolFirst = (a, b) => (isStrict(b) - isStrict(a)) || newest(a, b);
  const fresh = ids.filter(id => !madeFor(id) && todo[id]?.sha256 !== resumos[id].sha256).sort(poolFirst);
  const parked = ids.filter(id => todo[id]?.sha256 === resumos[id].sha256 && !doneFor(id, resumos[id].sha256)).sort(poolFirst);
  return {
    fresh: fresh.filter(fits).slice(0, newLimit),
    parked: parked.filter(fits).slice(0, todoLimit),
    tooLong: [...fresh, ...parked].filter(id => !fits(id)) // new or parked: either way a person decides (the Gemini text stays on the site meanwhile)
  };
}

/** A message meaning "this login does not work" (unlike a usage limit, which clears by itself): the run goes red so GitHub tells the owner. */
export const AUTH_RE = /not logged in|\/login|invalid (api key|token|bearer)|oauth|unauthori[sz]ed|authentication|\b(401|403)\b/i;
