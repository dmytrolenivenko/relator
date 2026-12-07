// F3 of docs/ToDo/plano-biblioteca-padrao.md: the number of a list row and the bar in a row are each ONE shared model/class.
// - A row's number is a typed RowNum (shared/list-row/row-num.ts): a count takes a word from ROW_WORDS, money takes a MoneyWord; a producer
//   never types a unit word and there is no `days` / `people` kind. Drawn only by shared/list-row/list-row.component.ts.
// - A value bar (name · bar · value) is `.bar-track` from styles.css; the old tracks are gone. (`.vs-bar`, `.segs`, `.mixbar` and
//   `.key-bar` are different elements and stay.)
const STYLES = /(^|\/)styles\.css$/;

export default {
  banned: [
    ['A row number is { kind: \'count\', n, word } with a word from ROW_WORDS (row-num.ts), never free one/many words (docs/design.md §7.3).',
      /kind:\s*'count'[^}]*\b(one|many):/, null],
    ['The days left to comment are { kind: \'count\', word: \'dia\' } (the green flag is in the kicker), never typed «dias para opinar».',
      /'dias? para opinar'/, null],
    ['A row number has no `days` or `people` kind: use { kind: \'count\', word: \'dia\' | \'pessoa\' } (row-num.ts).',
      /kind:\s*'(days|people)'/, null],
    ['A money number is { kind: \'money\', amount, word } (an amount or null), never typed text (row-num.ts).',
      /kind:\s*'money',\s*text:/, null],
    ['One bar track: use .bar-track (styles.css), not .rank-bar / .hbar-track / .trk / .emp-bar (docs/design.md §7.3).',
      /class="[^"]*\b(rank-bar|hbar-track|trk|emp-bar)\b/, null],
    ['One bar track: .bar-track is defined once in styles.css; no .rank-bar / .hbar-track / .trk / .emp-bar rule anywhere else.',
      /(^|[\s,}])\.(rank-bar|hbar-track|trk|emp-bar)\b/, STYLES]
  ]
};
