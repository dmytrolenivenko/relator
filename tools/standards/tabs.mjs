// Tabs (docs/design.md §7.0, §7.2): tabs that switch WHICH dataset or section a screen shows are <vp-tabs> (shared/ui/tabs.component.ts),
// the one underline look (`.vp-tabs` in styles.css). A choice that only changes how the same data is drawn is vp-switch. A screen never
// builds its own tab row: no `.view-tabs` / `.fin-tabs`, no role="tab" / role="tablist", no <nav class="...tabs">.
const OK = /shared\/ui\/tabs\.component\.ts/;

export default {
  banned: [
    ['Tabs are <vp-tabs> (shared/ui/tabs.component.ts), never a hand-built `.view-tabs` / `.fin-tabs` row (docs/design.md §7.0, §7.2).',
      /\b(view-tabs|fin-tabs)\b/, OK],
    ['Tabs are <vp-tabs>, not hand-written role="tab" / role="tablist" markup.', /role="(tab|tablist)"/, OK],
    ['A tab row is <vp-tabs>: no hand-written <nav class="…tabs"> (a choice of HOW to draw the same data is vp-switch).', /<nav\b[^>]*class="[^"]*tabs\b/, OK]
  ]
};
