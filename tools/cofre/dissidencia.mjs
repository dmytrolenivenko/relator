/*
 * #6 «Quem rompe»: deputies who voted apart from their own group, by name, district and theme (XVII), and how often it happens in
 * each legislature (XV, XVI, XVII) per group, as a discipline measure.
 */
import { loadLegislature, SUBSTANTIVE, tagsOf, data, write, pct, norm } from './lib.mjs';

const DEP = data('deputies.json').deputies.map(d => ({ name: d.name.value, party: d.party.value, district: d.district?.value, key: norm(d.name.value).trim() }));
const byKey = new Map(DEP.map(d => [d.key, d]));
const RES = data('resumos.json').items;
const ISLANDS = new Set(['Açores', 'Madeira']);

const out = { legs: {} };
for (const leg of ['XV', 'XVI', 'XVII']) {
  const I = loadLegislature(leg); const ev = [];
  let votes = 0;
  for (const i of I) for (const v of i.votes) {
    if (!Object.keys(v.pos).length) continue; votes++;
    for (const n of v.names) if (n.party && v.pos[n.party] && v.pos[n.party] !== n.pos)
      ev.push({ leg, vote: v.id, ini: i.id, date: v.date, phase: v.phase, title: RES[i.id]?.plainTitle || i.title, tags: tagsOf(i.title), authors: i.authors,
        name: n.name, party: n.party, me: n.pos, group: v.pos[n.party], sameAs: Object.entries(v.pos).filter(([g, p]) => g !== n.party && p === n.pos).map(e => e[0]) });
    // counted but unnamed ("3-PS")
    for (const p of v.part) if (v.pos[p.party] && v.pos[p.party] !== p.pos && !v.names.some(n => n.party === p.party && n.pos === p.pos))
      ev.push({ leg, vote: v.id, ini: i.id, date: v.date, phase: v.phase, title: RES[i.id]?.plainTitle || i.title, tags: tagsOf(i.title), authors: i.authors, name: null, n: p.n, party: p.party, me: p.pos, group: v.pos[p.party], sameAs: [] });
  }
  const byParty = {};
  for (const e of ev) { const b = (byParty[e.party] ??= { events: 0, votes: new Set(), people: {} }); b.events += e.n || 1; b.votes.add(e.vote); if (e.name) b.people[e.name] = (b.people[e.name] || 0) + 1; }
  out.legs[leg] = { votes, byParty: Object.fromEntries(Object.entries(byParty).map(([g, b]) => [g, { events: b.events, votes: b.votes.size, people: Object.entries(b.people).sort((a, b) => b[1] - a[1]) }])) };
  if (leg === 'XVII') {
    for (const e of ev) { const d = e.name && byKey.get(norm(e.name).trim()); e.district = d?.district ?? null; }
    out.events = ev;
    // islands: share of named dissent events by island deputies, vs their share of seats
    const named = ev.filter(e => e.name), isl = named.filter(e => ISLANDS.has(e.district));
    const seatsIsl = DEP.filter(d => ISLANDS.has(d.district)).length;
    out.islands = { events: named.length, islandEvents: isl.length, share: pct(isl.length, named.length), seatShare: pct(seatsIsl, DEP.length), unmatched: named.filter(e => !e.district).map(e => e.name) };
    // per vote: votes where island deputies of different parties voted together against their groups
    const byVote = {}; for (const e of isl) (byVote[e.vote] ??= []).push(e);
    out.islandBlocs = Object.values(byVote).filter(l => new Set(l.map(e => e.party)).size > 1).map(l => ({ vote: l[0].vote, title: l[0].title, date: l[0].date, who: l.map(e => `${e.name} (${e.party}, ${e.district}) ${e.me}`) }));
  }
}
write('dissidencia.json', out);
for (const leg in out.legs) console.log(leg, out.legs[leg].votes, 'votes ·', Object.entries(out.legs[leg].byParty).map(([g, b]) => `${g} ${b.votes}v/${b.events}e`).join(' '));
console.log('islands', JSON.stringify(out.islands));
console.log('cross-party island blocs', out.islandBlocs.length, out.islandBlocs.slice(0, 4).map(b => b.title + ' :: ' + b.who.join('; ')).join('\n'));
const top = {}; for (const e of out.events) if (e.name) top[e.name + ' ' + e.party + ' ' + e.district] = (top[e.name + ' ' + e.party + ' ' + e.district] || 0) + 1;
console.log(Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 15).map(e => e.join(':')).join(' | '));
