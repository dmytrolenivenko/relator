/*
 * Cofre: one page per party (docs/cofre/partidos/<U>.md) built from the analyses and the hand-written findings. No new claims here:
 * every number comes from .work/cofre/*.json, every sentence from achados.json or from an AI check that verifica.mjs passed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { WORK, DOCS, readJson, UNITS } from './lib.mjs';

const W = f => readJson(path.join(WORK, f));
const P = W('pivo.json'), T = W('tempo.json'), X = W('extras.json'), Dd = W('dissidencia.json'), G = W('gaveta.json'), S = W('sala.json'), C = W('comissao.json');
const ACH = readJson(path.join(DOCS, 'achados.json'));
const aiIn = f => readJson(path.join(WORK, 'ai-in', f)), aiOut = f => readJson(path.join(WORK, 'ai-out', f));
const AO = new Map(aiOut('autor.json').map(o => [o.k, o]));
const SAME = aiIn('autor.json').filter(p => AO.get(p.k)?.same === 'igual');
const VO = aiOut('viragens.json'), VI = aiIn('viragens.json');
const TURNS = VI.map((x, i) => ({ ...x, j: VO[i] })).filter(x => x.j.same === 'igual' && !(x.now.authors.includes(x.group) && x.to !== 'F'));
const YR = { XV: '2022–24', XVI: '2024–25', XVII: 'desde 2025' };
const TM = W('temas.json'), RANK = { cumpre: 3, parcial: 2, nao: 1, sem_relacao: 0 };
const POS = { F: 'a favor', C: 'contra', A: 'abstenção' };
const groupsOf = u => u === 'AD' ? ['PSD', 'CDS-PP'] : [u];
const pc = v => v == null ? '–' : `${Math.round(v * 10) / 10}%`.replace('.', ',');
const NAMES = { AD: 'AD (PSD + CDS-PP)', CH: 'Chega', PS: 'PS', IL: 'Iniciativa Liberal', L: 'Livre', PCP: 'PCP', BE: 'Bloco de Esquerda', PAN: 'PAN', JPP: 'JPP' };
fs.mkdirSync(path.join(DOCS, 'partidos'), { recursive: true });

for (const u of UNITS) {
  const L = [`# ${NAMES[u]}: o retrato que os dados fazem`, '', '_Interno. Gerado por tools/cofre/retratos.mjs. «prova» = facto direto; «pista» = padrão com outra explicação possível._', ''];
  // findings
  const mine = ACH.secoes.flatMap(s => s.itens.filter(a => a.partidos.includes(u)).map(a => ({ ...a, sec: s.titulo })));
  L.push('## O que se descobriu', '');
  for (const a of mine) { L.push(`- **${a.pergunta}** _(${a.forca})_ ${a.resposta}${a.ressalva ? ` _Ressalva: ${a.ressalva}_` : ''}${a.provas.length ? ` (${a.provas.join(', ')})` : ''}`); }
  // numbers
  const pv = P.units[u], sup = X.support[u], by = Object.entries(sup).sort((a, b) => b[1].yes - a[1].yes);
  const role = groupsOf(u).map(g => T.role[g]).filter(Boolean)[0];
  const gv = G.units[u], q = S.questions.units[u], bud = X.budget[u];
  L.push('', '## Em números', '',
    `- **Nas propostas dos outros (desde 2025):** apoia mais as de ${by.slice(0, 3).map(([a, x]) => `${a === 'GOV' ? 'Governo' : a} (${pc(x.yes)})`).join(', ')}; menos as de ${by.slice(-3).reverse().map(([a, x]) => `${a === 'GOV' ? 'Governo' : a} (${pc(x.yes)})`).join(', ')}.`,
    role ? `- **Ao longo das legislaturas** («sim» às propostas dos outros): ${Object.entries(role).map(([l, x]) => `${YR[l]} ${pc(x.yes)} (${x.k === 'governing' ? 'Governo' : 'oposição'})`).join(' · ')}.` : '',
    `- **Quando o voto decide:** nas propostas do Governo, «sim» ${pc(pv.gov.free.yes)} quando não conta e ${pc(pv.gov.pivotal.yes)} quando decide (${pv.gov.pivotal.n} votações); nas da oposição, ${pc(pv.opp.free.yes)} e ${pc(pv.opp.pivotal.yes)} (${pv.opp.pivotal.n}). A sua abstenção deixou passar ${pv.saved.length} votações; um «sim» seu teria aprovado ${pv.couldPass.length}; um «não» teria chumbado ${pv.couldKill.length}.`,
    `- **Próprias iniciativas:** ${gv.n} (${pc(gv.recShare)} recomendações) · votadas ${gv.voted}, aprovadas ${gv.approved} · à espera ${gv.waiting} (mediana ${gv.waitingMedianDays} dias) · retiradas ${gv.withdrawn.length} · para a comissão sem votação ${gv.noVote.length} · repetidas de legislaturas anteriores ${pc(gv.refiledShare)} (${gv.refiledAfterRejection} depois de chumbadas) · dia com mais entradas ${gv.bursts[0]?.join(' (')})`,
    bud ? `- **Orçamento 2026 + 2027:** ${bud.passed} de ${bud.n} propostas de alteração aprovadas (${pc(bud.passRate)}); só passaram com ${[['CH', bud.neededCH], ['PS', bud.neededPS], ['AD', bud.neededAD]].filter(([k]) => k !== u).map(([k, v]) => `o voto ${k === 'AD' ? 'da' : 'do'} ${k} ${v}`).join(', ')}.` : '',
    `- **Perguntas ao Governo:** ${q.n} (${q.perSeat} por deputado), respondidas ${pc(q.govAnsweredShare)} (mediana ${q.medianDays} dias). Palavras próprias: ${S.questions.words[u].slice(0, 14).map(w => w[0]).join(', ')}.`,
    `- **Deputados que rompem:** ${['XV', 'XVI', 'XVII'].map(l => `${YR[l]} ${groupsOf(u).reduce((s, g) => s + (Dd.legs[l].byParty[g]?.votes || 0), 0)}`).join(' · ')} votações.`,
    `- **Entre a 1.ª e a última votação da mesma lei (desde 2025):** ${groupsOf(u).filter(g => C.legs.XVII.byGroup[g]).map(g => { const b = C.legs.XVII.byGroup[g]; return `${groupsOf(u).length > 1 ? g + ': ' : ''}${b.warmer} para mais apoio, ${b.colder} para menos`; }).join('; ') || '–'}.`,
  );
  // budget: who helped this party in the plenary? (from pivo) and govNeeded
  if (P.govNeeded.by[u]) L.push(`- **O Governo precisou do seu voto** para aprovar ${P.govNeeded.by[u]} propostas suas (de ${P.govNeeded.n}); por tema: ${Object.entries(P.govNeeded.byTag).filter(([, x]) => x[u]).map(([t, x]) => `${t} ${x[u]}`).join(', ')}.`);
  // same idea
  const sm = SAME.filter(p => [...p.ownVsRival, ...p.authorBias].includes(u));
  if (sm.length) { L.push('', '## Mesma ideia, outro autor (votou diferente consoante quem propôs)', '');
    for (const p of sm) L.push(`- «${p.a.plain || p.a.title}» de ${p.a.authors.join('+')}: **${POS[p.a.pos[u]] || '–'}** (v:${p.a.vote}) · «${p.b.plain || p.b.title}» de ${p.b.authors.join('+')}: **${POS[p.b.pos[u]] || '–'}** (v:${p.b.vote})`); }
  // U-turns
  const tr = TURNS.filter(x => groupsOf(u).includes(x.group));
  if (tr.length) { L.push('', '## Viragens confirmadas (a mesma proposta, votada ao contrário)', '');
    for (const x of tr) L.push(`- ${x.group}: **${POS[x.from]}** em ${YR[x.before.leg]} (${(x.before.date || '').slice(0, 7)}) → **${POS[x.to]}** depois (${(x.now.date || '').slice(0, 7)}): «${x.now.plain || x.now.title}» (de ${x.now.authors.join('+')}, i:${x.now.id})${x.roleChanged ? ' — mudou entre Governo e oposição' : ''}`); }
  // promises
  const pf = path.join(WORK, 'ai-out', `promessas-${u}.json`);
  if (fs.existsSync(pf)) { const I = aiIn(`promessas-${u}.json`), O = aiOut(`promessas-${u}.json`); const rel = O.filter(o => o.verdict !== 'sem_relacao');
    const n = v => O.filter(o => o.verdict === v).length;
    L.push('', '## Promessa e voto (programa eleitoral de 2025)', '', `Das ${rel.length} promessas com uma votação sobre o mesmo assunto: em linha ${n('coerente')} (${pc(100 * n('coerente') / rel.length)}), a meio ${n('meio')} (${pc(100 * n('meio') / rel.length)}), contra ${n('contradiz')} (${pc(100 * n('contradiz') / rel.length)}).`, '');
    O.forEach((o, k) => { if (o.verdict === 'contradiz') { const x = I[k]; L.push(`- «${x.promise.text}» (programa, p. ${x.promise.page}) → votou **${POS[x.vote.me]}** em «${x.vote.plain || x.vote.title}» de ${x.vote.authors.join('+')} (${x.vote.result}, v:${x.vote.id}). _${o.why}_`); } }); }
  const ef = path.join(WORK, 'ai-out', `entregue-${u}.json`);
  if (fs.existsSync(ef)) { const I = aiIn(`entregue-${u}.json`), O = aiOut(`entregue-${u}.json`); const best = {};
    O.forEach((o, k) => { if (!best[o.promise] || RANK[o.verdict] > RANK[best[o.promise].verdict]) best[o.promise] = { ...o, x: I[k] }; });
    const rel = Object.values(best).filter(b => b.verdict !== 'sem_relacao').sort((a, b) => RANK[b.verdict] - RANK[a.verdict]); const c = v => rel.filter(b => b.verdict === v).length;
    L.push('', '## Promessa entregue (leis publicadas desde 2025)', '', `Das ${rel.length} promessas com uma lei publicada sobre o mesmo assunto: cumpre ${c('cumpre')}, em parte ${c('parcial')}, faz outra coisa ${c('nao')}.`, '');
    const V = { cumpre: 'cumpre', parcial: 'em parte', nao: 'faz outra coisa' };
    for (const b of rel) L.push(`- «${b.x.promise.text}» (p. ${b.x.promise.page}) → **${V[b.verdict]}**: «${b.x.law.plain || b.x.law.title}» (de ${b.x.law.authors.filter(Boolean).map(a => a === 'GOV' ? 'Governo' : a).join('+') || 'outro'}, i:${b.law}). _${b.why}_`); }
  const LB = fs.existsSync(path.join(WORK, 'lobby.json')) ? W('lobby.json') : null;
  if (LB) { const LT = { empresa: 'empresas e patrões', sindicato: 'sindicatos', ordem: 'ordens profissionais', ong: 'associações e ONG', autarquia: 'autarquias e regiões', publico: 'organismos públicos', academico: 'académicos', pessoa: 'particulares' };
    const rows = Object.entries(LT).map(([k, l]) => [l, LB.agree[k][u]]).filter(([, a]) => a && a.n >= 3);
    L.push('', '## Quem escreve ao Parlamento (contributos e pareceres desde 2025, leitura IA)', '', `_pista: propostas em que esse tipo de remetente tomou posição clara; cada tipo conta uma vez por proposta; votações unânimes fora; poucos casos. Das ${LB.base.n} propostas votadas com documentos, ${LB.base.passed} foram aprovadas._`, '',
      ...rows.map(([l, a]) => `- **${l}:** votou como pediam em ${a.with} de ${a.n} (${pc(100 * a.with / a.n)}), ao contrário em ${a.against}, absteve-se em ${a.abst}.`)); }
  const OEJ = fs.existsSync(path.join(WORK, 'oe.json')) ? W('oe.json') : null;
  if (OEJ && OEJ.by[u]) { const a = OEJ.by[u].all, M = v => v >= 1e9 ? `${(Math.round(v / 1e8) / 10).toString().replace('.', ',')} mil M€` : `${Math.round(v / 1e6)} M€`;
    const line = (k, l) => a[k].n ? `- **${l}:** ${M(a[k].eur)} em ${a[k].n} propostas com valor escrito; aprovado ${M(a[k].okEur)} (${a[k].okN} propostas).` : '';
    L.push('', '## Orçamento em euros (propostas de alteração 2026 + 2027, valor escrito no texto, leitura IA conferida)', '', '_Propostas conjuntas contam inteiras para cada autor; valores por pessoa, limites e casos sem valor não somam euros._', '',
      line('despesa', 'gastar mais'), line('menos_receita', 'cobrar menos (impostos, taxas, isenções)'), line('mais_receita', 'cobrar mais'), line('poupanca', 'gastar menos'));
    const big = OEJ.top.filter(i => i.by.includes(u)).slice(0, 5); if (big.length) L.push('', ...big.map(i => `- ${i.y}: ${i.what} — ${M(i.eur)} (${i.ok ? 'aprovada' : i.state})`)); }
  const RJ = fs.existsSync(path.join(WORK, 'rumo.json')) ? W('rumo.json') : null;
  if (RJ?.judged) { const dir = v => v == null ? '–' : (v <= -0.33 ? '◄◄' : v < -0.1 ? '◄' : v >= 0.33 ? '►►' : v > 0.1 ? '►' : '•') + ' ' + v.toFixed(2).replace('.', ',');
    L.push('', '## Para que lado puxa (leitura IA cega de cada proposta: −1 = primeiro lado, +1 = segundo; votações unânimes fora)', '', '| Linha | lados | propõe | vota | pergunta / propõe (desde 2025) |', '|---|---|---|---|---|');
    for (const l of RJ.lines) { const p = l.parties[u]; if (!p) continue;
      L.push(`| ${l.icon} ${l.label} | ${l.a} ↔ ${l.b} | ${p.own.n >= 3 ? dir(p.own.mean) + ' (' + p.own.n + ')' : '–'} | ${p.vote.n >= 5 ? dir(p.vote.mean) + ' (' + p.vote.n + ')' : '–'} | ${p.ask && p.ask.qN ? Math.round(100 * p.ask.qShare) + '% / ' + Math.round(100 * p.ask.ownShare) + '%' : '–'} |`); } }
  L.push('', '## Por tema («a favor» nas votações não unânimes · propostas próprias, com as do Governo quando governava → viraram lei)', '', '| Tema | 2022–24 | 2024–25 | desde 2025 | próprias | lei |', '|---|---|---|---|---|---|');
  for (const tp of TM.topics) { const sm = TM.summary[tp.id]; const sumOf = k => ['XV', 'XVI', 'XVII'].reduce((s, l) => s + (sm[l].parties[u]?.[k] || 0) + (TM.gov[l] === u ? sm[l].parties.GOV?.[k] || 0 : 0), 0), own = sumOf('own'), law = sumOf('ownLaw');
    L.push(`| ${tp.icon} ${tp.label} | ${['XV', 'XVI', 'XVII'].map(l => { const x = sm[l].parties[u]; return x && x.votes >= 3 ? pc(x.yes) + (TM.gov[l] === u ? ' (Gov)' : '') : '–'; }).join(' | ')} | ${own} | ${law} |`); }
  fs.writeFileSync(path.join(DOCS, 'partidos', `${u}.md`), L.filter(x => x !== '').join('\n').replace(/\n## /g, '\n\n## ').replace(/(## [^\n]+)\n/g, '$1\n\n').replace(/^(# [^\n]+)\n/, '$1\n\n').replace(/\n\| Tema/, '\n\n| Tema').replace(/\n\n\|---/, '\n|---') + '\n');
}
console.log('retratos', UNITS.join(','));
