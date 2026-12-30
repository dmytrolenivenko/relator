/**
 * ordem-do-dia.mjs — relator.pt
 *
 * Builds web/public/data/ordem-do-dia.json: the plenary sittings in Parliament's own «Agenda Parlamentar» open data
 * (DABoletimInformativo: current and future events), each with its points and the initiatives they link. Shown on the home
 * («A seguir no Parlamento», plano-cofre-tres-partes.md step 2); the app shows only today onwards.
 *
 * An initiative already on the site (activity.json, written by votes.mjs) is marked `page: true`, so the home opens
 * /iniciativa/:id; any other opens parlamento.pt. The parsing rules live in lib/ordem-do-dia.mjs (tested).
 * The file is small and shrinks in every recess, so the shrink guard is off for it; an empty plenary list is fine (holidays).
 *
 * Usage: node tools/ordem-do-dia.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { AR_LICENCE, AR_LICENCE_URL, LIVE_DIR, OUT_DIR, arDataset, download, fact, fetchOrKept, keepRaw, parseJson, writeOut } from './lib/official.mjs';
import { AGENDA_RULE, plenarySittings } from './lib/ordem-do-dia.mjs';

const ID = 'ar-agenda';
const { buf, receipt } = await fetchOrKept(ID, async () => {
  const ds = await arDataset('DABoletimInformativo');
  const buf = await download(ds.url);
  return { buf, receipt: keepRaw(ds.fileName, buf, {
    shrinkCheck: false, id: ID, name: 'Assembleia da República · Agenda Parlamentar', page: ds.page, url: ds.url,
    legislature: ds.legislature, licence: AR_LICENCE, licenceUrl: AR_LICENCE_URL
  }) };
});

const { days, unreadable } = plenarySittings(parseJson(buf));
if (unreadable.length) throw new Error(`Agenda: ${unreadable.length} sitting(s) with a day that cannot be read (${unreadable[0].why}). Nothing published.`);

// Initiatives the site has its own page for (activity.json); missing file = none (the home then links parlamento.pt).
let known = new Set();
// This run's activity.json (the staging folder) when votes.mjs wrote one, else the published one.
const activityFile = [path.join(OUT_DIR, 'activity.json'), path.join(LIVE_DIR, 'activity.json')].find(f => fs.existsSync(f));
try { known = new Set(Object.keys(JSON.parse(fs.readFileSync(activityFile, 'utf8')).initiatives ?? {})); } catch { /* first run */ }
for (const d of days) for (const p of d.points) for (const it of p.items) it.page = known.has(it.bid);

writeOut('ordem-do-dia.json', {
  generatedAt: new Date().toISOString(),
  legislature: receipt.legislature,
  sources: [receipt],
  src: fact(null, ID, 'Agenda Parlamentar[] (SectionId 4: EventStartDate, EventStartTime, ReuNumero, InternetText)', AGENDA_RULE).src,
  days
});

const items = days.reduce((n, d) => n + d.points.reduce((m, p) => m + p.items.length, 0), 0);
console.log(`ordem do dia: ${days.length} reunião(ões) plenária(s), ${items} iniciativa(s) agendada(s), ${days.filter(d => d.votes).length} com votações.`);
