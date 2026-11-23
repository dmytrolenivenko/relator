/**
 * glossary.mjs — relator.pt
 *
 * Builds web/public/data/glossary.json from the Assembleia da República's official
 * glossary. Definitions are copied word for word, every paragraph of them, with the
 * page's line breaks; the site shows them in the hover/tap explanations next to
 * parliamentary terms.
 *
 * Source
 *   ar-glossario  https://www.parlamento.pt/Paginas/Glossario.aspx
 *
 * Usage: node tools/glossary.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { logFlags } from './lib/flags.mjs';
import { WEEKLY_NETWORK_TRIES, LIVE_DIR, ACCEPT_DATA_DROP, warnAccepted, download, fetchOrKept, keepRaw, decode, assertDecoded, versionDay, writeOut, weeklyDone } from './lib/official.mjs';
import { skipUnlessDue } from './lib/weekly.mjs';

// A page that almost never changes: asked once a week (lib/weekly.mjs).
skipUnlessDue('glossary', ['glossary.json'], LIVE_DIR);

const GLOSSARY_URL = 'https://www.parlamento.pt/Paginas/Glossario.aspx';

// The page's ids, security token and cache timestamp change on every request, so its bytes never
// repeat. tools/run.mjs keeps the previous copy while the definitions stay the same.
// parlamento.pt unreachable: the copy the published glossary cites (fetchOrKept).
const { buf, receipt } = await fetchOrKept('ar-glossario', async () => {
  const buf = await download(GLOSSARY_URL, { tries: WEEKLY_NETWORK_TRIES });
  return { buf, receipt: keepRaw('ar-glossario.html', buf, {
    id: 'ar-glossario',
    name: 'Assembleia da República · Glossário',
    page: GLOSSARY_URL,
    url: GLOSSARY_URL,
    licence: 'A página oficial não indica licença',
    note: 'A página oficial muda partes técnicas (identificadores, um código de segurança e a hora em que foi gerada) a cada pedido. ' +
      'Por isso uma cópia descarregada hoje nunca tem esta impressão digital, mesmo sem nenhuma definição ter mudado. ' +
      'A impressão digital é a da versão que produziu os dados; para comparar com a página de hoje, compara o texto das definições. ' +
      'Só guardamos uma cópia nova quando o texto muda.'
  }) };
}, { wholeScriptWeekly: true });

/** Text of an HTML fragment: <br> = line break, tags removed, spaces inside a line collapsed. */
const text = html => assertDecoded(decode(html
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/​/g, ''))
  .split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n'), 'the glossary');

/** Text inside <strong> only. A block whose whole text is bold is a heading or a "V." cross-reference. */
const boldText = html => text([...html.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map(m => m[1]).join(' '));

// The glossary is the page's rich-text field; the letter index (tables) and the
// "back to top" arrows are navigation, not content.
const html = buf.toString('utf8');
const start = html.indexOf('ms-rtestate-field');
const end = html.indexOf('class="ConteudoTexto"', start);
if (start < 0 || end < 0) throw new Error('Glossary: content area not found — the page layout changed.');
const body = html.slice(html.indexOf('>', start) + 1, end)
  .replace(/<table[\s\S]*?<\/table>/g, '')
  .replace(/<a title="Ir para o topo"[\s\S]*?<\/a>/g, '');

const terms = [];
let current = null;
for (const [, , inner] of body.matchAll(/<(p|div)\b[^>]*>([\s\S]*?)<\/\1>/g)) {
  const all = text(inner);
  if (!all) continue;
  const bold = boldText(inner);
  const isBoldOnly = bold && bold.replace(/\s+/g, ' ') === all.replace(/\s+/g, ' ');
  if (/^V\.\s[^\n]*$/.test(all)) {
    if (!current) throw new Error(`Glossary: cross-reference "${all}" before any term.`);
    current.seeAlso.push(all.replace(/^V\.\s*/, ''));
  } else if (isBoldOnly) {
    current = { term: all.replace(/\s+/g, ' '), paragraphs: [], seeAlso: [] };
    terms.push(current);
  } else if (current) {
    current.paragraphs.push(all);
  } else if (all !== 'Glossário') {
    throw new Error(`Glossary: text before the first term would be lost: "${all.slice(0, 80)}"`);
  }
}

const out = terms.map(t => ({
  term: t.term,
  ...(t.paragraphs.length ? { definition: t.paragraphs.join('\n\n') } : {}),
  ...(t.seeAlso.length ? { seeAlso: t.seeAlso } : {})
}));

const empty = out.filter(t => !t.definition && !t.seeAlso);
if (empty.length) throw new Error(`Glossary: terms with no text: ${empty.map(t => t.term).join(', ')}`);
const headings = (body.match(/<strong>/g) || []).length;
if (out.length < 100) throw new Error(`Glossary parse looks wrong: only ${out.length} terms for ${headings} bold blocks`);

// Terms that disappear from the page: more than TERMS_DROP_SHARE fewer than published → published as the page
// gives it, with a flag the site shows (kept, with its first baseline, until the count is back; see parties.mjs).
const TERMS_DROP_SHARE = 0.1;
const liveGlossary = path.join(LIVE_DIR, 'glossary.json');
const publishedGlossary = fs.existsSync(liveGlossary) ? JSON.parse(fs.readFileSync(liveGlossary, 'utf8')) : null;
const glossaryFlags = [];
if (publishedGlossary) {
  const kept = (publishedGlossary.flags ?? []).find(f => f.kind === 'glossary');
  const was = kept ? kept.was : publishedGlossary.terms?.length ?? 0;
  const flag = { kind: 'glossary', was, now: out.length, wasDate: kept ? kept.wasDate : versionDay(publishedGlossary, 'ar-glossario') };
  if (out.length < was * (1 - TERMS_DROP_SHARE) && ACCEPT_DATA_DROP) warnAccepted([flag]);
  else if (out.length < was * (1 - TERMS_DROP_SHARE)) {
    glossaryFlags.push(flag);
    logFlags('Glossary: published with a flag (the official page may be wrong)', [flag]);
  }
}

writeOut('glossary.json', {
  generatedAt: new Date().toISOString(),
  ...(glossaryFlags.length ? { flags: glossaryFlags } : {}),
  sources: [receipt],
  src: {
    source: 'ar-glossario', field: 'Glossário (termo e definição)',
    rule: 'Definição copiada palavra por palavra do glossário oficial, com todos os parágrafos e mudanças de linha da página. As remissões "V. …" da página são mostradas tal como estão.'
  },
  terms: out
});

weeklyDone('glossary');
console.log(`glossário: ${out.length} termos, ${out.filter(t => t.definition).length} com definição, ${out.filter(t => t.seeAlso).length} com remissões`);
