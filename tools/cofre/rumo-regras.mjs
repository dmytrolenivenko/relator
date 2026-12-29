/*
 * «Para que lado»: the crucial dividing lines. Each line has two ends, «a» (left on the strip) and «b» (right on the strip).
 * Each initiative of a line's topics gets one side from an AI reading of its own text, blind (no author, no votes).
 * The ends are written as what the rule does, never as a party or camp.
 */
export const LINES = [
  { id: 'imigracao', topics: ['imigracao'], label: 'Imigração', icon: '🌍', a: 'mais aberta', b: 'mais restritiva',
    rule: 'a = easier entry, stay, family reunion, regularisation or nationality; more rights or integration help for immigrants and refugees. b = harder entry, stay or nationality; more control, detention or removals; fewer rights or benefits for immigrants. Golden visas: creating or widening = a; ending or narrowing = b.' },
  { id: 'impostos', topics: ['impostos'], label: 'Impostos', icon: '🧾', a: 'mais imposto', b: 'mais alívio fiscal',
    rule: 'a = raises a tax or a rate, creates a tax, ends or narrows a tax break, taxes windfall profits or wealth. b = lowers a tax or a rate, ends a tax, creates or widens a tax break, exemption or deduction (also when aimed at a group, like young people or families). Judge the net effect on how much tax is collected.' },
  { id: 'casa', topics: ['casa'], label: 'Habitação', icon: '🏠', a: 'mais Estado e regras', b: 'mais mercado',
    rule: 'a = rent caps or freezes, limits on short-term rentals or sales, more tenant protection, public housing built or run by the State, taxes or penalties on empty or speculative homes. b = fewer rules on renting or building, more landlord freedom, faster evictions, tax breaks for owners, landlords or builders, selling or handing public land to private builders, private supply. Limits on banks for home loans = a; State help to BUY on the market = neutro.' },
  { id: 'trabalho', topics: ['salario'], label: 'Trabalho', icon: '💶', a: 'mais proteção', b: 'mais flexível',
    rule: 'a = higher minimum wage or pay, shorter hours, more leave, harder dismissals, more union rights or collective bargaining, more inspection, limits on temporary work. b = easier hiring and dismissal, more flexible hours, banks of hours, more temporary or outsourced work, fewer obligations or costs for employers, lower social contributions for employers.' },
  { id: 'seguranca', topics: ['seguranca'], label: 'Segurança e penas', icon: '🛡️', a: 'mais garantias', b: 'mais duro',
    rule: 'a = milder penalties, more rights for suspects and prisoners, alternatives to prison, limits on police powers or surveillance. b = harsher or longer penalties, new crimes, more police powers, more surveillance, more police officers or means, less early release. Pay and careers of police are b only when they add officers or powers; otherwise neutral.' },
  { id: 'saude', ai: 'publico', topics: ['saude'], label: 'Saúde', icon: '🩺', a: 'mais serviço público', b: 'mais privado e social', rule: 'a = more staff, means, pay or places in the public health service (SNS) or public schools, ending contracts with private providers, State-run answers. b = contracts, vouchers or payment to private or social providers (private hospitals, USF modelo C, PPPs, private or cooperative schools, IPSS), free choice between public and private, private insurance tax breaks. Neutral when the item is about something else (curriculum, a disease, a rule for everyone).' },
  { id: 'escola', ai: 'publico', topics: ['filhos'], label: 'Escola e filhos', icon: '🎒', a: 'mais serviço público', b: 'mais privado e social', rule: 'a = more staff, means, pay or places in the public health service (SNS) or public schools, ending contracts with private providers, State-run answers. b = contracts, vouchers or payment to private or social providers (private hospitals, USF modelo C, PPPs, private or cooperative schools, IPSS), free choice between public and private, private insurance tax breaks. Neutral when the item is about something else (curriculum, a disease, a rule for everyone).' },
  { id: 'clima', topics: ['clima'], label: 'Clima e ambiente', icon: '🌱', a: 'mais ambição', b: 'mais flexível',
    rule: 'a = faster cuts in emissions, more protected areas, bans or limits on polluting activities, new environmental rules or targets. b = slower targets, fewer environmental rules, faster licences for projects, support for fossil fuels or cheaper fuel, exceptions to protected areas.' },
  { id: 'costumes', topics: ['costumes'], label: 'Costumes', icon: '⚖️', a: 'mais liberal', b: 'mais conservador',
    rule: 'a = more personal choice on body, family, gender, sexuality, end of life, drugs; legal or wider access to abortion, euthanasia, assisted reproduction, gender self-determination; bans on conversion practices; limits on bullfights. b = the opposite: limits or bans on those, referendums to stop them, protecting bullfights, banning face veils, rules against gender teaching.' },
];
export const LINE = Object.fromEntries(LINES.map(l => [l.id, l]));
/** The line the AI read: health and school share one reading («publico»: public vs private provision). */
export const aiLine = l => LINE[l].ai || l;
/** The lines an initiative belongs to, from its topics. */
// An item tagged both health and children (e.g. childbirth rights) is a health item, not a school one (hand check 2026-12-29).
export const linesOf = topics => LINES.filter(l => l.topics.some(t => topics.includes(t)) && !(l.id === 'escola' && topics.includes('saude'))).map(l => l.id);
