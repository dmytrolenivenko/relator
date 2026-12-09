// F4 of docs/ToDo/plano-biblioteca-padrao.md: every «more / all / less» is ONE component, <vp-more> (shared/ui/more.component.ts),
// with one grammar (D5, docs/design.md §7.3): «Mostrar mais 10 · faltam 303» (in place), «Mostrar menos», «Ver todas as 45 votações ›»
// (another screen). A screen keeps its own state and only draws the button through vp-more. Vota tu has its own markup (own phase).
// Not matched on purpose: comments (they quote the old words with " "), the title clamp toggle (`clamp-toggle`: «Mostrar tudo / menos»
// of one long title) and an aria-label that names its row («Mostrar mais sobre X», the Governo / Deputados rows, F10).
const OK = /shared\/ui\/more\.component\.ts|features\/vota-tu\//;

export default {
  banned: [
    ['A «more / all / less» button or link is <vp-more> (shared/ui/more.component.ts), never a hand-written .more / .fl-more / .more-phone / .foot-more (docs/design.md §7.3).',
      /<(button|a)\b[^>]*class="(more|fl-more|more-phone|foot-more)["\s]/, OK],
    ['The words of a «more / all / less» come from <vp-more>: «Mostrar mais N · faltam M», «Mostrar menos», «Ver todas as N … ›». Do not type them.',
      /^(?!\s*(\*|\/\/|\/\*))(?!.*clamp-toggle).*[>'`]\s*(Mostrar\s+(mais|menos|tod[ao]s|só)\b(?!\s+sobre)|Ver\s+(mais|menos|só)\b|Ver\s+tod[ao]s\s+(as\s+|os\s+)?(\(|\{\{|\d))/, OK],
    ['A «faltam N» left-count is drawn by <vp-more>, not typed.', /<span>\s*faltam?\b/, OK]
  ]
};
