/*
 * Checks every AI output against its input: one answer per item, keys copied exactly, labels from the allowed set, every vote id real
 * (present in the raw XVII file), and for «contradiz» the party's recorded vote is a for/against (not missing). Exit 1 on failure.
 */
import fs from 'node:fs';
import path from 'node:path';
import { WORK, DOCS, loadLegislature, readJson } from './lib.mjs';

const ids = new Set(loadLegislature('XVII').flatMap(i => i.votes.map(v => v.id)));
const inp = f => readJson(path.join(WORK, 'ai-in', f)), out = f => readJson(path.join(WORK, 'ai-out', f));
let fail = 0; const bad = (m) => { fail++; console.log('  FALHA', m); };

{ const I = inp('autor.json'), O = out('autor.json'); console.log('autor', I.length, O.length);
  if (I.length !== O.length) bad('autor: contagem'); O.forEach((o, k) => { if (o.k !== I[k].k) bad('autor k ' + k); if (!['igual', 'parecida', 'diferente'].includes(o.same)) bad('autor label ' + k); });
  for (const p of I) for (const s of [p.a, p.b]) if (!ids.has(s.vote)) bad('autor vote ' + s.vote); }
{ const I = inp('viragens.json'), O = out('viragens.json'); console.log('viragens', I.length, O.length);
  if (I.length !== O.length) bad('viragens: contagem'); O.forEach((o, k) => { if (o.i !== k) bad('viragens i ' + k); if (!['igual', 'parecida', 'diferente'].includes(o.same)) bad('viragens label ' + k); }); }
for (const U of ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN']) {
  const I = inp(`promessas-${U}.json`), O = out(`promessas-${U}.json`); const c = {};
  if (I.length !== O.length) bad(U + ': contagem ' + I.length + '/' + O.length);
  O.forEach((o, k) => { const x = I[k]; c[o.verdict] = (c[o.verdict] || 0) + 1;
    if (!x || o.promise !== x.promise.id || String(o.vote) !== String(x.vote.id)) bad(`${U} chave ${k}: ${o.promise}/${o.vote}`);
    if (!['coerente', 'contradiz', 'meio', 'sem_relacao'].includes(o.verdict)) bad(`${U} label ${k}`);
    if (x && !ids.has(String(x.vote.id))) bad(`${U} voto inexistente ${x.vote.id}`);
    if (x && o.verdict === 'contradiz' && x.vote.me === 'A') bad(`${U} contradiz com abstenção ${k} (devia ser meio)`); });
  console.log('promessas', U, JSON.stringify(c));
}
// promise delivered: one verdict per pair, keys exact, labels allowed, law id is an XVII initiative with a published law
{ const inis = new Set(loadLegislature('XVII').map(i => i.id));
  for (const U of ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN']) {
    const f = path.join(WORK, 'ai-out', `entregue-${U}.json`); if (!fs.existsSync(f)) { bad(`entregue-${U} em falta`); continue; }
    const I = inp(`entregue-${U}.json`), O = out(`entregue-${U}.json`); const c = {};
    if (I.length !== O.length) bad(`entregue ${U}: contagem ${I.length}/${O.length}`);
    O.forEach((o, k) => { const x = I[k]; c[o.verdict] = (c[o.verdict] || 0) + 1;
      if (!x || o.promise !== x.promise.id || String(o.law) !== String(x.law.id)) bad(`entregue ${U} chave ${k}: ${o.promise}/${o.law}`);
      if (!['cumpre', 'parcial', 'nao', 'sem_relacao'].includes(o.verdict)) bad(`entregue ${U} label ${k}`);
      if (x && !inis.has(String(x.law.id))) bad(`entregue ${U} lei inexistente ${x.law.id}`);
      if (o.verdict !== 'sem_relacao' && !(o.why || '').trim()) bad(`entregue ${U} sem porquê ${k}`); });
    console.log('entregue', U, JSON.stringify(c));
  } }
// lobby reading: one answer per document, n exact, labels allowed, a short «ask», and never a private sender's real name
{ const RAWIX = new Map(readJson(path.join(WORK, '../raw/lobby/index.json')).map(x => [x.n, x.who]));
  const nk = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/^(contributo|parecer|espont[a-z]*)\s*(-|–)?\s*/g, '').trim();
  const T = ['empresa', 'sindicato', 'ordem', 'ong', 'autarquia', 'publico', 'academico', 'pessoa', 'outro'], St = ['a_favor', 'alteracoes', 'contra', 'neutro'];
  for (let k = 1; k <= 6; k++) {
    const f = path.join(WORK, 'ai-out', `lobby-${k}.json`); if (!fs.existsSync(f)) { bad(`lobby-${k} em falta`); continue; }
    const I = inp(`lobby-${k}.json`), O = out(`lobby-${k}.json`); const c = {};
    if (I.length !== O.length) bad(`lobby ${k}: contagem ${I.length}/${O.length}`);
    O.forEach((o, j) => { const x = I[j]; c[o.stance] = (c[o.stance] || 0) + 1;
      if (!x || o.n !== x.n) bad(`lobby ${k} chave ${j}: ${o.n}`);
      if (!T.includes(o.type)) bad(`lobby ${k} tipo ${o.n}: ${o.type}`); if (!St.includes(o.stance)) bad(`lobby ${k} posição ${o.n}: ${o.stance}`);
      if (!(o.ask || '').trim() || o.ask.split(/\s+/).length > 30) bad(`lobby ${k} ask ${o.n}`);
      if (x && x.who === 'pessoa singular?' && ['pessoa', 'academico', 'outro'].includes(o.type)) { const real = nk(RAWIX.get(x.n)).split(/\s+/).filter(w => w.length > 3);
        if (real.filter(w => new RegExp('\\b' + w + '\\b').test(nk(o.ask))).length >= 2) bad(`lobby ${k} nome de pessoa em ${o.n}`); } });
    console.log('lobby', k, JSON.stringify(c));
  } }
// hand-written findings: every v:<id> cited must exist
const A = path.join(DOCS, 'achados.json');
if (fs.existsSync(A)) { const t = fs.readFileSync(A, 'utf8'); const cited = [...t.matchAll(/v:(\d+)/g)].map(m => m[1]); const miss = cited.filter(x => !ids.has(x));
  console.log('achados: votações citadas', cited.length, miss.length ? 'FALHAS ' + miss.join(' ') : 'ok'); if (miss.length) fail++;
  const inis = new Set(['XV', 'XVI', 'XVII'].flatMap(l => loadLegislature(l).map(i => i.id)));
  const ci = [...t.matchAll(/i:(\d+)/g)].map(m => m[1]), mi = ci.filter(x => !inis.has(x));
  console.log('achados: iniciativas citadas', ci.length, mi.length ? 'FALHAS ' + mi.join(' ') : 'ok'); if (mi.length) fail++; }
console.log(fail ? `\n${fail} falhas` : '\ntudo ok'); process.exit(fail ? 1 : 0);
