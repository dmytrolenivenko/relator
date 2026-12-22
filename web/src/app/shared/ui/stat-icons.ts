/**
 * The symbol of a key-number cell (`vp-stat-strip`, docs/design.md §7.4). One rule for the whole app: the symbol says WHAT KIND of thing the
 * number is (people, a date, money, a vote…), never which section it came from. A cell may name its own (`StatCell.icon`); every other cell
 * gets the first rule below that matches its label, so a new strip needs no symbol work. Then the number itself decides where the words
 * only named a generic thing (contracts, procedures, a category…) or nothing: an amount in € is money, a share in % is a share. A share
 * of money («Gasto até outubro» 70%, «Peso no Orçamento» 4%) or of contracts late («mais de 30 dias até publicar» 20%) is a share too,
 * as «Sem concurso» 40% is: % beats € and the clock (the clock is for numbers in days or years).
 * A label with no match and a plain count gets the count (#). The symbols are the `s-*` keys of `ICONS` (core/ui/icon.component.ts). Order matters:
 * the first match wins.
 */
const RULES: [RegExp, string][] = [
  [/l[ií]der/, 's-star'],
  [/proposto por|pessoas envolvidas|acessos ao parlamento/, 's-people'],
  [/profiss/, 's-job'],
  [/situa[çc]/, 's-seat'],
  [/^idade/, 's-clock'],
  [/onde est[áa]|^a seguir|iniciativa agora/, 's-pin'],
  [/c[ií]rculo|munic[ií]pio/, 's-pin'],
  [/lista do parlamento|registados fora/, 's-flag'],
  [/^comiss/, 's-building'],
  [/^dos |^do valor|%/, 's-percent'],
  [/mediana|percentil|dias at[ée]|prazo|depois do previsto|\bsemanas\b|\bmeses\b|1\.[ªa] modifica/, 's-clock'],
  [/aprovad[oa]s? para|gasto|or[çc]amento|\bvalor\b|peso no|face a|^custos|receitas|contratos d[eao]s? (todos|minist|c[âa]maras)/, 's-euro'],
  [/audi[çc]|audi[êe]nc|ouvidos|pediram|organiza[çc][õo]es e pessoas/, 's-mic'],
  [/registo no|^data|^termina|no cargo desde|desde \d|at[ée] \d|fim previsto|a terminar|dados publicados|anos lidos|^ano\b|atualizad|^legislatura/, 's-date'],
  [/em discuss|perguntas|pareceres|consultas|opini[ãa]o/, 's-chat'],
  [/^projetos aprovados|^aprovad|^leis aprovadas/, 's-check'],
  [/rejeitad|sem resposta|sem vota|sem esta/, 's-cross'],
  [/votad|vota[çc]|resultado|na generalidade/, 's-vote'],
  [/aprovad|publicadas|conclu[íi]dos/, 's-check'],
  [/deputad/, 's-people'],
  [/minist[ée]rio|governo|organismos|entidades|compram|vendem|quem recebe|organiza[çc]|clientes|lobby|compradores/, 's-building'],
  [/contrato|concurso|procediment|acordo|crit[ée]rio|fornecedor|servi[çc]os|centralizado|ecol[óo]gic|fatores|abaixo de|atribu[íi]do|listas/, 's-doc'],
  [/ligadas/, 's-link'],
  [/iniciativa|projeto|proposta|\blei|leis\b|a caminho|^sobre/, 's-book'],
  [/categor/, 's-folder']
];

/** Symbols that only say «a thing was counted»: the number's own unit (€, %) says more. */
const GENERIC = new Set(['s-count', 's-doc', 's-folder', 's-link', 's-date']);

/** The `s-*` symbol for a cell with this label and number. */
export function statIcon(label: string, n = ''): string {
  const byLabel = RULES.find(([re]) => re.test(label.toLowerCase()))?.[1] ?? 's-count';
  const share = /^\s*[+−-]?\d[\d\s.,]*%/.test(n);
  if (share && (byLabel === 's-euro' || byLabel === 's-clock')) return 's-percent';
  if (!GENERIC.has(byLabel)) return byLabel;
  if (/€/.test(n)) return 's-euro';
  if (byLabel !== 's-date' && share) return 's-percent';
  return byLabel;
}
