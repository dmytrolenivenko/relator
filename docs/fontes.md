# Relator.pt: where the data comes from

Every official source Relator uses or plans to use, how stable it is, and how it is read. **What Relator is:**
[`produto.md`](produto.md). **What it does with the data:** [`funcionalidades.md`](funcionalidades.md). **How each
value is proved:** [`verificabilidade.md`](verificabilidade.md). Where each source goes on its way to the screen: [`fluxos/data-flow.html`](fluxos/data-flow.html).

All sources were fetched on **21 Oct 2026** with curl / node. Re-check a source before building on it.

**Entry rule:** a source goes in only if it can be **found, fetched and read with no person in the loop**, and
**joined only on an official key**. A source only a person can find, read or match is left out (section 5).

---

## 1. How to build a stable API on sources that are not stable

Almost no Portuguese source is a real API. Most are files on dados.gov.pt: the platform is stable (udata, `/api/1/`,
`/api/2/`), but file URLs change on every upload, slugs are renamed (BASE every year) and publishers re-create
datasets. So:

1. **Pin the dataset id**, never the slug or file URL. If a dataset is re-created, find it by organisation id + title
   pattern; stop the run if nothing or more than one matches.
2. **Pick files by name pattern, read them by a fixed rule** (sheets, header row, columns); a missing sheet or column
   stops the run, as `tools/votes.mjs` already does.
3. **Keep each file's SHA-256 in its receipt** (the existing receipt system; no copy of the file is published). Relator's API serves *our*
   normalised, versioned data: a source changing shape stops our build, never a client's integration.

**Admission test (22 Oct 2026).** A source goes in only if it passes all four, each **measured**, never assumed.
More sources is not the goal: each admitted source costs a licence answer, a set of rules and a set of stop checks
that must be kept alive, so sources are added one release at a time.

1. **Reliable:** an official publisher, with figures that reconcile with its own totals (a source we cannot reconcile,
   such as the PRR total today, waits).
2. **Stable:** a pinned dataset id, a fixed rhythm, a format that has not changed shape; no public-token or
   anti-bot workaround that the publisher can close tomorrow (or, if it is one, it is Tier 2 with a loud stop).
3. **Automatic:** read by a fixed rule, no person at any step, no hand-made list of pages, no heuristic, no
   matching by name (`produto.md` §2 rule 3).
4. **True:** no personal data stored, no double counting we cannot remove, no claim beyond what the file says; a
   self-reported source with known errors (IGF) is flagged and goes last.

---

## 2. Tier 1: automatable today

