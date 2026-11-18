// Builds data.js for the three prototypes of docs/ToDo/plano-defendem-quentes.md: real quotes (word for word) and real votes.
// node docs/prototipos/defendem-quentes/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { HOT, hotOf, hotActTest } from '../../../tools/programas/defendem-hot.mjs';

const root = new URL('../../../', import.meta.url);
const d = JSON.parse(readFileSync(new URL('web/public/programas/defendem.json', root), 'utf8'));
const votes = JSON.parse(readFileSync(new URL('web/public/data/votes.json', root), 'utf8')).votes;
const colors = { PSD: '#E57001', CH: '#1F2A6B', PS: '#C03D96', IL: '#169BCD', L: '#7C9C00', PCP: '#C4121A', 'CDS-PP': '#0A6FC2', BE: '#8E1537', PAN: '#405112', AD: '#E57001', ADN: '#6D4C9F' };

const themes = d.hot.map(h => ({ key: h.key, label: h.label, topics: h.topics }));
const entries = d.entries.filter(e => e.h?.length).map(e => ({ i: e.i, p: e.p, q: e.q, g: e.g, h: e.h, ...(e.b ? { b: 1 } : {}), ...(e.s ? { s: e.s } : {}) }));

// Bills: leis with a recorded position per party, by theme, newest first; AD = PSD (+ CDS-PP): the coalition votes as one.
const seen = new Set(), bills = [];
for (const [key] of Object.entries(HOT)) {
  const t = hotActTest(key);
  for (const v of votes) {
    if (v.kind !== 'lei' || !t(v.title.value) || !v.vote?.positions || !Object.keys(v.vote.positions).length) continue;
    const id = key + '|' + v.number + '|' + v.title.value;
    if (seen.has(id)) continue; seen.add(id);
    const pos = { ...v.vote.positions };
    pos.AD = pos.PSD ?? pos['CDS-PP'];
    // EU acts named in the title: «Regulamentos (UE) 2024/1347, …» are regulations (CELEX 3YYYYR####), «Diretiva (UE) 2024/1346» a directive (3YYYYL####).
    const eu = [], ttl = v.title.value;
    for (const m of ttl.matchAll(/(20\d\d)\/(\d{3,4})/g)) {
      const before = ttl.slice(0, m.index), reg = before.lastIndexOf('Regulamento'), dir = before.lastIndexOf('Diretiva');
      if (reg < 0 && dir < 0) continue;
      const L = dir > reg;
      eu.push({ r: m[0], kind: L ? 'Diretiva' : 'Regulamento', celex: '3' + m[1] + (L ? 'L' : 'R') + m[2].padStart(4, '0') });
    }
    bills.push({
      theme: key, id: v.id, number: v.number, title: v.title.value, authors: v.authors.names, result: (v.finalResult ?? v.result)?.value ?? null,
      date: v.dates?.finalGlobal ?? v.dates?.generalidade ?? v.dates?.entrada ?? null, pos, topics: hotOf(v.title.value).filter(x => x.startsWith(key + '.')),
      eu
    });
  }
}
bills.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''));

// The board: every subject (the 13 themes and the 5 hot ones) with its heat = laws and recommendations that came into Parliament in the last
// 180 days on it (a fixed rule over votes.json, so it moves every day), and what the programmes write about it. Nothing is hand-set.
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/s+/g, ' ').trim();
const COMM = { saude: ['Comissão de Saúde'], trabalho: ['Comissão de Trabalho, Segurança Social e Inclusão'], educacao: ['Comissão de Educação e Ciência'], cultura: ['Comissão de Cultura, Comunicação, Juventude e Desporto'], economia: ['Comissão de Economia e Coesão Territorial'], habitacao: ['Comissão de Infraestruturas, Mobilidade e Habitação'], agricultura: ['Comissão de Agricultura e Pescas'], defesa: ['Comissão de Defesa Nacional'], justica: ['Comissão de Assuntos Constitucionais, Direitos, Liberdades e Garantias'], ambiente: ['Comissão de Ambiente e Energia'], financas: ['Comissão de Orçamento, Finanças e Administração Pública'], externos: ['Comissão de Negócios Estrangeiros e Comunidades Portuguesas', 'Comissão de Assuntos Europeus'], reforma: ['Comissão da Reforma do Estado e Poder Local'] };
const NOW = new Date(process.env.NOW ?? '2026-11-17'), since = new Date(NOW - 180 * 864e5).toISOString().slice(0, 10);
const entered = v => v.dates?.entrada ?? v.dates?.generalidade ?? '';
const subjects = [];
for (const t of d.themes) {
  const names = COMM[t.key].map(fold), bs = votes.filter(v => names.includes(fold(v.theme?.name ?? '')));
  const es = d.entries.filter(e => e.t.includes(t.key)), per = {}; es.forEach(e => per[e.p] = (per[e.p] ?? 0) + 1);
  subjects.push({ key: t.key, label: t.label, hot: false, quotes: es.length, per, bills: bs.length, recent: bs.filter(v => entered(v) >= since).length });
}
for (const h of d.hot) {
  const f = hotActTest(h.key), bs = votes.filter(v => f(v.title.value));
  const es = d.entries.filter(e => e.h?.some(x => x.startsWith(h.key + '.'))), per = {}; es.forEach(e => per[e.p] = (per[e.p] ?? 0) + 1);
  subjects.push({ key: h.key, label: h.label, hot: true, quotes: es.length, per, bills: bs.length, recent: bs.filter(v => entered(v) >= since).length });
}
subjects.sort((a, b) => b.recent - a.recent || b.quotes - a.quotes);
const data = { since, subjects, parties: d.parties.map(p => ({ code: p.code, name: p.name, short: p.short, url: p.url, color: colors[p.code] ?? '#8B958E' })), themes, entries, bills };
writeFileSync(new URL('data.js', import.meta.url), 'window.DATA = ' + JSON.stringify(data) + ';\n');
console.log(`${entries.length} quotes · ${bills.length} bills (${Object.keys(HOT).map(k => k + ' ' + bills.filter(b => b.theme === k).length).join(', ')}) · data.js ${(JSON.stringify(data).length / 1024).toFixed(0)} KB`);
