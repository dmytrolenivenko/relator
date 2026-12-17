/**
 * Law explanation packages (simple title + card text + six sections): the rules, pure and tested. tools/explicacoes.mjs (Gemini, unattended) uses
 * them for EVERY law, the Vota tu pool included, with the extra game rules of BRIEF-votatu for pool laws (votaTuIssues, checkVotaTuReport,
 * checkVotaTuDraft, the brief appended to the prompt). The briefs are shared (tools/explicacoes/motor/briefs/); the API preamble below is Gemini's
 * only, because a briefed Claude agent reads files with tools and Gemini is sent the text in the message and answers with the JSON itself.
 * Nothing here writes files: buildPackages makes what publish writes.
 */
export const MODEL = 'gemini-3.5-flash-lite';
export const MAX_FIX_ROUNDS = 2;
export const TITLE_MAX_WORDS = 22; // the simple title: 4 to this many words (was 14 until 2026-12-04: Gemini kept writing 15-20 and 44 laws were refused for it; a longer title is fine)
export const MAX_TRIES = 3; // calls with no valid answer for one step before the law is parked as `review` (stuck)

/** The brief's JSON shape, restated: a model that reads "up to 3 things" writes a list where the shape says a string. */
const SHAPE = ' Shape: every field is ONE string, except "oQueMudaria" (a list of at most 6 strings) and "duvidas"/"notas" (lists). "tituloSimples" and "cardText" are required strings. The sixth field is "naPratica" (ONE string with lines separated by \\n, or null); never write "oQueOTextoNaoDiz".';
export const PREAMBLE = {
  write: 'You are the WRITER. The brief below was written for an agent with file tools. Here you have NO tools: the full original text (or PDF) is in the message, and you answer with the JSON object only (no code fence, no other words). Where the brief says to Grep the text, read it yourself instead.' + SHAPE,
  check: 'You are the independent CHECKER. The brief below was written for an agent with file tools. Here you have NO tools: the original text (or PDF) and the explanation are in the message, and you answer with the JSON report only (no code fence, no other words).',
  // The scope line (2026-11-23): a fixer that rewrites what was fine undoes checked work, the card above all.
  fix: 'You are the FIXER. The brief below was written for an agent with file tools. Here you have NO tools: the original, the explanation and the checker report are in the message, and you answer with the JSON object only (no code fence, no other words). The writing rules are appended after the fix brief. Fix ONLY the issues with severity high or medium; leave every low issue alone, and change nothing else in the explanation. Length is a target, never a reason to cut a rule, condition, number or deadline.' + SHAPE
};

/**
 * The system prompt of one stage. `votatu` (the text of tools/explicacoes/motor/briefs/BRIEF-votatu.md) is appended for a Vota tu law,
 * after the shared brief, overriding it where they differ. The blind test (rule R) is NOT done by this checker, who sees the original
 * and the six sections in the same message: it is a call of its own that sees only the title and the card (BLIND_SYSTEM), and its result is put
 * into the report by the job.
 */
export function systemPrompt(stage, briefs, votatu = null) {
  const body = stage === 'fix' ? `${briefs.fix}\n\n---- WRITING RULES (BRIEF-writer-v5) ----\n${briefs.write}` : briefs[stage];
  if (!votatu) return `${PREAMBLE[stage]}\n\n${body}`;
  const role = { write: 'WRITER', check: 'CHECKER', fix: 'FIXER' }[stage];
  const blind = stage === 'check' ? ' SKIP RULE R (the blind test): it was already done in a separate call that saw only the title and the card. Do every other check and leave "blind" out of the report.' : '';
  return `${PREAMBLE[stage]}${VOTATU_SHAPE}${blind}\n\n${body}\n\n---- VOTA TU RULES (BRIEF-votatu.md): they OVERRIDE everything above where they differ. Apply the general part and the part for the ${role}. ----\n${votatu}`;
}
const VOTATU_SHAPE = ' This law is a card of the Vota tu game: the six sections are written to the PUBLISHED length from the start (there is no later cut), "naPratica" is always present (a string, or null only in the rare cases the Vota tu rules allow), and "oQueOTextoNaoDiz" is never written.';

