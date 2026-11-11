/**
 * primeira-vez.mjs (lib) — relator.pt
 *
 * The pure half of tools/primeira-vez.mjs: reads the CNE FAQ pages and the Portal do Eleitor pages into
 * the facts and the swipe cards of «A tua primeira vez a votar». No downloads here, so the tests run it on
 * invented pages. Every text is copied word for word; every number comes from a fixed rule; anything the
 * rules cannot read throws, and the step then publishes nothing (the site keeps the last good file).
 *
 * Plan: docs/notas/plano-primeira-vez.md
 */
import { decode, assertDecoded } from './official.mjs';
import {
  CNE_FAQ_TOPICS, cneFaqUrl, PORTAL_ELEITOR, PRIMEIRA_VEZ_QUESTIONS, FIRST_PERSON_WORDS, MIN_CARDS, MIN_CARDS_PER_VERDICT,
  CARDS_DROP_SHARE, ORDINALS
} from './constants.mjs';

/** Text of an HTML fragment: <br> and </p> = line break, tags removed, U+200B (both sites pad text with it) removed, spaces inside a line collapsed. */
export const textOf = (html, where) => assertDecoded(decode(html
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<\/p>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/​/g, ''))
  .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'), where);

/**
 * One CNE FAQ page → [{ q, a, sub, pos }] in page order (pos from 1). The answer comes from the row's own
 * views-field-body and the section subtitle from its own field, never by slicing text between two titles
 * (a subtitle such as «Voto postal» sits between rows and would leak into an answer).
 */
