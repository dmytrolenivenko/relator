/**
 * governo.mjs — relator.pt
 *
 * Builds web/public/data/governo.json: who holds each ministry of the Government in office, since when, and who held it before, from
 * the Government's own site; joined with what the Parliament's files already say about each post (the deputies' questions it got and
 * answered, its hearings in committee) and the Government's bills. Read by /governo and /ministro/:slug.
 *
 * Source
 *   gov-composicao  https://www.portugal.gov.pt/pt/<governo>/area-de-governo/<área>  one page per ministry, plus the Prime Minister's
 *                   page. The site's root redirects to the Government in office (/pt/gc25 since 05-06-2025), so a new Government is
 *                   found without a change here. Each page carries its data in the Next.js block <script id="__NEXT_DATA__">: the
 *                   ministry's holders (OfficialsHistory: name, start, end, biography). The «Composição» page builds its list in
 *                   the browser and has none of this, so it is not read.
 * No download (files of the same run, VP_OUT_DIR):
 *   deputados/respostas.json  (deputies-activity.mjs)  questions per recipient: due, answered, open, median days
 *   influencia.json           (influence.mjs)          hearings, with who was heard
 *   votes.json                (votes.mjs)              the Government's bills (author «Governo»)
 *
 * Usage: node tools/governo.mjs   (after votes.mjs, deputies-activity.mjs and influence.mjs; run.mjs runs it)
 */
import fs from 'node:fs';
import path from 'node:path';
import { OUT_DIR, download, fetchOrKept, keepRaw, writeOut } from './lib/official.mjs';

const SITE = 'https://www.portugal.gov.pt';
/** Fewer ministries than this means the pages changed shape: stop rather than publish a Government with holes. */
const MIN_MINISTRIES = 10;
/** Hearings listed per ministry (the count is of all of them). */
const HEARINGS_SHOWN = 8;

const readOut = rel => {
  const file = path.join(OUT_DIR, rel);
  if (!fs.existsSync(file)) throw new Error(`${rel} not found in ${OUT_DIR} — run votes.mjs, deputies-activity.mjs and influence.mjs first.`);
  return JSON.parse(fs.readFileSync(file, 'utf8'));
};

/** The page's Next.js data block, parsed. */
function nextData(html, url) {
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`${url}: no __NEXT_DATA__ block — the Government's site changed how it builds its pages.`);
  return JSON.parse(m[1]);
}
/** Every value under a key with this name, depth first. */
function findAll(o, key, out = []) {
  if (Array.isArray(o)) o.forEach(v => findAll(v, key, out));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === key) out.push(v); findAll(v, key, out); }
  return out;
}
const day = s => (s && !s.startsWith('0001') ? s.slice(0, 10) : null);
/** A biography's HTML as paragraphs of plain text. */
const paragraphs = html => (html ?? '').split(/<\/p>|<br\s*\/?>/i)
  .map(p => p.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim())
  .filter(Boolean);