// ---------------------------------------------------------------- the Vota tu blind test: a call of its own, title and card only (2026-11-23)
export const BLIND_BATCH = 20; // laws per blind call: two short lines each
export const BLIND_GUESSES = ['esquerda', 'direita', 'centro', 'não dá para saber'];
export const BLIND_SYSTEM = `You are the BLIND TESTER of the Vota tu game (Portuguese Parliament). A player reads a law's card and votes without knowing who proposed it.
For each law you get ONLY its simple title and its card: nothing else exists for you, and you must not guess from anything else.
1. Guess which side proposed it: "esquerda", "direita", "centro" or "não dá para saber".
2. List in "tells" only the EXACT words (copied from the title or card) that point to a side BY HOW THEY SAY IT: a slogan, a value word, a motive stated as a fact,
   a camp's own term («justiça fiscal», «assalto fiscal», «ideologia de género», «imigração descontrolada», «direitos conquistados», «proteger», «combater», «finalmente», «abusivo»).
   A guess that comes only from WHAT the measure is (lowering a tax, a new benefit, a ban) is not a tell: then "tells" is an empty list. An empty list is the normal result. Plain factual verbs («proibir», «obrigar», «permitir», «baixar», «subir») are never tells.
Answer with JSON only: {"items":[{"id":"<id>","guess":"<one of the four>","tells":["<exact words>", ...]}]}, one item per law, same ids.`;
export const blindParts = laws => [{ text: laws.map(l => `id ${l.id}\nTítulo: ${l.tituloSimples ?? '—'}\nCartão: ${l.cardText ?? '—'}`).join('\n\n') }];
/** The valid blind results of an answer, id → { guess, tells }. A tell must be words that are really in that law's title or card (else it is dropped, not the result). */
export function acceptBlind(answer, laws) {
  const out = {}, byId = Object.fromEntries(laws.map(l => [String(l.id), l]));
  for (const x of answer?.items ?? []) {
    const id = String(x?.id ?? ''), l = byId[id];
    if (!l || !BLIND_GUESSES.includes(x?.guess) || !Array.isArray(x?.tells)) continue;
    const seen = `${l.tituloSimples ?? ''} ${l.cardText ?? ''}`.toLowerCase();
    out[id] = { guess: x.guess, tells: x.tells.filter(t => typeof t === 'string' && t.trim() && seen.includes(t.trim().toLowerCase())).map(t => t.trim()) };
  }
  return out;
}
/** A Vota tu draft (write or fix): the shared checkDraft plus "naPratica" present and the old sixth section absent. */
export function checkVotaTuDraft(id, j, opts) {
  const bad = [];
  if (j && typeof j === 'object') {
    if (!('naPratica' in j)) bad.push('naPratica missing (write null only when there is no honest example)');
    if ('oQueOTextoNaoDiz' in j) bad.push('oQueOTextoNaoDiz is replaced by naPratica in a Vota tu package: remove it');
  }
  return bad.length ? bad : checkDraft(id, j, opts);
}

// ---------------------------------------------------------------- pool (mirror of isPoolLaw in web/.../vota-tu-data.ts)
const REGIONAL = /\bAçores\b|[Rr]egi(?:ão|ões) [Aa]ut[oó]nomas?|\b(?:da|na|à|de) Madeira\b|\bMadeira-[Cc]ontinente\b|\bcontinuidade territorial\b/;
export function poolIds(votes) {
  const ids = new Set();
  for (const v of votes) {
    const res = v.result?.value;
    if (v.kind === 'lei' && !v.duplicateOf && v.vote?.positions && (v.theme?.id || v.jointTheme?.id) && v.dates?.generalidade &&
      (res === 'Aprovado' || res === 'Rejeitado') && !REGIONAL.test(v.title.value) &&
      (v.authors.kind === 'grupo' || v.authors.kind === 'outro') && v.authors.names.length > 0) ids.add(String(v.iniId));
  }
  return [...ids].sort();
}

// ---------------------------------------------------------------- text
export const GLUED = /(?<![\d.,\/\-–])\d{6,}(?![\d.,\/\-–])/g; // 600800: two amounts run together. Dates/refs use separators.
export function tierFor(pages, text) {
  if (/autoriza[çc][ãa]o legislativa|autoriza o Governo/i.test(text) && /decreto-lei/i.test(text) && /anexo|projeto de decreto/i.test(text)) return 500;
  return pages > 20 ? 400 : 300;
}
/** Glued numbers or no text layer: the PDF itself is sent instead of the extracted text. */
export function needsPdf(text) {
  const scanned = text.replace(/=== pág\. \d+ ===|\s/g, '').length < 200;
  return scanned || (text.match(GLUED) || []).length > 0;
}
export const withPages = raw => {
  const s = raw.split('\f');
  if (s.length && !s[s.length - 1].trim()) s.pop();
  return s.map((p, k) => `=== pág. ${k + 1} ===\n${p.trim()}\n`).join('\n');
};

// ---------------------------------------------------------------- validation
const TOOLING = /\b(pdf|pdftotext|extra[çc][ãa]o|extra[ií]d[oa]|ficheiro|ocr)\b/i;
const PARTIES = /\b(PSD|CDS|PCP|BE|PAN|JPP|IL|PS)\b|Chega|Livre|Bloco de Esquerda|Iniciativa Liberal|Partido Socialista|Partido Social Democrata/;
export const words = s => s.split(/\s+/).filter(Boolean).length;
// The sixth section is "naPratica" (a worked example, or null when none is honest). «O que o texto não diz» ("oQueOTextoNaoDiz") was dropped for good on 2026-12-04.
export const sectionsText = j => [j.hoje, ...(j.oQueMudaria || []), j.quemSeriaAfetado, j.porque, j.quando, j.naPratica].filter(Boolean).join(' ');

