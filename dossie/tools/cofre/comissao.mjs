/*
 * #5 «Mudou na comissão»: the same initiative voted «na generalidade» (in principle) and «votação final global» (the final text after
 * committee). Who switches between the two, in which direction, on whose bills, in each legislature (XV, XVI, XVII). Plus who files
 * amendments on whose bills, and the bills that ended merged into a replacement text (XVII, influencia.json).
 */
import { loadLegislature, data, write, pct, tagsOf } from './lib.mjs';

const RES = data('resumos.json').items;
const out = { legs: {} };
const RANK = { F: 2, A: 1, C: 0 };
for (const leg of ['XV', 'XVI', 'XVII']) {
  const I = loadLegislature(leg); const sw = []; const pairs = [];
  for (const i of I) {
    const g = i.votes.find(v => v.phase === 'Votação na generalidade' && Object.keys(v.pos).length);
    const f = [...i.votes].reverse().find(v => v.phase === 'Votação final global' && Object.keys(v.pos).length);
    if (!g || !f) continue;
    pairs.push(i.id);
    for (const [grp, p0] of Object.entries(g.pos)) { const p1 = f.pos[grp]; if (!p1 || p1 === p0) continue;
      sw.push({ ini: i.id, title: (leg === 'XVII' && RES[i.id]?.plainTitle) || i.title, tags: tagsOf(i.title), authors: i.authors, group: grp, from: p0, to: p1, dir: RANK[p1] > RANK[p0] ? 'warmer' : 'colder', gen: g.date, fin: f.date, genResult: g.result, finResult: f.result }); }
  }
  const by = {}; for (const s of sw) { const b = (by[s.group] ??= { warmer: 0, colder: 0, onGov: 0, own: 0 }); b[s.dir]++; if (s.authors.includes('Governo')) b.onGov++; if (s.authors.includes(s.group)) b.own++; }
  // bills whose fate changed: approved in principle, rejected at the end
  const killed = I.filter(i => { const g = i.votes.find(v => v.phase === 'Votação na generalidade'); const f = [...i.votes].reverse().find(v => v.phase === 'Votação final global'); return g && f && /Aprovad/.test(g.result || '') && /Rejeitad/.test(f.result || ''); })
    .map(i => ({ ini: i.id, title: (leg === 'XVII' && RES[i.id]?.plainTitle) || i.title, authors: i.authors }));
  out.legs[leg] = { pairs: pairs.length, switches: sw.length, byGroup: by, killedAtTheEnd: killed, list: sw };
}
// amendments in committee, XVII: who amends whose bills
const INF = data('influencia.json'), act = data('activity.json').initiatives;
const unitOf = g => (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const authorsOf = id => { const i = act[id]; if (!i) return []; return [...new Set((i.authors?.groups?.length ? i.authors.groups : (i.authors?.other === 'Governo' ? ['GOV'] : [])).map(unitOf))]; };
const M = {}, subst = [];
for (const [id, o] of Object.entries(INF.outcome)) {
  const au = authorsOf(id).join('+') || '?';
  for (const c of o.changes || []) {
    if (c.kind === 'alteracao') for (const p of c.parties || []) { const u = unitOf(p); (M[u] ??= {})[au] = (M[u][au] || 0) + 1; }
    if (c.kind === 'substituicao') subst.push({ ini: id, authors: au, title: RES[id]?.plainTitle || act[id]?.title, what: c.title, law: o.diploma ? `${o.diploma.type} ${o.diploma.number}` : null });
  }
}
out.amendments = M; out.substitutions = subst;
write('comissao.json', out);
for (const leg in out.legs) { const L = out.legs[leg]; console.log(leg, 'pairs', L.pairs, 'switches', L.switches, '· killed at the end', L.killedAtTheEnd.length);
  console.log('  ', Object.entries(L.byGroup).sort((a, b) => (b[1].warmer + b[1].colder) - (a[1].warmer + a[1].colder)).map(([g, b]) => `${g} +${b.warmer}/-${b.colder} (gov ${b.onGov}, own ${b.own})`).join(' · ')); }
console.log('amendments by unit → on whose bills:', JSON.stringify(M));
console.log('substitution texts', subst.length);
console.log(out.legs.XVII.list.filter(s => s.group === 'PS' || s.group === 'CH').slice(0, 14).map(s => `${s.group} ${s.from}→${s.to} «${s.title.slice(0, 70)}» (${s.authors.join('+')})`).join('\n'));
