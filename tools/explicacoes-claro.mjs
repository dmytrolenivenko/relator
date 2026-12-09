// explicacoes-claro.mjs — relator.pt · the plain-Portuguese pass of Claude Opus over the Vota tu explanations (brief: explicacoes/motor/briefs/BRIEF-claro.md).
// Run from the repo root.
//
//   node tools/explicacoes-claro.mjs next [n] [--ids a,b]   the next n Vota tu laws that Gemini wrote and Opus has not rewritten (compact, with sha256)
//   node tools/explicacoes-claro.mjs save <file.json>       a JSON array of rewrites → explicacoes/votatu-opus/<id>.json (the final package), the Gemini file is deleted, state = opus
//   node tools/explicacoes-claro.mjs check [id...]          the script rules on votatu-opus/<id>.json (all when no id): refusals exit 1, warnings listed
//   node tools/explicacoes-claro.mjs status                 Opus packages done, laws waiting, words and jargon (before → after where the Gemini file still exists)
//   node tools/explicacoes-claro.mjs report [id...]         docs/claro-antes-depois.html: before / after side by side (only «depois» where there is no Gemini file)
import fs from 'node:fs';
import path from 'node:path';
import { buildPackages, poolIds, claroIssues, CLARO_JARGON, OPUS_MODEL, words } from './lib/explicacoes.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const E = (...p) => path.join(ROOT, 'tools', 'explicacoes', ...p);
const readIf = p => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : undefined);
const dirJson = d => Object.fromEntries((fs.existsSync(d) ? fs.readdirSync(d).filter(x => x.endsWith('.json')) : []).map(x => [x.slice(0, -5), JSON.parse(fs.readFileSync(path.join(d, x), 'utf8'))]));
const FIELDS = ['tituloSimples', 'cardText', 'hoje', 'oQueMudaria', 'quemSeriaAfetado', 'porque', 'quando', 'naPratica'];

/** The Vota tu laws Gemini wrote and Opus has not rewritten: their published package (the base of a rewrite), newest vote first. */
function base() {
  const st = readIf(E('motor', 'state.json'));
  const resumos = readIf(path.join(ROOT, 'web/public/data/resumos.json')).items;
  const votes = readIf(path.join(ROOT, 'web/public/data/votes.json'));
  const items = buildPackages({ laws: st.laws, gemini: dirJson(E('gemini')), resumos, model: st.model });
  const official = new Map(votes.votes.map(v => [String(v.iniId), v.title.value.trim()]));
  const date = new Map(); for (const v of votes.votes) if (v.dates.generalidade) date.set(String(v.iniId), v.dates.generalidade);
  const pool = poolIds(votes.votes).filter(id => items[id]).sort((a, b) => (date.get(b) ?? '').localeCompare(date.get(a) ?? '') || b.localeCompare(a));
  return { st, items, pool, official };
}
const done = () => dirJson(E('votatu-opus'));
const all = p => FIELDS.map(k => Array.isArray(p[k]) ? p[k].join(' ') : (p[k] ?? '')).join(' ');
const jargon = p => (all(p).match(CLARO_JARGON) || []).length;

const cmd = process.argv[2], args = process.argv.slice(3).filter(a => !a.startsWith('--'));
const flag = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };

