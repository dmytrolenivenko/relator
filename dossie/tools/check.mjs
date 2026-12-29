/*
 * Checks the layer-2 dossiers (docs/ia/<UNIT>.md) against the data, by code:
 *  1. every [v:id] is a real vote, every [i:id] a real initiative, every [p:id] a real programme entry;
 *  2. every cited vote/initiative is in THAT party's reading pack (catches data from another party's pack);
 *  3. every [p:id] is from that party's own programme;
 *  4. a position word right before a vote citation ("votou contra [v:…]") matches the party's official position.
 * Run: node tools/check.mjs [UNIT…]   → prints a report, exit 1 if anything fails.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../relator'); const HOME = path.resolve(import.meta.dirname, '..');
const D = path.join(HOME, '.work');
const DOCS = path.join(HOME, 'docs');
const votes = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/votes.json'), 'utf8')).votes.map(v => [v.id, v]));
const inis = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/activity.json'), 'utf8')).initiatives;
const prog = new Map(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/programas/defendem.json'), 'utf8')).entries.map(e => [e.i, e]));
const cand = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/public/data/candidaturas.json'), 'utf8')).candidaturas;
const lead = Object.fromEntries(cand.map(c => [c.code, c.groups?.[0]]));

const units = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(path.join(DOCS, 'ia')).filter(f => /^[A-Z]+\.md$/.test(f)).map(f => f.slice(0, -3));
let bad = 0;
for (const u of units) {
  const md = fs.readFileSync(path.join(DOCS, 'ia', `${u}.md`), 'utf8');
  const pack = fs.readFileSync(path.join(D, 'pack', `${u}.json`), 'utf8');
  const issues = { missingVote: [], missingIni: [], missingProg: [], otherPartyProg: [], notInPack: [], position: [] };
  const seen = { v: new Set(), i: new Set(), p: new Set() };
  // a marker may hold several ids: [v:1, v:2] or [v:1][v:2]
  for (const m of md.matchAll(/\b([vip]):\s*([A-Za-z0-9-]*\d[A-Za-z0-9-]*)/g)) {
    const [, k, id] = m; if (seen[k].has(id + '@' + m.index)) continue; seen[k].add(id + '@' + m.index);
    if (k === 'v') {
      const v = votes.get(id);
      if (!v) { issues.missingVote.push(id); continue; }
      if (!pack.includes(`"${id}"`)) issues.notInPack.push(`v:${id}`);
      // position word in the 70 characters before the citation
      const before = md.slice(Math.max(0, m.index - 70), m.index).toLowerCase();
      const words = [...before.matchAll(/(a favor|contra|abst[ée]m|absten[çc][ãa]o|absteve)/g)];
      const last = words.at(-1)?.[1];
      const claimed = !last ? null : last === 'a favor' ? 'F' : last === 'contra' ? 'C' : 'A';
      const real = v.vote?.positions?.[lead[u]];
      // only flag when the sentence names this party's position right before the id; "contra" in a title gives false alarms, so report, don't fail
      if (claimed && real && claimed !== real) issues.position.push(`v:${id} texto≈${claimed} oficial=${real} «…${before.slice(-50).replace(/\n/g, ' ')}»`);
    } else if (k === 'i') {
      if (!inis[id]) issues.missingIni.push(id);
      else if (!pack.includes(`"${id}"`)) issues.notInPack.push(`i:${id}`);
    } else {
      const e = prog.get(id);
      if (!e) issues.missingProg.push(id);
      else if (e.p !== (cand.find(c => c.code === u)?.programme)) issues.otherPartyProg.push(`${id} (programa de ${e.p})`);
    }
  }
  const hard = issues.missingVote.length + issues.missingIni.length + issues.missingProg.length + issues.otherPartyProg.length + issues.notInPack.length;
  bad += hard;
  const n = (md.match(/\b[vip]:\s*[A-Za-z0-9-]+/g) || []).length;
  console.log(`\n## ${u}: ${n} citações · ${hard ? `${hard} FALHAS` : 'ok'} · ${issues.position.length} posições a rever`);
  for (const [k, l] of Object.entries(issues)) if (l.length) console.log(`  ${k} (${l.length}): ${l.slice(0, k === 'position' ? 12 : 20).join(' | ')}`);
}
// ---------- theme pages (.work/temas/<card>.ai.md): every id real; a vote cited should be one of the theme's votes (warning) ----------
const T = path.join(DOCS, 'temas'), TJ = path.join(D, 'temas');
if (!process.argv.slice(2).length && fs.existsSync(T)) for (const f of fs.readdirSync(T).filter(f => f.endsWith('.ia.md'))) {
  const c = f.slice(0, -6), md = fs.readFileSync(path.join(T, f), 'utf8'), tj = fs.readFileSync(path.join(TJ, c + '.json'), 'utf8');
  const miss = [], off = [], prg = [];
  for (const m of md.matchAll(/\b([vip]):\s*([A-Za-z0-9-]*\d[A-Za-z0-9-]*)/g)) {
    const [, k, id] = m;
    if (k === 'v') { if (!votes.has(id)) miss.push('v:' + id); else if (!tj.includes('"' + id + '"')) off.push('v:' + id); }
    else if (k === 'i') { if (!inis[id]) miss.push('i:' + id); }
    else if (!prog.has(id)) prg.push(id);
  }
  bad += miss.length + prg.length;
  console.log('\n## tema ' + c + ': ' + (miss.length + prg.length ? (miss.length + prg.length) + ' FALHAS ' + [...miss, ...prg].slice(0, 15).join(' ') : 'ok') + (off.length ? ' · ' + off.length + ' votações fora da lista do tema (a rever): ' + [...new Set(off)].slice(0, 10).join(' ') : ''));
}
process.exit(bad ? 1 : 0);
