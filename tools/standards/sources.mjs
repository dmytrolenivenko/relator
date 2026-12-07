// F5 + F6 of docs/ToDo/plano-biblioteca-padrao.md: ONE section heading and ONE source chip, the same on every screen (docs/design.md §7.1, §7.8).
// - A section heading is <vp-section-head> (shared/ui/section-head.component.ts): title · small qualifier · (i) | tools · «Fontes». Nobody writes
//   `.section-head` by hand, so no screen can put the year in the title, the (i) in another place or the chip somewhere else.
// - The chip says «Fontes» (decision D4), always. It stands in the heading's `[src]`, in the L3 head, in a card's foot, or alone in a
//   `<p class="strip-src">` under a strip / a count line / a block (right-aligned). Never inside a sentence, a count line, a strip cell or a row.
// - A page's last line says «Dados: …» (`.updated`, vp-fin-next), never «Fontes: …» (that word is the chip's).
import fs from 'node:fs';

const OK_CHIP = /(^|\/)(shared\/(ui|l3)\/|deputies\/deputy-card|core\/provenance\/)/;

export default {
  banned: [
    ['A section heading is <vp-section-head> (title, note, [info], [tools], [src]), never a hand-written .section-head (docs/design.md §7.1).',
      /class="section-head/, /(^|\/)shared\/ui\/section-head\.component\.ts$/],
    ['«Fontes» is <vp-src> in a section heading (`[src]`), the L3 head, a card foot, or alone in <p class="strip-src">: never loose in a count line, strip cell or sentence (docs/design.md §7.8).',
      /^(?!.*class="strip-src).*<vp-src/, rel => OK_CHIP.test(rel)],
    ['A source chip is never a strip cell: put it in the heading or under the strip in <p class="strip-src"> (docs/design.md §7.4).',
      /class="src-cell"/, null],
    ['The chip says «Fontes» only: no «Fonte» / «Fontes (N)» button text (decision D4).',
      /<button[^>]*class="src"[^>]*>\s*Fonte\b(?!s\s*<)|>Fontes \(\{\{/, null],
    ['A page footer says «Dados: …», not «Fonte(s): …» (that word is the chip\'s; decision D4).',
      /(<vp-fin-next[^>]*>|class="updated">)\s*Fontes?:/, null],
  ].map(([rule, re, ok]) => [rule, re, typeof ok === 'function' ? { test: ok } : ok]),

  // A chip inside a paragraph (a hits line, a section note, a lede, a link row, a sentence) is the drift this phase removes: a line-based
  // rule cannot see a chip that sits on the line after its <p>, so look at the whole template.
  check(files, add, rel) {
    for (const f of files) {
      const r = rel(f);
      if (!/\.(ts|html)$/.test(r)) continue;
      // Placement (docs/design.md §7.8): a strip has no chip of its own (no [src] on it, no <p class="strip-src"> right after it); the chip is
      // the [src] of the heading of the section the strip opens, or of the L3 head.
      if (!/stat-strip\.component\.ts$/.test(r)) {
        const t = fs.readFileSync(f, 'utf8');
        const reStrip = /<vp-stat-strip\b[^>]*?\/?>(?:\s*<\/vp-stat-strip>)?\s*(<p class="strip-src")?/g;
        let k;
        while ((k = reStrip.exec(t))) {
          if (/\[src\]|\bsrc=/.test(k[0].split('>')[0]) || k[1])
            add('A key-numbers strip has no «Fontes» of its own: put the chip in the [src] of the vp-section-head of the section it opens, or in the vp-l3-head (docs/design.md §7.8).',
              f, t.slice(0, k.index).split('\n').length, k[0].slice(0, 80));
        }
      }
      if (OK_CHIP.test(r)) continue;
      const s = fs.readFileSync(f, 'utf8');
      const re = /<vp-src\b/g;
      let m;
      while ((m = re.exec(s))) {
        const before = s.slice(0, m.index);
        const p = before.lastIndexOf('<p'), li = before.lastIndexOf('<li');
        const openAt = Math.max(p, li);
        if (openAt < 0) continue;
        const tagEnd = s.indexOf('>', openAt);
        const tag = s.slice(openAt, tagEnd + 1);
        if (!/^<(p|li)[\s>]/.test(tag) || /strip-src/.test(tag)) continue;
        const close = s.slice(openAt).search(new RegExp(openAt === p ? '</p>' : '</li>'));
        if (close < 0 || openAt + close > m.index) {
          add('A chip is not inside a <p> or <li> (count line, note, sentence, cell): use the heading\'s [src] or <p class="strip-src"> (docs/design.md §7.8).',
            f, before.split('\n').length, tag);
        }
      }
    }
  }
};
