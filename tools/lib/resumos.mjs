/**
 * Plain-language summaries of law texts (E3): the rules, pure and tested. tools/resumos.mjs does the downloads and the calls.
 *
 * Which texts: every initiative with an official text link (IniLinkTexto), of any type (laws, resolutions, deliberations, inquiries,
 * reviews), newest movement first (30 Oct 2026: the
 * 90-day window went with the move to Haiku, which costs cents for the whole set). A summary is shown only while its link is the initiative's current link: an author's
 * replacement gives the text a new link (seen 13–14 Oct 2026, Projetos de Resolução 416 and 1297), and sometimes no
 * link for a while (Projetos de Lei 793 and 801): either way the old summary describes a text that is no longer the
 * official one, so it stops being shown at once.
 *
 * How it is checked (docs/notas/ai-bakeoff.md, B0): the model cites the PDF page of every claim (citations on the document
 * block). A summary is kept only if every sentence carries a citation, every number in a sentence appears in the
 * excerpt it cites, it is within the limits for its length (the bigger the text, the longer the summary, see limitsFor; over
 * MAX_PAGES, none), and the model ended on its own (stop_reason end_turn). Anything else: no summary, never a partial one.
 *
 * MODEL and PROMPT_VERSION change only by editing them here: a new value makes every summary again (each one is
 * stored with the model, the prompt version and the PDF's SHA-256 it was made from).
 */

export const MODEL = 'claude-haiku-5-5';
export const MODEL_LABEL = 'Claude Haiku 5.5';
export const PROMPT_VERSION = 'r7';
export const SYSTEM_PROMPT = `Resumes textos oficiais de iniciativas do Parlamento português (leis, resoluções, deliberações, inquéritos, apreciações) para um site público e apartidário. Quem lê não é jurista.

O que resumir: o articulado, isto é, o que a iniciativa aprovaria: as mudanças a uma lei, ou o que a Assembleia recomendaria ao Governo ou decidiria (o pedido diz o tipo de iniciativa). A exposição de motivos explica porquê; não a uses como fonte do que a iniciativa faz.

Tamanho: o pedido diz quantas frases e quantas palavras, no máximo. Cumpre-o.
- Texto curto (até 20 páginas): começa pelo efeito principal (o que passaria a ser obrigatório, proibido, permitido ou diferente, ou o que seria recomendado ao Governo), depois o pormenor mais importante.
- Texto longo (mais de 20 páginas): diz as alterações pela ordem dos artigos, sem escolher umas como mais importantes do que outras.
- Cada frase diz uma coisa diferente: nunca repitas uma frase.

Como escrever:
- Português de Portugal, linguagem simples, frases curtas.
- Usa o condicional para o que a iniciativa mudaria ("passaria a ser obrigatório", "ficaria proibido"): é uma proposta, não uma lei em vigor.
- Reescreve por palavras simples; não copies frases do texto. Evita jargão jurídico ("a presente lei", "procede à", "repristina", "alínea").
- Diz apenas o que o texto propõe, nos termos do próprio texto. Sem opinião, avaliação, previsão de efeitos ou adjetivos de juízo.
- Não nomeies partidos nem pessoas, a não ser que estejam no texto.
- Usa só números que estejam no texto, escritos como o texto os escreve. Prefere não citar números de artigos, alíneas ou diplomas, a não ser que sejam essenciais.
- Cada frase tem de se apoiar no texto e levar a sua citação. Não escrevas frases de abertura ("O projeto altera…"), de ligação nem de conclusão que não citem um excerto: começa logo pelo conteúdo.
- Respeita o máximo de palavras do pedido: é um teto, não uma meta. Se o texto tiver muita coisa, escolhe o mais importante em vez de dizer tudo.
- Se o texto não diz algo, omite-o.
- Nunca listes números de artigos: diz o assunto por palavras ("as regras da herança", não "os artigos 2059.º, 2080.º…").
- Responde só com o resumo, sem título, sem introdução e sem listas.`;
export const MAX_PAGES = 100;
/**
 * The bigger the text, the longer the summary, in a straight line: `askWords` is what the request asks for (about 40 words for a 3
 * page text, 67 for 20 pages, 131 for 60, 195 for 100); `maxWords` is what the check allows: twice the ask, and never under 120. Models land 20-30% over a word count
 * (first prod run, 28 Oct 2026: two short texts at 71 words against a ceiling of 70) and Haiku does not count words at all
 * (B0: asked for 30-55, it wrote 45-84), so the check allows twice the ask (30 Oct 2026, 24 real texts through Haiku: it lands at 1.0-1.9x the ask; a ceiling of ask + 20 words passed 3 and 7 of 24 on two runs, twice the ask passed 16 to 18 of 24; a short bill with many provisions needs 85-115 words whatever the ask, so the floor is 120; the rest is retried on later runs). Each request states only its own target (r4, with two
 * lengths in the prompt, came out at 77-81 words on short texts). Sentences grow with it: 2 to 5 up to 20 pages, then at least 3 and up to 12; never under 5 as the top (Haiku writes one sentence more than it is asked).
 */
