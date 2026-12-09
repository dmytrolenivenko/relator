// F9 of docs/ToDo/plano-biblioteca-padrao.md: every detail page's head is <vp-l3-head> (shared/l3/l3-head.component.ts, docs/design.md §7.9),
// with the head's one «Fontes» (`[src]=`); a page never draws its own `header.head` or h1. Tema is a hub with no single receipt (§7.6): in
// the list below it is checked for the head only. The not-found branch keeps its plain h1 («… não encontrado/a»).
import fs from 'node:fs';

const PAGES = [
  // relative to web/src/app/features/
  'vote/vote.component.ts', 'initiatives/initiative.component.ts', 'influencia/hearing.component.ts', 'influencia/eu-org.component.ts',
  'entity/entity.component.html', 'contrato/contrato.component.ts', 'budget/budget-area.component.ts',
  'barometro/barometro-figure-page.component.ts', 'governo/ministro.component.ts', 'deputy/deputy.component.html',
  'party/party.component.html', 'temas/tema.component.ts'
];
const NO_SRC = /temas\/tema\.component\.ts$/;

export default {
  banned: [
    ['A detail page\'s «Copiar ligação» path starts with «/» (a path like \'ministro/x\' copies a broken link).', /\[path\]="'[a-z]/, null]
  ],
  check(files, add, rel) {
    for (const f of files) {
      const r = rel(f);
      if (!PAGES.includes(r.replace('app/features/', ''))) continue;
      const text = fs.readFileSync(f, 'utf8');
      const at = text.indexOf('<vp-l3-head');
      if (at < 0) { add('A detail page\'s head is <vp-l3-head>, never an own header (docs/design.md §7.9).', f, 1, 'no <vp-l3-head'); continue; }
      let end = at, q = false;
      for (; end < text.length; end++) { if (text[end] === '"') q = !q; else if (text[end] === '>' && !q) break; }
      const tag = text.slice(at, end + 1);
      const line = text.slice(0, at).split('\n').length;
      if (!NO_SRC.test(r) && !/\[src\]=/.test(tag)) add('The L3 head always carries its «Fontes»: <vp-l3-head [src]="…">.', f, line, tag);
      text.split(/\r?\n/).forEach((l, i) => {
        if (/<h1(?![^>]*>[^<]*n[ãa]o encontrad)/.test(l)) add('A detail page has no own <h1>: the name is the L3 head\'s title (the not-found branch keeps «… não encontrado»).', f, i + 1, l);
      });
    }
  }
};
