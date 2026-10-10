/**
 * Every flag the daily run can raise, and every sentence about it: the site notice, the page notes and the
 * lines of the GitHub issue / Actions log. Words only: when a flag is raised, and with which values, is
 * decided in tools/*.mjs. To add a flag: an entry here, then raise it in the script.
 *
 * Read by the site and by tools/lib/flags.mjs (Node imports this file as is: plain values, no imports).
 *
 * Template syntax (flag-text.ts):
 *   {name}          a value of the flag; on the site a date "2026-10-02" reads 02-10-2026
 *   {name|text}     the value, or the text when the flag has none
 *   {n#one|many}    the number and its word: "1 deputado", "2 deputados"
 *   [ ... ]         left out when a {name} inside has no value
 *   [?name ...]     only when the flag's name is true (the first space ends the name)
 *   *text*          bold (site only)
 *   <text>          the official link of the line (site only)
 * A {name} without a value outside [ ... ] is a sentence with a hole: the line is not shown, and
 * tools/check-flags.mjs fails the TEST build.
 */

/** The notice groups: what kind of doubt the flags in each group are about. */
export const FLAG_GROUPS = {
  /** A value that changed against the previous version of the official file. */
  changed: {
    lead: 'Alguns valores mudaram, face à versão anterior dos ficheiros oficiais, mais do que os limites que o programa verifica. Mostramos os dados tal como foram publicados.',
    close: 'Uma mudança destas pode ser real ou vir do próprio ficheiro. Pode valer a pena confirmar em <parlamento.pt ↗>.'
  },
  /** The official file disagrees with itself today. */
  contradicts: {
    lead: 'Nalguns casos, o ficheiro oficial dá valores que não concordam entre si. Não escolhemos entre eles.',
    close: 'Pode valer a pena confirmar em <parlamento.pt ↗>.'
  },
  /** A record the rules cannot read: left out (or without the value), never guessed. */
  unreadable: {
    lead: 'Alguns registos do ficheiro oficial não têm o formato que as nossas regras leem. Não adivinhamos: ficam de fora, ou sem o valor ilegível, até o ficheiro ser corrigido.',
    close: 'Pode valer a pena confirmar em <parlamento.pt ↗>.'
  }
};

export type FlagGroup = keyof typeof FLAG_GROUPS;

export interface FlagEntry {
  group: FlagGroup;
  /** One line in the site notice. */
  notice: string;
  /** One line in the GitHub issue and the Actions log (values as in the data, dates as in the file). */
  issue: string;
  /** The note on the flagged value's own page, when it has one. */
  page?: string;
}

export const FLAGS = {
  'seats-total': {
    group: 'changed',
    notice: 'Deputados contados no ficheiro atual: {now}; eram {was} na versão de {wasDate|data desconhecida}.',
    issue: 'seats-total: {was} ({wasDate|?}) → {now}'
  },
  'party-seats': {
    group: 'changed',
    notice: 'Lugares de {party}: {now} no ficheiro atual; eram {was} na versão de {wasDate|data desconhecida}.',
    issue: 'party-seats {party}: {was} ({wasDate|?}) → {now}'
  },
  register: {
    group: 'changed',
    notice: 'Partidos no registo do Tribunal Constitucional: {now}; eram {was} na versão de {wasDate|data desconhecida}.',
    issue: 'register: {was} ({wasDate|?}) → {now}'
  },
  leaders: {
    group: 'changed',
    notice: 'Líderes parlamentares indicados no ficheiro atual: {now}; eram {was} na versão de {wasDate|data desconhecida}.',
    issue: 'leaders: {was} ({wasDate|?}) → {now}'
  },
  bios: {
    group: 'changed',
    notice: 'Deputados com biografia no ficheiro atual: {now}; eram {was} na versão de {wasDate|data desconhecida}.',
    issue: 'bios: {was} ({wasDate|?}) → {now}'
  },
  glossary: {
    group: 'changed',
    notice: 'Termos no glossário oficial: {now}; eram {was} na versão de {wasDate|data desconhecida}.',
    issue: 'glossary: {was} ({wasDate|?}) → {now}'
  },
  'vote-gone': {
    group: 'changed',
    notice: 'A votação {vote}[ ({date})] deixou de constar do ficheiro oficial; estava na versão de {wasDate|data desconhecida}.',
    issue: 'votação {vote} ({id}, {date|?}) já não está no ficheiro (estava no de {wasDate|?})'
  },
  'vote-changed': {
    group: 'changed',
    notice: 'A votação {vote}[ ({date})] mudou no ficheiro oficial desde a versão de {wasDate|data desconhecida}' +
      '[?resultChanged : era {wasResult|sem resultado}, agora {nowResult|sem resultado}.][?onlyLine  (posições dos partidos).]',
    page: 'Esta votação mudou no ficheiro oficial. Na versão[ de {wasDate}]: ' +
      '[?resultChanged resultado *{wasResult|sem resultado}*][?bothChanged ; ][?lineChanged linha oficial «{wasLine|—}»]. ' +
      'Mostramos o que o ficheiro diz agora. Pode ser uma mudança real ou um erro no ficheiro oficial. Confirmar em <parlamento.pt ↗>.',
    issue: 'votação {vote} ({id}, {date|?}) mudou desde o ficheiro de {wasDate|?}: {wasResult|—} → {nowResult|—}[?lineChanged ; linha oficial diferente]'
  },
  'final-results-differ': {
    group: 'contradicts',
    notice: '<{initiative}>: as votações finais globais têm resultados diferentes ({results}). ' +
      'Não mostramos um resultado final[?law  nem a contamos nos projetos de lei aprovados ou rejeitados].',
    issue: '{initiative} ({id}): votações finais globais com resultados diferentes: {votes}'
  },
  unreadable: {
    group: 'unreadable',
    notice: '<{what}>: {reason}.',
    issue: 'unreadable {what} ({id}): {reason}'
  },
  deputy: {
    group: 'changed',
    // One line per activity list (flags.service.ts, deputyLists): down / up are deputies, hasDown / hasUp / both say which parts apply.
    notice: '{label}: a contagem [?hasDown desceu para menos de metade em {down#deputado|deputados}][?both  e ][?hasUp passou a mais do dobro em {up#deputado|deputados}]; ' +
      'cada página indica o valor anterior.',
    page: '*{label}:* na versão anterior do ficheiro oficial[ ({wasDate})] eram {was}; agora são {now}. ' +
      'Pode ser uma mudança real ou um erro no ficheiro oficial. <Confirmar em parlamento.pt ↗>',
    issue: '{name} ({id}) {list}: {was} ({wasDate|?}) → {now}'
  }
} satisfies Record<string, FlagEntry>;

export type FlagCode = keyof typeof FLAGS;