// Word caps for the six sections together (the card text has its own 12-45). `tier` is state.json's L.tier (300 / 400 / 500, from tierFor).
// Gemini's draft gets more room than the published text: completeness first (an omission cannot be restored by a review that does not
// read the source), then the review cuts background and repetition down to the published cap. Never by dropping a condition.
export const DRAFT_CAP = { 300: 450, 400: 600, 500: 800 };
export const PUBLISHED_CAP = { 300: 300, 400: 450, 500: 600 };
export const MAX_SENTENCE_WORDS = 25;
/** The cap for a law of this tier at this stage: 'draft' (Gemini's write/fix output) or 'ready' (the reviewed, publishable file). undefined for an unknown tier. */
export const capFor = (tier, stage) => (stage === 'ready' ? PUBLISHED_CAP : DRAFT_CAP)[tier];

/**
 * Why a draft is refused ([] when it is fine). Counts, card limits, party names and tooling words are judged here, not by the model.
 * With `tier` the six sections are also held to that tier's cap for the stage ('draft' = Gemini's, the default; 'ready' = the published one).
 * The Gemini loop and `validate` both pass the tier they read from state.json, so there is one source for it.
 */
/**
 * The first match of `re` in `text` that the law's own text does not also contain. A card may say «extração» or «PSD» when the law itself does (a
 * mining law, a resolution about a party): a word taken from the source is not a leak. No source given: every match counts. (2026-12-17)
 */
function firstUnsourced(re, text, source) {
  const all = text.match(new RegExp(re.source, re.flags.replace('g', '') + 'g')) ?? [];
  const inSource = w => !!source && new RegExp('(?<![\\p{L}\\p{N}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}\\p{N}])', re.flags.includes('i') ? 'iu' : 'u').test(source);
  return all.find(w => !inSource(w));
}

export function checkDraft(id, j, { tier, stage = 'draft', source = '', wordRules = true } = {}) {
  const bad = [];
  if (!j || typeof j !== 'object') return ['not an object'];
  if (String(j.id) !== id) bad.push(`id is "${j.id}"`);
  for (const k of ['hoje', 'quemSeriaAfetado', 'porque', 'quando', 'cardText']) if (typeof j[k] !== 'string' || !j[k].trim()) bad.push(`${k} missing/empty`);
  // The one format (2026-12-04): a NEW draft (write/fix, stage 'draft') has title + card + six sections with "naPratica" as the sixth. A reviewed file
  // (stage 'ready') made before «Na prática» may lack it in the one format. "oQueOTextoNaoDiz" is refused at every stage (owner, 2026-12-04).
  if (stage === 'draft' && !('naPratica' in j)) bad.push('naPratica missing (the sixth section; null only when there is no honest example)');
  if ('oQueOTextoNaoDiz' in j) bad.push('oQueOTextoNaoDiz no longer exists: remove it and write naPratica');
  if ('naPratica' in j && j.naPratica !== null && (typeof j.naPratica !== 'string' || !j.naPratica.trim())) bad.push('naPratica must be a non-empty string, or null when there is no honest example');
  if (!Array.isArray(j.oQueMudaria) || !j.oQueMudaria.length || j.oQueMudaria.some(x => typeof x !== 'string' || !x.trim())) bad.push('oQueMudaria must be a non-empty list of strings');
  else if (j.oQueMudaria.length > 6) bad.push(`oQueMudaria has ${j.oQueMudaria.length} items (max 6)`);
  if (typeof j.cardText === 'string') { const n = words(j.cardText); if (n < 12 || n > 45) bad.push(`cardText is ${n} words (12-45)`); }
  // The simple title (v7 briefs, 2026-11-18) is required from every new draft; reviewed files from before it (stage 'ready') may lack it.
  if (stage === 'draft' || j.tituloSimples !== undefined) {
    if (typeof j.tituloSimples !== 'string' || !j.tituloSimples.trim()) bad.push('tituloSimples missing/empty');
    else { const n = words(j.tituloSimples); if (n < 4 || n > TITLE_MAX_WORDS) bad.push(`tituloSimples is ${n} words (4-${TITLE_MAX_WORDS})`); }
  }
  if (!bad.length) {
    const all = sectionsText(j) + ' ' + j.cardText + ' ' + (j.tituloSimples ?? '');
    // wordRules = false: the file was already accepted at write time, against the law's text (publish and re-checks have no text at hand).
    const tool = wordRules && firstUnsourced(TOOLING, all, source), party = wordRules && firstUnsourced(PARTIES, all, source);
    if (tool) bad.push('mentions tooling (' + tool + ')');
    if (party) bad.push('names a party (' + party + ')');
    const cap = capFor(tier, stage);
    if (cap) { const n = words(sectionsText(j)); if (n > cap) bad.push(`the six sections are ${n} words (max ${cap} for tier ${tier}, ${stage}): cut background and repetition, never a condition`); }
  }
  return bad;
}

