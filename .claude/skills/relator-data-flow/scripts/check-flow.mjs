#!/usr/bin/env node
// Validates a data-flow page built from assets/template.html.
// Usage: node check-flow.mjs <page.html> [--root <repo root>]
// Exit 1 on errors. Warnings do not fail the run but should be read.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const args = process.argv.slice(2);
const file = args.find(a => !a.startsWith('--'));
const rootArg = args.includes('--root') ? args[args.indexOf('--root') + 1] : null;
if (!file) { console.error('usage: node check-flow.mjs <page.html> [--root <repo root>]'); process.exit(2); }

const html = fs.readFileSync(file, 'utf8');
const errors = [], warns = [];
const err = m => errors.push(m), warn = m => warns.push(m);

// ---- every script must compile
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
scripts.forEach((s, i) => { try { new vm.Script(s); } catch (e) { err(`script #${i + 1} does not compile: ${e.message}`); } });

// ---- FLOW
const m = html.match(/<script id="flow-data">([\s\S]*?)<\/script>/);
if (!m) { err('no <script id="flow-data"> block'); finish(); }
let F;
try {
  const ctx = vm.createContext({});
  vm.runInContext(m[1] + '\n;globalThis.__F = FLOW;', ctx);
  F = ctx.__F;
} catch (e) { err('FLOW does not evaluate: ' + e.message); finish(); }

const TYPES = ['ui', 'api', 'cs', 'db', 'proc', 'queue', 'ext', 'file', 'config', 'script', 'other', ...Object.keys(F.types || {})];
const lanes = F.lanes || [], nodes = F.nodes || [], edges = F.edges || [];
if (!lanes.length) err('no lanes');
if (!nodes.length) err('no nodes');
if (lanes.length > 8) warn(`${lanes.length} lanes: hard to read, consider merging`);
if (nodes.length > 50) warn(`${nodes.length} nodes: split into an overview page and detail pages`);

const laneIds = new Set();
lanes.forEach(L => { if (laneIds.has(L.id)) err(`duplicate lane id "${L.id}"`); laneIds.add(L.id); if (!L.name) err(`lane "${L.id}" has no name`); });

const byId = {}, rows = {};
nodes.forEach(n => {
  const where = `node "${n.id}"`;
  if (!n.id) err('a node has no id');
  if (byId[n.id]) err(`duplicate node id "${n.id}"`);
  byId[n.id] = n;
  if (!laneIds.has(n.lane)) err(`${where}: unknown lane "${n.lane}"`);
  if (!n.t) err(`${where}: no title (t)`);
  if (!n.tip || !String(n.tip).replace(/<[^>]+>/g, '').trim()) err(`${where}: empty tip; every box needs an explanation behind its i`);
  else if (String(n.tip).replace(/<[^>]+>/g, '').trim().length < 40) warn(`${where}: tip is very short; say what it does, what goes in and out, and the rule that matters`);
  if (!n.type) warn(`${where}: no type; the page will guess from the name`);
  else if (!TYPES.includes(n.type)) err(`${where}: unknown type "${n.type}" (known: ${TYPES.join(', ')})`);
  if (n.change && !['new', 'changed', 'removed'].includes(n.change)) err(`${where}: change must be new | changed | removed`);
  if (n.row != null) {
    const k = n.lane + '#' + n.row;
    if (rows[k]) err(`${where}: same lane and row as "${rows[k]}"`);
    rows[k] = n.id;
  }
  (n.rel || []).forEach(r => { if (!nodes.some(x => x.id === r)) err(`${where}: rel points to unknown node "${r}"`); });
});

// ---- edges
const touched = new Set(), steps = [];
edges.forEach((e, i) => {
  const where = `edge #${i + 1} ${e[0]} → ${e[1]}`;
  if (!Array.isArray(e)) { err(`edge #${i + 1} is not an array`); return; }
  if (!byId[e[0]]) err(`${where}: unknown from-node`);
  if (!byId[e[1]]) err(`${where}: unknown to-node`);
  if (!e[2]) warn(`${where}: no label; say what moves (the DTO, entity, message or rows)`);
  else if (/^(calls?|uses?|invokes?|goes to|sends?)$/i.test(String(e[2]).trim())) warn(`${where}: label "${e[2]}" says nothing; name what moves`);
  touched.add(e[0]); touched.add(e[1]);
  const o = e[3] || {};
  if (o.step != null) {
    if (!Number.isInteger(o.step) || o.step < 1) err(`${where}: step must be a positive integer`);
    else steps.push(o.step);
  }
});
nodes.forEach(n => { if (!touched.has(n.id) && !(n.rel || []).length && !nodes.some(x => (x.rel || []).includes(n.id))) warn(`node "${n.id}" has no edges`); });

