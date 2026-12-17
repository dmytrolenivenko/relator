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
import { VOTATU_CARD, checkVotaTuDraft, sectionsText, votaTuIssues, words } from './explicacoes.mjs';

export const VERDICTS = ['ok', 'fixed', 'needs_source'];
export const OPUS_LAWS_PER_RUN = 50;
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

/** The system prompt: the preamble, the shared writing brief, then the Vota tu rules, which override it where they differ. */
export const polishSystem = briefs => `${POLISH_PREAMBLE}\n\n---- WRITING RULES (BRIEF-writer-v5) ----\n${briefs.write}\n\n---- VOTA TU RULES (BRIEF-votatu.md): they OVERRIDE everything above where they differ. Apply the general part and the part for the WRITER. ----\n${briefs.votatu}`;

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
export function scriptNotes(pkg, tier) {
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
export function judge(id, item, original, { tier = 300 } = {}) {
  if (!item || typeof item !== 'object') return { kind: 'retry', why: ['not in the answer'] };
  if (!VERDICTS.includes(item.verdict)) return { kind: 'retry', why: [`verdict "${item.verdict}" is not one of ${VERDICTS.join(', ')}`] };
  const reason = typeof item.reason === 'string' ? item.reason.trim() : '';
  if (item.verdict === 'needs_source') return reason ? { kind: 'todo', reason } : { kind: 'retry', why: ['needs_source without a reason'] };
  if (item.verdict === 'ok') return { kind: 'done', verdict: 'ok', pkg: pick(original), reason };
  const pkg = pick(item.package);
  const why = checkVotaTuDraft(id, { id, ...pkg }, { tier, stage: 'draft' });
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
/** Does a scheduled run belong to this hour in Lisbon? The workflow has two crons (one per season) and only the one that lands on the hour goes on. */
export const isRunHour = (d, hour = 2) => lisbonHour(d) === hour;

/** A message that means the run must stop (no more room on the subscription today, or no valid login), not that the answer was bad: no try is spent on the laws. */
export const LIMIT_RE = /usage limit|rate limit|limit reached|quota|too many requests|overloaded|credit balance|not logged in|\/login|invalid (api key|token|bearer)|oauth|unauthori[sz]ed|authentication|\b(401|403|429|529)\b/i;
