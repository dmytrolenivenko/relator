/*
 * «Para que lado», step 2: AI packs. One item per (initiative, line). Blind on purpose: no author, no votes, no result, so the
 * side comes from what the text does, never from who wrote it. Text = Relator's plain summary when there is one, else the start of
 * the official text (.work/raw/ini), else the official title only.
 * Output .work/cofre/ai-in/rumo-<n>.json (PER items each). Manual: changes the AI inputs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HOME, WORK, data, readJson } from './lib.mjs';
import { LINE, LINES, linesOf, aiLine } from './rumo-regras.mjs';

const PER = 45, MAXC = 3000;
const RES = data('resumos.json').items;
const DIR = path.join(HOME, '.work/raw/ini');
// Blind: party names, group headers and signatures out.
const NAMES = /\b(partido\s+socialista|partido\s+social\s+democrata|partido\s+comunista\s+portugu[eê]s|partido\s+ecologista\s+[«"]?os\s+verdes[»"]?|bloco\s+de\s+esquerda|iniciativa\s+liberal|pessoas[-\s]+animais[-\s]+natureza|juntos\s+pelo\s+povo|centro\s+democr[aá]tico\s+social|socialistas?|comunistas?|social[-\s]democratas?)\b/gi;
const ACR = /\b(CDS[- ]?PP|CDS|PSD|PCP|PEV|CHEGA|Chega|CH|LIVRE|Livre|BE|IL|PAN|JPP|PS|L)\b/g;
const blind = s => s.replace(/Grupo Parlamentar[^\n]*/gi, 'Grupo Parlamentar').replace(/Deputad[oa]s? [ÚU]nic[oa][^\n]*/gi, '').replace(NAMES, '[partido]').replace(ACR, '[partido]');
const clean = s => blind(s.replace(/\r/g, '').replace(/\f/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim());
// The start of the reasons and the start of the articles (where the rule is).
const excerpt = s => { const i = s.search(/\n\s*Artigo 1\.?\s*[ºo°]/); return i > 1600 ? s.slice(0, 1600) + '\n[…]\n' + s.slice(i, i + MAXC - 1600) : s.slice(0, MAXC); };
const rows = [];
let src = { resumo: 0, texto: 0, titulo: 0 };
for (const x of readJson(path.join(WORK, 'temas.json')).items) {
  const lines = [...new Set(linesOf(x.topics).map(aiLine))]; if (!lines.length) continue;
  const s = blind(RES[x.id]?.sentences?.map(t => t.text).join(' ') || '');
  const f = path.join(DIR, `${x.id}.txt`);
  const text = s || (fs.existsSync(f) ? excerpt(clean(fs.readFileSync(f, 'utf8'))) : '');
  src[s ? 'resumo' : text ? 'texto' : 'titulo']++;
  for (const l of lines) rows.push({ key: `${x.id}:${l}`, line: l, a: (LINE[l] || LINES.find(L => L.ai === l)).a, b: (LINE[l] || LINES.find(L => L.ai === l)).b, kind: x.type, title: x.title, official: x.title === x.official ? undefined : x.official, text: text || undefined });
}
const out = path.join(WORK, 'ai-in'); fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (/^rumo-\d+\.json$/.test(f)) fs.unlinkSync(path.join(out, f));
// Same line together in a pack, so one reader applies one rule consistently.
rows.sort((p, q) => p.line.localeCompare(q.line));
let n = 0;
for (let i = 0; i < rows.length; i += PER) fs.writeFileSync(path.join(out, `rumo-${++n}.json`), JSON.stringify(rows.slice(i, i + PER), null, 1));
console.log('items', rows.length, 'packs', n, 'sources (initiatives)', src);
console.log(Object.entries(Object.groupBy(rows, r => r.line)).map(([k, v]) => `${k} ${v.length}`).join(' · '));
// Second blind reader on a fixed sample (every 23rd item), to measure agreement in verifica.mjs.
fs.writeFileSync(path.join(out, 'rumo-dupla.json'), JSON.stringify(rows.filter((_, i) => i % 23 === 11), null, 1));