/** "Ministra de Estado e das Finanças" → "financas": the post without the title, the article or accents (matches the Parliament's spellings). */
export const areaKey = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/^ministr[oa]s?\s+/, '').replace(/^(de estado|adjunt[oa])\s+/, '').replace(/^e\s+/, '').replace(/^d[aoe]s?\s+/, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();

// 1. The Government in office: where the root redirects to.
const { buf: rootBuf, receipt: rootReceipt } = await fetchOrKept('gov-raiz', async () => {
  const buf = await download(`${SITE}/`);
  return { buf, receipt: keepRaw('gov-raiz.html', buf, { id: 'gov-raiz', name: 'Portal do Governo · página inicial', page: SITE, url: SITE, licence: 'A página oficial não indica licença' }) };
});
const rootHtml = rootBuf.toString('utf8');
const govPaths = [...rootHtml.matchAll(/\/pt\/(gc\d+)\b/g)].map(m => m[1]);
const gc = [...new Set(govPaths)].sort((a, b) => Number(b.slice(2)) - Number(a.slice(2)))[0];
if (!gc) throw new Error('portugal.gov.pt: the home page names no /pt/gcNN — the site changed.');
const rootData = nextData(rootHtml, SITE);
const govName = findAll(rootData, 'InstitutionalTitle').map(v => v?.value).find(Boolean) ?? gc.toUpperCase();
const govSince = day(findAll(rootData, 'StartDate').map(v => v?.value).find(v => typeof v === 'string'));

// 2. The ministries: the «Área de Governo» links of the site's own menu.
const slugs = [...new Set([...rootHtml.matchAll(new RegExp(`/pt/${gc}/area-de-governo/([a-z0-9-]+)`, 'g'))].map(m => m[1]))].sort();
if (slugs.length < MIN_MINISTRIES) throw new Error(`portugal.gov.pt: only ${slugs.length} ministries in the menu of /pt/${gc} (expected ${MIN_MINISTRIES} or more).`);

const receipts = [rootReceipt];
async function page(id, url) {
  const { buf, receipt } = await fetchOrKept(id, async () => {
    const buf = await download(url);
    return { buf, receipt: keepRaw(`${id}.html`, buf, { id, name: `Portal do Governo · ${id.replace(/^gov-/, '')}`, page: url, url, licence: 'A página oficial não indica licença' }) };
  });
  receipts.push(receipt);
  return { data: nextData(buf.toString('utf8'), url), receipt };
}

const ministries = [];
for (const slug of slugs) {
  const url = `${SITE}/pt/${gc}/area-de-governo/${slug}`;
  const { data } = await page(`gov-${slug}`, url);
  const props = data.props.pageProps;
  // "Ana Paula Martins - Ministra da Saúde - Saúde - XXV Governo Constitucional"
  const [, post, area] = String(props.pageTitle ?? '').split(' - ');
  const hist = (props.layoutData?.sitecore?.route?.fields?.OfficialsHistory ?? []).map(h => ({
    name: h.fields?.Official?.fields?.FullName?.value ?? h.displayName,
    since: day(h.fields?.StartDate?.value), until: day(h.fields?.EndDate?.value),
    bio: paragraphs(h.fields?.Bio?.value)
  })).filter(h => h.name).sort((a, b) => (a.since ?? '').localeCompare(b.since ?? ''));
  if (!post || !area || !hist.length) throw new Error(`${url}: no post or no holder in the page (title «${props.pageTitle}», ${hist.length} holders).`);
  const now = hist.filter(h => !h.until).at(-1) ?? hist.at(-1);
  ministries.push({
    slug, area, post, name: now.name, since: now.since, bio: now.bio, before: hist.filter(h => h !== now).map(({ name, since, until }) => ({ name, since, until })), page: url,
    src: { source: `gov-${slug}`, field: '__NEXT_DATA__ · OfficialsHistory (FullName, StartDate, EndDate, Bio)', rule: 'Titular atual = o que não tem data de fim; os anteriores por ordem de início. Biografia copiada da página.' }
  });
}

// The Prime Minister: the official on the Prime Minister's page.
const pmUrl = `${SITE}/pt/${gc}/primeiro-ministro/acerca`;
const { data: pmData } = await page('gov-primeiro-ministro', pmUrl);
const pmName = findAll(pmData, 'FullName').map(v => v?.value).find(Boolean);
if (!pmName) throw new Error(`${pmUrl}: no name of the Prime Minister in the page.`);

// 3. What the Parliament's files say about each post.
const respostas = readOut('deputados/respostas.json');
const influencia = readOut('influencia.json');
const votesFile = readOut('votes.json');

const answersOf = key => {
  const rows = respostas.rows.filter(r => r.gov && areaKey(r.name) === key);
  if (!rows.length) return null;
  const sum = k => rows.reduce((n, r) => n + (r[k] ?? 0), 0);
  // A median cannot be added up: kept only when the post has one spelling in the file (Ministro/Ministra changes with the holder).
  return { due: sum('due'), answered: sum('answered'), open: sum('open'), median: rows.length === 1 ? rows[0].median : null, names: rows.map(r => r.name) };
};
const minister = /\bministr[oa]\b/i;
const hearingsOf = key => {
  // "Ministra da Cultura, Juventude e Desporto" and "Ministra da Saúde, Ana Paula Martins" both start with the post: compare the start
  // (a comma can be inside the ministry's name, so the text is not cut at one). Only names that begin with the minister's title count.
  const all = influencia.audicoes.filter(a => a.who.some(w => /^ministr[oa]\b/i.test(w.trim()) && minister.test(w) && (areaKey(w) + ' ').startsWith(key + ' ')))
    .sort((a, b) => b.date.localeCompare(a.date));
  return { n: all.length, last: all.slice(0, HEARINGS_SHOWN).map(a => ({ id: a.id, date: a.date, committee: a.c, subject: a.subject })) };
};
for (const m of ministries) {
  const key = areaKey(m.post);
  m.answers = answersOf(key);
  m.hearings = hearingsOf(key);
}
const pmAnswers = (() => { const r = respostas.rows.find(x => x.gov && /^Primeir[oa]-Ministr[oa]$/.test(x.name)); return r ? { due: r.due, answered: r.answered, open: r.open, median: r.median, names: [r.name] } : null; })();

const govVotes = votesFile.votes.filter(v => !v.duplicateOf && (v.authors?.names ?? []).includes('Governo'));
const bills = {
  voted: govVotes.length,
  approvedFinal: govVotes.filter(v => v.finalResult?.value === 'Aprovado').length,
  rejected: govVotes.filter(v => v.result?.value === 'Rejeitado').length
};

const matched = ministries.filter(m => m.answers).length;
if (matched < ministries.length / 2) throw new Error(`Only ${matched} of ${ministries.length} ministries matched a recipient in respostas.json — the names changed; check areaKey().`);

// The Parliament's receipts, as the files of this run carry them (keyed "id:fingerprint"), back to their dataset id: writeOut keys them again.
const base = id => id.split(':')[0];
const borrowed = new Map();
function cite(srcRef, files) {
  const receipt = files.flatMap(f => f.sources ?? []).find(s => s.id === srcRef.source || base(s.id) === base(srcRef.source));
  if (!receipt) throw new Error(`governo.json cites ${srcRef.source}, which no input file carries. Nothing written.`);
  borrowed.set(base(receipt.id), { ...receipt, id: base(receipt.id) });
  return { ...srcRef, source: base(receipt.id) };
}
const iniSource = votesFile.votes.find(v => v.authors?.src?.source)?.authors.src.source ?? 'ar-iniciativas';

writeOut('governo.json', {
  generatedAt: new Date().toISOString(),
  government: { name: govName, code: gc, since: govSince, page: `${SITE}/pt/${gc}` },
  primeMinister: { name: pmName, page: pmUrl, answers: pmAnswers, src: { source: 'gov-primeiro-ministro', field: '__NEXT_DATA__ · FullName' } },
  bills,
  src: {
    ministries: { source: 'gov-raiz', field: `menu «Área de Governo» de ${SITE}/pt/${gc}`, rule: `Uma linha por área de governo do menu do Portal do Governo; o titular e as datas vêm da página de cada área.` },
    answers: cite({ ...respostas.src, rule: 'As perguntas e requerimentos dos deputados dirigidos a este ministério (as duas grafias, Ministro e Ministra, somadas), com o prazo de resposta terminado; mediana só quando o ficheiro tem uma grafia. Mesmo ficheiro e regra de «Respostas às perguntas», em /deputados.' }, [respostas]),
    hearings: cite({ ...influencia.src.audicoes, rule: 'Audições em comissão em que a lista de quem foi ouvido inclui o ministro ou a ministra desta área (pelo nome do cargo).' }, [influencia]),
    bills: cite({ source: iniSource, field: 'IniAutorOutros = Governo', rule: 'Propostas de lei do Governo com votação no ficheiro: votadas; aprovadas na votação final global; rejeitadas na votação em que estão.' }, [votesFile])
  },
  sources: [...receipts, ...borrowed.values()],
  ministries
});

console.log(`governo: ${govName} (${gc}, desde ${govSince}) · PM ${pmName} · ${ministries.length} ministérios · ${matched} com perguntas · ${ministries.reduce((n, m) => n + m.hearings.n, 0)} audições · propostas ${bills.voted} (${bills.approvedFinal} aprovadas)`);
for (const m of ministries) console.log(`  ${m.area}: ${m.name} desde ${m.since}${m.before.length ? ` (antes: ${m.before.map(b => b.name).join(', ')})` : ''} · perguntas ${m.answers ? `${m.answers.answered}/${m.answers.due}` : '—'} · audições ${m.hearings.n}`);
