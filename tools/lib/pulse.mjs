/**
 * pulse.mjs — relator.pt
 *
 * The day's numbers, for statistics over the years: one small object computed from the ready data of a day
 * (the same files history.mjs saves), stored in that day's manifest (history/<date>.json → "pulse").
 * A time series is then the manifests in date order: no snapshot has to be downloaded to draw a line.
 *
 * Only counts the published files already hold, nothing re-derived. A file missing that day (an early day,
 * an optional step that failed) leaves its block null, never zero: "not measured" and "none" must not look alike.
 * Change a definition → bump PULSE_VERSION, so a series can tell a new rule from a real change.
 *
 * pulse(read, { date, deputyIds }): read(rel) returns the parsed JSON of a published file or null.
 *   rel is relative to web/public/data ("votes.json", "deputados/1132.json") or "derived/<file>" for web/public/derived.
 */
// 2 (1 Nov 2026): financas.contratos from derived/categorias.json, whose direct-award count leaves framework call-offs out (R9);
// contratos/<year>.json counted them. Equal to the cent on the files of 28 Oct 2026 (no direct award carries a framework number),
// but the rule text differs, so the series says so. A 2024 row comes too (categorias keeps 2024–26; contratos/ kept the newest two).
export const PULSE_VERSION = 2;

const count = (list, test) => list.reduce((n, x) => n + (test(x) ? 1 : 0), 0);
const sum = (list, value) => list.reduce((n, x) => n + (Number(value(x)) || 0), 0);
/** Euros to the cent: a sum of floats leaves tails (2414482234.219999). */
const cents = n => Math.round(n * 100) / 100;
const len = v => (Array.isArray(v) ? v.length : 0);

/** First-reading votes, as /votacoes counts them: a vote recorded twice counts once. */
function parlamento(votesFile, partiesFile, activity, percurso) {
  if (!votesFile) return null;
  const votes = votesFile.votes.filter(v => !v.duplicateOf);
  const out = {
    legislature: votesFile.legislature,
    votes: {
      total: votes.length,
      approved: count(votes, v => v.result?.value === 'Aprovado'),
      rejected: count(votes, v => v.result?.value === 'Rejeitado'),
      unanimous: count(votes, v => v.unanimous),
      laws: count(votes, v => v.kind === 'lei'),
      recommendations: count(votes, v => v.kind === 'recomendacao'),
      finalApproved: count(votes, v => v.finalResult?.value === 'Aprovado'),
      finalRejected: count(votes, v => v.finalResult?.value === 'Rejeitado')
    },
    seats: partiesFile
      ? Object.fromEntries(partiesFile.parties.filter(p => p.inParliament).map(p => [p.code, p.seats.value]))
      : null,
    contested: activity?.contested ?? null,
    governmentVotes: activity?.governmentVotes ?? null,
    parties: null,
    stages: null
  };
  if (activity) {
    // Per party: what it proposed and how it fared, how it voted (all contested votes), how often it voted as each other party.
    out.parties = Object.fromEntries(Object.entries(activity.byParty).map(([code, p]) => [code, {
      initiatives: len(p.initiatives),
      approved: len(p.approved),
      laws: p.laws ?? null,
      positions: p.profile?.all ? { F: p.profile.all.F, C: p.profile.all.C, A: p.profile.all.A, other: p.profile.all.other } : null,
      sameAs: Object.fromEntries((p.allies ?? []).map(a => [a.party, a.all?.percentage ?? null]))
    }]));
  }
  if (percurso) {
    // Each initiative at the furthest stage of its route it has reached ("lei:especialidade": 67).
    const stages = {};
    for (const ini of Object.values(percurso.initiatives)) {
      const reached = Math.max(...ini.e.map(e => Number(e[2]) || 0));
      const key = `${ini.r}:${percurso.routes[ini.r]?.[reached] ?? reached}`;
      stages[key] = (stages[key] ?? 0) + 1;
    }
    out.stages = Object.fromEntries(Object.entries(stages).sort());
  }
  return out;
}