export const SHORT_PAGES = 20;
export function limitsFor(pages) {
  const askWords = Math.round(35 + 1.6 * pages);
  return {
    minSentences: pages > SHORT_PAGES ? 3 : 2,
    maxSentences: Math.min(12, Math.max(5, Math.ceil(askWords / 15))),
    askWords,
    maxWords: Math.max(askWords * 2, 120)
  };
}

/** The request's words after the PDF: the page count and that text's own length target. Stored with each summary. */
export function instruction(pages, type) {
  const l = limitsFor(pages);
  return `${type ? `Tipo de iniciativa: ${type}. ` : ''}Este texto tem ${pages} páginas (${pages > SHORT_PAGES ? 'texto longo' : 'texto curto'}). ` +
    `Escreve ${l.minSentences} a ${l.maxSentences} frases, no máximo ${l.askWords} palavras no total. Resume-o segundo as regras e cita o texto em todas as frases.`;
}
/**
 * A summary that fails the checks is tried again on later runs, up to this many times in all: the model does not answer the
 * same way twice (B0/r4: a 60-page text once came back with a sentence written twice). Then it stops, so it is not paid for daily.
 */
export const MAX_ATTEMPTS = 3;
// Room for the model's thinking as well as the answer: a low cap ends a call on max_tokens, and that call is lost.
export const MAX_TOKENS = 4000;
/**
 * US$ per million tokens (claude-haiku-5-5, standard). Above 100,000 input tokens (about 43 pages) the whole call is priced at the
 * higher rate. The Batch API costs half.
 */
export const PRICE = { input: 0.1, output: 0.5, bigInput: 0.5, bigOutput: 2.5, bigAbove: 100_000 };

export const SUMMARY_RULE =
  `Resumo automático do texto oficial da iniciativa (IniLinkTexto, em PDF), feito por inteligência artificial (${MODEL_LABEL}) ` +
  'antes da publicação, nunca enquanto se lê. Todas as iniciativas com texto publicado (leis, resoluções, deliberações, inquéritos, apreciações). Cada frase indica a página do PDF em que se apoia. ' +
  'Verificação automática antes de publicar: cada frase tem de citar o texto, cada número de uma frase tem de estar no excerto citado, ' +
  'e o tamanho cresce com o texto, em linha reta: cerca de 40 palavras num texto de 3 páginas, 67 em 20, 131 em 60 e 195 em 100 ' +
  '(a verificação aceita até ao dobro, e nunca menos de 120); a partir de 20 páginas as alterações vêm pela ordem dos artigos. Se falhar, não há resumo. ' +
  `Textos com mais de ${MAX_PAGES} páginas não são resumidos. O resumo deixa de aparecer quando o texto oficial é substituído. ` +
  'Pode conter erros: só o texto oficial faz fé.';

