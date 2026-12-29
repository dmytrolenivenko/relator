/*
 * «Quem votou por mim»: every initiative voted 2022–2026 (XV, XVI, XVII), sorted into topics («A tua vida» cards + clima,
 * transparência, religião). For each: plain title, author, the decisive vote (final global vote if any, else the first substantive
 * vote), each party's position, and whether it became law (published). Per topic and party: how it voted, what it proposed,
 * what of its own became law. No AI.
 */
import { loadLegislature, SUBSTANTIVE, tagsOf, data, write, pct, norm, CARDS } from './lib.mjs';
import { EXTRA } from './temas-regras.mjs';

const RES = data('resumos.json').items;
const YEARS = { XV: '2022–2024', XVI: '2024–2025', XVII: '2025–' };
const GOV = { XV: 'PS', XVI: 'AD', XVII: 'AD' };
const unitOf = g => g === 'Governo' ? 'GOV' : (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const PARTIES = ['AD', 'CH', 'PS', 'IL', 'L', 'PCP', 'BE', 'PAN', 'JPP'];
const posOf = (v, u) => u === 'AD' ? (v.pos.PSD ?? v.pos['CDS-PP']) : v.pos[u];
const TOPICS = [...CARDS.filter(c => c.id !== 'outros'), ...EXTRA.map(({ id, icon, label }) => ({ id, icon, label }))];

const items = [];
for (const leg of ['XV', 'XVI', 'XVII']) for (const i of loadLegislature(leg)) {
  if (!/Projeto de (Lei|Resolução)|Proposta de Lei/.test(i.type)) continue;
  const sub = i.votes.filter(v => SUBSTANTIVE.test(v.phase) && Object.keys(v.pos).length >= 5);
  const v = [...sub].reverse().find(x => x.phase === 'Votação final global') || sub[0]; if (!v) continue;
  const plain = leg === 'XVII' ? RES[i.id]?.plainTitle : null;
  const text = norm([i.title, plain].join(' '));
  const topics = [...tagsOf(i.title).filter(t => t !== 'outros'), ...EXTRA.filter(t => t.re.test(text) && !(t.not && t.not.test(text))).map(t => t.id)];
  if (!topics.length) continue;
  const law = i.phases.some(p => /Lei \(Publicação DR\)|Decreto \(Publicação\)/.test(p.f));
  items.push({ leg, id: i.id, vote: v.id, date: v.date, type: /Resolução/.test(i.type) ? 'recomendação' : 'lei', title: plain || i.title, official: i.title,
    by: [...new Set(i.authors.map(unitOf))], result: v.result, phase: v.phase, unanimous: v.unanimous, law, topics,
    pos: Object.fromEntries(PARTIES.map(u => [u, posOf(v, u)]).filter(e => e[1])) });
}

const S = () => ({ n: 0, F: 0, A: 0, C: 0 });
const out = { years: YEARS, gov: GOV, topics: TOPICS, items, summary: {} };
for (const t of TOPICS) {
  const T = (out.summary[t.id] = {});
  for (const leg of ['XV', 'XVI', 'XVII']) {
    const L = items.filter(x => x.leg === leg && x.topics.includes(t.id));
    const row = (T[leg] = { n: L.length, laws: L.filter(x => x.law).length, parties: {} });
    for (const u of [...PARTIES, 'GOV']) {
      const s = S(); for (const x of L) if (x.pos[u] && !x.unanimous) { s.n++; s[x.pos[u]]++; }
      const own = L.filter(x => x.by.includes(u));
      const lawsFor = L.filter(x => x.law && !x.unanimous && x.pos[u]);
      if (!s.n && !own.length) continue;
      row.parties[u] = { votes: s.n, yes: pct(s.F, s.n), no: pct(s.C, s.n), abst: pct(s.A, s.n), own: own.length, ownApproved: own.filter(x => /Aprovad/.test(x.result)).length, ownLaw: own.filter(x => x.law).length,
        backedLaws: lawsFor.filter(x => x.pos[u] === 'F').length, opposedLaws: lawsFor.filter(x => x.pos[u] === 'C').length, lawsVoted: lawsFor.length };
    }
  }
}
write('temas.json', out);
console.log('items', items.length, '· by legislature', ['XV', 'XVI', 'XVII'].map(l => l + ' ' + items.filter(x => x.leg === l).length).join(' '));
for (const t of TOPICS) console.log(t.id.padEnd(13), ['XV', 'XVI', 'XVII'].map(l => `${l} ${out.summary[t.id][l].n}/${out.summary[t.id][l].laws}`).join('  '), '| XVII yes%:', Object.entries(out.summary[t.id].XVII.parties).map(([u, x]) => `${u} ${Math.round(x.yes)}`).join(' '));
