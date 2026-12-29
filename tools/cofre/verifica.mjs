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
// every number in an amendment's full text, with its scale; a comma before exactly 3 digits is also read as a thousands separator
const textNums = key => { const f = path.join(WORK, '../raw/oe', key + '.txt'); if (!fs.existsSync(f)) return [];
  const t = fs.readFileSync(f, 'utf8').replace(/\s+/g, ' '), out = new Set();
  for (const m of t.matchAll(/(\d{1,3}(?:[ .\u00a0]\d{3})+|\d+)(?:,(\d+))?\s*(mil milh[õo]es|milh[õo]es|milh[ãa]o|mil\b|M€|M\b|m€)?/gi)) {
    const int = +m[1].replace(/[ .\u00a0]/g, ''), dec = m[2], sc = (m[3] || '').toLowerCase();
    const mult = /mil milh/.test(sc) ? 1e9 : /milh|^m€$|^m$/.test(sc) ? 1e6 : sc === 'mil' ? 1e3 : 1;
    out.add((dec ? +(int + '.' + dec) : int) * mult); if (dec && dec.length === 3) out.add(+(String(int) + dec) * mult); }
  for (const m of t.matchAll(/\b(\d+)\.(\d{1,2})\s*(mil milh[õo]es|milh[õo]es|M€)/gi)) out.add(+(m[1] + '.' + m[2]) * (/mil milh/i.test(m[3]) ? 1e9 : 1e6)); // «1.5 milhões»
  for (const m of t.matchAll(/(\d+(?:,\d+)?)\s+(?:a|e|ou)\s+\d+(?:,\d+)?\s*(mil milh[õo]es|milh[õo]es)/gi)) out.add(+m[1].replace(',', '.') * (/mil milh/i.test(m[2]) ? 1e9 : 1e6)); // «435 a 450 milhões»
  return [...out].filter(x => x > 0); };
// budget in euros: one answer per amendment, key exact, labels allowed, and every euro figure found in the amendment's own text
{ const outs = fs.readdirSync(path.join(WORK, 'ai-out')).filter(f => /^oe-\d+\.json$/.test(f));
  if (outs.length) { const R = new Map(readJson(path.join(WORK, 'oe-euros.json')).rows.map(r => [r.key, r])); const c = {}; let euros = 0;
    const ins = fs.readdirSync(path.join(WORK, 'ai-in')).filter(f => /^oe-\d+\.json$/.test(f)); if (ins.length !== outs.length) bad(`oe: ${ins.length} pacotes, ${outs.length} respostas`);
    for (const f of ins) { const op = path.join(WORK, 'ai-out', f); if (!fs.existsSync(op)) { bad('oe em falta ' + f); continue; } const I = inp(f), O = out(f);
      if (I.length !== O.length) bad(`oe ${f}: contagem ${I.length}/${O.length}`);
      O.forEach((o, j) => { const x = I[j]; c[o.kind] = (c[o.kind] || 0) + 1;
        if (!x || o.key !== x.key) bad(`oe ${f} chave ${j}: ${o.key}`);
        if (!['despesa', 'menos_receita', 'mais_receita', 'poupanca', 'sem_custo', 'incerto'].includes(o.kind)) bad(`oe tipo ${o.key}: ${o.kind}`);
        if (!['declarado', 'deduzido', 'nenhum'].includes(o.basis)) bad(`oe base ${o.key}: ${o.basis}`);
        if (o.basis === 'nenhum' ? o.eur != null : !(typeof o.eur === 'number' && o.eur > 0)) bad(`oe valor/base ${o.key}`);
        if (['sem_custo', 'incerto'].includes(o.kind) && o.eur != null) bad(`oe ${o.kind} com valor ${o.key}`);
        if (typeof o.eur === 'number' && o.eur > 0) { euros++; const v = textNums(o.key); const near = a => Math.abs(a - o.eur) <= Math.max(1, .005 * o.eur);
          let okv = v.some(near);
          if (!okv && o.basis === 'deduzido') { const W = v.filter(a => a >= o.eur / 500 && a <= o.eur * 50).slice(0, 120);
            outer: for (let i = 0; i < W.length; i++) for (let j = i; j < W.length; j++) { if (near(W[i] + W[j]) || near(Math.abs(W[i] - W[j]))) { okv = true; break outer; }
              for (let k = j; k < W.length; k++) if (near(W[i] + W[j] + W[k])) { okv = true; break outer; } } }
          if (!okv) bad(`oe valor ${o.key}: ${o.eur} não está no texto`); } });
    }
    console.log('oe', JSON.stringify(c), '· com €', euros); } }
