// No text under 12px (docs/design.md §2.2). Any `font-size` / `font:` shorthand under 12px in web/src fails.
// Not text, so not covered: icon boxes sized by width/height, and em/rem sizes (they follow a parent that is already >= 12px).
export default {
  banned: [
    ['No text under 12px (§2.2): raise to 12px or more. font-size / font: shorthand below 12px.',
      /font-size\s*[:=]\s*["']?\s*(\d|1[01])(\.\d+)?(px)?["'; }]|font\s*:[^;{}]*\b(\d|1[01])(\.\d+)?px/, null],
  ],
};
