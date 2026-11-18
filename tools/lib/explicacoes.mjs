/**
 * Law explanations for the Vota tu game (six sections + a card text), written, checked and fixed by Gemini: the rules, pure and tested.
 * tools/explicacoes.mjs does the downloads and the calls. The three briefs (tools/explicacoes-gemini/briefs/) are the ones the Claude
 * pilot used, word for word; only the API preamble below is new, because a briefed Claude agent read files with tools and Gemini is
 * sent the text in the message and answers with the JSON itself.
 *
 * A test run, not published: nothing here writes under web/public. The output stays in tools/explicacoes-gemini/ for comparison.
 */
export const MODEL = 'gemini-3.5-flash-lite';
export const MAX_PAGES = 100; // longer texts stay title-only, as in the pilot
export const MAX_FIX_ROUNDS = 2;
export const MAX_TRIES = 3; // calls with no valid answer for one step before the law is parked as `review` (stuck)

/** The brief's JSON shape, restated: a model that reads "up to 3 things" writes a list where the shape says a string. */
const SHAPE = ' Shape: every field is ONE string, except "oQueMudaria" (a list of at most 6 strings) and "duvidas"/"notas" (lists). "tituloSimples" and "cardText" are required strings. In particular "oQueOTextoNaoDiz" is a single string: join its items into one text, never a list.';
export const PREAMBLE = {
  write: 'You are the WRITER. The brief below was written for an agent with file tools. Here you have NO tools: the full original text (or PDF) is in the message, and you answer with the JSON object only (no code fence, no other words). Where the brief says to Grep the text, read it yourself instead.' + SHAPE,
  check: 'You are the independent CHECKER. The brief below was written for an agent with file tools. Here you have NO tools: the original text (or PDF) and the explanation are in the message, and you answer with the JSON report only (no code fence, no other words).',
  fix: 'You are the FIXER. The brief below was written for an agent with file tools. Here you have NO tools: the original, the explanation and the checker report are in the message, and you answer with the JSON object only (no code fence, no other words). The writing rules are appended after the fix brief.' + SHAPE
};

export function systemPrompt(stage, briefs) {
  const body = stage === 'fix' ? `${briefs.fix}\n\n---- WRITING RULES (BRIEF-writer-v5) ----\n${briefs.write}` : briefs[stage];
  return `${PREAMBLE[stage]}\n\n${body}`;
}