if (cmd === 'next') {
  const { items, pool, official } = base();
  const ids = flag('ids') ? flag('ids').split(',') : pool.slice(0, Number(args[0] ?? 5));
  for (const id of ids) {
    const p = items[id];
    if (!p) { console.log(`== ${id}: no Gemini package`); continue; }
    console.log(`== ${id}`);
    console.log(`OFICIAL: ${official.get(id) ?? '—'}`);
    for (const k of FIELDS) {
      const v = p[k];
      console.log(`[${k}] ` + (Array.isArray(v) ? v.map(x => '\n • ' + x).join('') : v === null ? 'null' : String(v ?? '—')));
    }
    console.log('');
  }
  console.log(`(${pool.length} waiting)`);
} else if (cmd === 'save') {
  // One batch file (a JSON array of rewrites) → votatu-opus/<id>.json each (sha256 and made from the Gemini package), checked first; the Gemini file goes, state = opus.
  const { st, items } = base(), list = JSON.parse(fs.readFileSync(args[0], 'utf8').replace(/^﻿/, ''));
  let bad = 0;
  for (const c0 of list) {
    const id = String(c0.id), p = items[id];
    if (!p) { console.log(`${id}  no Gemini package: not saved`); bad++; continue; }
    const c = { id, sha256: p.sha256, ...c0, id };
    const { refuse, warn } = claroIssues(id, c, p);
    if (refuse.length) { bad++; console.log(`${id}  REFUSED (not saved): ${refuse.join(' | ')}`); continue; }
    const pkg = { id, ...Object.fromEntries(FIELDS.filter(k => c[k] !== undefined).map(k => [k, c[k]])), sha256: p.sha256, made: { by: p.made.by, reviewedBy: OPUS_MODEL, on: new Date().toISOString().slice(0, 10) }, ...(c.notas ? { notas: c.notas } : {}) };
    fs.writeFileSync(E('votatu-opus', id + '.json'), JSON.stringify(pkg, null, 1));
    fs.rmSync(E('gemini', id + '.json'), { force: true });
    const L = st.laws[id]; delete L.note; Object.assign(L, { stage: 'done', status: 'opus', votaTu: true });
    console.log(`${id}  saved${warn.length ? ' · warn: ' + warn.join(' | ') : ''}`);
  }
  fs.writeFileSync(E('motor', 'state.json'), JSON.stringify(st, null, 1));
  console.log(`save: ${list.length - bad} saved, ${bad} refused`);
  if (bad) process.exitCode = 1;
} else if (cmd === 'check') {
  const d = done();
  const ids = args.length ? args : Object.keys(d);
  let bad = 0;
  for (const id of ids) {
    const c = d[id];
    if (!c) { console.log(`${id}  no votatu-opus/${id}.json`); bad++; continue; }
    const { refuse, warn } = claroIssues(id, c, { sha256: c.sha256 });
    if (refuse.length) bad++;
    console.log(`${id}  ${refuse.length ? 'REFUSED: ' + refuse.join(' | ') : 'ok'}${warn.length ? '\n    warn: ' + warn.join(' | ') : ''}`);
  }
  console.log(`check: ${ids.length} files, ${bad} refused`);
  if (bad) process.exitCode = 1;
} else if (cmd === 'status') {
  const { items, pool } = base(), d = done(), ids = Object.keys(d);
  const sum = f => ids.reduce((n, id) => n + f(id), 0);
  const long = p => FIELDS.flatMap(k => [].concat(p[k] ?? [])).join('\n').split(/(?<=[.!?:])\s+|\n/).filter(s => words(s) > 25).length;
  console.log(`Opus packages ${ids.length}; Vota tu laws written by Gemini and waiting for Opus: ${pool.length}`);
  if (ids.length) console.log(`after: ${sum(id => words(all(d[id])))} words, per law ${Math.round(sum(id => words(all(d[id]))) / ids.length)}, jargon hits ${sum(id => jargon(d[id]))}, sentences over 25 words ${sum(id => long(d[id]))}`);
  const both = ids.filter(id => items[id]);
  if (both.length) console.log(`before → after (${both.length} laws with a Gemini file): words ${both.reduce((n, id) => n + words(all(items[id])), 0)} → ${both.reduce((n, id) => n + words(all(d[id])), 0)}`);
} else if (cmd === 'report') {
  const { items, official } = base(), d = done();
  const ids = args.length ? args : Object.keys(d);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NAMES = { tituloSimples: 'Título simples', cardText: 'Cartão', hoje: 'Hoje', oQueMudaria: 'O que mudaria', quemSeriaAfetado: 'Quem seria afetado', porque: 'Porquê, segundo quem propõe', quando: 'Quando', naPratica: 'Na prática' };
  const cell = v => Array.isArray(v) ? `<ul>${v.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(v).replace(/\n/g, '<br>')}</p>`;
  const law = id => {
    const a = items[id], b = d[id];
    if (!b) return '';
    return `<section><h2>${esc(official.get(id) ?? id)}</h2><p class="m">${id} · ${a ? `${words(all(a))} → ` : ''}${words(all(b))} palavras${a ? ` · jargão ${jargon(a)} → ${jargon(b)}` : ''}</p>` +
      FIELDS.map(k => `<div class="row"><h3>${NAMES[k]}</h3><div class="ab">${a ? `<div class="a">${cell(a[k])}</div>` : ''}<div class="b">${cell(b[k])}</div></div></div>`).join('') + '</section>';
  };
  const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Claro: antes e depois</title>
<style>:root{--bg:#fff;--fg:#1d2420;--mut:#5b665f;--a:#f6efe9;--b:#eaf3ee;--ln:#d9dfdb}@media (prefers-color-scheme:dark){:root{--bg:#141816;--fg:#e8ece9;--mut:#9aa59f;--a:#2a2420;--b:#1d2a23;--ln:#2e3632}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}main{max-width:1100px;margin:auto;padding:16px}h1{font-size:1.5rem}h2{font-size:1.1rem;margin:2.5rem 0 .2rem}
.m{color:var(--mut);font-size:.85rem;margin:0 0 .6rem}.row{border-top:1px solid var(--ln);padding:.4rem 0}h3{font-size:.8rem;text-transform:uppercase;letter-spacing:.04em;color:var(--mut);margin:.2rem 0}
.ab{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px}.a,.b{border-radius:8px;padding:2px 12px}.a{background:var(--a)}.b{background:var(--b)}.k{display:flex;gap:12px;font-size:.85rem}.k span{padding:2px 8px;border-radius:6px}
ul{padding-left:1.1rem;margin:.5rem 0}p{margin:.5rem 0}</style></head><body><main>
<h1>Claro: antes e depois</h1><p class="k"><span class="a">Antes (escrito pelo Gemini, onde ainda existe)</span><span class="b">Depois (revisto por Claude Opus)</span></p>${ids.map(law).join('')}</main></body></html>`;
  const out = path.join(ROOT, 'docs', 'claro-antes-depois.html');
  fs.writeFileSync(out, html);
  console.log(`report: ${ids.length} laws → ${path.relative(ROOT, out)}`);
} else {
  console.log('usage: node tools/explicacoes-claro.mjs next [n] [--ids a,b] | save <file> | check [id...] | status | report [id...]');
}
