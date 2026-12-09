// Vota tu: the first screen of every game comes from features/vota-tu/vota-tu-entry.ts (design.md §13.1 «A abertura dos jogos», plan docs/ToDo/plano-abertura-jogos.md).
// A game passes a spec (its floor, its count, its own step, its start) and never retypes the hint, the CTA, the title or the pickers.
// Allowed = «not a Vota tu file» and the entry shell itself (vota-tu-shared.ts holds the picker state builders the shell calls).
const OUTSIDE = '^(?!.*features/vota-tu/)';
const ENTRY = 'vota-tu/vota-tu-entry\\.ts$';
const ENTRY_FILES = 'vota-tu/(vota-tu-entry|entry-pickers|entry-scenes)\\.ts$';
// Exception (design.md §7.0 «Game entry»): O teu percurso keeps its own entry layout and picker (`fieldBlock()` in vota-tu-entry.ts, drawn by S.fieldPicker); no rule below may force it onto entry().
export default {
  banned: [
    ['Vota tu entry: the hint and CTA wording lives in entryStatus() / entryCta() (vota-tu-entry.ts), never retyped in a game.', /Escolh(e|am) pelo menos \d|Escolh(e|am) pelo menos (um|uma) (tema|partido)|Junt(a|em) outro tema|Jogar com todos|Seguir com \d/, new RegExp(`${OUTSIDE}|${ENTRY}`)],
    ['Vota tu entry: no per-game hint paragraph or title block; the title is the game\'s question (entry()).', /class="mini-count"|class="mini-h"|class="intro"><h1/, null],
    ['Vota tu entry: the pickers are drawn by the shell only (vota-tu-entry.ts, entry-pickers.ts); S.fieldPicker only through fieldBlock() (O teu percurso).', /\bS\.fieldPicker\(/, new RegExp(`${OUTSIDE}|${ENTRY}`)],
    ['Vota tu entry: `class="ent-` markup lives only in entry-pickers.ts, entry-scenes.ts and vota-tu-entry.ts.', /class="ent-/, new RegExp(`${OUTSIDE}|${ENTRY_FILES}`)],
    ['Vota tu entry: `data-act="en-` belongs to the shell and its pickers only.', /data-act="en-/, new RegExp(`${OUTSIDE}|${ENTRY_FILES}`)],
    ['Vota tu entry: a game file never calls the old entry API (`entryLegacy`, an `extra:` or `wrap:` option); it passes an EntrySpec.', /entryLegacy|\bentry\(S, \{[^}]*\b(extra|wrap):/, new RegExp(`${OUTSIDE}|${ENTRY}`)],
  ],
};
