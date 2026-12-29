/*
 * Party metrics, overall and per «A tua vida» theme, from .work/base.json (written by dossie.mjs: the same units, exclusions
 * and tags). Counts with a written rule each; no AI. A rank orders a number from high to low: it says who has MORE of something,
 * never who is better (produto.md rules 7-9). Run: node tools/metricas.mjs  → docs/metricas.json + metricas.md
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../relator'); const HOME = path.resolve(import.meta.dirname, '..');
const B = JSON.parse(fs.readFileSync(path.join(HOME, '.work/base.json'), 'utf8'));
const DOCS = path.join(HOME, 'docs');
const U = B.units, S = B.seats, CARDS = B.cards;
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : null;

export const METRICS = [
  { id: 'sim', label: 'Vota a favor', unit: '%', rule: 'Votações em que o partido votou a favor ÷ votações em que tem posição registada.' },
  { id: 'abst', label: 'Abstém-se', unit: '%', rule: 'Votações em que o partido se absteve ÷ votações com posição registada.' },
  { id: 'vencedor', label: 'Fica do lado que ganha', unit: '%', rule: 'Votou a favor e foi aprovado, ou contra e foi rejeitado ÷ votações em que votou a favor ou contra (abstenções fora).' },
  { id: 'decisivo', label: 'Voto decisivo', unit: '%', rule: 'Votações em que, com os lugares de cada partido (abstenção = 0), o voto deste partido ao contrário mudaria o resultado ÷ votações em que a conta pelos lugares bate com o resultado oficial.' },
  { id: 'governo', label: 'Apoia propostas do Governo', unit: '%', rule: 'Votos a favor ÷ votações de propostas do Governo.' },
  { id: 'sozinho', label: 'Sozinho num lado', unit: '%', rule: 'Votações divididas em que nenhum outro partido tomou a mesma posição ÷ votações divididas.' },
  { id: 'ponte', label: 'Vota como os outros (média)', unit: '%', rule: 'Média, sobre os outros 8 partidos, da % de votações divididas com a mesma posição.' },
  { id: 'acolhimento', label: 'Apoio dos outros às suas propostas', unit: '%', rule: 'Nas votações de iniciativas suas, média da parte dos outros partidos que votou a favor.' },
  { id: 'sucesso', label: 'Iniciativas próprias aprovadas', unit: '%', rule: '(Publicadas + aprovadas na generalidade) ÷ (essas + rejeitadas). Em curso, retiradas e não admitidas ficam fora.' },
  { id: 'orcamento', label: 'Propostas ao Orçamento aprovadas', unit: '%', rule: 'Propostas de alteração aprovadas (no todo ou em parte) ÷ propostas apresentadas, Orçamentos 2026 e 2027.' },
  { id: 'iniciativas_dep', label: 'Iniciativas por deputado', unit: '', overallOnly: true, rule: 'Iniciativas próprias (sozinho ou com outros) ÷ deputados do partido.' },
  { id: 'orcamento_dep', label: 'Propostas ao Orçamento por deputado', unit: '', overallOnly: true, rule: 'Propostas de alteração ao Orçamento ÷ deputados do partido.' },
  { id: 'dissidencia', label: 'Votações com deputados a votar diferente', unit: '', overallOnly: true, rule: 'Votações em que pelo menos um deputado do partido votou diferente do grupo (campo oficial da votação).' },
];

function metricsOf(votes, inis, bud, u) {
  const mine = votes.filter(v => v.pos[u]);
  const n = { F: 0, A: 0, C: 0 }; for (const v of mine) n[v.pos[u]]++;
  const fc = mine.filter(v => v.pos[u] !== 'A');
  const won = fc.filter(v => (v.pos[u] === 'F' && v.r === 'Aprovado') || (v.pos[u] === 'C' && v.r === 'Rejeitado')).length;
  // decisive: seat arithmetic, only where it reproduces the official result
  let ok = 0, piv = 0;
  for (const v of votes) {
    let f = 0, c = 0; for (const w of U) { if (v.pos[w] === 'F') f += S[w]; else if (v.pos[w] === 'C') c += S[w]; }
    const pass = f > c; if (pass !== (v.r === 'Aprovado') || !v.pos[u]) continue; ok++;
    const s = S[u], p = v.pos[u];
    // F on a pass: would it fail if these seats went to C? C on a fail: would it pass if they went to F? Abstention: either way.
    // (F on a fail or C on a pass: the other way only helps the result that happened, never decisive.)
    const flips = p === 'F' ? pass && !((f - s) > (c + s)) : p === 'C' ? !pass && (f + s) > (c - s) : (pass ? !(f > c + s) : (f + s) > c);
    if (flips) piv++;
  }
  const gov = votes.filter(v => v.by.includes('GOV') && v.pos[u]);
  const split = votes.filter(v => v.split && v.pos[u]);
  const alone = split.filter(v => U.every(w => w === u || v.pos[w] !== v.pos[u])).length;
  const agr = U.filter(w => w !== u).map(w => { const l = split.filter(v => v.pos[w]); return l.length ? 100 * l.filter(v => v.pos[w] === v.pos[u]).length / l.length : null; }).filter(x => x != null);
  const own = votes.filter(v => v.by.includes(u));
  const welcome = own.map(v => { const o = U.filter(w => w !== u && v.pos[w]); return o.length ? o.filter(w => v.pos[w] === 'F').length / o.length : null; }).filter(x => x != null);
  const myIni = inis.filter(i => i.units.includes(u));
  const yes = myIni.filter(i => i.outcome === 'publicada' || i.outcome === 'generalidade: Aprovado').length;
  const no = myIni.filter(i => i.outcome === 'rejeitada' || i.outcome === 'generalidade: Rejeitado').length;
  const myBud = bud.filter(b => b.units.includes(u));
  return {
    n: mine.length, sim: pct(n.F, mine.length), abst: pct(n.A, mine.length), vencedor: pct(won, fc.length), decisivo: pct(piv, ok), decisivoN: piv,
    governo: pct(gov.filter(v => v.pos[u] === 'F').length, gov.length), governoN: gov.length, sozinho: pct(alone, split.length), sozinhoN: alone,
    ponte: agr.length ? Math.round(10 * agr.reduce((a, b) => a + b, 0) / agr.length) / 10 : null,
    acolhimento: welcome.length ? Math.round(1000 * welcome.reduce((a, b) => a + b, 0) / welcome.length) / 10 : null, acolhimentoN: welcome.length,
    sucesso: pct(yes, yes + no), iniciativas: myIni.length, orcamento: pct(myBud.filter(b => b.approved).length, myBud.length), orcamentoN: myBud.length,
  };
}

// two-axis map of the parties from their votes (PCA on the split votes, F=1 A=0 C=-1); axis 1 turned so that the government sits left
function map(votes) {
  const rows = votes.filter(v => v.split && U.every(u => v.pos[u]));
  if (rows.length < 5) return null;
  const val = { F: 1, A: 0, C: -1 };
  const X = U.map(u => rows.map(v => val[v.pos[u]]));
  const mu = rows.map((_, j) => X.reduce((s, x) => s + x[j], 0) / U.length);
  const Xc = X.map(x => x.map((y, j) => y - mu[j]));
  let C = Xc.map(a => Xc.map(b => a.reduce((s, y, j) => s + y * b[j], 0)));
  const tr = C.reduce((s, r, i) => s + r[i], 0); const axes = [];
  for (let k = 0; k < 2; k++) {
    let b = U.map((_, i) => Math.cos(i + k + 1)); // fixed start: the same map on every run
    for (let it = 0; it < 1000; it++) { const nb = C.map(r => r.reduce((s, y, j) => s + y * b[j], 0)); const nn = Math.hypot(...nb) || 1; b = nb.map(x => x / nn); }
    const l = C.map(r => r.reduce((s, y, j) => s + y * b[j], 0)).reduce((s, y, i) => s + y * b[i], 0);
    axes.push({ v: b, share: Math.round(100 * l / tr) }); C = C.map((r, i) => r.map((y, j) => y - l * b[i] * b[j]));
  }
  const gi = U.indexOf(B.government[0]); if (axes[0].v[gi] > 0) axes[0].v = axes[0].v.map(x => -x);
  const ci = U.indexOf('CH'); if (axes[1].v[ci] > 0) axes[1].v = axes[1].v.map(x => -x); // fixed orientation, no meaning
  const sc = Math.sqrt(axes[0].v.reduce((s, x) => s + x * x, 0)) || 1;
  return { n: rows.length, share: axes.map(a => a.share), pts: Object.fromEntries(U.map((u, i) => [u, [Math.round(1000 * axes[0].v[i]) / 1000, Math.round(1000 * axes[1].v[i]) / 1000]])) };
}

const agreementMatrix = votes => Object.fromEntries(U.map(u => [u, Object.fromEntries(U.map(w => {
  const l = votes.filter(v => v.split && v.pos[u] && v.pos[w]); return [w, l.length ? Math.round(100 * l.filter(v => v.pos[u] === v.pos[w]).length / l.length) : null];
}))]));

const scopes = [{ id: 'tudo', icon: '🏛️', label: 'Tudo' }, ...CARDS];
const out = { generatedAt: B.generatedAt, units: U, seats: S, government: B.government, metrics: METRICS, scopes, excluded: B.excluded, byScope: {} };
for (const sc of scopes) {
  const vt = sc.id === 'tudo' ? B.votes : B.votes.filter(v => v.tags.includes(sc.id));
  const it = sc.id === 'tudo' ? B.initiatives : B.initiatives.filter(i => i.tags.includes(sc.id));
  const bd = sc.id === 'tudo' ? B.budget : B.budget.filter(b => b.tags.includes(sc.id));
  const P = Object.fromEntries(U.map(u => [u, metricsOf(vt, it, bd, u)]));
  if (sc.id === 'tudo') for (const u of U) {
    P[u].iniciativas_dep = Math.round(10 * P[u].iniciativas / S[u]) / 10;
    P[u].orcamento_dep = Math.round(10 * P[u].orcamentoN / S[u]) / 10;
    P[u].dissidencia = B.dissent[u];
  }
  out.byScope[sc.id] = { nVotes: vt.length, nSplit: vt.filter(v => v.split).length, parties: P, map: map(vt), matrix: agreementMatrix(vt) };
}

// focus: where each party puts its words (programme), its bills and its budget amendments, as a share of its own total
out.focus = Object.fromEntries(U.map(u => {
  const pr = B.programme.filter(e => e.p === B.progOf[u]), ini = B.initiatives.filter(i => i.units.includes(u)), bd = B.budget.filter(b => b.units.includes(u));
  return [u, Object.fromEntries(CARDS.map(c => [c.id, {
    programa: pr.length ? pct(pr.filter(e => c.id === 'outros' ? !e.cards.length : e.cards.includes(c.id)).length, pr.length) : null,
    iniciativas: pct(ini.filter(i => i.tags.includes(c.id)).length, ini.length),
    orcamento: pct(bd.filter(b => b.tags.includes(c.id)).length, bd.length),
  }]))];
}));

// ranks (high → low, ties share a rank) and patterns found by rule
const rankOf = (scope, m) => {
  const vals = U.map(u => [u, out.byScope[scope].parties[u][m]]).filter(e => e[1] != null).sort((a, b) => b[1] - a[1]);
  return Object.fromEntries(vals.map(([u, v]) => [u, 1 + vals.filter(e => e[1] > v).length]));
};
out.ranks = Object.fromEntries(scopes.map(sc => [sc.id, Object.fromEntries(METRICS.filter(m => sc.id === 'tudo' || !m.overallOnly).map(m => [m.id, rankOf(sc.id, m.id)]))]));
// a pattern: on one theme a party is ≥ 25 points away from its own overall value (min. 8 votes), or its closest ally changes
out.patterns = Object.fromEntries(U.map(u => {
  const all = out.byScope.tudo, l = [];
  const ally = sc => Object.entries(out.byScope[sc].matrix[u]).filter(([w, v]) => w !== u && v != null).sort((a, b) => b[1] - a[1])[0];
  for (const c of CARDS) {
    const p = out.byScope[c.id].parties[u]; if (p.n < 8) continue;
    for (const m of ['sim', 'governo', 'vencedor', 'sozinho', 'decisivo']) {
      const a = all.parties[u][m], b = p[m]; if (a == null || b == null) continue;
      if (m === 'governo' && p.governoN < 4) continue;
      if (Math.abs(b - a) >= 25) l.push({ card: c.id, metric: m, overall: a, here: b, diff: Math.round(b - a) });
    }
    const a0 = ally('tudo'), a1 = ally(c.id);
    if (a0 && a1 && a0[0] !== a1[0]) l.push({ card: c.id, metric: 'aliado', overall: `${a0[0]} ${a0[1]}%`, here: `${a1[0]} ${a1[1]}%` });
  }
  return [u, l.sort((a, b) => Math.abs(b.diff ?? 0) - Math.abs(a.diff ?? 0))];
}));

fs.mkdirSync(DOCS, { recursive: true });
fs.writeFileSync(path.join(DOCS, 'metricas.json'), JSON.stringify(out));

// ---------- the readable page ----------
const fmt = (v, m) => v == null ? '–' : `${v}${m.unit}`;
const L = ['# Métricas dos partidos', '', `_Gerado ${B.generatedAt.slice(0, 10)} por \`tools/metricas.mjs\` · factos, sem IA · AD = PSD + CDS-PP (Governo) · ${B.votes.length} votações (${B.excluded.length} excluídas: o autor votou contra a própria iniciativa)_`, '',
  '> Um lugar no ranking diz quem tem **mais** de alguma coisa, não quem é melhor. Votar mais a favor, abster-se mais ou apoiar mais o Governo não é bom nem mau.', '',
  '## Como se conta cada métrica', '', ...METRICS.map(m => `- **${m.label}**: ${m.rule}`), '',
  '## Tudo', '', `| | lugares | ${METRICS.map(m => m.label).join(' | ')} |`, `|---|---:|${METRICS.map(() => '---:').join('|')}|`,
  ...U.map(u => `| **${u}** | ${S[u]} | ${METRICS.map(m => `${fmt(out.byScope.tudo.parties[u][m.id], m)} (${out.ranks.tudo[m.id][u] ?? '–'}.º)`).join(' | ')} |`), ''];
for (const c of CARDS) {
  const ms = METRICS.filter(m => !m.overallOnly), s = out.byScope[c.id];
  L.push(`## ${c.icon} ${c.label}`, '', `_${s.nVotes} votações, ${s.nSplit} com partidos divididos_`, '', `| | ${ms.map(m => m.label).join(' | ')} |`, `|---|${ms.map(() => '---:').join('|')}|`,
    ...U.map(u => `| **${u}** | ${ms.map(m => `${fmt(s.parties[u][m.id], m)} (${out.ranks[c.id][m.id][u] ?? '–'}.º)`).join(' | ')} |`), '');
}
L.push('## Onde cada partido põe as palavras, as iniciativas e o Orçamento', '', '_% do total do próprio partido em cada tema: programa · iniciativas · propostas ao Orçamento_', '',
  `| | ${CARDS.map(c => c.icon).join(' | ')} |`, `|---|${CARDS.map(() => '---').join('|')}|`,
  ...U.map(u => `| **${u}** | ${CARDS.map(c => { const f = out.focus[u][c.id]; return `${f.programa ?? '–'} · ${f.iniciativas} · ${f.orcamento}`; }).join(' | ')} |`), '');
fs.writeFileSync(path.join(DOCS, 'metricas.md'), L.join('\n'));
console.log(`docs/metricas.json + metricas.md · ${scopes.length} scopes · patterns: ${U.map(u => `${u} ${out.patterns[u].length}`).join(', ')}`);
