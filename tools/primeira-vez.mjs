/**
 * primeira-vez.mjs — relator.pt
 *
 * Builds web/public/data/primeira-vez.json: the facts and the swipe cards of «A tua primeira vez a votar»,
 * read from three CNE FAQ pages and two Portal do Eleitor pages. Questions and answers are copied word for
 * word; the numbers the art needs (opening and closing hour, registration age, early-voting days) are read by
 * a fixed rule each. A page that changed shape, a reworded question or a missing number stops the step and
 * writes nothing: the site keeps the last good file. Nothing here is typed by hand.
 *
 * Sources
 *   cne-faq-95 / 106 / 108   https://www.cne.pt/faq2/<tema>/3     (Recenseamento · Voto antecipado · Votação; Legislativas)
 *   pe-voto-antecipado       https://www.portaldoeleitor.pt/pt/Eleitor/VotarAntecipadamente
 *   pe-onde-se-vota          https://www.portaldoeleitor.pt/pt/Eleitor/OndeSeVota
 *
 * Usage: node tools/primeira-vez.mjs   (plan: docs/arquivo/plano-primeira-vez.md)
 */
import fs from 'node:fs';
import path from 'node:path';
import { WEEKLY_NETWORK_TRIES, LIVE_DIR, download, fetchOrKept, keepRaw, writeOut, weeklyDone } from './lib/official.mjs';
import { skipUnlessDue } from './lib/weekly.mjs';
import { CNE_FAQ_TOPICS, cneFaqUrl, PORTAL_ELEITOR, PRIMEIRA_VEZ_LICENCE, PORTAL_LICENCE, CNE_CADERNO, CADERNO_LICENCE, GOV_GUIA, GOV_LICENCE } from './lib/constants.mjs';
import { pdfText } from './lib/pdf-text.mjs';
import { parseCneFaq, parsePortalField, parseCaderno, parseGovGuide, buildFacts, buildCards, checkPool } from './lib/primeira-vez.mjs';

// Voting rules change around an election or a law change: asked once a week (lib/weekly.mjs).
skipUnlessDue('primeira-vez', ['primeira-vez.json'], LIVE_DIR);

// Both sites change bytes on every request (the CNE's «A decorrer» sidebar, SharePoint tokens) while the questions stay the same.
// tools/run.mjs keeps the previous copy while the published JSON is the same, so the fingerprint does not churn daily.
const NOTE = 'A página oficial muda partes que não são o texto (barra lateral, códigos de sessão) a cada pedido. ' +
  'A impressão digital é a da versão que produziu os dados; para comparar com a página de hoje, compara as perguntas e as respostas. ' +
  'Só guardamos uma cópia nova quando o texto muda.';

const sources = [];
const read = async (id, name, url, licence, ext = 'html') => {
  const { buf, receipt } = await fetchOrKept(id, async () => {
    const buf = await download(url, { tries: WEEKLY_NETWORK_TRIES });
    return { buf, receipt: keepRaw(`${id}.${ext}`, buf, { id, name, page: url, url, licence, note: NOTE }) };
  }, { wholeScriptWeekly: true });
  sources.push(receipt);
  return ext === 'pdf' ? buf : buf.toString('utf8');
};

// One page at a time: the CNE asks for 10 s between requests (GAP_MS_BY_HOST in lib/official.mjs).
const faq = {};
for (const [topic, title] of Object.entries(CNE_FAQ_TOPICS)) {
  const html = await read(`cne-faq-${topic}`, `CNE · Perguntas frequentes · ${title}`, cneFaqUrl(topic), PRIMEIRA_VEZ_LICENCE);
  faq[topic] = parseCneFaq(html, `CNE FAQ ${topic}`);
}
const portal = {};
for (const [id, url] of Object.entries(PORTAL_ELEITOR)) {
  const html = await read(id, `Portal do Eleitor · ${id === 'pe-voto-antecipado' ? 'Votar antecipadamente' : 'Onde se vota?'}`, url, PORTAL_LICENCE);
  portal[id] = parsePortalField(html, id);
}

const caderno = parseCaderno(pdfText(await read(CNE_CADERNO.id, CNE_CADERNO.name, CNE_CADERNO.url, CADERNO_LICENCE, 'pdf')));
const gov = parseGovGuide(await read(GOV_GUIA.id, GOV_GUIA.name, GOV_GUIA.url, GOV_LICENCE));
const facts = buildFacts({ faq, portal, caderno, gov });
const cards = buildCards(faq);
const livePath = path.join(LIVE_DIR, 'primeira-vez.json');
const published = fs.existsSync(livePath) ? JSON.parse(fs.readFileSync(livePath, 'utf8')) : null;
const shrank = checkPool(cards, published);
if (shrank) console.warn(`primeira vez: ${shrank} Published anyway; check the CNE pages.`);

writeOut('primeira-vez.json', {
  generatedAt: new Date().toISOString(),
  sources,
  facts,
  cards,
  src: {
    rule: 'Pergunta e resposta copiadas palavra por palavra das páginas oficiais, com a ligação à página. Os números vêm de uma regra fixa por facto; ' +
      'uma carta é uma pergunta feita na primeira pessoa cuja resposta oficial começa por «Sim» ou «Não».'
  }
});

weeklyDone('primeira-vez');
const sim = cards.filter(c => c.verdict === 'sim').length;
console.log(`primeira vez: ${Object.keys(facts).length} factos, ${cards.length} cartas (${sim} sim, ${cards.length - sim} não)`);
