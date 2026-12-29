/*
 * «A tua vida primeiro» (docs/arquivo/plano-vida-primeiro.md): the first screen of a Vota tu game asks what weighs on the reader's life,
 * not which parliamentary committee. Eight life cards = eight TAGS, only what weighs on most people; every other theme stays behind
 * «Escolher por tema». Each card is a FIXED table, reviewed by a person: the programme topics it opens (ids in programas/defendem.json),
 * the game's theme picks (pick keys as `inPick` reads them, `tema:sub`) and the TITLE rule (`match`) that tags a law. A law carries the
 * official theme (its committee) AND zero, one or several tags: the theme is wide, the tag is what the law is about. No AI, no guessing
 * at runtime; the rules are pinned on real titles in tools/test/vota-tu-vida.test.mjs.
 *
 * Privacy: the picks live in the game's own state on this device only; never in track(), never in a share image.
 */

export interface LifeCard {
  /** Stable id, saved with a journey. */
  id: string;
  /** Shown before the label. */
  icon: string;
  label: string;
  /** Programme topics, the most common worry first. */
  topics: readonly string[];
  /** The game's theme picks (`tema:sub`) whose laws the cards are dealt from, first one first. */
  picks: readonly string[];
  /**
   * The TAG rule: what the card is about, read on a law's official title. A committee is too wide (the justice committee also holds
   * animals and elections), so a picked card puts the laws whose title matches first, and «O teu percurso» deals only those. A law may
   * match several cards (the minimum wage is Salário and Reforma). Reviewed by hand, like the rest.
   */
  match: RegExp;
  /**
   * What the card is NOT about although its words appear (checked after `match`): a professional order under Saúde, a teachers' career
   * under Salário, an animal crime under Segurança. Found by the 2026-11-20 panel run (docs/ToDo/plano-percurso-pontos.md §6c).
   */
  not?: RegExp;
}

/** The ids of the immigration words, shared: an immigration law is Imigração, not Segurança (detention centres, asylum courts). */
const IMIGRACAO = /(lei|aquisi[çc][ãa]o|perda|atribui[çc][ãa]o) da nacionalidade|nacionalidade portuguesa|estrangeiros\b|imigra|asilo|\bAIMA\b|\bmigra[çn]|\bmigrantes|refugiad|ap[áa]trid|autoriza[çc](ão|ões) de resid|\bvistos? (gold|de trabalho|de resid|para)|\bvistos gold|fronteira|reagrupamento familiar|prote[çc][ãa]o internacional|Instala[çc][ãa]o Tempor[áa]ria/i;