/** Soft checks, never a refusal: sentences over 25 words, and a "hoje" that gives up although the text may have context. */
export function checkWarnings(j) {
  const out = [];
  const secs = { hoje: j.hoje, ...Object.fromEntries((j.oQueMudaria || []).map((x, k) => [`oQueMudaria[${k}]`, x])), quemSeriaAfetado: j.quemSeriaAfetado, porque: j.porque, quando: j.quando, naPratica: j.naPratica };
  for (const [k, t] of Object.entries(secs)) {
    for (const s of String(t ?? '').split(/(?<=[.!?])\s+/)) { const n = words(s); if (n > MAX_SENTENCE_WORDS) out.push(`${k}: a sentence of ${n} words (max ${MAX_SENTENCE_WORDS})`); }
  }
  if (/^O texto n[ãa]o (indica|explica|diz)/.test(String(j.hoje ?? '').trim())) out.push('hoje says the text does not say how things are today: is that true? (check the exposição de motivos)');
  return out;
}

const NUM = /\d[\d.,]*\d%?|\d%?/g;
const normNum = t => String(t).replace(/\s+/g, ' ').replace(/(\d)\s+%/g, '$1%');
/**
 * Numbers a reviewed file lost compared with Gemini's draft. `rules` = the number was in a section that carries a rule or condition (check it);
 * `background` = it was only in "hoje"/"porque", where cutting statistics is what the review is meant to do. Digits only: a number written in
 * words ("seis meses") is not seen, and a number the draft never had cannot be missed here (that is the checker's coverage table).
 */
export function numbersLost(draft, ready) {
  const inReady = new Set((normNum(sectionsText(ready) + ' ' + ready.cardText).match(NUM) || []));
  const bg = normNum([draft.hoje, draft.porque].join(' ')).match(NUM) || [];
  const rule = normNum([...(draft.oQueMudaria || []), draft.quemSeriaAfetado, draft.quando, draft.naPratica, draft.cardText].filter(Boolean).join(' ')).match(NUM) || [];
  const rules = [...new Set(rule)].filter(n => !inReady.has(n));
  const background = [...new Set(bg)].filter(n => !inReady.has(n) && !rules.includes(n));
  return { rules, background };
}

/** A review that shortened "oQueMudaria" by more than 15% without opening the original (revisao.fonte "nao") may have cut a condition nobody could see. */
export function cutWithoutSource(draft, ready) {
  const w = j => words((j.oQueMudaria || []).join(' '));
  const a = w(draft), b = w(ready);
  return ready.revisao?.fonte === 'nao' && a > 0 && b < 0.85 * a ? `oQueMudaria cut from ${a} to ${b} words with fonte "nao": open the passage before shortening a rule` : null;
}

export function checkReport(id, j) {
  const bad = [];
  if (!j || typeof j !== 'object') return ['not an object'];
  if (String(j.id) !== id) bad.push(`id is "${j.id}"`);
  if (!Array.isArray(j.issues)) bad.push('issues missing');
  else for (const x of j.issues) if (!['high', 'medium', 'low'].includes(x.severity)) { bad.push('bad severity ' + x.severity); break; }
  if (!Array.isArray(j.coverage)) bad.push('coverage missing (one entry per article: covered or left out)');
  else for (const x of j.coverage) if (!x || !['covered', 'left out'].includes(x.status)) { bad.push('bad coverage status ' + x?.status); break; }
  return bad;
}

/** Articles the checker says the explanation leaves out AND that must be covered (scope, exclusions, transitional rules, anything that changes who is bound or paid). */
export const coverageGaps = report => (report.coverage || []).filter(x => x?.status === 'left out' && x.mustCover === true);

