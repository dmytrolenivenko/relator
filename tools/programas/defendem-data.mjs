// «O que defendem os partidos»: node tools/programas/defendem-data.mjs
// Reads tools/frozen/programas/<PARTY>.json (all nine, ADN too) → web/public/programas/defendem.json.
// Not in run.mjs: a programme does not change after an election, and run.mjs replaces web/public/data/ whole. Run it again only when a
// frozen file or the topics (defendem-topics.mjs) change. Test: tools/test/defendem-data.test.mjs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOPICS, topicsOf, stanceOf } from './defendem-topics.mjs';
import { HOT, hotOf } from './defendem-hot.mjs';
import { nameTest, namesOfAll, playBlock, corpusOf, brokenWord } from './game-cards.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FROZEN = path.join(here, '..', 'frozen', 'programas');
const OUT = path.join(here, '..', '..', 'web', 'public', 'programas', 'defendem.json');

/** The programmes shown, with the names the page uses. ADN is here although it won no seat: the page is about what was on the ballot. */
export const PARTIES = [
  { code: 'AD', name: 'AD, coligação PSD e CDS-PP', short: 'AD' },
  { code: 'PS', name: 'Partido Socialista', short: 'PS' },
  { code: 'CH', name: 'Chega', short: 'Chega' },
  { code: 'IL', name: 'Iniciativa Liberal', short: 'IL' },
  { code: 'L', name: 'Livre', short: 'Livre' },
  { code: 'PCP', name: 'PCP (CDU)', short: 'PCP' },
  { code: 'BE', name: 'Bloco de Esquerda', short: 'BE' },
  { code: 'PAN', name: 'PAN', short: 'PAN' },
  { code: 'ADN', name: 'ADN', short: 'ADN' }
];
/** The 13 sub-themes of web/src/app/core/site/themes.ts (THEME_SUBS), in its order. The test checks both lists agree. */
export const THEMES = [
  ['saude', 'Saúde'], ['trabalho', 'Trabalho e proteção social'], ['educacao', 'Educação e ciência'], ['cultura', 'Cultura, comunicação e desporto'],
  ['economia', 'Economia'], ['habitacao', 'Infraestruturas e habitação'], ['agricultura', 'Agricultura e pescas'], ['defesa', 'Defesa'],
  ['justica', 'Justiça, direitos e segurança'], ['ambiente', 'Ambiente e energia'], ['financas', 'Finanças e administração pública'],
  ['externos', 'Assuntos externos e europeus'], ['reforma', 'Reforma do Estado e poder local']
];

/**
 * A quote the game «Às cegas» may show without its party (`b: 1`): the «Diz e faz» rules (playBlock: a whole sentence or a list item that
 * reads alone, 8 to 22 words, no PDF hyphen, not cut short), no party named, its own or another's, and no word split by the PDF.
 */
export const blindOk = (quote, names, corpus) => playBlock(quote) === null && !names.test(quote) && !brokenWord(quote, corpus);

export function build() {
  const entries = [], parties = [];
  const frozen = PARTIES.map(p => JSON.parse(readFileSync(path.join(FROZEN, `${p.code}.json`), 'utf8')));
  const names = nameTest({ code: '', name: '', alsoNamed: namesOfAll(frozen) }), corpus = corpusOf(frozen);
  for (const p of PARTIES) {
    const j = JSON.parse(readFileSync(path.join(FROZEN, `${p.code}.json`), 'utf8'));
    parties.push({ ...p, title: j.document.title, url: j.document.url, pages: j.document.lastPageWithText ?? j.document.pages, election: j.election, n: j.entries.length });
    for (const e of j.entries) {
      const themes = e.subs.filter(s => THEMES.some(([k]) => k === s));
      if (!themes.length) continue;
      const a = themes.flatMap(t => topicsOf(t, e.quote).map(x => `${t}.${x}`));
      const row = { i: e.id, p: p.code, t: themes, q: e.quote, g: e.page };
      if (a.length) row.a = a;
      const h = hotOf(e.quote);
      if (h.length) row.h = h;
      const s = stanceOf(e.quote);
      if (s) row.s = s;
      if (a.length && blindOk(e.quote, names, corpus)) row.b = 1;
      entries.push(row);
    }
  }
  const themes = THEMES.map(([key, label]) => ({ key, label, topics: TOPICS[key].map(([id, l, s]) => ({ id: `${key}.${id}`, label: l, s })) }));
  const hot = Object.entries(HOT).map(([key, x]) => ({
    key, label: x.label, acts: x.acts, ...(x.actsNot ? { actsNot: x.actsNot } : {}),
    topics: [...x.topics.map(t => ({ id: `${key}.${t[0]}`, label: t[1], s: t[2], ...(t[3] ? { n: t[3] } : {}) })), ...(x.core ? [{ id: `${key}.outros`, label: 'Outras propostas do tema' }] : [])]
  }));
  return {
    generatedFrom: 'tools/frozen/programas/*.json (todos os programas), tools/programas/defendem-topics.mjs, tools/programas/defendem-hot.mjs',
    parties, themes, hot, entries
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const d = build();
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(d));
  const by = {};
  for (const e of d.entries) by[e.p] = (by[e.p] ?? 0) + 1;
  console.log(`${d.entries.length} propostas · ${JSON.stringify(by)} · ${(JSON.stringify(d).length / 1e6).toFixed(2)} MB → ${path.relative(process.cwd(), OUT)}`);
}