export const VIDA: readonly LifeCard[] = [
  { id: 'casa', icon: '🏠', label: 'Casa', topics: ['habitacao.rendas', 'habitacao.compra'], picks: ['economia:habitacao'],
    match: /habita[çc]|arrend|\brendas?\b|inquilin|senhori|despejo|alojamento local|im[óo]veis (devolutos|p[úu]blicos)|cr[ée]dito [àa] habita|\bIMT\b|\bIMI\b|ocupa[çc][ãa]o (ilegal|abusiva)|condom[íi]n|propriedade horizontal|reabilita[çc][ãa]o urbana/i,
    not: /mais[- ]valia|coisa im[óo]vel indivisa/i },
  { id: 'saude', icon: '🩺', label: 'Saúde', topics: ['saude.sns', 'saude.primarios', 'saude.urgencias'], picks: ['social:saude'],
    match: /sa[úu]de|\bSNS\b|m[ée]dic[oa]s?\b|hospita|urg[êe]nci|enferm|farm[áa]c|medicament|doen[çc]a|doentes?\b|utentes?\b|\bINEM\b|dentist|paliativ|\bparto\b|gr[áa]vid|oncol[óo]g|atestados? multiuso|toxicodep|obst[ée]tric/i,
    not: /Ordem dos|lotari|anima(l|is)|lei penal|C[óo]digo Penal|subs[íi]dio de doen[çc]a|direitos laborais|dador de sangue|d[áa]diva (regular )?de sangue|jogos de azar|C[óo]digo do Trabalho|agressores|mobilidade por doen[çc]a|seguran[çc]a e sa[úu]de no trabalho|veterin[áa]ri/i },
  { id: 'salario', icon: '💶', label: 'Trabalho e custo de vida', topics: ['trabalho.salarios', 'economia.energia', 'economia.consumidores'], picks: ['social:trabalho', 'economia:economia'],
    match: /sal[áa]ri|remunera[çc]|retribui[çc]|trabalhador|C[óo]digo do Trabalho|rela[çc](ões|ão) (de trabalho|laborais?)|direitos laborais|\bemprego|desemprego|hor[áa]rio de trabalho|per[íi]odo normal de trabalho|\bf[ée]rias|\bturnos?\b|precari|contrato de trabalho|subs[íi]dio de (refei[çc]|alimenta|turno|desemprego|doen[çc]a)|baixa m[ée]dica|teletrabalho|\bg[áa]s\b|\bGPL\b|eletricidade|tarifa social|cabaz|consumidor|\bpre[çc]os?\b|infla[çc]|reduflação|passe de transportes|transportes (p[úu]blicos|coletivos)|bombeir|desgaste r[áa]pido|subs[íi]dio de risco|\bsuplemento/i,
    not: /docente|professor|seguros? de sa[úu]de aos animais|dador de sangue|d[áa]diva (regular )?de sangue|investiga[çc]|Administra[çc][ãa]o P[úu]blica|\bPRR\b|\bPSP\b|\bGNR\b|pol[íi]cia|militar|antigos combatentes|trabalhadores-estudantes|abono|presta[çc](ão|ões) social|pens(ão|ões)|reforma|contraordena[çc]|trabalhadores m[óo]veis|direito ao esquecimento/i },
  { id: 'impostos', icon: '🧾', label: 'Impostos', topics: ['financas.irs'], picks: ['estado:financas'],
    match: /\bIRS\b|\bIRC\b|\bIVA\b|\bIMI\b|\bIMT\b|\bIUC\b|\bISP\b|imposto|tributa[çc]|\bfiscal\b|\bfiscais\b|\bderrama|benef[íi]cios fiscais|dedu[çc](ão|ões) (à coleta|espec[íi]fica|por dependentes)|quociente familiar|mais[- ]valias?|dedu[çc](ão|ões) de despesas|contribui[çc][ãa]o extraordin|taxa contributiva|\bfaturas?\b/i,
    not: /Tribunais|processos? judicia|justi[çc]a administrativa|jurisdi[çc][ãa]o administrativa|arbitragem|atletas|desportiv|anima(l|is)|bloqueio imposto|imposto pel[oa]s?\b|faturas? a (30 dias|fornecedores)|pagamento d[ae]s? faturas|cargos pol[íi]ticos|mecenato/i },
  { id: 'pensoes', icon: '👵', label: 'Reforma e idosos', topics: ['trabalho.pensoes'], picks: ['social:trabalho'],
    match: /\bpens(ão|ões|ao|oes|ionista)|reformad[oa]s?\b|idade (legal |normal )?(de|da) (acesso [àa] )?(reforma|pens)|direito [àa] reforma|reforma antecipada|aposenta[çc]|velhice|idos[oa]s?\b|s[ée]nior|pessoas? mais velhas|\blares?\b|apoio domicili|complemento solid|cuidador(es)? informa|envelhecimento|terceira idade/i,
    not: /trabalhadores-estudantes|docente|cargos pol[íi]ticos/i },
  { id: 'filhos', icon: '👶', label: 'Filhos e escola', topics: ['educacao.pre', 'educacao.escola'], picks: ['educacao:educacao'],
    match: /escola|ensino|pr[ée]-escolar|creche|\balun|professor|docente|educa[çc][ãa]o|educativ|manuais escolares|abono de fam[íi]lia|abono pr[ée]-natal|parental|matern|patern|\bcrian[çc]a|infância|natalidade|\bamas?\b|propinas|estudantes?|bolseiros|\bbolsas? de (estudo|ensino)|\bjovens?\b|mestrado|universi|\bmenores\b|(morte|falecimento) de (um )?menor\b|\bfilhos\b|progenitor/i,
    not: /atletas|desportiv|Execu[çc][ãa]o das Penas|registo civil|Direito de Autor|Defesa Nacional|Batalha d|\bdadores|reservas de sangue/i },
  { id: 'seguranca', icon: '🛡️', label: 'Segurança e justiça', topics: ['justica.policia'], picks: ['seguranca:justica'],
    match: /pol[íi]cia|\bPSP\b|\bGNR\b|for[çc]as de seguran|seguran[çc]a (p[úu]blica|interna|privada)|\bcrimes?\b|criminal|criminalidade|criminosa|C[óo]digo Penal|processo penal|penal\b|penais\b|\bpenas?\b|pris[ãa]o|prisional|reclus|viol[êe]ncia dom[ée]stica|viol[êe]ncia (no namoro|sexual|contra)|abusos? sexua|autodetermina[çc][ãa]o sexual|corrup[çc]|branqueamento|terroris|\barmas?\b|tr[áa]fico|Minist[ée]rio P[úu]blico|magistrad|tribunais judiciais|custas judiciais|acesso ao direito|videovigil|ocultação do rosto|flagrante delito/i,
    not: /anima(l|is)|zoofilia|\bpens(ão|ões)|equ[íi]deo|obst[ée]tric|v[íi]timas d[oe]s? inc[êe]ndio|\bIRS\b|tributa[çc]|Igreja|compensa[çc](ão|ões) (devidas|financeiras)/i },
  { id: 'imigracao', icon: '🌍', label: 'Imigração', topics: ['justica.imigracao'], picks: ['seguranca:justica'],
    match: IMIGRACAO }
];