/** The model's text → the JSON object it holds (a code fence or a stray sentence around it is tolerated). */
export function parseJson(text) {
  const s = String(text ?? '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const from = s.indexOf('{'), to = s.lastIndexOf('}');
  if (from < 0 || to < from) throw new Error('no JSON object in the answer');
  return JSON.parse(s.slice(from, to + 1));
}

/** What a checked report does to a law. The verdict the checker wrote is ignored: publish = no high and no medium. */
export function afterCheck(round, report, { maxRounds = MAX_FIX_ROUNDS } = {}) {
  const c = { high: 0, medium: 0, low: 0 };
  for (const x of report.issues) c[x.severity]++;
  c.medium += coverageGaps(report).length; // a must-cover article left out is a medium issue even if the checker did not list it as one
  if (!c.high && !c.medium) return { issues: c, stage: 'done', status: 'publish' };
  if (round >= maxRounds) return { issues: c, stage: 'done', status: 'review' };
  return { issues: c, stage: 'fix' };
}

/** Sections whose problems are about wording, not about what the law says: a fix there needs no second checker (the script re-validates it). */
export const FORM_SECTIONS = new Set(['plainLanguage', 'tituloSimples', 'all']);
/**
 * After a fix round: must an independent checker read the new version (an agent run, the expensive step), or can the script's own checks decide?
 * Yes when the report had a high issue, a left-out must-cover article, a blind-test tell (the card changes, so the blind test must run again), or
 * a blocking issue by the checker in any section that is about content (a sum, a rule, an invented fact, a misleading card). 2026-11-19, cost.
 */
export function needsRecheck(report) {
  if (coverageGaps(report).length) return true;
  if (Array.isArray(report?.blind?.tells) && report.blind.tells.some(t => typeof t === 'string' && t.trim())) return true;
  return (report?.issues ?? []).some(x => x.severity === 'high' || (x.severity === 'medium' && x.by !== 'script' && !FORM_SECTIONS.has(x.section)));
}

// ---------------------------------------------------------------- the user message of each stage
/** Why this law's earlier answers at its current stage and round were refused by the script (badLog), so a retry does not repeat the mistake. */
export const refusedBefore = L => [...new Set((L.badLog ?? []).filter(b => b.startsWith(`${L.stage} r${L.round}`)).map(b => b.replace(/^\w+ r\d+(?: \(batch\))?: /, '')).filter(b => !/^\d{3}\b|not in the answer|HTTP|download|not a PDF/.test(b)))];
const head = (id, L) => {
  const r = refusedBefore(L);
  return `Law ${id} (${L.pages} pages, length tier ${L.tier} words).` + (r.length ? `\nYOUR EARLIER ANSWER FOR THIS LAW WAS REFUSED BY THE SCRIPT: ${r.join('; ')}. Do not make the same mistake.` : '');
};
/** A law goes as a PDF because its text layer glues amounts together (600800 = an old and a new amount) or is missing. */
const PDF_NUMBERS = {
  write: 'Take every amount, rate and date from the page as printed, never from memory; digits that look run together (600800) are two amounts side by side (often the old one struck through and the new one).',
  check: 'Verify every amount, rate and date of the explanation against the page as printed; digits that look run together (600800) are two amounts side by side.',
  fix: 'Take every amount, rate and date you change from the page as printed; digits that look run together (600800) are two amounts side by side.'
};
export function userParts(stage, id, L, { original, pdf, draft, report }) {
  const src = pdf
    ? [{ inlineData: { mimeType: 'application/pdf', data: pdf.toString('base64') } }, { text: `ORIGINAL: the PDF above (read every page). ${PDF_NUMBERS[stage]}` }]
    : [{ text: `ORIGINAL TEXT:\n${original}` }];
  const tail = {
    write: 'Write the explanation now. Answer with the JSON object only.',
    check: `EXPLANATION TO CHECK (JSON):\n${JSON.stringify(draft, null, 1)}\n\nWrite the checker report now. Answer with the JSON object only.`,
    fix: `EXPLANATION (JSON):\n${JSON.stringify(draft, null, 1)}\n\nCHECKER REPORT (JSON):\n${JSON.stringify(report, null, 1)}\n\nWrite the fixed version now. Answer with the JSON object only.`
  }[stage];
  return [{ text: head(id, L) }, ...src, { text: tail }];
}

/** The generateContent body. JSON mode on; a low temperature, since this is a checked reading, not writing for style. */
export function request(stage, system, parts) {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: stage === 'check' ? 0 : 0.2, maxOutputTokens: 16000 }
  };
}

/** The answer's text of a generateContent response, or an Error saying why there is none (blocked, cut off, empty). */
export function answerText(res) {
  const c = res?.candidates?.[0];
  if (!c) throw new Error(`no candidate (${res?.promptFeedback?.blockReason ?? 'empty response'})`);
  if (c.finishReason && c.finishReason !== 'STOP') throw new Error(`finishReason ${c.finishReason}`);
  const t = (c.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? '').join('');
  if (!t.trim()) throw new Error('empty answer');
  return t;
}

// ---------------------------------------------------------------- batches
// One call can carry several SHORT laws of the same stage. Long laws, laws sent as a PDF and laws that already failed inside a batch go alone.
export const SOLO_ABOVE_PAGES = 10; // a law longer than this is never batched
export const BATCH_MAX_LAWS = 3; // laws in one call
export const BATCH_MAX_PAGES = 24; // pages in one call, all its laws together

/**
 * The calls to make for these laws ([{ id, stage, pages, solo }] in priority order) → [[id, ...], ...], one array per call.
 * Only laws at the same stage AND group share a call (`group`: a Vota tu law has another system prompt, so it never shares with a plain one);
 * a solo law (long, PDF, or failed in a batch before) is a call of its own. A batch is filled in the order given, so the priority order is kept.
 */
export function planBatches(laws, { maxLaws = BATCH_MAX_LAWS, maxPages = BATCH_MAX_PAGES } = {}) {
  const calls = [], open = {}; // open[stage|group] = the batch still being filled
  for (const l of laws) {
    if (l.solo || l.pages > SOLO_ABOVE_PAGES || maxLaws < 2) { calls.push({ ids: [l.id], pages: l.pages }); continue; }
    const key = `${l.stage}|${l.group ?? ''}`;
    let b = open[key];
    if (b && (b.ids.length >= maxLaws || b.pages + l.pages > maxPages)) b = null;
    if (!b) calls.push(b = open[key] = { ids: [], pages: 0 });
    b.ids.push(l.id); b.pages += l.pages;
  }
  return calls.map(c => c.ids);
}