if (steps.length) {
  const uniq = [...new Set(steps)].sort((a, b) => a - b);
  for (let s = 1; s <= uniq[uniq.length - 1]; s++) if (!uniq.includes(s)) warn(`step ${s} is missing (steps jump)`);
  if (!nodes.some(n => n.start)) warn('steps exist but no node is marked start: true');
  if (!nodes.some(n => n.end)) warn('steps exist but no node is marked end: true');
  const unstepped = edges.filter(e => (e[3] || {}).step == null).length;
  if (unstepped) warn(`${unstepped} edge(s) have no step; they will not appear in the story`);
}

// ---- layout: an edge that skips a lane should not run through a box on that lane
const laneIdx = Object.fromEntries(lanes.map((L, i) => [L.id, i]));
const autoRow = {}, rowOf = {};
nodes.forEach(n => { if (n.row != null) rowOf[n.id] = n.row; });
nodes.forEach(n => {
  if (n.row != null) return;
  // same rule as the renderer: next free row in the lane after explicit rows are placed
  let r = autoRow[n.lane] || 0;
  while (nodes.some(x => x.lane === n.lane && rowOf[x.id] === r)) r++;
  rowOf[n.id] = r; autoRow[n.lane] = r + 1;
});
edges.forEach(e => {
  const a = byId[e[0]], b = byId[e[1]]; if (!a || !b) return;
  const la = laneIdx[a.lane], lb = laneIdx[b.lane]; if (Math.abs(la - lb) < 2) return;
  const lo = Math.min(rowOf[a.id], rowOf[b.id]), hi = Math.max(rowOf[a.id], rowOf[b.id]);
  nodes.forEach(n => {
    const ln = laneIdx[n.lane];
    if (ln > Math.min(la, lb) && ln < Math.max(la, lb) && rowOf[n.id] >= lo && rowOf[n.id] <= hi && hi - lo <= 1)
      warn(`edge ${e[0]} → ${e[1]} crosses lane "${n.lane}" through box "${n.id}" (row ${rowOf[n.id]}); move one of them to another row`);
  });
});

// ---- src paths must exist
const root = rootArg || F.repoRoot;
if (!root || /c:\/repos\/example$/i.test(String(root))) warn('repoRoot is still the template placeholder');
nodes.forEach(n => {
  if (!n.src) return;
  const p = String(n.src).replace(/:\d+$/, '');
  const abs = path.isAbsolute(p) ? p : path.join(root || '.', p);
  if (!fs.existsSync(abs)) warn(`node "${n.id}": src not found on disk: ${abs}`);
});

// ---- leftovers from the template
if (/How an example order moves from the basket/.test(html)) err('template header text is still there');
if (/basket\.component\.ts/.test(html)) err('template demo FLOW is still there');
if (/Example content: replace it/.test(html)) err('template caption is still there');

// ---- privacy: no real personal data, payment data or secrets
const text = html.replace(/<style>[\s\S]*?<\/style>/g, '');
const emails = (text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).filter(x => !/example\.(com|org)$|noreply@/i.test(x));
if (emails.length) warn('email addresses in the page (use placeholders): ' + [...new Set(emails)].slice(0, 5).join(', '));
if (/\b(?:\d[ -]?){13,19}\b/.test(text.replace(/\b20\d\d-\d\d-\d\d\b/g, ''))) warn('a 13 to 19 digit number is in the page; make sure it is not a card number (PCI-DSS)');
if (/(password|passwd|secret|api[_-]?key|connectionstring|client_secret)\s*[:=]\s*['"][^'"]{6,}/i.test(text)) err('something that looks like a secret is in the page');

finish();

function finish() {
  warns.forEach(w => console.log('WARN  ' + w));
  errors.forEach(e => console.log('ERROR ' + e));
  const n = F ? `${(F.nodes || []).length} nodes, ${(F.edges || []).length} edges, ${(F.lanes || []).length} lanes` : '';
  console.log(errors.length ? `FAILED: ${errors.length} error(s), ${warns.length} warning(s). ${n}` : `OK: ${warns.length} warning(s). ${n}`);
  process.exit(errors.length ? 1 : 0);
}
