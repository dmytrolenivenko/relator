// claro.mjs — relator.pt · the plain-Portuguese pass over the Vota tu explanations (BRIEF.md). Run from the repo root or this folder.
//
//   node tools/explicacoes-claro/claro.mjs next [n] [--ids a,b]   print the next n pool laws with no rewrite yet (compact, with sha256) — reads nothing paid
//   node tools/explicacoes-claro/claro.mjs check [id...]          the script rules on done/<id>.json (all when no id): refusals exit 1, warnings listed
//   node tools/explicacoes-claro/claro.mjs status                 done / pool, words and jargon before → after
//   node tools/explicacoes-claro/claro.mjs report [id...]         docs/claro-antes-depois.html: before / after, side by side (all done when no id)
//
// The base package is what `node tools/explicacoes.mjs publish` builds today without this pass (same inputs, same order of precedence).
import fs from 'node:fs';
import path from 'node:path';
import { buildPackages, poolIds, claroIssues, CLARO_JARGON, words, sectionsText } from '../lib/explicacoes.mjs';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const HERE = import.meta.dirname, DONE = path.join(HERE, 'done');
const G = (...p) => path.join(ROOT, 'tools', 'explicacoes-gemini', ...p);
const readIf = p => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : undefined);
const dirJson = d => Object.fromEntries((fs.existsSync(d) ? fs.readdirSync(d).filter(x => x.endsWith('.json')) : []).map(x => [x.slice(0, -5), JSON.parse(fs.readFileSync(path.join(d, x), 'utf8'))]));

function base() {
  const st = readIf(G('state.json'));
  const resumos = readIf(path.join(ROOT, 'web/public/data/resumos.json')).items;
  const votes = readIf(path.join(ROOT, 'web/public/data/votes.json'));
  const items = buildPackages({ laws: st.laws, ready: id => readIf(G('ready', id + '.json')), draft: id => readIf(G('draft', id + '.json')), resumos,
    titles: readIf(G('titulos.json')) ?? {}, examples: readIf(G('examples.json')) ?? {}, model: st.model, votatu: dirJson(path.join(ROOT, 'tools/explicacoes-votatu/done')) });
  const official = new Map(votes.votes.map(v => [String(v.iniId), v.title.value.trim()]));
  // Pool order: newest vote first (what players meet first); only laws that have a package (the long ones wait for Gemini).
  const date = new Map(); for (const v of votes.votes) if (v.dates.generalidade) date.set(String(v.iniId), v.dates.generalidade);
  const pool = poolIds(votes.votes).filter(id => items[id]).sort((a, b) => (date.get(b) ?? '').localeCompare(date.get(a) ?? '') || b.localeCompare(a));
  return { items, pool, official };
}
const done = () => dirJson(DONE);
const SECS = ['tituloSimples', 'cardText', 'hoje', 'oQueMudaria', 'quemSeriaAfetado', 'porque', 'quando', 'naPratica'];
const all = p => SECS.map(k => Array.isArray(p[k]) ? p[k].join(' ') : (p[k] ?? '')).join(' ');
const jargon = p => (all(p).match(CLARO_JARGON) || []).length;

const cmd = process.argv[2], args = process.argv.slice(3).filter(a => !a.startsWith('--'));
const flag = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };

if (cmd === 'next') {
  const { items, pool, official } = base(), d = done();
  const ids = flag('ids') ? flag('ids').split(',') : pool.filter(id => !d[id]).slice(0, Number(args[0] ?? 5));
  for (const id of ids) {
    const p = items[id];
    if (!p) { console.log(`== ${id}: no package`); continue; }
    console.log(`== ${id}`);
    console.log(`OFICIAL: ${official.get(id) ?? '—'}`);
    for (const k of SECS) {
      const v = p[k];
      console.log(`[${k}] ` + (Array.isArray(v) ? v.map(x => '\n • ' + x).join('') : v === null ? 'null' : String(v ?? '—')));
    }
    console.log('');
  }
  console.log(`(${pool.filter(id => !d[id]).length} left of ${pool.length})`);
} else if (cmd === 'save') {
  // One batch file (a JSON array of rewrites) → done/<id>.json each, sha256 and doneOn filled from the base package, then checked.
  const { items } = base(), list = JSON.parse(fs.readFileSync(args[0], 'utf8').replace(/^﻿/, ''));
  fs.mkdirSync(DONE, { recursive: true });
  let bad = 0;
  for (const c0 of list) {
    const id = String(c0.id), p = items[id];
    if (!p) { console.log(`${id}  no package: not saved`); bad++; continue; }
    const c = { id, sha256: p.sha256, doneOn: new Date().toISOString().slice(0, 10), ...c0, id };
    const { refuse, warn } = claroIssues(id, c, p);
    if (refuse.length) { bad++; console.log(`${id}  REFUSED (not saved): ${refuse.join(' | ')}`); continue; }
    fs.writeFileSync(path.join(DONE, id + '.json'), JSON.stringify(c, null, 2) + '\n');
    console.log(`${id}  saved${warn.length ? ' · warn: ' + warn.join(' | ') : ''}`);
  }
  console.log(`save: ${list.length - bad} saved, ${bad} refused`);
  if (bad) process.exitCode = 1;
} else if (cmd === 'check') {
  const { items } = base(), d = done();
  const ids = args.length ? args : Object.keys(d);
  let bad = 0;
  for (const id of ids) {
    const c = d[id];
    if (!c) { console.log(`${id}  no done/${id}.json`); bad++; continue; }
    const { refuse, warn } = claroIssues(id, c, items[id]);
    if (refuse.length) bad++;
    console.log(`${id}  ${refuse.length ? 'REFUSED: ' + refuse.join(' | ') : 'ok'}${warn.length ? '\n    warn: ' + warn.join(' | ') : ''}`);
  }
  console.log(`check: ${ids.length} files, ${bad} refused`);
  if (bad) process.exitCode = 1;
} else if (cmd === 'status') {
  const { items, pool } = base(), d = done();
  const ids = pool.filter(id => d[id]);
  const sum = f => ids.reduce((n, id) => n + f(id), 0);
  const wb = sum(id => words(all(items[id]))), wa = sum(id => words(all(d[id])));
  const jb = sum(id => jargon(items[id])), ja = sum(id => jargon(d[id]));
  const long = p => SECS.flatMap(k => [].concat(p[k] ?? [])).join('\n').split(/(?<=[.!?:])\s+|\n/).filter(s => words(s) > 25).length;
  console.log(`done ${ids.length} of ${pool.length} pool laws with a package`);
  if (ids.length) console.log(`words: ${wb} → ${wa} (${Math.round(100 * (wa - wb) / wb)}%), per law ${Math.round(wb / ids.length)} → ${Math.round(wa / ids.length)}\n` +
    `jargon hits: ${jb} → ${ja} · sentences over 25 words: ${sum(id => long(items[id]))} → ${sum(id => long(d[id]))}`);
} else if (cmd === 'report') {
  const { items, official } = base(), d = done();
  const ids = args.length ? args : Object.keys(d);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NAMES = { tituloSimples: 'Título simples', cardText: 'Cartão', hoje: 'Hoje', oQueMudaria: 'O que mudaria', quemSeriaAfetado: 'Quem seria afetado', porque: 'Porquê, segundo quem propõe', quando: 'Quando', naPratica: 'Na prática' };
  const cell = v => Array.isArray(v) ? `<ul>${v.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(v).replace(/\n/g, '<br>')}</p>`;
  const law = id => {
    const a = items[id], b = d[id];
    return `<section><h2>${esc(official.get(id) ?? id)}</h2><p class="m">${id} · ${words(all(a))} → ${words(all(b))} palavras · jargão ${jargon(a)} → ${jargon(b)}</p>` +
      SECS.map(k => `<div class="row"><h3>${NAMES[k]}</h3><div class="ab"><div class="a">${cell(a[k])}</div><div class="b">${cell(b[k])}</div></div></div>`).join('') + '</section>';
  };
  const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Claro: antes e depois</title>
<style>:root{--bg:#fff;--fg:#1d2420;--mut:#5b665f;--a:#f6efe9;--b:#eaf3ee;--ln:#d9dfdb}@media (prefers-color-scheme:dark){:root{--bg:#141816;--fg:#e8ece9;--mut:#9aa59f;--a:#2a2420;--b:#1d2a23;--ln:#2e3632}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}main{max-width:1100px;margin:auto;padding:16px}h1{font-size:1.5rem}h2{font-size:1.1rem;margin:2.5rem 0 .2rem}
.m{color:var(--mut);font-size:.85rem;margin:0 0 .6rem}.row{border-top:1px solid var(--ln);padding:.4rem 0}h3{font-size:.8rem;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);margin:.2rem 0}
.ab{display:grid;grid-template-columns:1fr 1fr;gap:12px}.a,.b{border-radius:8px;padding:2px 12px}.a{background:var(--a)}.b{background:var(--b)}.k{display:flex;gap:12px;font-size:.85rem}.k span{padding:2px 8px;border-radius:6px}
ul{padding-left:1.1rem;margin:.5rem 0}p{margin:.5rem 0}@media (max-width:640px){.ab{grid-template-columns:1fr}}</style></head><body><main>
<h1>Claro: antes e depois</h1><p class="k"><span class="a">Antes (publicado hoje)</span><span class="b">Depois (revisto por Claude Opus)</span></p>${ids.map(law).join('')}</main></body></html>`;
  const out = path.join(ROOT, 'docs', 'claro-antes-depois.html');
  fs.writeFileSync(out, html);
  console.log(`report: ${ids.length} laws → ${path.relative(ROOT, out)}`);
} else {
  console.log('usage: node tools/explicacoes-claro/claro.mjs next [n] [--ids a,b] | check [id...] | status | report [id...]');
}
