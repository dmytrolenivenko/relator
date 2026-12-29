/*
 * Budget in euros, step 2: from each amendment's text (.work/raw/oe, oe-pdfs.mjs) pull every euro amount with a little text around
 * it, and join the amendment's proposer, subject, themes, result and votes (orcamento-alteracoes*.json). A regex cannot tell a cost
 * from a threshold (a 90 € benefit cap) or say whether money is spent or a tax is cut, so the amendments whose largest amount is
 * at least MIN go to an AI reading (tools/cofre/prompt-oe.md) and only that reading is ever totalled.
 * Output: .work/cofre/oe-euros.json (all amendments with amounts) and .work/cofre/ai-in/oe-<k>.json (packs of PER for the AI).
 */
import fs from 'node:fs';
import path from 'node:path';
import { HOME, WORK, data, write } from './lib.mjs';

const DIR = path.join(HOME, '.work/raw/oe'), MIN = 1e6, PER = 40;
const MULT = { 'mil milhões': 1e9, 'milhões': 1e6, 'milhão': 1e6, 'mil': 1e3, 'm€': 1e6 };
const num = s => +s.replace(/[ .\u00a0]/g, '').replace(',', '.');
const RE = /(\d{1,3}(?:[ .\u00a0]\d{3})+(?:,\d+)?|\d+(?:,\d+)?)\s*(mil milhões|milhões|milhão|mil)?\s*(?:de\s+)?(?:euros|€|eur\b)|€\s*(\d{1,3}(?:[ .\u00a0]\d{3})+(?:,\d+)?|\d+(?:,\d+)?)\s*(mil milhões|milhões|milhão|M€)?/gi;
const META = new Map();
for (const y of [2026, 2027]) { const b = data('orcamento-alteracoes.json').budgets.find(x => x.year === y);
  for (const a of [...b.approved.value, ...data(`orcamento-alteracoes/${y}.json`).others.value]) META.set(`${y}-${a.id}`, { y, ...a }); }
const clean = t => t.replace(/Assembleia da República - Pal[aá]cio de S[aã]o Bento.*$/gim, '').replace(/^.*(Telefone|Email|Website|Fax):.*$/gim, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const rows = []; let texts = 0;
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.txt'))) {
  texts++; const key = f.replace(/\.txt$/, ''), m = META.get(key); if (!m) continue;
  const t = clean(fs.readFileSync(path.join(DIR, f), 'utf8'));
  const am = [...t.matchAll(RE)].map(x => ({ v: num(x[1] || x[3]) * (MULT[(x[2] || x[4] || '').toLowerCase()] || 1), at: x.index, s: x[0].replace(/\s+/g, ' ') })).filter(a => a.v > 0 && isFinite(a.v));
  if (!am.length) continue;
  const max = Math.max(...am.map(a => a.v));
  rows.push({ key, y: m.y, id: m.id, nr: m.number, title: m.title, about: m.about, by: (m.proposer || '').split(/,\s*/).filter(Boolean), state: m.state, themes: m.themes || [],
    pos: Object.fromEntries((m.votes?.at(-1)?.positions || []).map(p => [p.code, p.vote])), max, n: am.length, vals: [...new Set(am.map(a => a.v))],
    amounts: am.sort((a, b) => b.v - a.v).slice(0, 6).map(a => ({ v: a.v, s: a.s, ctx: t.slice(Math.max(0, a.at - 220), a.at + 120).replace(/\s+/g, ' ') })),
    text: t.length <= 2400 ? t : t.slice(0, 1500) + '\n[…]\n' + t.slice(-900) });
}
write('oe-euros.json', { texts, withAmount: rows.length, min: MIN, rows: rows.map(({ text, ...r }) => r) });
const big = rows.filter(r => r.max >= MIN).sort((a, b) => a.key.localeCompare(b.key));
const packs = Math.ceil(big.length / PER);
for (const f of fs.readdirSync(path.join(WORK, 'ai-in')).filter(f => /^oe-\d+\.json$/.test(f))) fs.unlinkSync(path.join(WORK, 'ai-in', f));
for (let k = 0; k < packs; k++) fs.writeFileSync(path.join(WORK, 'ai-in', `oe-${k + 1}.json`), JSON.stringify(big.slice(k * PER, (k + 1) * PER).map(r => ({ key: r.key, nr: r.nr, title: r.title, about: r.about, by: r.by, amounts: r.amounts.map(a => a.s + ' … ' + a.ctx), text: r.text })), null, 1));
console.log('oe texts', texts, '· with € amount', rows.length, '· largest ≥ 1 M€', big.length, '· AI packs', packs, 'of', PER);