/** Per deputy (one row each, ~230): party and district from deputies.json, activity counts from deputados/<id>.json. */
function deputados(deputies, read, deputyIds) {
  if (!deputies && !deputyIds.length) return null;
  const who = new Map((deputies?.deputies ?? []).map(d => [String(d.id), d]));
  const ids = [...new Set([...who.keys(), ...deputyIds.map(String)])].sort((a, b) => Number(a) - Number(b));
  const out = {};
  for (const id of ids) {
    const d = who.get(id), f = deputyIds.includes(id) ? read(`deputados/${id}.json`) : null;
    out[id] = {
      party: d?.party?.value ?? null,
      district: d?.district?.value ?? null,
      status: d?.status?.value ?? null,
      ...(f ? {
        initiatives: len(f.initiatives), speeches: len(f.speeches), questions: len(f.questions),
        hearings: len(f.hearings), votos: len(f.votos), trips: len(f.trips), dissent: len(f.dissent),
        rapporteur: len(f.rapporteur?.initiatives)
      } : {})
    };
  }
  return out;
}

function influencia(file, eu, date) {
  if (!file && !eu) return null;
  const out = { audicoes: null, audiencias: null, opinions: null, consultations: null, consultationsOpen: null, lawsWithInput: null, euRegistrants: null, euAccredited: null };
  if (file) {
    Object.assign(out, {
      audicoes: file.audicoes.length,
      audiencias: file.audiencias.length,
      opinions: file.opinions.length,
      consultations: file.consultations.length,
      consultationsOpen: new Set(file.consultations.filter(c => c.from && c.to && c.from <= date && date <= c.to).map(c => c.ini)).size,
      lawsWithInput: new Set([...file.opinions.map(o => o.ini), ...file.consultations.map(c => c.ini),
        ...[...file.audicoes, ...file.audiencias].flatMap(h => h.ini ?? [])]).size
    });
  }
  if (eu) Object.assign(out, { euRegistrants: eu.rows.length, euAccredited: sum(eu.rows, r => r.ep) });
  return out;
}

/**
 * The year totals of the contracts: from derived/categorias.json (`total`, one row per file year) since contracts.mjs was retired
 * (1 Nov 2026); the days before it kept them in contratos/<year>.json, and history-backfill.mjs still reads those from git.
 * Count and sum of precoContratual, a repeated idcontrato once; direct award = «ajuste direto» in tipoprocedimento (categorias leaves
 * framework call-offs out, contratos/ did not: see PULSE_VERSION 2).
 */
function contractTotals(read) {
  const cat = read('derived/categorias.json');
  if (cat?.total?.length) {
    return Object.fromEntries(cat.total.map(t => [t.year, { count: t.contracts, total: t.euros, noTenderCount: t.direct ?? null, noTenderTotal: t.directEuros ?? null }]));
  }
  const index = read('contratos/index.json');
  return index ? Object.fromEntries(index.years.map(y => {
    const f = read(`contratos/${y}.json`);
    return [y, f ? { count: f.count, total: f.total, noTenderCount: f.noTender?.count ?? null, noTenderTotal: f.noTender?.amount ?? null } : null];
  })) : null;
}

/** Money in millions of euros where the files keep it so (budget), euros elsewhere: the key says which. */
function financas(read, budget, concursos) {
  const contratos = contractTotals(read);
  const latest = budget?.years.filter(y => y.plan).at(-1);
  const fundos = read('derived/fundos.json');
  const out = {
    budget: latest ? { year: latest.year, plannedM: latest.plan?.total ?? null, spentM: latest.spent?.total ?? null } : null,
    contratos,
    tendersOpen: concursos ? { asOf: concursos.asOf, count: concursos.rows.length, price: cents(sum(concursos.rows, r => r.price)) } : null,
    funds: fundos ? {
      prr: fundos.prr ? { asOf: fundos.prr.asOf, contracted: fundos.prr.contracted, paid: fundos.prr.paid } : null,
      pt2030: fundos.pt2030 ? { asOf: fundos.pt2030.asOf, approved: fundos.pt2030.approved, paid: fundos.pt2030.paid } : null
    } : null
  };
  return Object.values(out).some(v => v !== null) ? out : null;
}

export function pulse(read, { date, deputyIds = [] }) {
  return {
    version: PULSE_VERSION,
    date,
    parlamento: parlamento(read('votes.json'), read('parties.json'), read('activity.json'), read('percurso.json')),
    deputados: deputados(read('deputies.json'), read, deputyIds),
    influencia: influencia(read('influencia.json'), read('registo-ue.json'), date),
    financas: financas(read, read('budget.json'), read('concursos.json'))
  };
}
