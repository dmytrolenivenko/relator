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
    `- **Nas propostas dos outros (XVII):** apoia mais as de ${by.slice(0, 3).map(([a, x]) => `${a === 'GOV' ? 'Governo' : a} (${pc(x.yes)})`).join(', ')}; menos as de ${by.slice(-3).reverse().map(([a, x]) => `${a === 'GOV' ? 'Governo' : a} (${pc(x.yes)})`).join(', ')}.`,
    role ? `- **Ao longo das legislaturas** («sim» às propostas dos outros): ${Object.entries(role).map(([l, x]) => `${l} ${pc(x.yes)} (${x.k === 'governing' ? 'Governo' : 'oposição'})`).join(' · ')}.` : '',
    `- **Quando o voto decide:** nas propostas do Governo, «sim» ${pc(pv.gov.free.yes)} quando não conta e ${pc(pv.gov.pivotal.yes)} quando decide (${pv.gov.pivotal.n} votações); nas da oposição, ${pc(pv.opp.free.yes)} e ${pc(pv.opp.pivotal.yes)} (${pv.opp.pivotal.n}). A sua abstenção deixou passar ${pv.saved.length} votações; um «sim» seu teria aprovado ${pv.couldPass.length}; um «não» teria chumbado ${pv.couldKill.length}.`,
    `- **Próprias iniciativas:** ${gv.n} (${pc(gv.recShare)} recomendações) · votadas ${gv.voted}, aprovadas ${gv.approved} · à espera ${gv.waiting} (mediana ${gv.waitingMedianDays} dias) · retiradas ${gv.withdrawn.length} · para a comissão sem votação ${gv.noVote.length} · repetidas de legislaturas anteriores ${pc(gv.refiledShare)} (${gv.refiledAfterRejection} depois de chumbadas) · dia com mais entradas ${gv.bursts[0]?.join(' (')})`,
    bud ? `- **Orçamento 2026 + 2027:** ${bud.passed} de ${bud.n} propostas de alteração aprovadas (${pc(bud.passRate)}); só passaram com o CH ${bud.neededCH}, com o PS ${bud.neededPS}, com a AD ${bud.neededAD}.` : '',
    `- **Perguntas ao Governo:** ${q.n} (${q.perSeat} por deputado), respondidas ${pc(q.govAnsweredShare)} (mediana ${q.medianDays} dias). Palavras próprias: ${S.questions.words[u].slice(0, 14).map(w => w[0]).join(', ')}.`,
    `- **Deputados que rompem:** ${['XV', 'XVI', 'XVII'].map(l => `${l} ${groupsOf(u).reduce((s, g) => s + (Dd.legs[l].byParty[g]?.votes || 0), 0)}`).join(' · ')} votações.`,
    `- **Entre a 1.ª e a última votação da mesma lei (XVII):** ${groupsOf(u).map(g => C.legs.XVII.byGroup[g]).filter(Boolean).map(b => `+${b.warmer} para mais apoio, −${b.colder} para menos`).join('; ') || '–'}.`,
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
    for (const x of tr) L.push(`- ${x.group}: **${POS[x.from]}** em ${x.before.leg} (${(x.before.date || '').slice(0, 7)}) → **${POS[x.to]}** na XVII (${(x.now.date || '').slice(0, 7)}): «${x.now.plain || x.now.title}» (de ${x.now.authors.join('+')}, i:${x.now.id})${x.roleChanged ? ' — mudou entre Governo e oposição' : ''}`); }
  // promises
  const pf = path.join(WORK, 'ai-out', `promessas-${u}.json`);
  if (fs.existsSync(pf)) { const I = aiIn(`promessas-${u}.json`), O = aiOut(`promessas-${u}.json`); const rel = O.filter(o => o.verdict !== 'sem_relacao');
    const n = v => O.filter(o => o.verdict === v).length;
    L.push('', '## Promessa e voto (programa eleitoral de 2025)', '', `Dos ${rel.length} pares em que a votação trata do que a frase promete: ${n('coerente')} coerentes, ${n('meio')} a meio, ${n('contradiz')} contradizem.`, '');
    O.forEach((o, k) => { if (o.verdict === 'contradiz') { const x = I[k]; L.push(`- «${x.promise.text}» (programa, p. ${x.promise.page}) → votou **${POS[x.vote.me]}** em «${x.vote.plain || x.vote.title}» de ${x.vote.authors.join('+')} (${x.vote.result}, v:${x.vote.id}). _${o.why}_`); } }); }
  fs.writeFileSync(path.join(DOCS, 'partidos', `${u}.md`), L.filter(x => x !== '').join('\n').replace(/\n## /g, '\n\n## ').replace(/(## [^\n]+)\n/g, '$1\n\n') + '\n');
}
console.log('retratos', UNITS.join(','));
