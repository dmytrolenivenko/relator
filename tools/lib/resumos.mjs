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
 * The rule (user decision, 14 Nov 2026): an initiative with a text and no summary → one API call → the answer is the summary. No content
 * checks, no attempt counter, no review. The only thing refused is an answer that is not one (cut off before the end, or empty): then
 * nothing is stored and the next run calls again. The model still cites the PDF page of each sentence (citations on the document
 * block); the pages are shown next to the sentence, but a sentence without one is published too.
 *
 * MODEL and PROMPT_VERSION change only by editing them here: a new value applies to the laws summarised from then on; a stored
 * summary stays as it is (see isSettled) and keeps the label of the model and prompt that made it (each one is stored with the
 * model, the prompt version and the PDF's SHA-256 it was made from). The Vota tu card texts are not made here: a separate job will.
 */

export const MODEL = 'claude-haiku-5-5';
export const MODEL_LABEL = 'Claude Haiku 5.5';
export const PROMPT_VERSION = 'r11';
export const SYSTEM_PROMPT = `Resumes textos oficiais de iniciativas do Parlamento português (leis, resoluções, deliberações, inquéritos, apreciações) para um site público e apartidário. Quem lê não é jurista e não tem o texto à frente: tem de perceber à primeira leitura o que mudaria e para quem.

O que resumir: o articulado, isto é, o que a iniciativa aprovaria: as mudanças a uma lei, ou o que a Assembleia recomendaria ao Governo ou decidiria (o pedido diz o tipo de iniciativa). A exposição de motivos explica porquê; não a uses como fonte do que a iniciativa faz.

Tamanho: o pedido diz quantas frases e quantas palavras, no máximo. Cumpre-o. É um teto, mas usa o espaço para ser claro: uma frase que se percebe vale mais do que duas apertadas.
- Texto curto (até 20 páginas): começa pelo efeito principal (o que passaria a ser obrigatório, proibido, permitido ou diferente, ou o que seria recomendado ao Governo), depois o pormenor mais importante. Se o texto tiver muita coisa, escolhe o mais importante em vez de dizer tudo.
- Texto longo (mais de 20 páginas): diz as alterações pela ordem dos artigos, sem escolher umas como mais importantes do que outras.
- Cada frase diz uma coisa diferente: nunca repitas uma frase.

Como escrever o resumo:
- Português de Portugal, palavras do dia a dia, frases curtas (até cerca de 25 palavras), uma ideia por frase. Não copies frases do texto.
- Diz quem é afetado e o que muda para essa pessoa: quem, o quê, em que condições. Põe a pessoa ou a coisa afetada como sujeito, na voz ativa ("Quem matasse um animal…", "O senhorio não poderia…"); evita "é criado", "é fixado", "fica vedado".
- Começa logo pelo efeito, nunca por "A presente lei…", "O projeto…", "Propõe-se…" nem pelo nome do diploma.
- Usa o condicional para o que a iniciativa mudaria ("passaria a ser obrigatório", "ficaria proibido"): é uma proposta, não uma lei em vigor. Distingue o que seria obrigatório do que seria só possível ("teria de" / "poderia").
- Evita jargão jurídico ("procede à", "repristina", "alínea", "majoração", "epígrafe"). Um termo técnico que um cidadão comum não conhece (mediana, crime público, dedicação exclusiva) explica-se em poucas palavras, entre parênteses, com o seu significado corrente: "renda mediana (o valor do meio)". Só o faças se tiveres a certeza do que o termo quer dizer; se não, diz por palavras o que o texto prevê. A explicação nunca acrescenta consequências que o texto não refere.
- Mantém toda a condição, exceção ou limite que mude o alcance da regra ("à exceção de…", "só se…", "sem motivo legítimo", "preferencialmente"). Nunca a tires para a frase ficar mais curta.
- Não gastes frases em mudanças só de forma (mudar o título de um capítulo, renumerar, republicar), a não ser que sejam o essencial.
- Diz apenas o que o texto propõe, nos termos do próprio texto. Sem opinião, avaliação, previsão de efeitos ou adjetivos de juízo. Se o texto não diz algo, omite-o.
- Não nomeies partidos nem pessoas, a não ser que estejam no texto.
- Usa só números que estejam no texto, escritos como o texto os escreve, e diz a que se referem ("a renda anterior multiplicada por 1,02"). Nunca faças contas nem convertas números (não transformes 1,02 em "mais 2%"). Nunca listes números de artigos, alíneas ou diplomas: diz o assunto por palavras ("as regras da herança", não "os artigos 2059.º, 2080.º…").
- Cada frase tem de se apoiar no texto e levar a sua citação. Não escrevas frases de abertura, de ligação nem de conclusão que não citem um excerto: começa logo pelo conteúdo.
- Responde só com o resumo, sem introdução, sem notas e sem listas.

Exemplo só do tom (conteúdo inventado: nunca o uses num resumo). Texto oficial: "É criada uma isenção da taxa de ocupação do espaço público para esplanadas de área inferior a 10 m², aplicável aos estabelecimentos licenciados."
Fraco: "É criada uma isenção da taxa de ocupação do espaço público para esplanadas de área inferior a 10 m²."
Bom: "Os estabelecimentos licenciados deixariam de pagar a taxa de ocupação da rua (o espaço público) nas esplanadas com menos de 10 m²."`;
export const MAX_PAGES = 100;
/**
 * The bigger the text, the longer the summary, in a straight line: `askWords` is what the request asks for (about 75 words for a 3
 * page text, 102 for 20 pages, 166 for 60, 230 for 100; r8 raised the base from 35 to 70 words because 40 left no room to explain a
 * technical term, which is what made the r7 summaries confusing). It is only what the request asks for: since r11 nothing is refused for its
 * length (Haiku lands at 1.0-1.9x the ask). Each request states only its own target (r4, with two
 * lengths in the prompt, came out at 77-81 words on short texts). Sentences grow with it: 2 to 5 up to 20 pages, then at least 3 and up to 12; never under 5 as the top (Haiku writes one sentence more than it is asked).
 */
export const SHORT_PAGES = 20;
export function limitsFor(pages) {
  const askWords = Math.round(70 + 1.6 * pages);
  return {
    minSentences: pages > SHORT_PAGES ? 3 : 2,
    maxSentences: Math.min(12, Math.max(5, Math.ceil(askWords / 15))),
    askWords
  };
}

/** The request's words after the PDF: the page count and that text's own length target. Stored with each summary. */
export function instruction(pages, type, officialTitle) {
  const l = limitsFor(pages);
  return `${type ? `Tipo de iniciativa: ${type}. ` : ''}${officialTitle ? `Título oficial: "${officialTitle}". ` : ''}Este texto tem ${pages} páginas (${pages > SHORT_PAGES ? 'texto longo' : 'texto curto'}). ` +
    `Escreve ${l.minSentences} a ${l.maxSentences} frases, no máximo ${l.askWords} palavras no total. Resume-o segundo as regras e cita o texto em todas as frases.`;
}
// Room for the model's thinking as well as the answer: a low cap ends a call on max_tokens, and that call is lost.
export const MAX_TOKENS = 8000; // medium effort thinks longer than low did (r8)
/**
 * US$ per million tokens (claude-haiku-5-5, standard). Above 100,000 input tokens (about 43 pages) the whole call is priced at the
 * higher rate.
 */
export const PRICE = { input: 0.1, output: 0.5, bigInput: 0.5, bigOutput: 2.5, bigAbove: 100_000 };

export const SUMMARY_RULE =
  `Resumo automático do texto oficial da iniciativa (IniLinkTexto, em PDF), feito por inteligência artificial (${MODEL_LABEL}) ` +
  'antes da publicação, nunca enquanto se lê. Todas as iniciativas com texto publicado (leis, resoluções, deliberações, inquéritos, apreciações). Cada frase indica a página do PDF em que se apoia. ' +
  'O tamanho pedido cresce com o texto; a partir de 20 páginas as alterações vêm pela ordem dos artigos. Publicado como a IA o escreveu, sem revisão. ' +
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
    id: String(x.IniId), type: x.IniDescTipo, number: `${x.IniNr}/${x.IniLeg}`, title: (x.IniTitulo ?? '').replace(/\s+/g, ' ').trim() || null,
    link: (x.IniLinkTexto ?? '').trim() || null, lastMove: lastMove(x)
  }));
}

