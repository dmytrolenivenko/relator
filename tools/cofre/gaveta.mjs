/*
 * #7 «Na gaveta»: what each party does with its own initiatives (XVII). Binding bills vs recommendations, how many ever get a vote,
 * how many it sends to committee without a vote (a way to avoid a defeat), withdraws, leaves waiting; filing bursts; and bills it
 * already filed in XV or XVI (re-filed, and how they ended then).
 */
import { loadLegislature, UNITS, tokens, tfidf, cos, data, write, pct, days } from './lib.mjs';

const unitOf = g => g === 'Governo' ? 'GOV' : (g === 'PSD' || g === 'CDS-PP') ? 'AD' : g;
const RES = data('resumos.json').items;
const XVII = loadLegislature('XVII'), OLD = [...loadLegislature('XV'), ...loadLegislature('XVI')];
const asOf = XVII.flatMap(i => i.phases.map(p => p.d)).filter(Boolean).sort().at(-1);
const has = (i, re) => i.phases.some(p => re.test(p.f));
const genVote = i => i.votes.find(v => /generalidade|Deliberação|^Votação global|^Votação final$/.test(v.phase) && /Aprovad|Rejeitad/.test(v.result || ''));
const ended = i => has(i, /Lei \(Publicação DR\)|Resolução da AR \(Publicação DR\)|Decreto \(Publicação\)|Publicação$/) ? 'publicada' : null;

// re-filed: same party, near-identical title in XV/XVI
const all = [...XVII, ...OLD], vec = tfidf(all.map(i => tokens(i.title)));
const idx = new Map(all.map((i, k) => [i, k]));
function previous(i) {
  const me = new Set(i.authors.map(unitOf)), a = vec[idx.get(i)];
  let best = null;
  for (const o of OLD) { if (!o.authors.some(g => me.has(unitOf(g)) || me.has(g))) continue; const s = cos(a, vec[idx.get(o)]); if (s >= 0.72 && (!best || s > best.s)) best = { s, o }; }
  return best && { sim: Math.round(best.s * 100), leg: best.o.leg, id: best.o.id, title: best.o.title, fate: genVote(best.o)?.result ?? (ended(best.o) || 'sem votação') };
}

const out = { asOf, units: {} };
for (const u of [...UNITS, 'GOV']) {
  const mine = XVII.filter(i => i.authors.some(g => unitOf(g) === u) && /Projeto de (Lei|Resolução)|Proposta de Lei/.test(i.type));
  const laws = mine.filter(i => /Lei/.test(i.type)), recs = mine.filter(i => /Resolução/.test(i.type));
  const voted = mine.filter(genVote), approved = voted.filter(i => /Aprovad/.test(genVote(i).result));
  const noVote = mine.filter(i => has(i, /Baixa Comissão sem Votação/));
  const withdrawn = mine.filter(i => has(i, /Retirada/));
  const waiting = mine.filter(i => !genVote(i) && !has(i, /Retirada/));
  const perDay = {}; for (const i of mine) if (i.entry) perDay[i.entry] = (perDay[i.entry] || 0) + 1;
  const bursts = Object.entries(perDay).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const refiled = mine.map(i => ({ i, p: previous(i) })).filter(x => x.p);
  const solo = mine.filter(i => i.authors.every(g => unitOf(g) === u));
  out.units[u] = {
    n: mine.length, laws: laws.length, recs: recs.length, recShare: pct(recs.length, mine.length), solo: solo.length,
    voted: voted.length, votedShare: pct(voted.length, mine.length), approved: approved.length, approvedOfVoted: pct(approved.length, voted.length),
    lawsApproved: laws.filter(i => genVote(i) && /Aprovad/.test(genVote(i).result)).length, published: mine.filter(ended).length,
    noVote: noVote.map(i => ({ id: i.id, title: RES[i.id]?.plainTitle || i.title, entry: i.entry })),
    withdrawn: withdrawn.map(i => ({ id: i.id, title: RES[i.id]?.plainTitle || i.title, entry: i.entry })),
    waiting: waiting.length, waitingMedianDays: waiting.length ? waiting.map(i => days(i.entry, asOf)).sort((a, b) => a - b)[waiting.length >> 1] : null,
    bursts, refiled: refiled.length, refiledShare: pct(refiled.length, mine.length),
    refiledExamples: refiled.sort((a, b) => b.p.sim - a.p.sim).slice(0, 12).map(x => ({ id: x.i.id, title: x.i.title, before: x.p })),
    refiledAfterRejection: refiled.filter(x => /Rejeitad/.test(x.p.fate)).length,
  };
}
write('gaveta.json', out);
console.log('as of', asOf);
console.log('unit | n | laws/recs | rec% | voted% | approved/voted | published | no-vote req | withdrawn | waiting (median d) | biggest burst | refiled (after rejection)');
for (const [u, x] of Object.entries(out.units)) console.log([u, x.n, `${x.laws}/${x.recs}`, x.recShare, x.votedShare, `${x.approved}/${x.voted} ${x.approvedOfVoted}%`, x.published, x.noVote.length, x.withdrawn.length, `${x.waiting} (${x.waitingMedianDays})`, x.bursts[0]?.join(' '), `${x.refiled} ${x.refiledShare}% (${x.refiledAfterRejection})`].join(' | '));
