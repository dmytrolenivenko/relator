// Vota tu: the first screen of every game comes from features/vota-tu/vota-tu-entry.ts (design.md §13.1, plan F11).
// A game passes what is its own (floor, count, extra block, start action) and never retypes the hint, the title or the pickers.
// Allowed = «not a Vota tu file» and the entry template itself (vota-tu-shared.ts holds the picker builders the template calls).
const OUTSIDE = '^(?!.*features/vota-tu/)';
const ENTRY = 'vota-tu/vota-tu-entry\.ts$';
// Exception (design.md §7.0 «Game entry»): O teu percurso keeps its own entry layout and picker (`fieldBlock()` in vota-tu-percurso.ts); it never calls S.fieldPicker, so no rule above flags it, and none may force it onto entry().
export default {
  banned: [
    ['Vota tu entry: the hint wording lives in entryStatus() (vota-tu-entry.ts), never retyped in a game.', /Escolh(e|am) pelo menos \d|Escolh(e|am) pelo menos (um|uma) (tema|partido)|Junt(a|em) outro tema/, new RegExp(`${OUTSIDE}|${ENTRY}`)],
    ['Vota tu entry: no per-game hint paragraph or title block; the status line is the shared `.ready p`, the title the game\'s question (entry()).', /class="mini-count"|class="mini-h"|class="intro"><h1/, null],
    ['Vota tu entry: the pickers are drawn by entry() only (vota-tu-entry.ts).', /\bS\.(fieldPicker|importa)\(/, new RegExp(`${OUTSIDE}|${ENTRY}`)],
  ],
};