/** Whether a law (by its official title) carries a card's TAG: its words, and none of the words it is not about. Immigration law is not Segurança. */
export const isAbout = (v: LifeCard, title: string): boolean =>
  v.match.test(title) && !(v.not?.test(title)) && !((v.id === 'seguranca' || v.id === 'salario') && IMIGRACAO.test(title)); // panel r16: an immigration law under «Trabalho»

/** At most this many life cards, as the theme pickers allow at most 3 themes. */
export const MAX_VIDA = 3;

export const lifeCard = (id: string): LifeCard | undefined => VIDA.find(v => v.id === id);

/** Toggle a life card in the reader's picks (in tap order), never more than `max`. Returns a new list. */
export function toggleLife(sel: readonly string[], id: string, max = MAX_VIDA): string[] {
  if (sel.includes(id)) return sel.filter(x => x !== id);
  return lifeCard(id) && sel.length < max ? [...sel, id] : [...sel];
}

/**
 * Round-robin over the picked cards, in tap order: every card's 1st item, then every card's 2nd, … Duplicates are dropped, and `ok`
 * decides on each item given what is already taken (a limit, a missing speaker). So three cards each get their first item in before
 * any card gets a second one.
 */
function roundRobin(lists: readonly (readonly string[])[], ok: (taken: readonly string[], x: string) => boolean): string[] {
  const out: string[] = [], depth = Math.max(0, ...lists.map(l => l.length));
  for (let k = 0; k < depth; k++) for (const l of lists) { const x = l[k]; if (x !== undefined && !out.includes(x) && ok(out, x)) out.push(x); }
  return out;
}

/** The game's theme picks of the life cards, round-robin in tap order, at most `max` (3, the games' limit). */
export function picksOfLife(ids: readonly string[], max = 3): string[] {
  return roundRobin(ids.map(id => lifeCard(id)?.picks ?? []), taken => taken.length < max);
}

/** The programme topics of the life cards, round-robin in tap order; `ok` holds the game's own limits (count, themes, speakers). */
export function topicsOfLife(ids: readonly string[], ok: (taken: readonly string[], topic: string) => boolean): string[] {
  return roundRobin(ids.map(id => lifeCard(id)?.topics ?? []), ok);
}

/** The life cards (of the reader's picks) a law's theme belongs to: why this card was dealt. */
export function lifeOfLaw(ids: readonly string[], inPick: (pick: string) => boolean): LifeCard[] {
  return ids.map(lifeCard).filter((v): v is LifeCard => !!v && v.picks.some(inPick));
}

/** The life cards (of the reader's picks) a law is about, by its title (`match`): the strict filter of «O teu percurso». */
export const cardsOfTitle = (ids: readonly string[], title: string): LifeCard[] => ids.map(lifeCard).filter((v): v is LifeCard => !!v && isAbout(v, title));

/** The TAGS of a law: the ids of every life card its official title is about, in card order. Empty = no tag (the theme still holds it). */
export const tagsOfTitle = (title: string): string[] => VIDA.filter(v => isAbout(v, title)).map(v => v.id);