const BATCH_NOTE = n => ` This message holds ${n} DIFFERENT laws, each between its own <<<LAW id>>> and <<<END id>>> markers. Treat each one on its own: use only that law's own text, never a fact, number or name from another law. Answer with ONE JSON object {"items":[...]} holding exactly one object per law, in the order given, each one shaped exactly as the brief says for a single law and carrying that law's "id".`;
export const batchSystemPrompt = (stage, briefs, n, votatu = null) => systemPrompt(stage, briefs, votatu) + (n > 1 ? BATCH_NOTE(n) : '');

/** The user message for several laws: [{ id, L, ctx }]. One law gives the plain single-law message. */
export function userPartsBatch(stage, laws) {
  if (laws.length === 1) return userParts(stage, laws[0].id, laws[0].L, laws[0].ctx);
  const parts = [{ text: `${laws.length} laws follow, then the instruction.` }];
  for (const { id, L, ctx } of laws) {
    let t = `<<<LAW ${id}>>>\n${head(id, L)}\nORIGINAL TEXT:\n${ctx.original}`;
    if (stage !== 'write') t += `\n\nEXPLANATION (JSON):\n${JSON.stringify(ctx.draft, null, 1)}`;
    if (stage === 'fix') t += `\n\nCHECKER REPORT (JSON):\n${JSON.stringify(ctx.report, null, 1)}`;
    parts.push({ text: t + `\n<<<END ${id}>>>` });
  }
  parts.push({ text: { write: 'Write the explanation of each law now.', check: 'Write the checker report of each law now.', fix: 'Write the fixed version of each law now.' }[stage] + ' Answer with the {"items":[...]} JSON object only.' });
  return parts;
}

/** The answer of a batch call → { id: object | undefined } for the ids asked for. A law the answer does not hold stays undefined. */
export function splitBatch(ids, j) {
  const out = Object.fromEntries(ids.map(id => [id, undefined]));
  const items = ids.length === 1 && !Array.isArray(j?.items) ? [j] : j?.items;
  if (!Array.isArray(items)) return out;
  for (const it of items) { const id = String(it?.id); if (id in out && out[id] === undefined) out[id] = it; }
  return out;
}

// ---------------------------------------------------------------- no human review (2026-11-18): what the loop itself must catch
/**
 * Issues the script adds to a checker report before the verdict is taken, so a fix round handles them: the six sections over the PUBLISHED
 * cap (the review used to cut there; now nobody does), and a draft with no simple title (drafts written before the v7 briefs). Added only while
 * a fix round is left: at the last round the law is published as it is, since a long but correct explanation beats none.
 */
export function budgetIssues(draft, { tier, round, maxRounds = MAX_FIX_ROUNDS }) {
  if (round >= maxRounds) return [];
  const out = [];
  const cap = capFor(tier, 'ready'), n = words(sectionsText(draft));
  if (cap && n > cap) out.push({ section: 'all', quote: '', problem: `the six sections are ${n} words; the published cap for this law is ${cap}: a target, not a gate (never cut a rule, condition, number or deadline to reach it)`, evidence: 'script word count', severity: 'low' });
  if (typeof draft.tituloSimples !== 'string' || !draft.tituloSimples.trim()) out.push({ section: 'tituloSimples', quote: '', problem: 'no simple title: write "tituloSimples" (4 to 22 words, infinitive verb first)', evidence: 'script check', severity: 'medium' });
  return out;
}

// ---------------------------------------------------------------- Vota tu: the card is the question a player votes on (2026-11-18)
/** The Vota tu card's own length, inside the general 12-45: two short sentences a phone shows whole. */
export const VOTATU_CARD = { min: 15, max: 35 };
/** Words a card must not use: legal wording a player would have to look up. The brief lists the same ones. */
export const CARD_JARGON = /\b(em sede de|nos termos d[aeo]s?|sujeitos? passivos?|mat[ée]ria colet[áa]vel|presumir-se-|presume-se|diploma|regime jur[íi]dico|procedimento criminal|ministrar|al[íi]nea|n\.º|[óo]nus|titularidade|subsequente|consignar|repristin)/i;
/** A card that opens with who decides, recommends or proposes, instead of who or what would change. */
export const CARD_DECIDER_OPENING = /^(A Assembleia|O Governo|Este (projeto|texto|diploma)|A presente|Recomenda|Quem prop[õo]e|O projeto|A proposta)/;

/**
 * The script's issues for a Vota tu draft after a check (added to the checker's own before the verdict, written into the report so the fixer sees
 * them). Card length, legal words and the opening are added only while a fix round is left (at the last round a long but correct card is kept).
 * The blind test's tells (report.blind.tells: words that give away the proposer's side by HOW they say it) always count: a card that leans is
 * not published, the law keeps its old card.
 */
