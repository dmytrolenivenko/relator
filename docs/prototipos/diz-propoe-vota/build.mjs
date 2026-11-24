// Data for «Às claras» (docs/prototipos/diz-propoe-vota/bc.html): every party's words, proposals and votes, linked by the
// eight Vota tu life cards (web/src/app/features/vota-tu/vida.ts), the site's own reviewed tags. No new tagging:
//   DIZ    = programme sentences in the card's topics (defendem.json `a`), word for word;
//   PROPÕE = laws AND recomendações (projetos de resolução) whose official title carries the card's tag (isAbout), so a resolution
//            Parliament never sent to a committee is tagged by the same rule as a law;
//   VOTA   = the recorded positions on all of them (votes.json). PSD + CDS-PP = AD, and the Government's bills count for AD.
// Plain bill titles from resumos.json (never on quotes). node docs/prototipos/diz-propoe-vota/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { importTs } from '../../../tools/test/lib/ts.mjs';

const VIDA = await importTs('src/app/features/vota-tu/vida.ts');
const root = new URL('../../../', import.meta.url);
const J = p => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const def = J('web/public/programas/defendem.json');
const votes = J('web/public/data/votes.json').votes;
const items = J('web/public/data/resumos.json').items;

// The eight candidacies with a programme AND seats.
// Other ways a programme names itself.
const SELF = { AD: ['Aliança Democrática', 'PSD', 'CDS'], PS: ['Partido Socialista', 'socialistas?'], CH: ['CHEGA'], IL: ['Iniciativa Liberal', 'liberais'], L: ['LIVRE'], PCP: ['CDU', 'comunistas?'], BE: ['Bloco'], PAN: ['Pessoas-Animais-Natureza'] };
const UNITS = ['AD', 'PS', 'CH', 'IL', 'L', 'PCP', 'BE', 'PAN'];
const COLORS = { AD: '#E57001', PS: '#C03D96', CH: '#1F2A6B', IL: '#169BCD', L: '#7C9C00', PCP: '#C4121A', BE: '#8E1537', PAN: '#405112' };
const unitOf = n => {
  const m = n.match(/\(([^)]+)\)\s*$/), g = m ? m[1] : n;
  if (g === 'Governo' || g === 'PSD' || g === 'CDS-PP') return 'AD';
  return UNITS.includes(g) ? g : null;
};
// A proposal none of the eight wrote: say who did, short (JPP, a regional parliament, citizens).
const otherAuthor = n => (n.match(/\(([^)]+)\)\s*$/)?.[1] ?? n).replace(/^Assembleia Legislativa da Região Autónoma d(a|os) /, 'Parlamento d$1 ');

/** lei = a law that passed · aprovada = a recomendação that passed · rejeitada · curso (not decided yet). */
const outcome = v => {
  const fin = v.finalResult?.value, r = v.result?.value;
  if (v.kind === 'recomendacao') return r === 'Aprovado' ? 'aprovada' : r === 'Rejeitado' ? 'rejeitada' : 'curso';
  if (fin === 'Aprovado') return 'lei';
  if (fin === 'Rejeitado' || r === 'Rejeitado') return 'rejeitada';
  return 'curso';
};
const posOf = v => {
  const p = v.vote?.positions ?? {}, out = {};
  for (const u of UNITS) { const k = u === 'AD' ? (p.PSD ?? p['CDS-PP']) : p[u]; if (k) out[u] = k; }
  return out;
};

const acts = votes.filter(v => !v.duplicateOf && (v.kind === 'lei' || v.kind === 'recomendacao'));
const seen = new Set();
const themes = VIDA.VIDA.map(card => {
  const list = [], dup = new Set();
  for (const v of acts) {
    if (!VIDA.isAbout(card, v.title.value)) continue;
    const key = v.kind + '|' + v.number + '|' + v.title.value;
    if (dup.has(key)) continue; dup.add(key);
    const by = [...new Set(v.authors.names.map(unitOf).filter(Boolean))], gov = v.authors.names.includes('Governo');
    list.push({
      id: v.id, n: v.number, k: v.kind === 'lei' ? 'lei' : 'rec', t: items[v.iniId]?.plainTitle?.trim() || v.title.value, gov, by,
      ...(by.length || gov ? {} : { ax: otherAuthor(v.authors.names[0] ?? '') }),
      r: outcome(v), d: v.dates?.finalGlobal ?? v.dates?.generalidade ?? v.dates?.entrada ?? '', pos: posOf(v)
    });
    seen.add(v.id);
  }
  list.sort((a, b) => b.d.localeCompare(a.d));
  // Quotes: the card's programme topics. Standalone ones first (b: 1, the «Às cegas» rule: a whole sentence that does not name its
  // party), then a readable length, then page order. Text untouched.
  const quotes = {};
  for (const u of UNITS) {
    const es = def.entries.filter(e => e.p === u && (e.a ?? []).some(a => card.topics.includes(a)));
    const len = q => (q.length >= 50 && q.length <= 220 ? 0 : 1);
    // A topic's stems are written for long programmes and can be loose («residência» is also a victim's home): a sentence that also
    // passes the card's own reviewed rule (the one that tags laws) is dealt first, so the round stays on the card's subject.
    const on = e => (VIDA.isAbout(card, e.q) ? 1 : 0);
    es.sort((a, b) => on(b) - on(a) || (b.b ?? 0) - (a.b ?? 0) || len(a.q) - len(b.q) || a.g - b.g);
    // `b`: may be dealt face-down. The «Às cegas» flag, or at least a sentence that does not name its own party (case-sensitive: «livre» is a word).
    const p = def.parties.find(x => x.code === u), names = [p.name, p.short, u, ...(SELF[u] ?? [])];
    // Names are fixed words, plus the two plural forms in SELF (a regex on purpose): matched as whole words.
    const nameless = q => !names.some(n => new RegExp('(^|[^\\p{L}])(' + n + ')($|[^\\p{L}])', 'u').test(q));
    quotes[u] = { n: es.length, list: es.slice(0, 8).map(e => ({ q: e.q, g: e.g, b: e.b || nameless(e.q) ? 1 : 0, on: on(e) })) };
  }
  return { key: card.id, label: card.label, icon: card.icon, bills: list, quotes };
});

const parties = UNITS.map(u => { const p = def.parties.find(x => x.code === u); return { code: u, name: p.name, short: p.short, url: p.url, color: COLORS[u] }; });
writeFileSync(new URL('data.js', import.meta.url), 'window.DATA = ' + JSON.stringify({ built: new Date().toISOString().slice(0, 10), parties, themes }) + ';\n');
const all = acts.length, linked = seen.size;
console.log(`linked ${linked} of ${all} laws + recomendações (${Math.round(100 * linked / all)}%) to at least one card`);
for (const t of themes) {
  const L = t.bills.filter(b => b.k === 'lei').length, R = t.bills.length - L;
  console.log(`${t.key}: ${L} leis + ${R} recomendações · ` + UNITS.map(u => `${u} ${t.quotes[u].n}q/${t.bills.filter(b => b.by.includes(u) && b.k === 'lei').length}l/${t.bills.filter(b => b.by.includes(u) && b.k === 'rec').length}r`).join(' '));
}
