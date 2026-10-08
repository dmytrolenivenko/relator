/**
 * The flag sentences for the pipeline: the GitHub issue and the Actions log lines.
 * Same catalogue as the site (web/src/app/core/flags/flag-catalog.ts); Node 22 reads those .ts files as is.
 */

import { FLAGS } from '../../web/src/app/core/flags/flag-catalog.ts';
import { flagText, flagVars } from '../../web/src/app/core/flags/flag-text.ts';

/** The issue / log line of one flag; a flag the catalogue can't write says so instead of failing the run. */
export function flagLine(flag) {
  const entry = FLAGS[flag.kind];
  const line = entry ? flagText(entry.issue, flagVars(flag), false) : null;
  return line ?? `${flag.kind}: (sem frase completa em flag-catalog.ts) ${JSON.stringify(flag)}`;
}

/** Actions log: a header and one line per flag. */
export function logFlags(header, flags) {
  if (flags.length) console.warn(`${header}:\n  ${flags.map(flagLine).join('\n  ')}`);
}
