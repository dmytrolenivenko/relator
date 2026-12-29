/*
 * «Para que lado» on the State Budget (2026, 2027), step 1: AI packs. One item per (amendment, line), from the amendment's topics
 * (title + subject through the same tags as the laws, plus its official committee theme). Blind like rumo-pack.mjs: no proposer,
 * no vote, no result; the amendment number goes too (its letter suffix names the proposer), and so do the signatures.
 * Withdrawn amendments are left out (most come back as a new version). Same brief: prompt-rumo.md.
 * Output .work/cofre/ai-in/oerumo-<n>.json and oerumo-dupla.json. Manual: changes the AI inputs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { HOME, WORK, data, tagsOf, norm } from './lib.mjs';
import { EXTRA } from './temas-regras.mjs';
import { LINE, LINES, linesOf, aiLine } from './rumo-regras.mjs';

const PER = 50, DIR = path.join(HOME, '.work/raw/oe');
const THEME = { 'Saúde': 'saude', 'Educação e Ciência': 'filhos', 'Trabalho, Segurança Social e Inclusão': 'salario', 'Ambiente e Energia': 'clima' };
const NAMES = /\b(partido\s+socialista|partido\s+social\s+democrata|partido\s+comunista\s+portugu[eê]s|partido\s+ecologista\s+[«"]?os\s+verdes[»"]?|bloco\s+de\s+esquerda|iniciativa\s+liberal|pessoas[-\s]+animais[-\s]+natureza|juntos\s+pelo\s+povo|centro\s+democr[aá]tico\s+social|socialistas?|comunistas?|social[-\s]democratas?)\b/gi;
const ACR = /\b(CDS[- ]?PP|CDS|PSD|PCP|PEV|CHEGA|Chega|CH|LIVRE|Livre|BE|IL|PAN|JPP|PS|L)\b/g;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const lineTopics = a => { const t = [a.title, a.about].join(' ');
  return linesOf([...new Set([...tagsOf(t).filter(x => x !== 'outros'), ...EXTRA.filter(e => e.re.test(norm(t))).map(e => e.id), ...(a.themes || []).map(x => THEME[x]).filter(Boolean)])]); };
function blindText(raw, nr) {
  let t = raw.replace(/\r/g, '').replace(/\f/g, '\n');
  if (nr) t = t.replace(new RegExp('(^|\\s)' + esc(nr) + '(?=\\s|$)', 'g'), '$1');
  const out = []; let skip = false;
  for (const l of t.split('\n')) {
    if (/Telefone|Fax:|1249-068|Assembleia da Rep[úu]blica\s*-/i.test(l)) continue;
    if (/Pal[aá]cio de S(\.|[aã]o)\s*Bento/i.test(l)) { skip = true; continue; }
    if (skip && /^\s*(Objetivos?|Nota justificativa|Justifica[çc][ãa]o|Fundamenta[çc][ãa]o)\b/i.test(l)) skip = false;
    if (!skip && !/^\s*(As?|Os?)\s+Deputad|Grupo Parlamentar|Deputad[oa] [ÚU]nic|^\s*\d+\s*$|Proposta de Lei n\.º|Or[çc]amento do Estado para \d{4}\)|Ao abrigo das disposi|regimentais aplic|^\s*(as|os)\s+Deputad/i.test(l)) out.push(l);
  }
  t = out.join('\n').replace(NAMES, '[partido]').replace(ACR, '[partido]').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return t.length <= 2600 ? t : t.slice(0, 1700) + '\n[…]\n' + t.slice(-900);
}
if (process.argv[1].endsWith('oe-rumo-pack.mjs')) {
const rows = [];
for (const y of [2026, 2027]) { const b = data('orcamento-alteracoes.json').budgets.find(x => x.year === y);
  for (const a of [...b.approved.value, ...data(`orcamento-alteracoes/${y}.json`).others.value]) {
    if (/Retirad/i.test(a.state || '')) continue;
    const lines = [...new Set(lineTopics(a).map(aiLine))]; if (!lines.length) continue;
    const f = path.join(DIR, `${y}-${a.id}.txt`);
    const text = fs.existsSync(f) ? blindText(fs.readFileSync(f, 'utf8'), a.number) : undefined;
    for (const l of lines) { const L = LINE[l] || LINES.find(x => x.ai === l);
      rows.push({ key: `${y}-${a.id}:${l}`, line: l, a: L.a, b: L.b, kind: 'alteração ao Orçamento do Estado ' + y, title: a.title, official: a.about && a.about !== a.title ? a.about : undefined, text }); } } }

  const out = path.join(WORK, 'ai-in');
  for (const f of fs.readdirSync(out)) if (/^oerumo-(\d+|dupla)\.json$/.test(f)) fs.unlinkSync(path.join(out, f));
  rows.sort((p, q) => p.line.localeCompare(q.line) || p.key.localeCompare(q.key));
  let n = 0; for (let i = 0; i < rows.length; i += PER) fs.writeFileSync(path.join(out, `oerumo-${++n}.json`), JSON.stringify(rows.slice(i, i + PER), null, 1));
  fs.writeFileSync(path.join(out, 'oerumo-dupla.json'), JSON.stringify(rows.filter((_, i) => i % 31 === 7), null, 1));
  console.log('items', rows.length, 'packs', n, '·', Object.entries(Object.groupBy(rows, r => r.line)).map(([k, v]) => `${k} ${v.length}`).join(' · '), '· dupla', rows.filter((_, i) => i % 31 === 7).length);
}
