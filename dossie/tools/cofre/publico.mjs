/*
 * Cofre · público (plano-cofre-tres-partes.md step 3): the party dossier in 8 lines, one number per party each, same order and same
 * template for every party. Reads the analyses already built in .work/cofre/ (and their AI checks in ai-out/) and writes one small
 * file, web/public/data/cofre.json, for the party page. No new counting here: every number is the cofre's own, only picked and
 * rounded. Run after tools/cofre/build.mjs:  node tools/cofre/publico.mjs
 *
 * Units are the XVII candidacies (AD = PSD + CDS-PP). Each line: the question, what the number means, the rule in full (for the
 * source chip), whether an AI reading is part of it, and per party { v, text, n }: v places the party on the line's strip (lo → hi),
 * text is the one sentence shown, n the cases behind it. A party with too few cases has no value (shown as «poucos casos»).
 */
import fs from 'node:fs';
import path from 'node:path';
import { DATA, WORK, UNIT, UNITS, data, readJson } from './lib.mjs';
import { assertCofre } from './publico-gate.mjs';

// VP_OUT_DIR: where the data run writes (tools/run.mjs); by hand, the site's data folder.
const OUT = process.env.VP_OUT_DIR ? path.resolve(process.env.VP_OUT_DIR) : DATA;
/** The newest day any AI-read item carries (ai-in/*.json): «read by AI up to» on the lines that use it. */
const aiAsOf = fs.readdirSync(path.join(WORK, 'ai-in')).reduce((max, f) => {
  for (const m of fs.readFileSync(path.join(WORK, 'ai-in', f), 'utf8').matchAll(/"(?:date|d|data)":\s*"(\d{4}-\d{2}-\d{2})/g)) if (m[1] > max) max = m[1];
  return max;
}, '');
const ptDay = iso => iso ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : 'data desconhecida';

const W = f => readJson(path.join(WORK, f));
const aiIn = f => readJson(path.join(WORK, 'ai-in', f));
const aiOut = f => { const p = path.join(WORK, 'ai-out', f); return fs.existsSync(p) ? readJson(p) : null; };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);
const MIN = 5; // fewer cases than this: no number for that party
const eurM = v => v >= 1e9 ? `${(v / 1e9).toLocaleString('pt-PT', { maximumFractionDigits: 1 })} mil milhões €` : `${(v / 1e6).toLocaleString('pt-PT', { maximumFractionDigits: v >= 1e8 ? 0 : 1 })} milhões €`;
/** Topics big enough to name as a party's strongest (smaller ones are shown, never picked). */
const BIG_AXIS = 100;
const per = fn => Object.fromEntries(UNITS.map(u => [u, fn(u)]));

/* 1 · Para que lado puxa? — the 9 dividing lines (rumo.json): each party's mean vote on laws judged to pull to one side (−1 = side a, +1 = side b). */
const RUMO = W('rumo.json');
const axes = RUMO.lines.map(l => ({ id: l.id, label: l.label, a: l.a, b: l.b, n: l.n,
  by: per(u => { const v = l.parties[u]?.vote; return v && v.n >= MIN ? +v.mean.toFixed(2) : null; }) }));
const lado = per(u => {
  const best = axes.filter(x => x.by[u] !== null && x.n >= BIG_AXIS).sort((x, y) => Math.abs(y.by[u]) - Math.abs(x.by[u]))[0];
  if (!best) return { v: null, text: 'Poucos casos', n: 0 };
  const m = best.by[u];
  return { v: m, axis: best.id, text: Math.abs(m) < 0.15 ? 'Sem lado claro em nenhum tema' : `${best.label}: ${m < 0 ? best.a : best.b}`, n: best.n };
});

/* 2 · Cumpre o que promete? — votes matched to its 2025 programme (AI check): share coherent; and promises that became law. */
const promete = per(u => {
  const o = aiOut(`promessas-${u}.json`); if (!o) return { v: null, text: 'Sem programa analisado', n: 0 };
  const rel = o.filter(r => r.verdict !== 'sem_relacao'), ok = rel.filter(r => r.verdict === 'coerente').length;
  const e = aiOut(`entregue-${u}.json`), best = {};
  if (e) for (const r of e) if (r.verdict === 'cumpre') best[r.promise] = 1;
  const law = Object.keys(best).length;
  if (rel.length < MIN) return { v: null, text: 'Poucos casos', n: rel.length };
  return { v: pct(ok, rel.length), text: `${pct(ok, rel.length)}% de acordo com o programa (${ok} de ${rel.length} votos)${e ? ` · ${law} ${law === 1 ? 'promessa virou' : 'promessas viraram'} lei` : ''}`, n: rel.length };
});

/* 3 · Quanto manda? — votes that passed only with its votes (pivo.json, arithmetic = official result); times the Government needed it. */
const P = W('pivo.json');
const manda = per(u => {
  const x = P.units[u]; if (!x) return { v: null, text: 'Sem dados', n: 0 };
  const only = x.passedOnlyWith.length, gov = P.govNeeded.by[u] ?? 0;
  return { v: only, text: `${only} ${only === 1 ? 'votação só passou' : 'votações só passaram'} com o seu voto${u === 'AD' || !gov ? '' : ` · o Governo precisou dele ${gov} ${gov === 1 ? 'vez' : 'vezes'}`}`, n: P.used };
});

/* 4 · Muda com a cadeira? — U-turns on the same idea across legislatures (tempo.json, each pair checked by AI as «igual»). */
const VI = aiIn('viragens.json'), VO = aiOut('viragens.json') ?? [];
const turns = VI.map((x, i) => ({ ...x, j: VO.find(o => o.i === i) })).filter(x => x.j?.same === 'igual')
  .filter(x => !(x.now.authors.includes(x.group) && x.to !== 'F'));
const cadeira = per(u => {
  const mine = turns.filter(t => UNIT[t.group] === u), role = mine.filter(t => t.roleChanged).length;
  return { v: mine.length, text: mine.length ? `${mine.length} ${mine.length === 1 ? 'vez mudou' : 'vezes mudou'} o voto na mesma ideia${role ? ` · ${role} ao mudar entre Governo e oposição` : ''}` : 'Nenhuma mudança de voto encontrada', n: VI.filter(t => UNIT[t.group] === u).length };
});

/* 5 · As propostas passam? — its own initiatives (gaveta.json): approved of those voted; share that only recommend. */
const G = W('gaveta.json');
const propostas = per(u => {
  const g = G.units[u]; if (!g || g.voted < MIN) return { v: null, text: 'Poucos casos', n: g?.voted ?? 0 };
  return { v: Math.round(g.approvedOfVoted), text: `${g.approved} de ${g.voted} propostas votadas aprovadas · ${Math.round(g.recShare)}% só recomendam ao Governo`, n: g.voted };
});

/* 6 · Vota a ideia ou o autor? — pairs of the same idea from different authors (AI check «igual»): how often it voted differently. */
const AO = new Map((aiOut('autor.json') ?? []).map(o => [o.k, o]));
const pairs = aiIn('autor.json').filter(p => AO.get(p.k)?.same === 'igual');
const autor = per(u => {
  const both = pairs.filter(p => p.a.pos?.[u] && p.b.pos?.[u]), diff = both.filter(p => p.a.pos[u] !== p.b.pos[u]).length;
  if (both.length < MIN) return { v: null, text: 'Poucos casos', n: both.length };
  return { v: pct(diff, both.length), text: `Votou diferente em ${diff} de ${both.length} ideias iguais de autores diferentes`, n: both.length };
});

/* 7 · Para onde quer o dinheiro? — its budget amendments with a stated amount (oe.json, AI reading of each amendment's own figure). */
const OE = W('oe.json');
const dinheiro = per(u => {
  const a = OE.by[u]?.all ?? {}, d = a.despesa ?? { n: 0, eur: 0, okEur: 0 }, t = a.menos_receita ?? { n: 0, eur: 0, okEur: 0 };
  const n = d.n + t.n, eur = d.eur + t.eur, ok = d.okEur + t.okEur;
  if (!n || !eur) return { v: null, text: 'Sem pedidos com valor escrito', n };
  const parts = [d.eur ? `${eurM(d.eur)} em despesa` : null, t.eur ? `${eurM(t.eur)} em impostos a menos` : null].filter(Boolean).join(' e ');
  return { v: Math.round(eur / 1e6), text: `Pediu ${parts} · ${ok ? `aprovado: ${eurM(ok)}` : 'nada aprovado'}`, n };
});

/* 8 · Quem lhe escreve? — opinions sent on bills (lobby.json, AI reading of each opinion's stance): share of its votes as companies vs unions asked. */
const LB = W('lobby.json');
const escreve = per(u => {
  const e = LB.agree.empresa?.[u], s = LB.agree.sindicato?.[u];
  if (!e || !s || e.n < MIN || s.n < MIN) return { v: null, text: 'Poucos casos', n: (e?.n ?? 0) + (s?.n ?? 0) };
  return { v: Math.round(e.share - s.share), text: `Votou como pediram as empresas ${Math.round(e.share)}% das vezes e os sindicatos ${Math.round(s.share)}% (${e.n} e ${s.n} casos)`, n: e.n + s.n };
});

const LINES = [
  { id: 'lado', q: 'Para que lado puxa?', note: 'Cada tema tem dois lados; nenhum é o certo.', lo: null, hi: null, ai: true, by: lado,
    rule: `Leis da XVII legislatura que uma leitura por IA, revista por amostragem, classificou como puxando para um dos lados de 9 temas (imigração, impostos, habitação, trabalho, segurança, saúde, escola, clima, costumes). Voto médio do partido: a favor do lado A = −1, do lado B = +1. Mostra-se o tema onde o partido puxa mais, entre os temas com ${BIG_AXIS} ou mais leis; ao abrir, os 9 temas.` },
  { id: 'promete', q: 'Vota como prometeu?', note: 'Quem governa negocia e cede mais vezes do que quem está na oposição.', lo: 'contradiz o programa', hi: 'de acordo com o programa', ai: true, by: promete,
    rule: 'Votos da XVII legislatura ligados a promessas do programa eleitoral de 2025 de cada candidatura; uma leitura por IA diz se o voto é coerente, meio coerente ou contraditório (sem relação = fora). Percentagem de votos coerentes. Promessas que viraram lei: leis aprovadas que cumprem a promessa.' },
  { id: 'manda', q: 'Decide votações?', note: 'Partidos com mais deputados decidem mais votações.', lo: 'nunca decide', hi: 'decide muitas votações', scale: 'log', ai: false, by: manda,
    rule: `Votações da XVII legislatura em que o resultado oficial só se verifica com os votos deste partido (com os seus deputados a votar de outra forma, o resultado mudava; aritmética igual ao resultado oficial em ${P.agree} de ${P.checked} votações). «O Governo precisou dele»: aprovadas contra a abstenção ou o voto contra de outros, em que os votos do PSD e CDS-PP não chegavam.` },
  { id: 'cadeira', q: 'Muda de voto?', note: 'Só pode mudar entre Governo e oposição quem já esteve nos dois lugares.', lo: 'mantém o voto', hi: 'muda muitas vezes', ai: true, by: cadeira,
    rule: 'Pares de iniciativas da XV, XVI e XVII legislaturas com o mesmo conteúdo (a IA confirmou «igual»), em que o partido votou ao contrário (a favor ↔ contra). Não conta o voto contra o próprio projeto quando se vota um texto de substituição.' },
  { id: 'propostas', q: 'As suas propostas passam?', note: 'Os partidos do Governo aprovam quase tudo o que propõem.', lo: 'poucas aprovadas', hi: 'muitas aprovadas', ai: false, by: propostas,
    rule: 'Iniciativas da XVII legislatura de que o partido é autor: percentagem das que foram a votos e foram aprovadas. «Só recomendam»: projetos de resolução, que recomendam ao Governo e não mudam a lei.' },
  { id: 'autor', q: 'Vota a ideia ou quem a propõe?', note: 'Ideias iguais podem diferir em pormenores que mudam o voto.', lo: 'vota a ideia', hi: 'vota o autor', ai: true, by: autor,
    rule: 'Pares de iniciativas da XVII legislatura com a mesma ideia e autores diferentes (a IA confirmou «igual»): percentagem dos pares em que o partido votou de forma diferente.' },
  { id: 'dinheiro', q: 'Quanto pede no Orçamento?', note: 'Quem está na oposição pede mais alterações ao Orçamento do Governo.', lo: 'pede pouco', hi: 'pede muito', scale: 'log', ai: true, by: dinheiro,
    rule: 'Propostas de alteração aos Orçamentos do Estado de 2026 e 2027 com um valor escrito na própria proposta (lido por IA): soma do aumento de despesa e da descida de impostos pedidos, e do que foi aprovado. Alterações sem valor escrito não contam.' },
  { id: 'escreve', q: 'Vota como pedem empresas ou sindicatos?', note: 'Só conta quando empresas ou sindicatos escreveram ao Parlamento sobre a lei.', lo: 'mais com os sindicatos', hi: 'mais com as empresas', ai: true, by: escreve,
    rule: 'Pareceres e contributos enviados ao Parlamento sobre iniciativas da XVII legislatura; uma leitura por IA diz se o remetente pede aprovação ou rejeição. Percentagem dos votos do partido iguais ao que pediram empresas e sindicatos.' }
];

const activity = data('activity.json');
const out = {
  generatedAt: new Date().toISOString(),
  units: UNITS, unitOf: UNIT,
  sources: activity.sources.filter(s => s.id.startsWith('ar-iniciativas')),
  axes,
  lines: LINES.map(l => ({ ...l, src: { source: activity.sources.find(s => s.id.startsWith('ar-iniciativas')).id, field: 'Cofre do Relator.pt (análises em dossie/)', rule: l.rule + (l.ai ? ` Inclui uma leitura por IA, feita até ${ptDay(aiAsOf)}; os casos mais recentes entram quando forem lidos.` : '') } })),
  aiAsOf
};
assertCofre(out);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'cofre.json'), JSON.stringify(out));
console.log(`cofre.json: ${LINES.length} linhas, ${UNITS.length} candidaturas, IA até ${aiAsOf}, ${(fs.statSync(path.join(OUT, 'cofre.json')).size / 1024).toFixed(1)} KB`);
for (const l of LINES) console.log(l.q.padEnd(28), UNITS.map(u => `${u}=${l.by[u].v ?? '–'}`).join(' '));