/** The date of the initiative's latest phase (YYYY-MM-DD), or null. */
export function lastMove(ini) {
  let last = null;
  for (const e of ini.IniEventos ?? []) {
    const d = (e.DataFase ?? '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && (!last || d > last)) last = d;
  }
  return last;
}

/** Every initiative in the Iniciativas file, of any type, as the summary step needs it (the name stayed from when it was laws only). */
export function laws(iniData) {
  const list = Array.isArray(iniData) ? iniData : Object.values(iniData).find(Array.isArray) ?? [];
  return list.filter(x => x.IniDescTipo).map(x => ({
    id: String(x.IniId), type: x.IniDescTipo, number: `${x.IniNr}/${x.IniLeg}`,
    link: (x.IniLinkTexto ?? '').trim() || null, lastMove: lastMove(x)
  }));
}

/** True when a stored entry was made with today's MODEL and PROMPT_VERSION. */
export const isCurrent = entry => entry.model === MODEL && entry.promptVersion === PROMPT_VERSION;

/**
 * A stored entry that needs no new call: a summary, a too-long text, an entry the API never saw (not a PDF, unreadable: it stands until
 * its link changes), or a failure already tried MAX_ATTEMPTS times with today's model and prompt. A summary made with an earlier model
 * or prompt stays and is labelled with the model that made it. A failure made with an earlier model or prompt, or with attempts left,
 * is tried again.
 */
export const isSettled = entry =>
  !!(entry.sentences?.length || entry.tooLong || !entry.model || (entry.failed && isCurrent(entry) && (entry.attempts ?? 1) >= MAX_ATTEMPTS));

/**
 * What to do with each law. `stored` is the published items (id → entry with `link`, `model`, `promptVersion`).
 *   keep: a stored entry whose link is still the law's link and that is settled (see isSettled); no download at all;
 *   make: a law with a link and no settled entry for that link (new, its text was replaced, or a failure to try again), newest movement first;
 *   drop: a stored entry whose law has another link, no link, or is gone;
 *   noText: a law Parliament has published no text for (IniLinkTexto empty). Nothing can be summarised, and the page says so instead of
 *           showing a gap that reads as a bug. Worked out afresh every run; it needs no stored state.
 */
export function plan(allLaws, stored) {
  const keep = [], make = [], drop = [], noText = [];
  const byId = new Map(allLaws.map(l => [l.id, l]));
  for (const id of Object.keys(stored)) {
    const law = byId.get(id);
    if (!law || law.link !== stored[id].link) drop.push(id);
  }
  for (const law of allLaws) {
    if (!law.link) { noText.push(law.id); continue; }
    const entry = stored[law.id]?.link === law.link ? stored[law.id] : null;
    if (entry && isSettled(entry)) keep.push(law.id);
    else make.push(law);
  }
  // Most recent first: when the run's cap is reached, what moved last is what gets a summary first.
  make.sort((a, b) => (b.lastMove ?? '').localeCompare(a.lastMove ?? '') || a.id.localeCompare(b.id));
  return { keep, make, drop, noText: noText.sort((a, b) => Number(a) - Number(b)) };
}

/** File name of a saved API answer: the same PDF bytes, model and prompt always give the same name. */
export const cacheName = (sha256, model = MODEL, version = PROMPT_VERSION) => `${sha256}-${model}-${version}.json`;

/**
 * A saved answer may stand in for a new call, except for a retry: when these bytes already failed the checks in a published
 * run, asking again is the point (the model does not answer the same way twice), so the saved answer is not reused.
 */
export const canReuseAnswer = (previous, sha256) =>
  !(previous?.failed && previous.model && previous.sha256 === sha256 && previous.model === MODEL && previous.promptVersion === PROMPT_VERSION);

/** True when the API has to be called: no summary yet for these exact bytes with this model and prompt. */
export function needsCall(previous, sha256) {
  return !(previous && previous.sha256 === sha256 && previous.model === MODEL && previous.promptVersion === PROMPT_VERSION);
}

export const isPdf = buf => buf.subarray(0, 5).toString('latin1') === '%PDF-';

/**
 * Page count: the largest /Count of a /Pages node, also inside compressed object streams (most of Parliament's PDFs keep
 * their page tree there). 0 when none is found: the caller treats that as unreadable, never as short.
 */
export function pageCount(buf, inflate) {
  const texts = [buf.toString('latin1')];
  const s = texts[0];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length;
    const end = s.indexOf('endstream', start);
    if (end < 0) break;
    try { texts.push(inflate(buf.subarray(start, end)).toString('latin1')); } catch { /* not a deflate stream */ }
  }
  let best = 0;
  for (const t of texts) {
    for (const c of t.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g)) best = Math.max(best, +(c[1] ?? c[2]));
  }
  return best;
}

/** The request for one text: the PDF first, with citations on, then the instruction. */
export function request(pdfBase64, title, pages, type) {
  return {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: 'low' },
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: [
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdfBase64 }, title, citations: { enabled: true } },
      { type: 'text', text: instruction(pages, type) }
    ] }]
  };
}

