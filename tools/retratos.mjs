/*
 * A portrait of each party: one page that puts together the numbers (docs/metricas.json, no AI) and the reading of the
 * layer-2 dossier (docs/ia/<UNIT>.md: «Em 5 linhas», «Segredos», each theme's «Numa frase» and A/B question).
 * The text excerpts are copied as written, with their citations; nothing new is written here.
 * Run after metricas.mjs: node tools/retratos.mjs → docs/retratos/<UNIT>.md + docs/retratos.json
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../../relator'); const HOME = path.resolve(import.meta.dirname, '..');
const DOCS = path.join(HOME, 'docs');
const M = JSON.parse(fs.readFileSync(path.join(DOCS, 'metricas.json'), 'utf8'));
const U = M.units, CARDS = M.scopes.filter(s => s.id !== 'tudo');
const NAMES = { AD: 'AD (PSD + CDS-PP)', CH: 'Chega', PS: 'Partido Socialista', IL: 'Iniciativa Liberal', L: 'Livre', PCP: 'PCP', BE: 'Bloco de Esquerda', PAN: 'PAN', JPP: 'Juntos pelo Povo' };

const section = (md, re) => { const i = md.search(re); if (i < 0) return ''; const rest = md.slice(i).split('\n'); const end = rest.slice(1).findIndex(l => /^#{1,2} /.test(l)); return rest.slice(1, end < 0 ? undefined : end + 1).join('\n').trim(); };
const themeBlock = (md, label) => { const i = md.search(new RegExp(`^###.*${label}`, 'mi')); if (i < 0) return ''; const rest = md.slice(i).split('\n'); const end = rest.slice(1).findIndex(l => /^#{2,3} /.test(l)); return rest.slice(1, end < 0 ? undefined : end + 1).join('\n'); };
const line = (block, re) => (block.split('\n').find(l => re.test(l)) ?? '').replace(/^\s*-\s*\*\*[^*]+\*\*\s*/, '').trim();