/**
 * A stored entry that needs no new call: a summary (whatever model or prompt made it), a too-long text, or an entry the API never saw
 * (not a PDF, unreadable page count: it stands until its link changes). Anything else, a failure stored by an older run included, is
 * called again.
 */
export const isSettled = entry => !!(entry.sentences?.length || entry.tooLong || !entry.model);

/**
 * What to do with each law. `stored` is the published items (id → entry with `link`, `model`, `promptVersion`).
 *   keep: a stored entry whose link is still the law's link and that is settled (see isSettled); no download at all;
 *   make: a law with a link and no settled entry for that link (new, its text was replaced, or no summary yet), newest movement first;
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

/** The same PDF bytes already have a summary (a new link to an identical file): no call. */
export const sameText = (previous, sha256) => !!(previous?.sentences?.length && previous.sha256 === sha256);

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
export function request(pdfBase64, title, pages, type, officialTitle) {
  return {
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: 'medium' },
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: [
      { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdfBase64 }, title, citations: { enabled: true } },
      { type: 'text', text: instruction(pages, type, officialTitle) }
    ] }]
  };
}

/**
 * The answer's text blocks → sentences, each with the PDF pages of the blocks it overlaps. The API splits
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
      pages: [...new Set(cits.map(c => c.start_page_number))].sort((a, b) => a - b)
    });
  }
  return out;
}

/** Why an answer is not a summary ([] when it is one): cut off before its end, or nothing in it. Nothing about its content is judged. */
export function check(sentences, stopReason) {
  const fails = [];
  if (stopReason !== 'end_turn') fails.push(`stop_reason ${stopReason}`);
  if (!sentences.length) fails.push('resposta vazia');
  return fails;
}

/** US$ for one call's usage. */
export function costOf(usage) {
  const i = usage.input_tokens ?? 0, o = usage.output_tokens ?? 0;
  const big = i > PRICE.bigAbove;
  return (i * (big ? PRICE.bigInput : PRICE.input) + o * (big ? PRICE.bigOutput : PRICE.output)) / 1e6;
}
