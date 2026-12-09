// F10 of docs/ToDo/plano-biblioteca-padrao.md: every row that opens is the shared shell, <li vp-orow> + <vp-orow-name> (shared/orow/orow.component.ts;
// docs/design.md §7.3, §7.0): the chevron stands right after the name and is the shell's own button. A screen never draws its own open button
// (a `.toggle` box, a `button.row-btn`, a button row with a caret at the end), and the Prime Minister is a row of the Governo list, not a sentence above it.
export default {
  banned: [
    ['A row that opens is <li vp-orow> with <vp-orow-name>, never a hand-built stats-row / toggle / row-btn / pm-row (docs/design.md §7.3).',
      /class="([^"]*\s)?(stats-row|toggle|row-btn|pm-row)(\s[^"]*)?"/, null],
    ['A button row that opens something is a vp-orow, not a <button class="all"> with a caret (docs/design.md §7.3).',
      /class="all"[^>]*aria-expanded/, null],
    ['The chevron is the shell\'s button (vp-orow-name): no <span class="caret"> drawn by a screen.',
      /<span class="caret"/, null],
  ]
};