export function votaTuIssues(draft, report, { round, maxRounds = MAX_FIX_ROUNDS }) {
  const out = [];
  const card = String(draft.cardText ?? ''), n = words(card);
  if (round < maxRounds) {
    if (n < VOTATU_CARD.min || n > VOTATU_CARD.max) out.push({ section: 'cardText', quote: '', problem: `the card is ${n} words; a Vota tu card is ${VOTATU_CARD.min} to ${VOTATU_CARD.max}: sentence 1 the change against today, sentence 2 who it touches or the key condition; the rest stays in the six sections (a target, not a gate: the hard refusal is 12-45)`, evidence: 'script word count', severity: 'low' });
    const j = card.match(CARD_JARGON) ?? String(draft.tituloSimples ?? '').match(CARD_JARGON);
    if (j) out.push({ section: 'cardText', quote: j[0], problem: `legal wording on the card or title («${j[0]}»): say what it means in everyday words`, evidence: 'script word list', severity: 'medium' });
    if (CARD_DECIDER_OPENING.test(card.trim())) out.push({ section: 'cardText', quote: card.split(/\s+/).slice(0, 4).join(' '), problem: 'the card opens with who decides or proposes: open with the people or the thing that would change', evidence: 'script check', severity: 'medium' });
  }
  for (const t of Array.isArray(report?.blind?.tells) ? report.blind.tells : []) {
    if (typeof t === 'string' && t.trim()) out.push({ section: 'cardText', quote: t.trim(), problem: 'blind test: these words point to the proposer\'s side by how they say it, not by what the measure is; use the neutral, factual word', evidence: 'blind test', severity: 'medium' });
  }
  return out;
}
/** Why a Vota tu checker report is refused, on top of checkReport: the blind test must be there (guess + tells, read before the original). */
export function checkVotaTuReport(id, j) {
  const bad = checkReport(id, j);
  if (!j || typeof j !== 'object') return bad;
  const b = j.blind;
  if (!b || typeof b !== 'object' || typeof b.guess !== 'string' || !Array.isArray(b.tells)) bad.push('blind missing ({ "guess": "...", "tells": [...] }, written before reading the original)');
  return bad;
}

const PUBLISHED_FIELDS = ['tituloSimples', 'cardText', 'hoje', 'oQueMudaria', 'quemSeriaAfetado', 'porque', 'quando', 'naPratica'];
/** How the site names the model that rewrote a Vota tu package in plain Portuguese (`made.reviewedBy` of every tools/explicacoes/votatu-opus/ file). */
export const OPUS_MODEL = 'Claude (Opus)';
/**
 * The site's file (web/public/ia/explicacoes.json): one package per law, from the two folders of finished texts. Which version wins, per law:
 * the Opus package (votatu-opus/, or opus/Done/ from the nightly Opus pass over Gemini's: already complete, with its own `made`), then Gemini's (gemini/). A stub or draft in por-fazer/ is never read here.
 * Only for the text the explanation was made from: if resumos.json now points to other bytes (the law's text changed), the package is stale and
 * left out until it is redone. A package with no simple title takes the summary's `plainTitle`. Notes for the tool builders (duvidas, notas,
 * revisao) are never published.
 *   laws    state.json `laws`;  resumos  resumos.json `items`;  model  the Gemini model of state.json
 *   opus    id → parsed votatu-opus/ file ({ id, sha256, made, ...the published fields, notas? })
 *   gemini  id → parsed gemini/ file
 */
export function buildPackages({ laws, opus = {}, gemini = {}, resumos, model }) {
  const items = {};
  for (const [id, j] of Object.entries(opus)) {
    const r = resumos[id];
    if (!r || !j || !j.sha256 || (r.sha256 && j.sha256 !== r.sha256)) continue;
    const p = {};
    for (const k of PUBLISHED_FIELDS) if (j[k] !== undefined) p[k] = j[k];
    if (checkDraft(id, { id, ...p }, { stage: 'draft', wordRules: false }).length) continue;
    items[id] = { ...p, made: j.made ?? { by: model, reviewedBy: OPUS_MODEL, on: null }, sha256: j.sha256 };
  }
  for (const [id, L] of Object.entries(laws)) {
    const j = gemini[id];
    if (items[id] || !j) continue;
    const r = resumos[id];
    if (!r || (L.sha256 && r.sha256 && L.sha256 !== r.sha256)) continue;
    const p = {};
    for (const k of PUBLISHED_FIELDS) if (j[k] !== undefined && j[k] !== '') p[k] = j[k];
    if (!p.tituloSimples && r.plainTitle) p.tituloSimples = r.plainTitle;
    if (checkDraft(id, { id, ...p }, { stage: 'draft', wordRules: false }).length) continue; // never publish a broken shape
    items[id] = { ...p, made: { by: model, reviewedBy: j.revisao?.por ?? null, on: j.revisao?.em ?? L.doneOn ?? null }, sha256: L.sha256 ?? r.sha256 ?? null };
  }
  return items;
}