const ord = n => `${n}.º`;
const out = {};
fs.mkdirSync(path.join(DOCS, 'retratos'), { recursive: true });
for (const u of U) {
  const md = fs.readFileSync(path.join(DOCS, 'ia', `${u}.md`), 'utf8');
  const all = M.byScope.tudo, p = all.parties[u], r = M.ranks.tudo;
  const row = Object.entries(all.matrix[u]).filter(([w, v]) => w !== u && v != null).sort((a, b) => b[1] - a[1]);
  const themes = CARDS.map(c => {
    const b = themeBlock(md, c.label);
    const s = M.byScope[c.id].parties[u];
    return { id: c.id, icon: c.icon, label: c.label, frase: line(b, /Numa frase/i), pergunta: line(b, /Pergunta que (o )?separa/i),
      sim: s.sim, governo: s.governo, vencedor: s.vencedor, decisivo: s.decisivo, n: s.n, ally: Object.entries(M.byScope[c.id].matrix[u]).filter(([w, v]) => w !== u && v != null).sort((a, b) => b[1] - a[1])[0] ?? null,
      focus: M.focus[u][c.id] };
  });
  // where it stands out: rank 1 or last (9) on an overall metric
  const extremes = M.metrics.filter(m => r[m.id]?.[u] === 1 || r[m.id]?.[u] === Math.max(...Object.values(r[m.id] ?? {}))).map(m => ({ m: m.id, label: m.label, v: p[m.id], unit: m.unit, rank: r[m.id][u] }));
  const P = { unit: u, name: NAMES[u] ?? u, seats: M.seats[u], government: M.government.includes(u), em5: section(md, /^## Em 5 linhas/m), segredos: section(md, /^## Segredos/m),
    metrics: Object.fromEntries(M.metrics.map(m => [m.id, { v: p[m.id], rank: r[m.id]?.[u] ?? null }])), closest: row.slice(0, 3), furthest: row.slice(-3).reverse(),
    map: all.map?.pts[u] ?? null, themes, extremes, patterns: M.patterns[u] };
  out[u] = P;

  const L = [`# Retrato · ${P.name}`, '', `_${P.seats} deputados${P.government ? ' · é o Governo' : ''} · números de \`metricas.json\` (sem IA) e leitura de \`ia/${u}.md\` (IA sobre factos, cada frase com prova) · gerado ${M.generatedAt.slice(0, 10)}_`, '',
    '## Em 5 linhas', '', P.em5, '',
    '## Os números', '', '| métrica | valor | lugar entre 9 (do mais alto ao mais baixo) |', '|---|---:|---:|',
    ...M.metrics.map(m => `| ${m.label} | ${P.metrics[m.id].v ?? '–'}${P.metrics[m.id].v != null ? m.unit : ''} | ${P.metrics[m.id].rank ? ord(P.metrics[m.id].rank) : '–'} |`), '',
    `- **Vota mais como:** ${P.closest.map(([w, v]) => `${w} ${v}%`).join(', ')} · **menos como:** ${P.furthest.map(([w, v]) => `${w} ${v}%`).join(', ')}`,
    ...(P.extremes.length ? [`- **Onde está num extremo:** ${P.extremes.map(e => `${e.label} ${e.v}${e.unit} (${ord(e.rank)})`).join(' · ')}`] : []), '',
    '## Tema a tema', '', '| tema | numa frase | a favor | apoia o Governo | decisivo | vota mais como |', '|---|---|---:|---:|---:|---|',
    ...themes.map(t => `| ${t.icon} ${t.label} | ${t.frase.replace(/\|/g, '/') || '–'} | ${t.sim ?? '–'}% | ${t.governo ?? '–'}${t.governo != null ? '%' : ''} | ${t.decisivo ?? '–'}% | ${t.ally ? `${t.ally[0]} ${t.ally[1]}%` : '–'} |`), '',
    '## Onde põe as palavras e onde põe o trabalho', '', '_% do total do próprio partido: programa eleitoral · iniciativas no Parlamento · propostas ao Orçamento_', '',
    ...themes.map(t => `- ${t.icon} ${t.label}: ${t.focus.programa ?? '–'}% · ${t.focus.iniciativas}% · ${t.focus.orcamento}%`), '',
    '## Padrões que só se veem tema a tema', '', '_Encontrados por regra: num tema, o partido afasta-se 25 pontos ou mais do seu próprio valor geral, ou muda o partido com quem mais vota._', '',
    ...(P.patterns.length ? P.patterns.map(x => x.metric === 'aliado' ? `- ${CARDS.find(c => c.id === x.card).icon} ${CARDS.find(c => c.id === x.card).label}: vota mais como ${x.here} (no geral: ${x.overall})`
      : `- ${CARDS.find(c => c.id === x.card).icon} ${CARDS.find(c => c.id === x.card).label}: ${M.metrics.find(m => m.id === x.metric).label.toLowerCase()} ${x.here}% (no geral ${x.overall}%, ${x.diff > 0 ? '+' : ''}${x.diff} pontos)`) : ['- Nenhum.']), '',
    '## O que não se vê à primeira (do dossiê)', '', P.segredos, '',
    '## A pergunta que o separa, tema a tema (do dossiê)', '', ...themes.filter(t => t.pergunta).map(t => `- ${t.icon} ${t.pergunta}`), ''];
  fs.writeFileSync(path.join(DOCS, 'retratos', `${u}.md`), L.join('\n'));
}
fs.writeFileSync(path.join(DOCS, 'retratos.json'), JSON.stringify(out));
console.log(`docs/retratos/: ${U.length} portraits · ${U.map(u => `${u}: ${out[u].themes.filter(t => t.frase).length}/9 frases, ${out[u].segredos ? 'segredos ok' : 'SEM segredos'}`).join(' · ')}`);