export function parseCneFaq(html, where = 'CNE FAQ') {
  const rows = html.split(/<li class="views-row\b/).slice(1).map(r => r.split('</li>')[0]);
  if (!rows.length) throw new Error(`${where}: no FAQ rows (views-row) — the page layout changed.`);
  return rows.map((row, i) => {
    const title = row.match(/views-field-title">\s*<span class="field-content">([\s\S]*?)<\/span>/);
    if (!title) throw new Error(`${where}: row ${i + 1} has no views-field-title — the page layout changed.`);
    const q = textOf(title[1], `${where} question ${i + 1}`).replace(/\s+/g, ' ');
    const bodyAt = row.indexOf('views-field-body');
    const body = bodyAt < 0 ? null : row.slice(row.indexOf('>', bodyAt) + 1).replace(/<div class="field-content">/, '').replace(/<\/div>\s*<\/div>\s*$/, '');
    const a = body === null ? '' : textOf(body, `${where} answer ${i + 1}`);
    if (!q) throw new Error(`${where}: row ${i + 1} has an empty question.`);
    if (!a) throw new Error(`${where}: the question «${q}» has no answer.`);
    const sub = row.match(/views-field-field-sub-titulo">\s*<div class="field-content">([\s\S]*?)<\/div>/);
    return { q, a, sub: sub ? textOf(sub[1], `${where} subtitle ${i + 1}`).replace(/\s+/g, ' ') : '', pos: i + 1 };
  });
}

/**
 * A Portal do Eleitor (SharePoint) page → the paragraphs of its rich-text field, in order. The field's end is found by
 * counting its nested divs; paragraphs are the text between div boundaries, empty ones dropped.
 */
export function parsePortalField(html, where = 'Portal do Eleitor') {
  const start = html.indexOf('ms-rtestate-field');
  if (start < 0) throw new Error(`${where}: rich-text field (ms-rtestate-field) not found — the page layout changed.`);
  const open = html.indexOf('>', start) + 1;
  let depth = 1, end = -1;
  for (const m of html.slice(open).matchAll(/<(\/?)div\b[^>]*>/g)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) { end = open + m.index; break; }
  }
  if (end < 0) throw new Error(`${where}: the rich-text field never closes — the page layout changed.`);
  const paragraphs = html.slice(open, end).split(/<\/?div\b[^>]*>/)
    .map(p => textOf(p, where).replace(/\s+/g, ' ')).filter(Boolean);
  if (!paragraphs.length) throw new Error(`${where}: the rich-text field is empty.`);
  return paragraphs;
}

const must = (cond, msg) => { if (!cond) throw new Error(msg); };
const numbers = (re, text, where) => {
  const m = text.match(re);
  must(m, `${where}: the number was not found (${re}) in «${text.slice(0, 120)}»`);
  return m.slice(1).map(Number);
};

/**
 * pages = { faq: { 95: rows, 106: rows, 108: rows }, portal: { 'pe-voto-antecipado': paragraphs, 'pe-onde-se-vota': paragraphs } }
 * → the facts the art reads, each { value, text, q?, url, src }. All must pass.
 */
export function buildFacts(pages) {
  const faqFact = (key, valueOf) => {
    const { topic, q } = PRIMEIRA_VEZ_QUESTIONS[key];
    const hits = (pages.faq[topic] ?? []).filter(r => r.q === q);
    must(hits.length === 1, `Fact ${key}: the question «${q}» is ${hits.length ? 'on the page more than once' : 'not on the CNE page'} (topic ${topic}) — reworded? A reworded question may carry a changed fact.`);
    const { text, value } = valueOf(hits[0].a);
    return {
      value: value ?? null, text, q, url: cneFaqUrl(topic),
      src: { source: `cne-faq-${topic}`, field: 'pergunta e resposta', rule: `A pergunta «${q}» e a sua resposta, palavra por palavra.` }
    };
  };
  const portalFact = (key, pageId, field, rule, pick, valueOf) => {
    const text = pick(pages.portal[pageId] ?? []);
    must(text, `Fact ${key}: ${field} not found on ${pageId}.`);
    const { value } = valueOf(text);
    return { value: value ?? null, text, url: PORTAL_ELEITOR[pageId], src: { source: pageId, field, rule } };
  };

  const facts = {};
  facts.registo = faqFact('registo', a => {
    const [idade] = numbers(/maiores de (\d+) anos/, a, 'Fact registo');
    return { text: a, value: { idade } };
  });
  facts.dezoito = faqFact('dezoito', a => {
    must(/^Sim(?![\p{L}])/u.test(a), `Fact dezoito: the answer no longer starts with «Sim»: «${a.slice(0, 80)}»`);
    return { text: a };
  });
  facts.verificar = portalFact('verificar', 'pe-onde-se-vota', 'primeiro parágrafo',
    'O primeiro parágrafo do campo de texto da página, palavra por palavra; tem de conter recenseamento.pt e 3838.',
    ps => ps[0], p => {
      must(p.includes('recenseamento.pt') && p.includes('3838'), 'Fact verificar: the first paragraph no longer names recenseamento.pt and SMS 3838.');
      return {};
    });
  facts.documentos = faqFact('documentos', a => {
    must(a.includes('passaporte') && a.includes('carta de condução'), 'Fact documentos: the answer no longer names «passaporte» and «carta de condução».');
    return { text: a };
  });
  facts.semDocumento = faqFact('semDocumento', a => {
    must(a.includes('dois eleitores'), 'Fact semDocumento: the answer no longer names «dois eleitores».');
    return { text: a };
  });
  facts.horario = faqFact('horario', a => {
    const sentences = a.replace(/\n/g, ' ').split(/(?<=\.)\s+/);
    must(sentences.length >= 2, 'Fact horario: fewer than two sentences in the answer.');
    const text = sentences.slice(0, 2).join(' ');
    must(text.includes('só podem votar os eleitores que se encontrem na assembleia de voto'),
      'Fact horario: the first two sentences no longer say that only electors already at the polling station may vote after closing.');
    const [abre, fecha] = numbers(/Após as (\d+) horas e até às (\d+) horas/, text, 'Fact horario');
    must(abre >= 0 && abre < fecha && fecha <= 24, `Fact horario: ${abre}–${fecha} is not a possible opening time.`);
    return { text, value: { abre, fecha } };
  });
  facts.antecipado = faqFact('antecipado', a => ({ text: a }));
  facts.antecipadoDatas = portalFact('antecipadoDatas', 'pe-voto-antecipado', 'parágrafo «EM MOBILIDADE»',
    'O parágrafo que começa por EM MOBILIDADE, palavra por palavra. O dia é a palavra ordinal de «no … dia anterior ao dia das eleições» (lida por um mapa fixo); o pedido é «entre o N.º e o N.º dia anterior».',
    ps => ps.find(p => p.startsWith('EM MOBILIDADE')), p => {
      const word = p.match(/no (\S+) dia anterior ao dia das elei[çc][õo]es/)?.[1];
      must(word, 'Fact antecipadoDatas: «no … dia anterior ao dia das eleições» not found.');
      const dia = ORDINALS[word.toLowerCase()];
      must(dia, `Fact antecipadoDatas: unknown ordinal word «${word}» — extend ORDINALS in constants.mjs after checking the page.`);
      const [pedidoDe, pedidoAte] = numbers(/entre o (\d+)\.º e o (\d+)\.º dia anterior/, p, 'Fact antecipadoDatas');
      must(pedidoDe > pedidoAte && pedidoAte > dia, `Fact antecipadoDatas: ${pedidoDe}.º–${pedidoAte}.º and ${dia}.º are not in order.`);
      return { value: { dia, pedidoDe, pedidoAte } };
    });
  return facts;
}

const FIRST_PERSON = new RegExp(`(?<![\\p{L}-])(?:${FIRST_PERSON_WORDS.join('|')})(?![\\p{L}-])`, 'iu');
const VERDICT = /^(Sim|Não)(?![\p{L}])/u;

/** The swipe cards: every question in topics 95, 106 and 108 that speaks to the voter and whose answer starts with Sim or Não. */
export function buildCards(faq) {
  return Object.keys(CNE_FAQ_TOPICS).flatMap(topic => (faq[topic] ?? []).flatMap(r => {
    const verdict = r.a.match(VERDICT)?.[1];
    if (!verdict || !FIRST_PERSON.test(r.q)) return [];
    return [{
      id: `${topic}-${r.pos}`, q: r.q, verdict: verdict === 'Sim' ? 'sim' : 'nao', a: r.a, url: cneFaqUrl(topic),
      src: { source: `cne-faq-${topic}`, field: 'pergunta e resposta', rule: 'Pergunta e resposta copiadas palavra por palavra.' }
    }];
  }));
}

/**
 * A round needs 3 Sim + 3 Não: fewer than MIN_CARDS cards, or fewer than 3 of either verdict, stops the step.
 * Returns a warning line when the pool shrank by more than a third against the published file (published anyway), else null.
 */
export function checkPool(cards, published) {
  must(cards.length >= MIN_CARDS, `Cards: only ${cards.length} (minimum ${MIN_CARDS}) — the FAQ may have changed shape.`);
  for (const v of ['sim', 'nao']) {
    const n = cards.filter(c => c.verdict === v).length;
    must(n >= MIN_CARDS_PER_VERDICT, `Cards: only ${n} «${v === 'sim' ? 'Sim' : 'Não'}» (minimum ${MIN_CARDS_PER_VERDICT}) — a round of 3 + 3 could not be drawn.`);
  }
  const was = published?.cards?.length ?? 0;
  return was && cards.length < was * (1 - CARDS_DROP_SHARE)
    ? `Cards: ${cards.length} now against ${was} in the published file — the CNE FAQ lost more than a third of its first-person questions.`
    : null;
}
