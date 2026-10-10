/**
 * Every flag in web/src/app/core/flags/flag-catalog.ts writes a whole sentence, everywhere it is used.
 * One sample flag per code below; each template is filled with it (site and issue). Fails on a code without a
 * sample, a sample without a code, or a sentence with a hole. Run by the TEST workflow, before the build.
 *
 *   node tools/check-flags.mjs
 */

import { FLAGS, FLAG_GROUPS } from '../web/src/app/core/flags/flag-catalog.ts';
import { flagText, flagVars } from '../web/src/app/core/flags/flag-text.ts';

// The fields each script stores (tools/*.mjs); nullable ones as null, so the fallbacks are checked too.
const SAMPLES = {
  'seats-total': { was: 230, now: 200, wasDate: null },
  'party-seats': { party: 'PS', was: 58, now: 50, wasDate: '2026-10-02' },
  register: { was: 24, now: 20, wasDate: null },
  leaders: { was: 9, now: 0, wasDate: '2026-10-02' },
  bios: { was: 229, now: 150, wasDate: '2026-10-02' },
  glossary: { was: 129, now: 100, wasDate: null },
  'vote-gone': { id: '1', vote: 'Projeto de Lei 1/XVII', date: null, wasDate: null },
  'vote-changed': { id: '2', vote: 'Projeto de Lei 2/XVII', date: null, wasDate: null, wasResult: null, nowResult: 'Aprovado', wasLine: null, nowLine: 'A Favor: PS' },
  'final-results-differ': { id: '3', initiative: 'Projeto de Lei 3/XVII', url: 'https://www.parlamento.pt', law: true, results: 'Aprovado, Rejeitado', votes: '10 Aprovado, 11 Rejeitado' },
  unreadable: { id: '5', what: 'Projeto de Resolução 5/XVII', reason: 'ainda sem fases no ficheiro oficial; fica de fora', url: 'https://www.parlamento.pt' },
  deputy: { id: '4', name: 'Nome', list: 'speeches', label: 'Intervenções em plenário', was: 40, now: 3, wasDate: null, down: 2, up: 1, hasDown: true, hasUp: true, both: true }
};

const problems = [];
for (const code of Object.keys(FLAGS)) if (!SAMPLES[code]) problems.push(`${code}: no sample in check-flags.mjs`);
for (const code of Object.keys(SAMPLES)) if (!FLAGS[code]) problems.push(`${code}: sample for a code not in flag-catalog.ts`);
for (const [code, entry] of Object.entries(FLAGS)) {
  const vars = flagVars({ kind: code, ...SAMPLES[code] });
  for (const [use, template] of Object.entries(entry)) {
    if (use === 'group') continue;
    for (const site of [true, false]) {
      if (flagText(template, vars, site) === null) problems.push(`${code}.${use} (${site ? 'site' : 'issue'}): a {value} the flag does not have`);
    }
  }
  if (!FLAG_GROUPS[entry.group]) problems.push(`${code}: unknown group "${entry.group}"`);
}
for (const [group, texts] of Object.entries(FLAG_GROUPS)) {
  for (const [use, template] of Object.entries(texts)) if (flagText(template, {}) === null) problems.push(`group ${group}.${use}: has a {value}`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  throw new Error(`${problems.length} flag sentence(s) cannot be written.`);
}
console.log(`flag-catalog.ts: ${Object.keys(FLAGS).length} flags, every sentence complete.`);
