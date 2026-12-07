// F7 of docs/ToDo/plano-biblioteca-padrao.md: ONE strip of key numbers and ONE kind of count tile (docs/design.md §7.4, §7.0).
// - A row of 2 to 4 numbers is <vp-stat-strip> (shared/ui/stat-strip.component.ts), fed `cells`. Its look is `.strip` in styles.css: up to
//   three cells in one row on a phone, four 2 x 2, one number size (24 PC / 22 phone). Nobody writes `.strip` by hand or re-styles it.
// - A count tile (`.wk-tile`, in `.wk-tiles`: equal columns) is always a button or a link: it opens a list. What only informs is not a tile.
const OK = /shared\/ui\/stat-strip\.component\.ts/;
const OK_CSS = /shared\/ui\/stat-strip\.component\.ts|(^|\/)styles\.css$/;

export default {
  banned: [
    ['A row of key numbers is <vp-stat-strip [cells]>, never a hand-built .strip (docs/design.md §7.4).',
      /class="strip(\s|")/, OK],
    ['<vp-l3-facts> and <vp-fin-counts> are gone: use <vp-stat-strip [cells]> (shared/ui/stat-strip.component.ts).',
      /<vp-(l3-facts|fin-counts)\b/, null],
    ['A strip is styled only in styles.css (one number size, one phone rule): no .strip / .counts / .strip-n / .strip-l rule in a component.',
      /^\s*\.(strip|counts|strip-n|strip-l)(?![\w-])[^{]*\{/, OK_CSS],
    ['A count tile (.wk-tile) is a <button> or an <a>: it opens a list. What only informs is not a tile (docs/design.md §7.4).',
      /<(div|span|li|p)\b[^>]*class="wk-tile\b/, null],
  ]
};