// ---------------------------------------------------------------- pool (mirror of isPoolLaw in web/.../vota-tu-data.ts)
const REGIONAL = /\bAçores\b|[Rr]egi(?:ão|ões) [Aa]ut[oó]nomas?|\b(?:da|na|à|de) Madeira\b/;
export function poolIds(votes) {
  const ids = new Set();
  for (const v of votes) {
    const res = v.result?.value;
    if (v.kind === 'lei' && !v.duplicateOf && v.vote?.positions && v.theme?.id && v.dates?.generalidade &&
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
export const sectionsText = j => [j.hoje, ...(j.oQueMudaria || []), j.quemSeriaAfetado, j.porque, j.quando, j.oQueOTextoNaoDiz].join(' ');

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
export function checkDraft(id, j, { tier, stage = 'draft' } = {}) {
  const bad = [];
  if (!j || typeof j !== 'object') return ['not an object'];
  if (String(j.id) !== id) bad.push(`id is "${j.id}"`);
  for (const k of ['hoje', 'quemSeriaAfetado', 'porque', 'quando', 'oQueOTextoNaoDiz', 'cardText']) if (typeof j[k] !== 'string' || !j[k].trim()) bad.push(`${k} missing/empty`);
  if (!Array.isArray(j.oQueMudaria) || !j.oQueMudaria.length || j.oQueMudaria.some(x => typeof x !== 'string' || !x.trim())) bad.push('oQueMudaria must be a non-empty list of strings');
  else if (j.oQueMudaria.length > 6) bad.push(`oQueMudaria has ${j.oQueMudaria.length} items (max 6)`);
  if (typeof j.cardText === 'string') { const n = words(j.cardText); if (n < 12 || n > 45) bad.push(`cardText is ${n} words (12-45)`); }
  // The simple title (v7 briefs, 2026-11-18) is required from every new draft; reviewed files from before it (stage 'ready') may lack it.
  if (stage === 'draft' || j.tituloSimples !== undefined) {
    if (typeof j.tituloSimples !== 'string' || !j.tituloSimples.trim()) bad.push('tituloSimples missing/empty');
    else { const n = words(j.tituloSimples); if (n < 4 || n > 14) bad.push(`tituloSimples is ${n} words (4-14)`); }
  }
  if (!bad.length) {
    const all = sectionsText(j) + ' ' + j.cardText + ' ' + (j.tituloSimples ?? '');
    if (TOOLING.test(all)) bad.push('mentions tooling (' + all.match(TOOLING)[0] + ')');
    if (PARTIES.test(all)) bad.push('names a party (' + all.match(PARTIES)[0] + ')');
    const cap = capFor(tier, stage);
    if (cap) { const n = words(sectionsText(j)); if (n > cap) bad.push(`the six sections are ${n} words (max ${cap} for tier ${tier}, ${stage}): cut background and repetition, never a condition`); }
  }
  return bad;
}

/** Soft checks, never a refusal: sentences over 25 words, and a "hoje" that gives up although the text may have context. */
export function checkWarnings(j) {
  const out = [];
  const secs = { hoje: j.hoje, ...Object.fromEntries((j.oQueMudaria || []).map((x, k) => [`oQueMudaria[${k}]`, x])), quemSeriaAfetado: j.quemSeriaAfetado, porque: j.porque, quando: j.quando, oQueOTextoNaoDiz: j.oQueOTextoNaoDiz };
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
  const rule = normNum([...(draft.oQueMudaria || []), draft.quemSeriaAfetado, draft.quando, draft.oQueOTextoNaoDiz, draft.cardText].join(' ')).match(NUM) || [];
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
export function afterCheck(round, report) {
  const c = { high: 0, medium: 0, low: 0 };
  for (const x of report.issues) c[x.severity]++;
  c.medium += coverageGaps(report).length; // a must-cover article left out is a medium issue even if the checker did not list it as one
  if (!c.high && !c.medium) return { issues: c, stage: 'done', status: 'publish' };
  if (round >= MAX_FIX_ROUNDS) return { issues: c, stage: 'done', status: 'review' };
  return { issues: c, stage: 'fix' };
}

// ---------------------------------------------------------------- the user message of each stage
const head = (id, L) => `Law ${id} (${L.pages} pages, length tier ${L.tier} words).`;
export function userParts(stage, id, L, { original, pdf, draft, report }) {
  const src = pdf
    ? [{ inlineData: { mimeType: 'application/pdf', data: pdf.toString('base64') } }, { text: 'ORIGINAL: the PDF above (read every page).' }]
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
 * Only laws at the same stage share a call; a solo law (long, PDF, or failed in a batch before) is a call of its own.
 * A batch is filled in the order given, so the priority order of the queue is kept.
 */
export function planBatches(laws, { maxLaws = BATCH_MAX_LAWS, maxPages = BATCH_MAX_PAGES } = {}) {
  const calls = [], open = {}; // open[stage] = the batch still being filled
  for (const l of laws) {
    if (l.solo || l.pages > SOLO_ABOVE_PAGES || maxLaws < 2) { calls.push({ ids: [l.id], pages: l.pages }); continue; }
    let b = open[l.stage];
    if (b && (b.ids.length >= maxLaws || b.pages + l.pages > maxPages)) b = null;
    if (!b) calls.push(b = open[l.stage] = { ids: [], pages: 0 });
    b.ids.push(l.id); b.pages += l.pages;
  }
  return calls.map(c => c.ids);
}

const BATCH_NOTE = n => ` This message holds ${n} DIFFERENT laws, each between its own <<<LAW id>>> and <<<END id>>> markers. Treat each one on its own: use only that law's own text, never a fact, number or name from another law. Answer with ONE JSON object {"items":[...]} holding exactly one object per law, in the order given, each one shaped exactly as the brief says for a single law and carrying that law's "id".`;
export const batchSystemPrompt = (stage, briefs, n) => systemPrompt(stage, briefs) + (n > 1 ? BATCH_NOTE(n) : '');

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
export function budgetIssues(draft, { tier, round }) {
  if (round >= MAX_FIX_ROUNDS) return [];
  const out = [];
  const cap = capFor(tier, 'ready'), n = words(sectionsText(draft));
  if (cap && n > cap) out.push({ section: 'all', quote: '', problem: `the six sections are ${n} words; the published cap for this law is ${cap}: cut background, statistics and repetition, never a rule, condition, number or deadline`, evidence: 'script word count', severity: 'medium' });
  if (typeof draft.tituloSimples !== 'string' || !draft.tituloSimples.trim()) out.push({ section: 'tituloSimples', quote: '', problem: 'no simple title: write "tituloSimples" (4 to 14 words, infinitive verb first)', evidence: 'script check', severity: 'medium' });
  return out;
}

const PUBLISHED_FIELDS = ['tituloSimples', 'cardText', 'hoje', 'oQueMudaria', 'quemSeriaAfetado', 'porque', 'quando', 'oQueOTextoNaoDiz'];
/**
 * The site's file (web/public/ia/explicacoes.json): one package per law, from what is on disk. A law is published when Gemini's loop ended in
 * 'publish' (its draft) or it has a reviewed file in ready/ (that wins). Only for the text the explanation was made from: if resumos.json now
 * points to other bytes (the law's text changed), the package is stale and left out until it is redone. A package with no simple title takes
 * one written apart (`titles`, titulos.json) or else the summary's `plainTitle`. Notes for the tool builders (duvidas, notas, revisao) are never published.
 *   laws      state.json `laws`;  ready / draft  id → parsed file (or undefined);  resumos  resumos.json `items`
 */
export function buildPackages({ laws, ready, draft, resumos, titles = {}, model }) {
  const items = {};
  for (const [id, L] of Object.entries(laws)) {
    const reviewed = ready(id);
    const j = reviewed ?? (L.status === 'publish' ? draft(id) : undefined);
    if (!j) continue;
    const r = resumos[id];
    if (!r || (L.sha256 && r.sha256 && L.sha256 !== r.sha256)) continue;
    const p = {};
    for (const k of PUBLISHED_FIELDS) if (j[k] !== undefined && j[k] !== '') p[k] = j[k];
    if (!p.tituloSimples) { const t = titles[id] ?? r.plainTitle; if (t) p.tituloSimples = t; }
    if (checkDraft(id, { id, ...p }, { stage: 'ready' }).length) continue; // never publish a broken shape
    items[id] = { ...p, made: { by: model, reviewedBy: reviewed?.revisao?.por ?? null, on: reviewed?.revisao?.em ?? L.doneOn ?? null }, sha256: L.sha256 ?? r.sha256 ?? null };
  }
  return items;
}

// ---------------------------------------------------------------- simple titles for packages made before the v7 briefs
export const TITLE_BATCH = 25;
export const TITLE_SYSTEM = `Escreves títulos simples para explicações de iniciativas do Parlamento português, em português europeu (Acordo Ortográfico).
Para cada lei recebes o texto do cartão (uma frase com o efeito principal) e o título oficial. Escreve "tituloSimples": uma linha de 4 a 14 palavras, que começa por um verbo no infinitivo ("Dar…", "Proibir…", "Criar…", "Recomendar ao Governo que…"), em palavras do dia a dia, sem ponto final, sem nomes de partidos ou pessoas, sem palavras de juízo, e sem nada que não esteja no texto do cartão.
Responde só com JSON: {"items":[{"id":"<id>","tituloSimples":"<título>"}]}, um item por lei, com o mesmo id.`;
export function titleParts(laws) {
  return [{ text: laws.map(l => `id ${l.id}\nTítulo oficial: ${l.official ?? '—'}\nCartão: ${l.cardText}`).join('\n\n') }];
}
/** The valid titles of a title-batch answer, id → title. A title that breaks a rule is dropped (its law is asked again next run). */
export function acceptTitles(answer, ids) {
  const out = {};
  for (const x of answer?.items ?? []) {
    const id = String(x?.id ?? ''), t = typeof x?.tituloSimples === 'string' ? x.tituloSimples.trim().replace(/\.$/, '') : '';
    if (!ids.includes(id) || !t) continue;
    const n = words(t);
    if (n < 4 || n > 14 || PARTIES.test(t) || TOOLING.test(t)) continue;
    out[id] = t;
  }
  return out;
}
