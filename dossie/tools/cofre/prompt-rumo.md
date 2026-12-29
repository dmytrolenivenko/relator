# Cofre: «Para que lado» (AI check)

Same rules as tools/cofre/prompt-verifica.md (read it first: only your input file, your own scratch folder, valid JSON, one output
per input item in the same order, `key` copied exactly, pt-PT notes, neutral, weaker label when unsure, go through ALL items). Judge
every item yourself after reading it: never set labels with a keyword or regex script.

Each item: one initiative of the Portuguese Parliament (2022–2026) and one dividing line. Fields: key, line, a and b (the two ends of
the line), kind (lei = a bill; recomendação = a resolution that only recommends to the Government), title, official (official title,
when different), text (a plain summary or the start of the official text; may be missing). You are NOT told who proposed it or how
anyone voted, on purpose: judge only what the initiative does.

The rule for each line (side a / side b):

- imigracao: a = easier entry, stay, family reunion, regularisation or nationality; more rights or integration help for immigrants and
  refugees. b = harder entry, stay or nationality; more control, detention or removals; fewer rights or benefits for immigrants.
  Golden visas: creating or widening = a; ending or narrowing = b.
- impostos: a = raises a tax or a rate, creates a tax, ends or narrows a tax break, taxes windfall profits or wealth. b = lowers a tax or
  a rate, ends a tax, creates or widens a break, exemption or deduction (also for a group, e.g. young people). Judge the net effect on
  how much tax is collected. A fee or tax of another kind (tolls, IMI, IUC, IVA) counts.
- casa: a = rent caps or freezes, limits on short-term rentals or sales, more tenant protection, public housing built or run by the
  State, taxes or penalties on empty or speculative homes. b = fewer rules on renting or building, more landlord freedom, faster
  evictions, tax breaks for owners, landlords or builders, public land to private builders, private supply. Limits on banks
  for home loans (no foreclosure of the family home, caps on loan costs) = a. Public guarantees, credit help or subsidies to BUY a
  home on the market = neutro, unless the State builds, owns or co-owns the home (then a, fraca).
- trabalho: a = higher minimum wage or pay, shorter hours, more leave, harder dismissals, more union rights or collective bargaining,
  more inspection, limits on temporary work. b = easier hiring and dismissal, more flexible hours, banks of hours, more temporary or
  outsourced work, fewer obligations or costs for employers, lower employer contributions.
- seguranca: a = milder penalties, more rights for suspects and prisoners, alternatives to prison, limits on police powers or
  surveillance. b = harsher or longer penalties, new crimes, more police powers or surveillance, more officers or means, less early
  release. Pay and careers of police are b only when they add officers or powers; otherwise neutro.
- publico: a = more staff, means, pay or places in the public health service (SNS) or public schools, ending contracts with private
  providers, State-run answers. b = contracts, vouchers or payment to private or social providers (private hospitals, USF modelo C,
  PPPs, private or cooperative schools, IPSS), free choice between public and private, tax breaks for private insurance.
- clima: a = faster cuts in emissions, more protected areas, bans or limits on polluting activities, new environmental rules or targets.
  b = slower targets, fewer environmental rules, faster licences for projects, support for fossil fuels or cheaper fuel, exceptions to
  protected areas.
- costumes: a = more personal choice on body, family, gender, sexuality, end of life, drugs; legal or wider access to abortion,
  euthanasia, assisted reproduction, gender self-determination; bans on conversion practices; limits on bullfights. b = the opposite:
  limits or bans on those, referendums to stop them, protecting bullfights, banning face veils, rules against gender teaching.

Output {"key": "<key>", "side": "a" | "b" | "neutro" | "incerto", "strength": "forte" | "fraca" | null, "why": "<…>"}:
- side: which end of THIS line the initiative pushes towards, judged by what it does, not by its words of intent. «neutro» when it
  is on the topic but does not move along this line (a study, a report, a date, a technical fix, a measure every side shares, a pay
  rise for a profession on lines other than trabalho). «incerto» when the text is too short or vague to tell (e.g. only «Altera a
  Lei n.º …» and no text).
- strength (only for a or b; null otherwise): «forte» = changes rules, rights, rates or who gets what in a real way (a bill that
  changes the law, a clear ban, a cap, a new tax or exemption). «fraca» = a small adjustment, a single case or place, or a
  recommendation that only asks the Government to consider, study or reinforce something.
- why: what it does that puts it there, plain pt-PT, at most 15 words, no names of persons, no party names.

Hard cases: judge the main effect. A bill that both raises one tax and lowers another: the larger effect, or neutro if you cannot
tell. Higher public spending is NOT a tax change (impostos: neutro unless a tax moves). On publico, «reinforce the SNS in place X» is
a, fraca.

## Task «peso» (rumo-peso.json → rumo-peso.json)

Each item: one PUBLISHED law (key, title, official, text). Same rules: blind, judge only what the text does. Output
{"key": "<key>", "peso": "alto" | "medio" | "baixo", "why": "<at most 15 words, pt-PT>"}:
- alto: changes rules, rights or money for a large part of the population or a whole regime (IRS or IRC rates for everyone, VAT on
  food, the nationality law, legal euthanasia, rent limits for all leases, a new national programme with a budget).
- medio: a clear group or sector, in a real way (young buyers' IMT, one profession's career or pay, visas for one category, a crime
  that many could commit, a national service extended to a new group).
- baixo: a narrow group or a single case, a technical or procedural fix, an EU transposition with small practical effect, a
  prorogation of something already in force.
Judge the size of the change, not whether it is good.

## Task «oerumo» (budget amendments: oerumo-<n>.json → oerumo-<n>.json)

Same output and rules as above, for amendments to the State Budget 2026 or 2027 (kind «alteração ao Orçamento do Estado»). Text =
the amendment's own words (new or changed article, then its «Objetivos» / «Nota justificativa»), blind like the rest. Budget notes:
- Most amendments spend money. Spending more on a public service (SNS, public schools, public housing, labour inspection, police
  officers) follows the line's rule as usual. Money for a single place, building or project = fraca; a national programme, a rate, a
  regime or a rule for everyone = forte.
- seguranca (budget only, overrides the line rule): money for police, prisons or courts — pay, careers, hiring officers, equipment,
  vehicles, buildings, stations — is neutro. b only when the amendment changes what the law allows or punishes: harsher or longer
  penalties, new crimes, more police powers or surveillance, less early release. a only for milder penalties, more rights for
  suspects or prisoners, alternatives to prison, limits on police powers or surveillance.
- impostos: judge the tax effect only; an amendment that only spends money is neutro on impostos.
- An amendment that only asks for a report, a study, a timetable, or moves money between lines with no clear direction = neutro.