/**
 * Numbers as digits, comparable across ways of writing them: "350.000", "350 000" and "350 \r\n000" are 350000;
 * "3.º" is 3; "12,2 %" is 12,2. Number words ("seis") are not numbers here: the check is on digits.
 */
export function numbersIn(s) {
  return s.replace(/(\d)[\s. ]+(?=\d{3}(?!\d))/g, '$1').match(/\d+(?:,\d+)?/g) ?? [];
}

/** Words as a reader counts them: "350 000" is one, and "€", "%" and dashes are none. */
export const wordCount = s => s.replace(/(\d)[\s ]+(?=\d{3}(?!\d))/g, '$1').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;

/**
 * The answer's text blocks → sentences, each with the PDF pages and the excerpts of the blocks it overlaps. The API splits
 * the answer into blocks at every citation (and between them, small uncited ones such as ", e"); a sentence is cut at a
 * full stop followed by a capital letter, since legal text has dots that end nothing ("n.º 23/2007", "350.000").
 */
export function toSentences(content) {
  const blocks = content.filter(b => b.type === 'text');
  const text = blocks.map(b => b.text).join('');
  const spans = [];
  let at = 0;
  for (const b of blocks) { spans.push({ from: at, to: at + b.text.length, citations: b.citations ?? [] }); at += b.text.length; }
  const out = [];
  let pos = 0;
  for (const part of text.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ"«])/)) {
    const start = text.indexOf(part, pos);
    pos = start + part.length;
    if (!part.trim()) continue;
    const cits = spans.filter(s => s.from < pos && s.to > start).flatMap(s => s.citations).filter(c => c.type === 'page_location');
    out.push({
      text: part.trim(),
      pages: [...new Set(cits.map(c => c.start_page_number))].sort((a, b) => a - b),
      cited: cits.map(c => c.cited_text).join(' ')
    });
  }
  return out;
}

/**
 * Haiku sometimes writes its own notes into the answer ("— não usar; começar pelo conteúdo", "Frase 1:", "Total ≈ 91?"), and such a line can
 * still carry a citation, so the citation check lets it through (30 Oct 2026, a 69-page text). These markers never belong in a summary.
 */
export const NOTE_TO_SELF = /\b(n[ãa]o usar|come[çc]ar pelo|preciso de|hmm|let me|draft|keep (it|cites|to)|frases?\s*\d|count|total\s*[≈=~]|resumo:|rascunho)|^\s*(assim|nota|ok|good)\s*[:—-]/i;
/** More article numbers than this in one sentence is a list copied from the text, not a summary a reader can use. */
export const MAX_ARTICLE_NUMBERS = 3;

/** Why a summary of a text of `pages` pages may not be published ([] when it may). */
export function check(sentences, stopReason, pages) {
  const fails = [];
  const { minSentences, maxSentences, maxWords } = limitsFor(pages);
  if (stopReason !== 'end_turn') fails.push(`stop_reason ${stopReason}`);
  const words = wordCount(sentences.map(s => s.text).join(' '));
  if (words > maxWords) fails.push(`${words} palavras (máximo ${maxWords})`);
  if (sentences.length < minSentences || sentences.length > maxSentences) fails.push(`${sentences.length} frases (${minSentences} a ${maxSentences})`);
  for (const s of sentences) {
    if (NOTE_TO_SELF.test(s.text)) fails.push(`nota do modelo no resumo: "${s.text.slice(0, 60)}"`);
    if ((s.text.match(/\d+\.\s?[ºo]/g) ?? []).length > MAX_ARTICLE_NUMBERS) fails.push(`lista de artigos numa frase: "${s.text.slice(0, 60)}"`);
    if (!s.pages.length) { fails.push(`frase sem citação: "${s.text.slice(0, 60)}"`); continue; }
    const cited = new Set(numbersIn(s.cited));
    const missing = numbersIn(s.text).filter(n => !cited.has(n));
    if (missing.length) fails.push(`número(s) fora do excerto citado: ${missing.join(', ')}`);
  }
  return fails;
}

/** US$ for one call's usage; the Batch API costs half. */
export function costOf(usage, batch = false) {
  const i = usage.input_tokens ?? 0, o = usage.output_tokens ?? 0;
  const big = i > PRICE.bigAbove;
  return (i * (big ? PRICE.bigInput : PRICE.input) + o * (big ? PRICE.bigOutput : PRICE.output)) / 1e6 * (batch ? 0.5 : 1);
}
