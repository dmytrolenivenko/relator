// Dates, money and numbers are written ONLY by web/src/app/core/format/ (docs/design.md §7.0, §11). A screen that formats its own
// date, euro amount or grouped number fails here. Import { dateNum, eurShort, nf, … } from 'core/format' instead.
// Allowed: core/format itself; the two Node-run text files (flags/flag-text.ts, site/seo-text.ts), which tools/ imports as is and
// which carry no imports, so they keep their own one-line date swap; and nothing else (the F10 allowance for Governo is gone):
const OWN = new RegExp([
  '(^|/)core/format/',
  'core/flags/flag-text\\.ts$',
  'core/site/seo-text\\.ts$',
].join('|'));
const R = 'Dates, money and numbers come from core/format (dateNum, dateShort, eurShort, nf, …), never a local helper (docs/design.md §7.0).';

export default {
  banned: [
    [R + ' No hand-made day-month-year swap.', /\.split\('-'\)\.reverse\(\)\.join/, OWN],
    [R + ' No toLocaleString(\'pt-PT\').', /toLocaleString\('pt-PT'/, OWN],
    [R + ' No local formatter of the same name.',
      /^(export )?(const|function)\s+(nf|ptDate|pct|pc|signed|eur[A-Za-z]*|money[A-Z]\w*|day(Short|Long|Label|Month)?|shortDate|longDate|dt|MONTHS|MES|MON)\s*[=(]/, OWN],
    [R + ' Money is «M€», glued: never «M €».', /\bM €|mil M €/, OWN],
  ]
};
