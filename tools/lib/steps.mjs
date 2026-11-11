/**
 * steps.mjs — relator.pt
 *
 * The data steps, in the order tools/run.mjs runs them. Here, not in run.mjs, so code that is not a data run can read them
 * (tools/autofix.mjs: which outputs a failed step writes, its node arguments, whether it gets a secret).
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
export const STEPS = [
  { script: 'parties.mjs', args: [], required: true, outputs: ['parties.json', 'deputies.json', 'logos'], what: 'parties, deputies and seats (parlamento.pt: Informação Base + Composição de Órgãos)' },
  { script: 'votes.mjs', args: BIG, required: true, outputs: ['votes.json', 'activity.json', 'percurso.json'], what: 'initiatives and their votes (parlamento.pt: Iniciativas)' },
  { script: 'budget.mjs', args: BIG, outputs: ['budget.json'], what: 'State Budget figures (Parliament votes + Eurostat/dados.gov.pt)' },
  { script: 'amendments.mjs', args: [], outputs: ['orcamento-alteracoes.json', 'orcamento-alteracoes'], what: 'budget amendments by party (parlamento.pt)' },
  // The pages and figures built from the Portal BASE zips (weekly refresh, Mondays). Writes web/public/derived (outside this folder swap);
  // only the receipts of its zips come here, so their raw copies are kept.
  { script: 'derived.mjs', args: BIG, outputs: ['derived-sources.json'], what: 'company pages, Agenda, Barómetro (Portal BASE zips, weekly refresh on Mondays)' },
  // Open tenders (D8, Oportunidades): daily, since deadlines are days away.
  { script: 'concursos.mjs', args: BIG, outputs: ['concursos.json'], what: 'open tenders (IMPIC notices)' },
  { script: 'summary.mjs', args: [], required: true, outputs: ['summary.json'], what: 'site summary (no download: reads the files above)' },
  { script: 'glossary.mjs', args: [], required: true, outputs: ['glossary.json'], what: 'glossary (parlamento.pt glossary page)' },
  // First-vote facts and swipe cards (CNE FAQ + Portal do Eleitor). Not required: nothing else reads it.
  { script: 'primeira-vez.mjs', args: [], outputs: ['primeira-vez.json'], what: 'first-vote facts and cards (CNE FAQ + Portal do Eleitor)' },
  { script: 'deputies-activity.mjs', args: BIG, required: true, outputs: ['deputados'], what: 'each deputy\'s activity (parlamento.pt: Atividade)' },
  { script: 'influence.mjs', args: BIG, outputs: ['influencia.json', 'plenario.json'], what: 'Influência: hearings, audiences, opinions, consultations; motions and elections (plenario.json)' },
  { script: 'eu-register.mjs', args: BIG, outputs: ['registo-ue.json'], what: 'EU transparency register' },
  // Plain-language summaries of law texts (E3), made by AI and checked in code. Last: nothing reads them, and a first fill
  // waits for a Message Batch. The only step that gets the API key (`keys`); every other step runs without it.
  { script: 'resumos.mjs', args: BIG, outputs: ['resumos.json'], keys: ['ANTHROPIC_RELATOR_API_KEY'], what: 'AI summaries of law texts (Anthropic API over the official PDFs)' }
];