/** Words the «Claro» pass replaces (BRIEF.md §1–3): a warning in `claro.mjs check`, never a refusal at publish. */
export const CLARO_JARGON = /\b(progenitor\w*|per[íi]odo normal de trabalho|vigor(ar|aria|asse|e)?\b|vigente|produz\w* efeitos|subsequente|sem preju[íi]zo|despacho|diploma|regime jur[íi]dico|quadro legal|entidade empregadora|al[íi]nea|n\.º|artigo \d+|decreto-lei|nos termos d|no [âa]mbito d|em sede de|mediante|designadamente|respetiv\w+|consagr\w+|impenhor\w+|sujeitos? passiv\w+|pessoa coletiva|incid[êe]ncia|exposi[çc][ãa]o de motivos|o texto n[ãa]o (diz|indica|explica|mostra|refere|define)|supra\w*|aferi\w+|operacionaliz\w+)/gi;
/** Abbreviations a reader knows; any other one is spelled out (BRIEF.md §4). */
export const CLARO_ABBR_OK = new Set(['IVA', 'IRS', 'IRC', 'IMI', 'IMT', 'SNS', 'GNR', 'PSP', 'UE', 'IAS', 'EUR', 'PME', 'IUC', 'TVDE', 'CTT', 'RTP', 'CP', 'TAP']);
/** Section targets in words (BRIEF.md §6). */
export const CLARO_TARGETS = { tituloSimples: 14, cardText: 35, hoje: 50, oQueMudariaItem: 35, oQueMudariaItems: 5, quemSeriaAfetado: 35, porque: 45, quando: 30, naPratica: 70 };
/**
 * What a «Claro» rewrite still has to fix: refusals (format, card rules, a number the package had that is gone) and warnings (jargon, length,
 * long sentences, unexplained abbreviations). `base` = the package it rewrites.
 */
export function claroIssues(id, c, base) {
  const refuse = [...checkDraft(id, { id, ...c }, { stage: 'draft' })], warn = [];
  if (!c.sha256 || c.sha256 !== base?.sha256) refuse.push('sha256 is not the package\'s');
  // Secret author (BRIEF-votatu): the Government as the one who SAYS or PROPOSES gives the author away; «Quem propõe diz…».
  const leak = sectionsText(c).match(/\bO Governo (diz|defende|afirma|argumenta|considera|prop[õo]e|sustenta|justifica)\b/);
  if (leak) refuse.push(`author given away («${leak[0]}»): write «Quem propõe diz…»`);
  for (const x of votaTuIssues(c, null, { round: 0, maxRounds: 1 })) (x.severity === 'low' ? warn : refuse).push(x.problem);
  if (base) {
    // Numbers that only name a law, article, paragraph or directive are references, not rules: the brief drops them (§2).
    const refs = new Set((normNum(sectionsText(base) + ' ' + base.cardText).match(/(?:n\.º|artigos?|art\.º|al[íi]neas?|Lei|Decreto-Lei|Diretiva(?: \(UE\))?|Regulamento(?: \(UE\))?|Portaria|Resolu[çc][ãa]o)\s*(?:n\.º\s*)?[\d\-\/.,A-Z]+(?:\s*(?:e|,)\s*[\d\-\/.ºA-Z]+)*/g) || []).flatMap(r => r.match(NUM) || []));
    // A number dropped on purpose (secondary procedure, a report date) is listed in `notas`, so every cut is a decision, never a slip.
    const noted = new Set(normNum(String(c.notas ?? '')).match(NUM) || []);
    const lost = numbersLost(base, c).rules.filter(n => !refs.has(n) && !noted.has(n));
    if (lost.length) refuse.push('numbers of a rule section gone (keep them, or list them in notas with why they do not matter to a reader): ' + lost.join(' '));
  }
  const secs = { tituloSimples: c.tituloSimples, cardText: c.cardText, hoje: c.hoje, quemSeriaAfetado: c.quemSeriaAfetado, porque: c.porque, quando: c.quando, naPratica: c.naPratica };
  (c.oQueMudaria || []).forEach((x, k) => { secs[`oQueMudaria[${k}]`] = x; });
  for (const [k, t] of Object.entries(secs)) {
    const s = String(t ?? '');
    const j = [...new Set((s.match(CLARO_JARGON) || []).map(x => x.toLowerCase()))];
    if (j.length) warn.push(`${k}: jargon «${j.join('», «')}»`);
    const ab = [...new Set((s.match(/\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{3,}\b/g) || []).filter(a => !CLARO_ABBR_OK.has(a)))];
    if (ab.length) warn.push(`${k}: abbreviation ${ab.join(', ')} (spell out or explain once)`);
    for (const sen of s.split(/(?<=[.!?:])\s+|\n/)) { const n = words(sen); if (n > MAX_SENTENCE_WORDS) warn.push(`${k}: a sentence of ${n} words`); }
    const cap = CLARO_TARGETS[k.startsWith('oQueMudaria') ? 'oQueMudariaItem' : k];
    if (cap && words(s) > cap) warn.push(`${k}: ${words(s)} words (target ${cap})`);
  }
  if ((c.oQueMudaria || []).length > CLARO_TARGETS.oQueMudariaItems) warn.push(`oQueMudaria: ${c.oQueMudaria.length} points (target ${CLARO_TARGETS.oQueMudariaItems})`);
  return { refuse, warn };
}