| Source | Owner | Gives | Key | Format, rhythm | Locator |
|---|---|---|---|---|---|
| Portal BASE contracts | IMPIC | Every public contract 2012–2026 | NIF (both sides), CPV, idcontrato | JSON zip + xlsx, weekly, other-pd | dados.gov.pt `66d72d488ca4b7cb2de28712` (in use, `tools/derived.mjs` only since 1 Nov 2026: `tools/contracts.mjs` and its `contratos/<ano>.json` totals were retired, nothing on the site read them) | **Has a company-size field (`adjudicatarioPMEs`), not used: filled on 1–5% of 2022–2023 contracts then 75–88%, and inconsistent for the same supplier (`dinheiro/build-spec.md` B5).** **Also read since 1 Nov 2026:** `TipoCriterioAdjudicacao` (price alone vs several factors; 99.1% filled in 2025; B16 and the buyer pages), `dataFechoContrato` (the reported close; 39.7% of 2022 contracts, 20.5% of 2025; B14), `tipoFimContrato` (how a contract ended: ~1,000–1,600 a year resolved, revoked, annulled or refused a visa; entity pages), `DescrAcordoQuadro` (the framework's name, on every row with a `numAcordoQuadro`) and `linkPecasProc` (tender documents, ~50% filled, linked only when an http(s) address). **Not used:** `PrecoTotalEfetivo` (0 on open contracts, typo outliers). **Shape changed on 8 Nov 2026 (the zips of 2022–2026 were republished):** `adjudicante` / `adjudicatarios` are lists of objects (`nifEntContrato`, `descEntContrato`, …) instead of "NIF - name" text; `cpv` is gone, `CPV` is a list of `{cpvID, cpvdescricao, CPVObjeto}` (the one marked «Principal» is the contract's code; 248,193 of 248,197 rows of 2025 have exactly one); `TipoCriterioAdjudicacao` is gone, the criterion sits on each of `Lotes[]` (`criterioAdjudicacaoTipo`; 43 contracts of 2025 have lots that disagree: counted apart); `Lotes` is always a list (the entries numbered "0" without a name are the criterion's factors, not lots); `adjudicatarioPMEs` is gone (a per-party `adjudicatarioPME` is empty, and the field is not used anyway); dates are `yyyy-mm-dd`; new, unused: `compraConjunta`, `TipoMEC`, `entidadesConvidadas`, `CausasAlteraPrazo`, `CausasAlteraPreco`, `IDAnuncio`, `estadoContrato`, `precoEstimadoProc`, `ocorrencias`. `concorrentes`, `tipoFimContrato`, `localExecucao`, the modifications (`modcontrats`, still dd/mm/yyyy) and the CPV list did not change. `lib/base.mjs` reads **both shapes** (`normaliseContract`, tested on 7 real rows in `tools/test/new-schema-sample.json`) and stops with "the file's shape changed (…)" on a third one, instead of a misleading "100% of suppliers have no NIF". |
| Portal BASE announcements | IMPIC | Tender notices 2012–2026 (open tenders only, with deadline, CPV and base price; **no outcomes**: nothing says annulled or deserted. Replaces reading DR Série II for open tenders, not for outcomes) | NIF, CPV, nAnuncio | JSON + xlsx, weekly | `66d72fbc58cd7a63dae28712`  **In use since 26 Oct 2026 (D8, `tools/concursos.mjs`): 25 609 notices in 2026, 1 074 open on 26 Oct; 94% of change notices join their procedure.** Since 1 Nov 2026 also `PrazoPropostas` (days for proposals; equal to deadline minus publication on every 2026 notice; median 14, p10 6, p90 30 over 22 589 procedures). |
| Portal BASE modifications | IMPIC | Contract modifications 2012–2026: new cumulative price, term, legal ground, date (**added 22 Oct 2026, measured by 001**) | idcontrato (100% join to the contracts) | JSON per contract year, weekly, other-pd; keyed by the **contract's** year | dados.gov.pt `668d65dbcb1b953e80198435` (in use: `modcontrats2022…2026.json`, every contract year read, since 1 Nov 2026; 2024–26 before. 2022: 10,646 rows on 7,071 contracts, 2023: 13,775 on 8,959, all joined) |
| PRR entities and projects | Recuperar Portugal | 782k entity rows (beneficiary / intermediary / supplier, contracted, paid), 387k projects | NIF ↔ cd_projeto | xlsx, daily, licence "notspecified" | `6717dca11b0eaad60ac5008f`, `6717dcff1b0eaad60ac50090` | **Flag: the total is not reconciled with the official figure (~€24.5bn final + direct by our count vs ~€22bn planned); count the final beneficiary only.** **In use since 26 Oct 2026 (D4, stage of `tools/derived.mjs`): final + direct beneficiaries only = 25,0 mil M€ contracted, 15,4 paid, which matches the ~24.5bn noted above; the intermediary rows carry the same money again.** Projects: `6717dcff1b0eaad60ac50090`. Since 1 Nov 2026 also read: `localizacao_sede` (entities: the beneficiary's head-office concelho, 306 names + «Nacional»; Calheta and Lagoa name two municípios each and stay unattributed), and per project `valor_aprovado`, `valor_pago`, `emprestimos` (496 loans, 3,64 mil M€), `dt_prevista_conclusao`, `dt_efetiva_conclusao` (list of 27 Oct 2026: 46 881 of 301 806 finished projects ended after the planned date; 80 548 of 85 143 unfinished are past it). `sumario` is never read (free text, may name people) |
| PT2030 operations | AD&C | 24.5k operations, amounts, place; individuals already anonymised | NIF, operation code | xlsx, monthly, "notspecified" | `672265cd9e435b9467b89ded`  **In use since 26 Oct 2026 (D4): 14,5 mil M€ EU fund approved, 5,5 paid.** Since 1 Nov 2026 also `Custo Total Elegível Aprovado` / `Executado`: 22,95 mil M€ approved, 7,10 executed (30,9%, list of 30 Sep 2026). The actual end date is filled on 5,6% of operations: not used. |
| PT2020 (closed) | AD&C | 175k beneficiaries 2014–2020 | NIF, operation code | xlsx, final, CC-BY | `60255885454ae3372d0acac7` |
| Subsidies and benefits (Lei 64/2013) | IGF | Every subsidy from a public body to a private entity (213k rows in 2025) | NIF (both sides) | ODS, yearly (~March), new dataset each year | organisation `inspecao-geral-de-financas-autoridade-de-auditoria` | **Flag (001): self-reported, IGF disclaims errors; Açores mostly missing; 31% of rows are people; 8.5% identical rows; mixes cash, guarantees and use of spaces; can repeat PRR/PT2030 money. Last, flagged, or skipped.**
| Budget, accounts, execution | Entidade Orçamental | OE, CGE, monthly execution by classification, 2021→ | classification codes | xls, CC-BY | organisation `5ae97f98c8d8c915d5faa3b5` (in use) |
| State Budget amendments | Assembleia da República (dataset "Orçamento do Estado") | Every amendment to each State Budget: who proposed it, official state (approved, in part, rejected, withdrawn…), each group's vote, the official PDF. **No amount field** (`ProgramasMedidas`/`Medidas_Programas` empty on all 2,193 of OE 2026): euros only in each PDF, so not read | amendment ID; party code | JSON per budget (`OEPropostasAlteracao<ano>Or_json.txt`) in the legislature folder, AR licence | `Cidadania/Paginas/DAOE.aspx`, found by `arFolder` (in use: `tools/amendments.mjs`, D1.1). **Since 1 Nov 2026 every amendment is published, not only the approved ones** (measured on OE 2026: 2,193 = 170 approved or in part + 1,978 rejected, all with their `Votacoes`, + 45 never voted: 37 Retirado(a), 7 Não Admitida, 1 Prejudicado(a)), with `Tipo` (6 values: Aditamento (Artigo PPL) 1,774, Aditamento (Números e Alíneas) 213, Substituição 177, Por Definir 15, Eliminação 12, Aditamento (Artigo Outros Diplomas) 2) and `Requerimentos` (62 avocation requests on 59 amendments, `Aprovado` True 56 / False 6). OE 2027 (163 on 1 Nov 2026, none voted yet, all `Tipo` "Por Definir") goes through the same code |
| EU Financial Transparency System | European Commission | Money paid directly from the EU budget, 2007–2025 | VAT / registration number | CSV per year at a fixed URL, not UTF-8 | ec.europa.eu/budget/financial-transparency-system | **Measured by 001: stable fixed URL 2019–2025, same 39 columns; text is windows-1252, BOM on 2019–24 only; 94.1% of PT rows carry a valid NIF; reaches ~1.5% of Dinheiro pages. Licence not verified. Exclude the ERDF/ESF/RRF lines.**
| EU TED API v3 | EU Publications Office | Tenders above the EU threshold (~1,000 Portuguese a month) | publication number, CPV | JSON API, versioned, no key | `POST api.ted.europa.eu/v3/notices/search` | **Notice source only: 96.5% of TED winner NIFs are already BASE suppliers; no shared procedure id.** **Not read for D8 (26 Oct 2026): a Portuguese tender above the threshold also has a DR notice, so it is already in the BASE announcements.** |
| Parliament open data | AR | Votes, initiatives, hearings and audiences, opinions requested and received | AR ids; organisations as free text | JSON + XML; discover the `path=` token from the folder page | dados abertos (in use) |
| AR Atividades (`DAatividades`) | AR | Committee hearings (`Audicoes`, 952 in XVII) and audiences (`Audiencias`, 246) with date, entities, subject, state (**measured 22 Oct 2026**: entities on 98.5% / 99.2%, no unreadable number; every committee code resolves through `CmsAb` → `CmsNo` of Atividade dos Deputados) | `IDAudicao` / `IDAudiencia` = the ids the Iniciativas file cites (153 of 178 found; the rest are newer than the Atividades file) | JSON, same folder pattern | in use (`tools/influence.mjs`). **Also `AtividadesGerais.Relatorios[]`** (38 reports on 1 Nov 2026: 34 `PRC` external reports, 2 `PUE` Portugal na UE, 1 `RSI`, 1 `CGE`; 5 with a vote): the State account (`Tipo` "CGE", year in `Assunto` "Conta Geral do Estado de <ano>") with its plenary vote line (`VotacaoDebate[].detalhe`), the committee's report vote (`VotacaoRelatorio`), `Relatores`, `Documentos`. In use for the CGE only (`tools/budget.mjs`, `lib/accounts.mjs`): CGE 2025 approved 21 Oct 2026, for PSD, CDS-PP; against CH, IL, L, PCP, BE, PAN; abstaining PS, JPP |
| AR Diplomas Aprovados (`DADiplomasAprovados`) | AR | Each approved diploma (Lei, Lei Orgânica, Resolução, Decreto…) with its number, its DR I série publication (date, `URLDiario` = ELI link) and the initiatives it comes from (**measured 27 Oct 2026**: all 81 initiatives in force found, 77 Leis, 3 Leis Orgânicas, 1 Resolução) | `Iniciativas[].IniId`; when the decree and the law both cite an initiative, the one published in DR I wins (`DIPLOMA_RULE`) | JSON, same folder pattern | in use (`tools/influence.mjs`) |
| AR Iniciativas, committee documents (`IniEventos[].Comissao[].Documentos[]`) | AR | By official `TipoDocumento`: 300 «Proposta de alteração» (party code in the title, 179 of 195 per law), 44 «Texto de Substituição», 51 «Quadro comparativo», 318 «Texto final»; 876 «Contributo …» written contributions; plenary votes per phase (`Votacao[].detalhe`, 0 unreadable). `PropostasAlteracao` is always null: not used | IniId | JSON | in use (`tools/lib/law-outcome.mjs`) |
| Diário da República RSS | INCM | The day's acts, Série I and II (~380 a day in II) | DR id | RSS, **today only.** The acts stay on diariodarepublica.pt, so a later backfill is possible but slow (pages render client-side: needs a browser). **Not polled until a pack needs it (AL: municipal regulations in Série II)** | `files.diariodarepublica.pt/rss/serie1.xml`, `serie2.xml` | **Series II acts carry only the issuer's name: no NIF, no DGAL/INE code (001), so no join without matching names.**
| EU Transparency Register | European Commission | 18k registrants, 269 with head office in Portugal (268 organisations + 1 self-employed individual, dropped) | EU id (no NIF) | XML, daily, 118 MB | `ec.europa.eu/transparencyregister/public/files/ODP/download/XML/latest` (in use, `tools/eu-register.mjs`; a new raw copy only when a Portuguese entry changes) |
| INE indicator API | INE | Municipal spending by economic class (2021–2023) | DICOFRE / NUTS | JSON API, ~2 years behind | `ine.pt/ine/json_indicador/pindica.jsp` |

---

## 3. Tier 2: automatable with a parser or an undocumented API

Keep them, and make each one stop the run loudly when its shape changes.

| Source | Gives | Risk |
|---|---|---|
| Monthly budget execution annex (eo.gov.pt) | xlsx, 29 sheets: spending per programme, SNS, PRR, local administration; a month ahead of dados.gov.pt | Link read off one fixed page, file suffix varies |
| SIOE (DGAEP) | **Corrected by 001, 22 Oct 2026:** 15,152 records in the public search, of which 6,309 are entities (NIPC on 98.6%) and 8,843 are local units without NIPC. Gives institutional subsector (100%), ministry (34%), legal-form type, dependency type (5.8%, type only), current situation («Situação atual»: since 1 Nov 2026 a body given as extinct or inactive is linked to no ministry; every value met is logged by the build). **No parent-entity link verified.** Access: anonymous public token on `sioeapi.dgaep.gov.pt`; one CSV export a month; paging triggers a WAF block; the export carries personal data (director names, CVs, contacts) that must be dropped | Undocumented API, WAF, personal data in the export; licence unstated |
| Portal do Governo (portugal.gov.pt), composition | **Used since 3 Dec 2026** (`tools/governo.mjs`): one page per «Área de Governo»; holder, start/end dates, earlier holders and biography in the page's `__NEXT_DATA__` block (Next.js/Sitecore); the root redirects to the Government in office (`/pt/gc25`). The «Composição» page loads its list in the browser and carries none of it. No open dataset of the Government's members exists on dados.gov.pt or the Parliament's open data (checked 3 Dec 2026) | Undocumented page data; the `gcNN` path changes with each Government (found from the root); licence unstated |
| Entidade para a Transparência | Public declarations of interests (17k office-holder roles) | Internal API behind Cloudflare; **carries the declarant's personal NIF: never store it** |
| Portal do Governo | Composition, cabinets, appointments; later the Government's quarterly audiences | Next.js JSON; the `gcNN` prefix changes with each government |
| AR consultation pages | Initiatives open to public consultation, with dates | SharePoint HTML |
| Tribunal de Contas | Audit reports, CGE opinions, decisions (metadata + PDF) | Undocumented SharePoint REST; amounts stay in PDFs |
| DGAL municipal accounts | Balance sheet and execution per município | Opaque links, layout changed ~2020, município code not verified |
| Presidency | Promulgations and vetoes | RSS + HTML, free-text titles |
| ConsultaLEX | Government consultations | OutSystems postbacks, fragile |
| CNE FAQ (`cne.pt/faq2/<95, 106, 108>/3`) | **Built 11 Nov 2026** (`tools/primeira-vez.mjs`, daily): the official questions and answers on registration, early voting and voting day, for «A tua primeira vez a votar». Plain Drupal Views HTML: question in `views-field-title`, answer in `views-field-body`, subtitle in its own field. robots.txt asks `Crawl-delay: 10` (kept by `GAP_MS_BY_HOST` in `lib/official.mjs`) | Layout change, or a reworded question: the step stops (exit 1) and the site keeps the last good file. A site that cannot be reached keeps the last copy |
| Portal do Eleitor (`portaldoeleitor.pt/pt/Eleitor/VotarAntecipadamente`, `/OndeSeVota`) | **Built 11 Nov 2026**, same step: the early-voting days and how to check where you are registered. SharePoint rich-text field `ms-rtestate-field` (the field `glossary.mjs` reads on parlamento.pt) | Field renamed or paragraph gone: the step stops. The election FAQs of the same site quote one past election's dates and are not read |

**CNE «Esclarecimentos · Dia da eleição» (PDF, `cne.pt/sites/default/files/dl/eleicoes/2025_ar/docs_apoio/…`)** — added 11 Nov 2026 to `tools/primeira-vez.mjs`: the only official place that says what happens when a voter's name is not in the books (point IX) and who may go into the booth with another elector (point VII). The address carries the election (`CNE_CADERNO` in `lib/constants.mjs`; Legislativas 2025 is the latest): a new election means a new address to check. The text is read with `lib/pdf-text.mjs` (no dependency: Node's zlib and the text operators) and cut by `parseCaderno` from the heading as the body has it to the first citation in brackets; a moved heading, a missing key phrase or a PDF with no readable text stops the step and the site keeps the last good file. Raw copy kept like the others (2 MB).

**gov.pt · «Votar em eleições portuguesas» (`gov.pt/pt/guias/votar`)** — added 11 Nov 2026 to `tools/primeira-vez.mjs`: plain HTML, the government's own guide. Read by `parseGovGuide` as lines; each passage is the lines between two fixed markers (`Voto nulo` … `Nota` … `Voto em branco`; the letter from «Por correio, para» to «Email e/ou»; the early-vote day; the document at the table). It is the only official text found that says what makes a vote null or blank, what the early-vote letter must contain and where it goes, and that the digital document on the gov.pt app is shown at the table. The site `votoantecipado.pt` is read from the page's own link. A moved heading or a missing key phrase stops the step.

**Diário da República · Mapa Oficial n.º 2-A/2025, de 31 de maio** (`files.diariodarepublica.pt/1s/2025/05/104a00/0000200016.pdf`): the official result of the election of 18 May 2025 and the deputies elected, list by list. Added 16 Nov 2026 as the source of `candidaturas.json` (`tools/candidaturas.mjs`): which lists stood, under which name (the legend prints `PPD/PSD.CDS-PP — AD — COLIGAÇÃO PSD/CDS`, `PCP-PEV — CDU — Coligação Democrática Unitária`, and in the Açores circle `PPD/PSD.CDS-PP.PPM — PSD/CDS/PPM`). Kept by hand, once per election, as `tools/frozen/eleicoes/ar-2025-mapa-oficial-DR-104A.pdf` (sha256 `d2657706…93d6b`) with the facts in `tools/frozen/eleicoes/ar-2025.json`; a daily run only checks that the saved copy still has that hash. That the Government is the AD candidacy is read from the Government's own page (`portugal.gov.pt/pt/gc25/governo`, XXV Governo Constitucional, took office 5 June 2025). Licence: Diário da República acts are official public documents; not yet confirmed for reuse in a product that is sold, the same open question as the Parliament's files (section 6).

**The first-vote rules (`lib/primeira-vez.mjs`).** Each fact is one official question matched on its exact text, plus a fixed
rule for its number: `horario` (`Após as (\d+) horas e até às (\d+) horas`, and the sentence that only electors already at
the polling station may vote after closing), `registo` (`maiores de (\d+) anos`), `antecipadoDatas` (the ordinal word of «no …
dia anterior ao dia das eleições» through a fixed map, `sétimo` → 7, and `entre o N.º e o N.º dia anterior`), and word checks on
`dezoito` (starts «Sim»), `verificar` (`recenseamento.pt`, `3838`), `documentos` (`passaporte`, `carta de condução`) and
`semDocumento` (`dois eleitores`). A swipe card is any question of the three CNE topics that **speaks to the voter** (one of
the whole words `posso`, `sou`, `estou`, `tenho`, `mudei`, `inscrevi-me`, `meu`, `minha`, `me`) **and whose answer starts with
«Sim» or «Não»** (that word is the card's verdict). On 11 Nov 2026: 13 cards, 7 Sim and 6 Não. The step stops on fewer than 8
cards or fewer than 3 of either verdict; a pool that shrank by more than a third against the published file is published with
a line in the run log.

---

## 4. Not published yet

Build the slot; fill it when the source appears.

| What | Expected | Note |
|---|---|---|
| (watch) Dados Abertos catalogue | Checked on every run (`catalogueCheck`, tools/lib/law-outcome.mjs): a dataset page not in `KNOWN_AR_DATASETS` is listed as new in `influencia.json` and on /lei-do-lobby, and the run prints a `::warning::` | How the RTRI and committee meetings will be noticed, with no person in the loop |
| RTRI, the transparency register | 1 Jan 2027 (provisional registration possible after an AR notice, expected Sep 2026, list not seen) | Lei 5-A/2026 art. 4(4): open, machine-readable data. Run by a Conselho de Gestão at the AR (Lei 37-A/2026, 28 Jul 2026). **Its number becomes the influence key.** Not verified whether it carries the NIF |
| Government quarterly audiences | First quarter not seen | Platform of the Secretaria-Geral do Governo (RCM 167/2026); format not set |
| Parliament's monthly meetings (committees, groups) under Lei 5-A | Not live; a working group implements it | Monthly, by law |
| Each public entity's meetings table | After 30 Nov 2026; municípios 1 Jun 2027; freguesias 2028 | Only with an official index (section 5) |
| XVII deputies' register of interests on parlamento.pt | "disponível em breve" | Entidade para a Transparência meanwhile |

How the lobbying law publishes meetings: no central site; each entity on its own website (searchable table + open
file), at least quarterly, with date, subject and entity represented. Parliament's committees and groups monthly; the
Government quarterly on one platform. The law does not require public entities to print the RTRI number; RCM 167/2026
does for the Government.

---

### To assess (not built)

| What | Why | Blocks it |
|---|---|---|
| Agenda Parlamentar (parlamento.pt) | The week's deck could show laws still to be voted, so the reader votes first and sees the result the same evening (plano-percurso-voto R9) | Index page, stability and a fixed reading rule not yet assessed; must stop when the shape changes, like every other source. |
| Declarações de voto and the exposição de motivos | Both sides in their own words, without AI | The declarations are in no file the pipeline reads; the motives sit in a PDF with no fixed position. |

## 5. Left out: needs a person

| Source | Why |
|---|---|
| Each entity's own meetings page (~15,000 sites) | No official index of where each publishes; SIOE gives the homepage only. In only if an official index appears |
| Party and campaign accounts (ECFP) | One PDF per party, each its own layout. Never use ecfp.pt: it redirects to an unrelated site |
| Diário da República full text | No API, pages render client-side. Use BASE announcements and the RSS |
| BASE REST API | Needs a token; how to get one is not documented |
| Company acts (publicacoes.mj.pt), beneficial owners (RCBE) | reCAPTCHA; citizen-card login |
| DGAL debt per município | PDF only |
| transparencia.gov.pt | A viewer over the sources above, not a source |
| AR "Reuniões e Visitas" (`DAReunioesVisitas`) | Checked 22 Oct 2026: Parliament's international meetings and visits (NATO, OSCE, embassies), not influence on lawmaking; people named in `Participantes` |

---

## 6. Identity, personal data, licences

**Identity**

- **Money joins today on the NIF**: BASE, PRR, PT2030, PT2020 and IGF carry it; SIOE carries the NIPC of every public
  entity.
- **Influence does not join yet.** Parliament's hearings and the EU register name organisations in free text or their
  own ids: shown as published, unjoined (Influência, live 22 Oct 2026). No name matching, not even automatic. The only
  joins are official ids: a hearing to an initiative by its id, a committee by its code. From 2027 the RTRI number
  should join lobbyists to meetings, if the lists carry it.

**Personal data, dropped by rule before anything is stored**

- Rows with a personal-range NIF (individuals): about a third of the IGF list, ~41k PT2020 rows. Keep only "N
  individuals, €X".
- The declarant's personal NIF in Entidade para a Transparência responses.
- Staff names in SIOE records.
- In the EU Transparency Register: the "Self-employed individuals" category, addresses, phone numbers and the names in
  `infoMembers` (`tools/lib/influence.mjs`).
- **Not dropped, open:** the entities of AR hearings and audiences are free text and sometimes name a private person
  who asked for an audience; no fixed rule tells them apart, so they are shown as Parliament publishes them (as on the
  deputy pages).

**Licences, to clear before selling (not before the free site)**

| Source | Licence |
|---|---|
| Entidade Orçamental, PT2020 | CC-BY |
| Portal BASE, IGF | other-pd |
| **PRR, PT2030** | **"notspecified": ask Recuperar Portugal and AD&C in writing** |
| Parliament | Free reuse with attribution |
| CNE, Portal do Eleitor | **Not stated** (only «©»). Questions and answers copied word for word with the link to the page, as the AR glossary is; same rule: clear before selling |
| EU (FTS, TED, Transparency Register) | EU reuse policy (not verified per dataset) |

---

## 7. How Parliament's files are read

The rules are published on purpose, and each one is also in the receipt of every value it produced.

**A vote line.** A party's position is the column where its acronym appears **without** a number; `5-PSD` in another
column means 5 PSD deputies are listed there, and named deputies (`Name (PARTY)`) are shown in the column where they
appear. An acronym bare in two columns gives no single position: shown as "em mais de uma coluna", never "dividido".

**When the source contradicts or repeats itself**, both are shown as they are: a vote flagged `unanime` whose line
shows different positions is flagged and left out of scoring; a joint vote recorded under several initiatives is
linked and counted once.

**Which votes the games use:**

1. only **"na generalidade"** votes (first reading: whether Parliament wants the law at all);
2. projetos and propostas de lei by default; projetos de resolução behind a toggle, labelled with the official type;
3. not flagged `unanime` in the official file; a joint vote is asked once;
4. theme = the committee Parliament most recently marked as competent by the date of the vote, official name; none →
   "Nenhuma comissão marcada como competente". For the Vota tu games only (`jointTheme` on the row, JOINT_THEME_RULE in
   `votes.mjs`): a law with no committee takes the permanent committee that most of the initiatives debated together with
   it (`IniciativasConjuntas`) have; a tie or none → no theme, out of the games. Added 2026-12-04: 41 laws (38 rejected
   at first reading, mostly by the small parties) that went straight to the plenary; /votacoes still shows "sem comissão";
5. the question is the official title, word for word, with the vote's official description and notes beside it;
6. questions are picked at equal intervals over the chosen period, newest first, no draw: the same choices always give
   the same questions.

Not included: plenary votes of other phases (final overall vote, especialidade), and projetos de resolução voted only
in the "Votação Deliberação" phase.

**Atividades, besides the hearings** (`lib/plenario.mjs`, `plenario.json`): `AtividadesGerais.Atividades[]` of type MOC
(motions), PRG (Government programme), ITG (interpelações) and OEX (elections and designations to bodies), copied as written.
Date = `DataAgendamentoDebate`, else `DataEntrada`. Motions in the XVII legislature carry no vote line (`detalhe` null), so no
party position is shown; the elected are named as the file writes them (the party only when it is in the name) and never
matched to anything. `Relatorios[]` is read elsewhere (budget side).

**Perguntas e Requerimentos, by recipient** (`lib/respostas.mjs`): one count per question × `Destinatarios[]` entry, grouped by
the exact `nomeEntidade` (spaces trimmed only). Withdrawn and returned (`retirado`/`devolvido` = "S") left out. Deadline =
`dataEnvio` + 30 days (the Regimento's answer period), + `prazoProrrogacao` when `prorrogado` = "S" (an extension without days
leaves the deadline unknown). The file lags Parliament by weeks, so "deadline over" is judged on its newest `DtEntrada`, not
today. Answer PDFs: `respostas[].ficheiroComTipo[]` (type "Resposta" or "Anexo", official link).

**Limits, said plainly:** a vote is not always a conviction (party discipline, procedural tactics); only parties in
Parliament's group list can be scored.

**Committee votes, rapporteurs and joint initiatives (Percurso, 1 Nov 2026).** Three parts of the Iniciativas file that
sit inside each phase are read for the initiative's page only, never counted anywhere:

- **Committee votes** (`IniEventos[].Comissao[].Votacao[]`, ~509 in XVII, ~434 with a party line): shown on the phase that
  records them, labelled "Votação na comissão" with the committee's name as the file writes it (`Comissao[].Nome`; the vote
  sits inside that committee's record, nothing is matched), the official description word for word, and each group's
  position read from the line with the same rule as plenary votes. Their `tipoReuniao` is empty. No deputy counts: a
  committee's seats are not the plenary's. They never enter /votacoes, Vota tu, «Como vota», «Com quem vota» or how the
  route ended (COMMITTEE_VOTE_RULE, `lib/stages.mjs`). A line with a code we do not know: shown without positions, with an
  `unreadable` flag.
- **Rapporteurs** (`Comissao[].Relatores[]`: id, nome, gp; ~568 on ~503 initiatives): "Relator: name (GP)" in the committee
  stage. The name opens the deputy's page only when `Relatores[].id` is the official id (DepCadId) of a deputy with a page;
  never by name (RAPPORTEUR_RULE, `lib/initiative-links.mjs`).
- **Joint initiatives** (`IniEventos[].IniciativasConjuntas[]`: id, autor, descTipo, nr, leg, titulo; ~9,200 links on ~1,240
  initiatives): "Discutida em conjunto com", in file order, once per official id, each with its author as the file writes
  it, its official title and its own stage; linked to `/iniciativa/:id` when the id is one we publish (JOINT_RULE).

---

## Sources

[dados.gov.pt API](https://dados.gov.pt/api/1/) ·
[eo.gov.pt monthly execution](https://www.eo.gov.pt/execucaoorcamental/Paginas/Sintese-da-Execucao-Orcamental-Mensal.aspx) ·
[TED API](https://api.ted.europa.eu/v3/notices/search) ·
[EU FTS](https://ec.europa.eu/budget/financial-transparency-system/help.html) ·
[EU Transparency Register](https://transparency-register.europa.eu/) ·
[Parliament open data](https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx) ·
[AR consultations](https://www.parlamento.pt/Cidadania/Paginas/IniciativasConsultaPublica.aspx) ·
[AR notice on the RTRI](https://www.parlamento.pt/Paginas/2026/agosto/Informacao-sobre-inicio-funcionamento-do-Registo-de-Transparencia-Representacao-Interesses-RTRI.aspx) ·
[RCM n.º 167/2026](https://files.diariodarepublica.pt/1s/2026/08/15600/0004200044.pdf) ·
[Portal do Governo](https://portugal.gov.pt/) ·
[INE indicators](https://www.ine.pt/ine/json_indicador/pindica.jsp?op=2&varcd=0013909&Dim1=T&lang=PT) ·
[Tribunal de Contas](https://www.tcontas.pt/) ·
[DGAL municipal accounts](https://portalautarquico.dgal.gov.pt/pt-PT/financas-locais/dados-financeiros/contas-de-gerencia)
