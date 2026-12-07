// F8 of docs/ToDo/plano-biblioteca-padrao.md: ONE selector rule, <vp-switch> (shared/switch.component.ts, docs/design.md §7.2, decision D3).
// Up to four short choices without counts are a segmented control, more are a dropdown, the same on a PC and a phone. A screen never
// picks the look (no `wide=` / `caption=`), never hand-builds a `.choice` row to switch a view or sort a list, never uses a bare <select>.
// `.choice` stays only inside a filter bar (shared/filters) and in the Vota tu / O que defendem games, which have their own markup.
const OK_CHOICE = /(^|\/)(shared\/(filters|ui)\/|shared\/switch\.component\.ts|features\/(vota-tu|defendem)\/)/;
const OK_SELECT = /(^|\/)(shared|features\/vota-tu)\//;

export default {
  banned: [
    ['<vp-switch> has no `wide=` or `caption=`: its look follows the one rule of docs/design.md §7.2 (segmented control up to 4 short choices, else a dropdown).',
      /<vp-switch[^>]*\b(wide|caption)=/, null],
    ['A choice between views, or a sort order, is <vp-switch>, never a hand-built .choice / .choice-row (docs/design.md §7.2).',
      /class="choice(-row)?["\s]/, OK_CHOICE],
    ['A choice is <vp-switch> (a dropdown when it has many options), never a bare <select> (docs/design.md §7.2).',
      /^(?!\s*(\*|\/\/|\/\*|<!--)).*<select\b/, OK_SELECT]
  ]
};
