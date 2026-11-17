// Write the frozen file for one party: node tools/programas/freeze.mjs <PARTY> <workdir> <pdf>
// → tools/frozen/programas/<PARTY>.json, in the shape of IL.json: document, method, verification, entries.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [party, work, pdf] = process.argv.slice(2);
if (!pdf) { console.error('usage: freeze.mjs <PARTY> <workdir> <pdf>'); process.exit(1); }
const here = path.dirname(fileURLToPath(import.meta.url));
const J = f => JSON.parse(readFileSync(path.join(work, f), 'utf8'));
const src = JSON.parse(readFileSync(path.join(here, 'sources.json'), 'utf8'))[party];
if (!src?.url) { console.error(`${party}: no programme in sources.json`); process.exit(1); }
const E = J('entries.json'), R = J('report.json'), segs = J('segments.json');
const buf = readFileSync(pdf);
const pages = Math.max(...segs.map(s => s.page));
const review = existsSync(path.join(work, 'review-out.json')) ? J('review-out.json').entries : [];
const no = k => review.filter(x => x[k] === 'no').length;
const out = {
  party, name: src.name, parties: src.parties, election: 'Legislativas 2025-05-18',
  document: { title: src.title, url: src.url, ...(src.archived ? { archived: src.archived } : {}), sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length, lastPageWithText: pages, checkedAt: new Date().toISOString().slice(0, 10), ...(src.note ? { note: src.note } : {}),
    pageRule: 'Página = página do PDF (pág. N abre #page=N).' },
  method: { version: 'v2.1', tools: 'tools/programas/ (segment.mjs, batches.mjs, PROMPT.md, verify.mjs, followup.mjs, FIX.md, REVIEW.md)', model: 'Claude Sonnet (todos os passos de IA)', madeAt: new Date().toISOString().slice(0, 10),
    display: 'A frase entre aspas (quote) é do programa, palavra por palavra, e é o texto que a página mostra. O resumo (summary) é feito por IA e só serve de título curto e para a procura; nunca aparece sozinho como «o que o partido propõe».' },
  verification: {
    segments: R.segments, decided: R.decided, proposals: E.length, quotesRejected: R.rejected, fixPassOverrides: R.overridden, summariesRewritten: R.flags?.rewritten ?? 0,
    ...(R.agreement ? { blindAgreement: { pages: 10, segments: R.agreement.segments, agreePct: R.agreement.agreePct, kappa: R.agreement.kappa, subThemesOverlap: R.agreement.subThemesOverlap } } : {}),
    ...(review.length ? { sampleReview: { sampled: review.length, summaryNotFaithful: no('faithful'), notUnderstandable: no('understandable'), notAProposal: no('isProposal'), subThemeWrong: no('subsOk'), note: 'amostra revista depois da passagem de correção' } } : {}),
    decisions: R.reasons
  },
  subThemes: 'Os 13 subtemas de web/src/app/core/site/themes.ts (THEME_SUBS), mais sem-tema.',
  entries: E.map(e => ({ id: e.id, page: e.page, heading: e.heading, quote: e.quote, summary: e.measure, kind: e.kind, subs: e.subs, numbers: e.numbers }))
};
const file = path.join(here, '..', 'frozen', 'programas', `${party}.json`);
writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ party, file: path.relative(process.cwd(), file), entries: out.entries.length, kb: Math.round(readFileSync(file).length / 1024) }));