// «Para que lado»: one side per (initiative, line), key exact, labels allowed, strength only with a side, short «why» with no party
// names; and a second blind reader on a random sample: agreement reported, fails under 75%.
const allOe = () => Object.fromEntries(fs.readdirSync(path.join(WORK, 'ai-out')).filter(f => /^oerumo-\d+\.json$/.test(f)).flatMap(f => readJson(path.join(WORK, 'ai-out', f))).map(o => [o.key, o]));
// Same checks for the State Budget amendments (oerumo, oe-rumo-pack.mjs).
for (const PFX of ['rumo', 'oerumo']) { const ins = fs.readdirSync(path.join(WORK, 'ai-in')).filter(f => new RegExp('^' + PFX + '-\\d+\\.json$').test(f));
  if (ins.length) { const c = {}, all = {}; const PARTY = /\b(PSD|PS|CDS|Chega|Livre(?!-tr)|PCP|Bloco|BE|IL|Iniciativa Liberal|PAN|JPP|AD)\b/;
    for (const f of ins) { const op = path.join(WORK, 'ai-out', f); if (!fs.existsSync(op)) { bad('rumo em falta ' + f); continue; } const I = inp(f), O = out(f);
      if (I.length !== O.length) bad(`rumo ${f}: contagem ${I.length}/${O.length}`);
      O.forEach((o, j) => { const x = I[j]; all[o.key] = o;
        if (!x || o.key !== x.key) bad(`rumo ${f} chave ${j}: ${o.key}`);
        if (!['a', 'b', 'neutro', 'incerto'].includes(o.side)) bad(`rumo lado ${o.key}: ${o.side}`);
        if (['a', 'b'].includes(o.side) ? !['forte', 'fraca'].includes(o.strength) : o.strength != null) bad(`rumo força ${o.key}: ${o.strength}`);
        if (!o.why || o.why.split(/\s+/).length > 18) bad(`rumo porquê ${o.key}`);
        if (PARTY.test(o.why || '')) bad(`rumo partido no porquê ${o.key}: ${o.why}`);
        c[o.side] = (c[o.side] || 0) + 1; }); }
    console.log(PFX, ins.length, 'pacotes', JSON.stringify(c));
    const d = path.join(WORK, 'ai-out', PFX + '-dupla.json');
    if (fs.existsSync(d)) { let same = 0, near = 0, n = 0; const off = [];
      for (const o of readJson(d)) { const p = all[o.key]; if (!p) { bad('rumo dupla chave ' + o.key); continue; } n++;
        if (o.side === p.side) same++; else if ([o.side, p.side].some(s => s === 'neutro' || s === 'incerto')) near++; else off.push(o.key); }
      const agree = same / n; console.log(`${PFX} segunda leitura: ${n} itens · iguais ${Math.round(100 * agree)}% · um diz neutro/incerto ${Math.round(100 * near / n)}% · lados opostos ${off.length}`, off.join(' '));
      if (agree < 0.75) bad(PFX + ': concordância abaixo de 75%'); }
    // Hand check by the user («Tu vs a IA» on the page, saved as docs/cofre/rumo-calibra.json).
    const cf = path.join(WORK, '../../docs/cofre/rumo-calibra.json');
    if (PFX === 'rumo' && fs.existsSync(cf)) { const C = readJson(cf); const its = C.items.map(x => ({ ...x, now: all[x.key]?.side || allOe()[x.key]?.side })).filter(x => x.now);
      const eq = its.filter(x => x.tu === x.now).length; console.log(`leitura à mão: ${its.length} itens · igual à IA ${Math.round(100 * eq / its.length)}% · lados opostos ${its.filter(x => ['a', 'b'].includes(x.tu) && ['a', 'b'].includes(x.now) && x.tu !== x.now).length}`); }
    const pi = path.join(WORK, 'ai-in', PFX + '-peso.json'), po = path.join(WORK, 'ai-out', 'rumo-peso.json');
    if (fs.existsSync(pi)) { if (!fs.existsSync(po)) bad('rumo-peso em falta'); else { const I = readJson(pi), O = readJson(po), c = {};
      if (I.length !== O.length) bad(`rumo-peso: contagem ${I.length}/${O.length}`);
      O.forEach((o, j) => { if (o.key !== I[j]?.key) bad('rumo-peso chave ' + o.key); if (!['alto', 'medio', 'baixo'].includes(o.peso)) bad('rumo-peso ' + o.key + ': ' + o.peso);
        if (!o.why || o.why.split(/\s+/).length > 18 || PARTY.test(o.why)) bad('rumo-peso porquê ' + o.key); c[o.peso] = (c[o.peso] || 0) + 1; });
      console.log('rumo-peso', JSON.stringify(c)); } } } }
// hand-written findings: every v:<id> cited must exist
const A = path.join(DOCS, 'achados.json');
if (fs.existsSync(A)) { const t = fs.readFileSync(A, 'utf8'); const cited = [...t.matchAll(/v:(\d+)/g)].map(m => m[1]); const miss = cited.filter(x => !ids.has(x));
  console.log('achados: votações citadas', cited.length, miss.length ? 'FALHAS ' + miss.join(' ') : 'ok'); if (miss.length) fail++;
  const inis = new Set(['XV', 'XVI', 'XVII'].flatMap(l => loadLegislature(l).map(i => i.id)));
  const ci = [...t.matchAll(/i:(\d+)/g)].map(m => m[1]), mi = ci.filter(x => !inis.has(x));
  console.log('achados: iniciativas citadas', ci.length, mi.length ? 'FALHAS ' + mi.join(' ') : 'ok'); if (mi.length) fail++; }
console.log(fail ? `\n${fail} falhas` : '\ntudo ok'); process.exit(fail ? 1 : 0);
