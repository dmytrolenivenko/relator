/*
 * Cofre · interno: what changed this week (plano-cofre-tres-partes.md step 6). Compares today's analyses (.work/cofre) with the snapshot
 * of the last report (docs/cofre/semana-base.json) and writes docs/cofre/semana.md, the finding candidates to look at:
 *   1. new deciding votes — votes that passed only with one party's votes (pivo.json), not in the snapshot;
 *   2. U-turn candidates the AI has not checked yet — tempo.json pairs not in ai-in/viragens.json (run tempo's pack and the AI check);
 *   3. votes newer than the last AI reading — they count in «Quanto manda?» and «As propostas passam?» today, but the AI lines
 *      (sides, promises, same idea) will only see them after the next AI pass.
 * The snapshot moves on when it is 7 or more days old (a weekly report), or with --rebase.
 * SEMANA_DRY=1 (the daily data step, tools/cofre.mjs): print the one-line summary only, write nothing.
 * Run: node tools/cofre/semana.mjs [--rebase]
 */
import fs from 'node:fs';
import path from 'node:path';
import { DOCS, UNITS, WORK, readJson } from './lib.mjs';

const W = f => readJson(path.join(WORK, f));
const P = W('pivo.json'), T = W('tempo.json'), VI = readJson(path.join(WORK, 'ai-in', 'viragens.json'));
const DRY = process.env.SEMANA_DRY === '1';
const BASE = path.join(DOCS, 'semana-base.json');
const today = new Date().toISOString().slice(0, 10);

/** The newest day any AI-read item carries (same reading as publico.mjs). */
const aiAsOf = fs.readdirSync(path.join(WORK, 'ai-in')).reduce((max, f) => {
  for (const m of fs.readFileSync(path.join(WORK, 'ai-in', f), 'utf8').matchAll(/"(?:date|d|data)":\s*"(\d{4}-\d{2}-\d{2})/g)) if (m[1] > max) max = m[1];
  return max;
}, '');

const decisive = Object.fromEntries(UNITS.map(u => [u, (P.units[u]?.passedOnlyWith ?? []).map(x => ({ id: String(x.id), title: x.title }))]));
const turnKey = t => `${t.group}|${t.now.id}|${t.before.id ?? t.before.title}`;
const checked = new Set(VI.map(turnKey));
const turns = T.uturns.map(t => ({ key: turnKey(t), t }));
const unchecked = turns.filter(x => !checked.has(x.key));
const afterAi = P.rows.filter(r => r.date > aiAsOf);

const base = fs.existsSync(BASE) ? readJson(BASE) : null;
const seenDecisive = new Set(Object.values(base?.decisive ?? {}).flat());
const seenTurns = new Set(base?.turns ?? []);
const newDecisive = UNITS.flatMap(u => decisive[u].filter(x => !seenDecisive.has(`${u}:${x.id}`)).map(x => ({ u, ...x })));
const newUnchecked = unchecked.filter(x => !seenTurns.has(x.key));

const summary = `cofre: desde ${base?.date ?? 'o início'}: ${newDecisive.length} votação(ões) decisiva(s) nova(s), ${unchecked.length} viragem(ns) por confirmar pela IA (${newUnchecked.length} nova(s)); ${afterAi.length} votação(ões) depois da última leitura por IA (${aiAsOf}).`;
console.log(summary);
if (DRY) process.exit(0);

const li = (s, n = 12) => s.slice(0, n).map(x => `- ${x}`).concat(s.length > n ? [`- … e mais ${s.length - n}`] : []).join('\n') || '- nada';
const md = `# Cofre · esta semana (${today})

${summary}

## 1. Votações decisivas novas
Passaram só com os votos deste partido (pivo.json). Candidatas a achado em «Quanto manda?».

${li(newDecisive.map(x => `**${x.u}** · ${x.title} (votação ${x.id})`), 20)}

## 2. Viragens por confirmar pela IA
O mesmo assunto, votado ao contrário noutra legislatura (tempo.json), ainda sem a verificação «igual» da IA. Só entram em «Muda com a cadeira?» depois dela. Todas, as novas primeiro.

${li([...newUnchecked, ...unchecked.filter(x => seenTurns.has(x.key))].map(x => `**${x.t.group}** ${x.t.from}→${x.t.to}${x.t.roleChanged ? ' (mudou entre Governo e oposição)' : ''} · ${x.t.now.title}${seenTurns.has(x.key) ? '' : ' · nova'}`), 15)}

## 3. Votações depois da última leitura por IA (${aiAsOf})
Contam já em «Quanto manda?» e «As propostas passam?»; os lados, as promessas e as ideias iguais esperam pela próxima leitura.

${li(afterAi.map(r => `${r.date} · ${r.title}`), 15)}
`;
fs.writeFileSync(path.join(DOCS, 'semana.md'), md);

const age = base ? (Date.parse(today) - Date.parse(base.date)) / 864e5 : Infinity;
if (age >= 7 || process.argv.includes('--rebase')) {
  fs.writeFileSync(BASE, JSON.stringify({ date: today, decisive: Object.fromEntries(UNITS.map(u => [u, decisive[u].map(x => `${u}:${x.id}`)])), turns: turns.map(x => x.key) }));
  console.log(`semana: new snapshot ${today} (${base ? `the last was ${age} days old` : 'first'}).`);
}
console.log(`semana: ${path.relative(process.cwd(), path.join(DOCS, 'semana.md'))}`);
