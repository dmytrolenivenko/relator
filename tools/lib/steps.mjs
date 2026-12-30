/**
 * steps.mjs — relator.pt
 *
 * The data steps, in the order tools/run.mjs runs them. Here, not in run.mjs, so code that is not a data run can read them
 * (which outputs a failed step writes, its node arguments, whether it gets a secret).
 */
export const BIG = ['--max-old-space-size=4096']; // the Iniciativas and Atividade files are ~100 MB of JSON

// Order matters: budget.mjs reads parties.json and votes.json (its Iniciativas copy);
// deputies-activity.mjs reads deputies.json (parties.mjs) and votes.json (votes.mjs);
// summary.mjs reads parties.json, votes.json and activity.json (no download).
// `outputs`: what the step writes (files or folders under the data folder). If the step fails, for any reason (a file that
// changed shape, a check of ours refusing its inputs, an outage with no last copy), the published copy of those outputs is
// kept and the run goes on; their receipts point at raw/ copies already in place. A later step then reads yesterday's
// copy; summary.mjs refuses two versions of one source, and then keeps its own published copy too.
// `required`: later steps read its outputs, so with no published copy to fall back on (a first run) the run stops.
// `what` is only for the log: it says, in the job output, what the step is doing and where its data comes from.
// `needs`: earlier steps whose raw/ copies this step opens (not only their JSON). Those copies exist only when that step
// downloaded in this run: a kept step's JSON cites yesterday's copy, which the daily job's fresh machine does not have. So a
// step whose `needs` did not pass is not run at all: its published outputs are kept and .data-skipped.md says "not run:
// <step> kept yesterday's data". Not a parse failure.
export const STEPS = [
  { script: 'parties.mjs', args: [], required: true, outputs: ['parties.json', 'deputies.json', 'logos'], what: 'parties, deputies and seats (parlamento.pt: Informação Base + Composição de Órgãos)' },
  { script: 'votes.mjs', args: BIG, required: true, outputs: ['votes.json', 'activity.json', 'percurso.json'], what: 'initiatives and their votes (parlamento.pt: Iniciativas)' },
  { script: 'budget.mjs', args: BIG, needs: ['votes.mjs'], outputs: ['budget.json'], what: 'State Budget figures (Parliament votes + Eurostat/dados.gov.pt)' },
  { script: 'amendments.mjs', args: [], outputs: ['orcamento-alteracoes.json', 'orcamento-alteracoes'], what: 'budget amendments by party (parlamento.pt)' },
  // The pages and figures built from the Portal BASE zips (weekly refresh, Mondays). Writes web/public/derived (outside this folder swap);
  // only the receipts of its zips come here, so their raw copies are kept.
  { script: 'derived.mjs', args: BIG, outputs: ['derived-sources.json'], what: 'company pages, Agenda, Barómetro (Portal BASE zips, weekly refresh on Mondays)' },
  // Open tenders (D8, Oportunidades): daily, since deadlines are days away.
  { script: 'concursos.mjs', args: BIG, outputs: ['concursos.json'], what: 'open tenders (IMPIC notices)' },
  { script: 'summary.mjs', args: [], required: true, outputs: ['summary.json'], what: 'site summary (no download: reads the files above)' },
  // The law proposals of the game «Diz e faz» (no download: reads votes.json). Not required: only the game reads it.
  { script: 'ideias-atos.mjs', args: [], outputs: ['ideias-atos.json'], what: 'law proposals for O que defendem (no download: reads votes.json)' },
  // Which lists were on the 2025 ballot and which groups each became (AD = PSD + CDS-PP). No download: a frozen file kept by hand + votes.json.
  { script: 'candidaturas.mjs', args: [], outputs: ['candidaturas.json'], what: 'candidacies of the last election (no download: frozen official map + votes.json)' },
  { script: 'glossary.mjs', args: [], required: true, outputs: ['glossary.json'], what: 'glossary (parlamento.pt glossary page)' },
  // First-vote facts and swipe cards (CNE FAQ + Portal do Eleitor). Not required: nothing else reads it.
  { script: 'primeira-vez.mjs', args: [], outputs: ['primeira-vez.json'], what: 'first-vote facts and cards (CNE FAQ + Portal do Eleitor)' },
  { script: 'deputies-activity.mjs', args: BIG, required: true, outputs: ['deputados'], what: 'each deputy\'s activity (parlamento.pt: Atividade)' },
  { script: 'influence.mjs', args: BIG, outputs: ['influencia.json', 'plenario.json'], what: 'Influência: hearings, audiences, opinions, consultations; motions and elections (plenario.json)' },
  { script: 'eu-register.mjs', args: BIG, outputs: ['registo-ue.json'], what: 'EU transparency register' },
  // Reads activity.json (votes.mjs) only to mark the initiatives the site has a page for; without it every item links parlamento.pt.
  { script: 'ordem-do-dia.mjs', args: [], outputs: ['ordem-do-dia.json'], what: 'the next plenary sittings and what is on them (parlamento.pt: Agenda Parlamentar)' },
  // Reads only JSON of the steps above (deputados/respostas.json, influencia.json, votes.json), no raw/ copies: no `needs`.
  { script: 'governo.mjs', args: [], outputs: ['governo.json'], what: 'the Government: who holds each ministry, since when, before (portugal.gov.pt) + questions answered and hearings' },
  // The register of law texts (E3): every new text downloaded once and recorded, plus the AI summaries made before 2026-11-18 (no AI
  // call since: Haiku off). The Gemini explanation job reads this file. No step gets an API key any more (`keys` stays for a future one).
  { script: 'resumos.mjs', args: BIG, outputs: ['resumos.json'], what: 'Register of the law texts (link, pages, SHA-256) for the Gemini explanations; no AI call' },
  // The party page's «Em 8 perguntas»: reruns the cofre's counting scripts on this run's Iniciativas XVII (votes.mjs) and Requerimentos
  // XVII (deputies-activity.mjs) copies, and resumos.json (resumos.mjs), on a temporary copy of dossie/.work/cofre; publico-gate.mjs stops it on anything odd.
  { script: 'cofre.mjs', args: BIG, needs: ['votes.mjs', 'deputies-activity.mjs', 'resumos.mjs'], outputs: ['cofre.json'], what: 'the party dossier in 8 questions (the cofre\'s analyses rerun on today\'s data; AI readings as committed)' }
];

/** The first step in `step.needs` that did not pass in this run (`passed`: the scripts that did), or null. */
export function blockedBy(step, passed) {
  return (step.needs ?? []).find(s => !passed.has(s)) ?? null;
}

/** The .data-skipped.md wording of a step not run because `upstream` kept yesterday's data. */
export const notRunWhy = upstream => `not run: ${upstream} kept yesterday's data`;
