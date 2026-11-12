/**
 * constants.mjs — relator.pt
 *
 * Every threshold, list and flag of the Dinheiro build (docs/dinheiro/build-spec.md, rule R13), each with where
 * the number comes from. Nothing here is read from a file at run time: a value changes only by editing this file,
 * and the build prints the ones it used into derived/index.json (`constants`), so a figure can be tied to them.
 * "Measured" = counted on the real Portal BASE zips of 18 Oct 2026 by the verifier (001), unless a date says otherwise.
 */

/* ---------- Sources (dados.gov.pt dataset ids: pinned, never a slug or a file URL) ---------- */
export const API = 'https://dados.gov.pt/api/1/datasets/';
export const BASE_DATASET = '66d72d488ca4b7cb2de28712';          // Portal BASE contracts (IMPIC), zip of JSON per year
export const MODIFICATIONS_DATASET = '668d65dbcb1b953e80198435'; // Portal BASE modifications, one JSON per contract year
export const CPV_SLUG = 'lista-de-codigos-e-descricoes-de-cpv-vocabulario-comum-para-os-contratos-publicos';
export const BASE_CONTRACT_URL = 'https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=';
// D8: Portal BASE tender notices (IMPIC), one JSON per year, refreshed weekly: open tenders only (no outcomes in the file).
export const ANNOUNCEMENTS_DATASET = '66d72fbc58cd7a63dae28712';
// D4: EU funds. PRR entities (Estrutura de Missão Recuperar Portugal, daily xlsx) and PT2030 operations (AD&C, monthly xlsx).
export const PRR_ENTITIES_DATASET = '6717dca11b0eaad60ac5008f';
export const PRR_PROJECTS_DATASET = '6717dcff1b0eaad60ac50090';
export const PT2030_DATASET = '672265cd9e435b9467b89ded';

/* ---------- D8: open tenders (tools/concursos.mjs) ---------- */
// The previous year's file is read too in the first half of the year: a notice from December can still be open in February,
// and its changes published in January must find it. Measured 26 Oct 2026: 94% of the year's changes match a notice of the same year.
export const TENDERS_PREVIOUS_YEAR_UNTIL_DAY = 182;
// The new year's file (anuncios<year>.json) appears some days into January. Until this day of the year a missing or empty one is
// a warning and the previous year's file is read alone; after it, it stops the step like any other missing file.
export const TENDERS_NEW_YEAR_GRACE_DAYS = 31;
// A file whose rows cannot be read beyond this share stops the step (the published concursos.json stays).
export const TENDERS_MAX_UNREADABLE = 0.01;
// Fewer open tenders than this means the feed broke, not that the State stopped buying (measured 917 open on 26 Oct 2026).
export const TENDERS_MIN_OPEN = 100;
// T8: a buyer's median days for proposals is shown only over at least this many of its procedures (measured 1 Nov 2026: median 14
// days nationally, p10 6, p90 30, over 21 575 procedure notices of 2026).
export const TENDERS_WINDOW_MIN = 10;

/* ---------- D4: EU funds (stage of tools/derived.mjs, lib/fundos.mjs) ---------- */
// PRR roles counted as money received. Each project's money is listed twice, once for its intermediary (who pays it on) and once for
// its final beneficiary, with the same amounts (measured 26 Oct 2026: 12,01 mil M€ paid on each side): only the final beneficiary and
// the direct beneficiary (no intermediary) receive it. Suppliers and partners carry no paid amount.
export const PRR_RECEIVING_ROLES = ['Beneficiário Final', 'Beneficiário Direto'];
export const PRR_ALL_ROLES = ['Beneficiário Final', 'Beneficiário Direto', 'Beneficiário Intermediário', 'Fornecedor', 'Parceiro'];
// Projects and operations listed on an entity page, biggest first; the rest are counted.
export const FUNDS_TOP_ITEMS = 5;
// Stop checks: the national totals in the file (measured 26 Oct 2026: PRR 25,0 mil M€ contracted, 15,4 paid; PT2030 14,5 approved,
// 5,5 paid). Outside these ranges the unit or the file changed.
export const FUNDS_PRR_CONTRACTED_RANGE = [15e9, 40e9];
export const FUNDS_PT2030_APPROVED_RANGE = [5e9, 40e9];
// Each run against the last published one: a total may grow, but not shrink by more than this.
export const FUNDS_MAX_SHRINK = 0.1;

/* ---------- Years ---------- */
// Read: the Agenda needs five files (a contract signed in 2023 can end in 2027) and B4/B1 state stability over 2022–2025/2026.
export const BASE_YEARS = [2022, 2023, 2024, 2025, 2026];
// Shown in the Barómetro (decision D-5: "2024 is enough"); older years only back the stability statements.
export const DISPLAY_YEARS = [2024, 2025, 2026];
// Pages, Agenda and Raio-X totals use these (spec §1).
export const PAGE_YEARS = [2025, 2026];
// Modifications (B10, B12): every contract year read, so the older, mostly finished contracts count too (a contract of 2024 can still
// be modified). One modcontrats<year>.json per year; measured 1 Nov 2026: 2022 10,646 rows on 7,071 contracts, 2023 13,775 on 8,959,
// every one of them in that year's contracts file.
export const MODIFICATION_YEARS = BASE_YEARS;

/* ---------- Who gets a page (R4, R8b) ---------- */
// A NIF starting with one of these (and with a valid check digit) is a company or a public body: it may get a page.
// Every other range is a person (1 2 3), a sole trader (45, 8), an estate (70 74 75) or a condominium/irregular entity (90 91): never named.
export const PAGEABLE_PREFIXES = ['5', '6', '71', '72', '98', '99'];
// A page needs this many contracts (as buyer or supplier, one contract counted once) in 2025+2026: 20,003 pages (22 Oct 2026).
export const PAGE_MIN_CONTRACTS = 3;
// ...or this many euros on one side (buyer or supplier), however few contracts: a 1.7 bn EUR concession is one contract and must
// not print "sem página" at the top of its buyer's chart (28 Oct 2026, AVAN Norte under Infraestruturas de Portugal).
export const PAGE_MIN_EUROS = 1_000_000;
export const PAGE_TOP_COUNTERPARTS = 100;
export const PAGE_TOP_CONTRACTS = 10;
/** Legal grounds of direct awards listed on a buyer page (D3.4, v1.1); the rest go into one closing line. */
export const PAGE_TOP_GROUNDS = 10;
// How a contract ended (tipoFimContrato), as the file writes it. These five mark a contract that did not end by being carried out: they
// are counted and listed on the pages with the official words (measured 1 Nov 2026: 1,589 contracts of 2022, 1,464 of 2023, 1,275 of 2024,
// 970 of 2025, 270 of 2026). The ordinary end is the other known value; anything else stops the build (a new term would be lost).
export const TERMINATION_TERMS = [
  'Resolução do Contrato', 'Revogação do Contrato', 'Anulado ou Declarado Nulo',
  'Contrato Anulado, Declarado Nulo ou Objecto de Recusa de Visto', 'Objeto de recusa de visto do Tribunal de Contas'
];
export const TERMINATION_ORDINARY = 'O cumprimento, a impossibilidade definitiva e todas as restantes causas de extinção das obrigações reconhecidas pelo direito civil';
// Contracts ended that way, listed per page side (biggest first); the rest are counted by term.
export const PAGE_TOP_TERMINATED = 10;
export const RECENT_DAYS = 60;      // "recent" contracts of a page (M4)
export const RECENT_CAP = 30;

/* ---------- Contract types (R8) ---------- */
// tipoContrato is multi-valued ("Aquisição de serviços,Locação de bens móveis"): split on "," and compare whole parts.
export const TYPE_GOODS = 'Aquisição de bens móveis';
export const TYPE_SERVICES = 'Aquisição de serviços';
export const TYPE_WORKS = 'Empreitadas de obras públicas';
export const TYPE_LEASE = 'Locação de bens móveis';
// Any part outside this list is counted apart and warned about (stop check 8).
export const KNOWN_TYPES = [
  TYPE_GOODS, TYPE_SERVICES, TYPE_WORKS, TYPE_LEASE,
  'Concessão de serviços públicos', 'Concessão de obras públicas', 'Sociedade', 'Outros'
];

/* ---------- Procedures (R9, R10) ---------- */
export const DIRECT_AWARD_MARK = /ajuste direto/i;     // tipoprocedimento contains it = direct award
// Families for B1: by the words the file uses in tipoprocedimento (verified on the five zips, see tools/test).
export const PROCEDURE_FAMILIES = [
  { key: 'direct', label: 'Ajuste direto', test: p => DIRECT_AWARD_MARK.test(p) },
  { key: 'consulta', label: 'Consulta prévia', test: p => /consulta pr[ée]via/i.test(p) },
  { key: 'concurso', label: 'Concurso', test: p => /^concurso/i.test(p) }
];

/* ---------- Dates ---------- */
export const DAY_MS = 86_400_000;

/* ---------- Agenda (M3) ---------- */
export const AGENDA_MIN_EUROS = 5_000;       // default minimum value
export const AGENDA_FROM_DAYS = 30;          // shown: planned end between today + 30 days …
export const AGENDA_TO_DAYS = 365;           // … and today + 365 days
export const AGENDA_BUILD_HORIZON_DAYS = 400; // a shard holds ends up to the build date + 400 days; the browser filters by the viewer's today
export const SUCCESSOR_MIN_GAP_DAYS = 1;     // R12: the other contract is signed at least 1 day after

/* ---------- Samples (spec §7, §9) ---------- */
export const N_CELL = 30;                    // a cell (a category with a rate, a median) is shown only with at least this many cases
export const N_BUYER_BASE_RATE = 10;         // a buyer-specific base rate (later)
export const MIN_PROCEDURES_PERCENT = 10;    // B7: a single-bidder percentage needs at least 10 procedures
export const MIN_CONTRACTS_FEW = 100;        // Raio-X: "poucos contratos (N)" under 100 (23 municípios)

/* ---------- Categorias (docs/dinheiro/plano.md M1, free part): one page per CPV division ---------- */
export const CATEGORY_YEAR = 2025;            // the year a category's lists, concentration and pairs speak of: the last full year
export const CATEGORY_TOP = 10;               // companies and bodies listed per side, by amount (R16)
export const CATEGORY_BIGGEST = 5;            // biggest contracts listed per category
export const CATEGORY_TOP_SHARE_N = 3;        // "as 3 empresas que mais receberam": the share of the value they hold
export const CATEGORY_REPEAT_PAIR = 3;        // a buyer and a supplier with at least 3 contracts together in the year

/* ---------- Barómetro ---------- */
// B1 "a parede dos 20 mil": contracts just under vs just over a value, in a ±5% band.
export const B1_LEVELS = [5_000, 10_000, 20_000, 30_000, 50_000, 75_000, 100_000, 150_000];
export const B1_BAND_PERCENT = 5;
export const B1_HEADLINE_LEVEL = 20_000;
// The sentence "o mesmo padrão aparece em cada ano" is written only when below ÷ above is at least this in every year read
// (measured: 7.0–10.6 at 20 000 € in every year 2022–2026; the next level, 10 000 €, is 1.6).
export const B1_STABLE_RATIO = 2;
// B2: kinds of contract compared.
export const B2_CATEGORIES = [
  { key: 'goods', label: 'Aquisição de bens móveis', part: TYPE_GOODS },
  { key: 'services', label: 'Aquisição de serviços', part: TYPE_SERVICES },
  { key: 'works', label: 'Empreitadas de obras públicas', part: TYPE_WORKS }
];
// B3: small and giant contracts.
export const B3_SMALL_EUROS = 5_000;
export const B3_GIANT_EUROS = 1_000_000;
// B4: seasonality. A division is shown when one month holds at least 3/2 of an average month (12.5%) in at least 3 of the 4 full years.
export const B4_YEARS = [2022, 2023, 2024, 2025];
export const B4_MIN_CONTRACTS = 1_000;       // contracts of a division in a year for that year to count
export const B4_MIN_YEARS = 3;
export const B4_FACTOR = { num: 3, den: 2 }; // exact: share × 12 × den ≥ num (no float)
// B6: market openness. Services (R8) of at least this value are "leads"; the plan ends in the matured window.
export const B6_MIN_EUROS = 20_000;
export const B6_MATURE_FROM = '2022-01-01';  // planned end not earlier than this …
export const B6_MATURE_LAG_DAYS = 365;       // … and not later than the as-of date − 365 days, so a full year of successors can be seen
export const B6_SUCCESSOR_WINDOW_DAYS = 365; // a successor is signed in (planned end, planned end + 365 days]
// B10: modifications.
export const B10_MODIFICATION_EXCEEDS_FACTOR = { num: 3, den: 2 }; // "above +50%": strict > 1.5 × the original price

// B11–B15 (docs/dinheiro/build-spec-b11-b16.md). Measured on the zips of 23 Oct 2026 unless said otherwise.
export const B11_LAG_DAYS = 20;              // "published more than 20 days after signing": the same cut the freshness line prints (36% in 2025)
export const B12_FIRST_WITHIN_DAYS = 90;     // first modification within 90 days of signing
export const B12_TERM_DOUBLE = { num: 2, den: 1 }; // "more than doubled": strict > 2 × the original term
// B13: the base price (precoBaseProcedimento) is the whole procedure's: identical on every contract of 9,987 of 9,987 multi-contract
// procedures of 2025, so only procedures with exactly one contract and no `Lotes` text are compared. 45% of them sit exactly at the base price.
export const B13_BUCKETS = [
  { key: '1', label: '1 concorrente', min: 1, max: 1 }, { key: '2', label: '2 concorrentes', min: 2, max: 2 },
  { key: '3-4', label: '3 ou 4 concorrentes', min: 3, max: 4 }, { key: '5+', label: '5 ou mais concorrentes', min: 5, max: Infinity }
];
// B14: a term beyond 30 years (10,950 days) is its own line: 133 of 656,871 contracts of 2024–2026 are above it, and one reads 365,744,304 days.
export const B14_TERM_MAX_DAYS = 10_950;
export const B14_YEARS_SHOWN = 8;            // end years listed one by one from the data's year; later ends in one line
// B14, the reported close (dataFechoContrato) against the planned end. Filled on 39.7% of the contracts of 2022, 25.3% of 2024,
// 20.5% of 2025 (1 Nov 2026): only the contracts that report one are compared, and the share that do is printed beside it.
// "Mais de 30 dias depois" = close − planned end > 30 days: 37.7% of the 48,818 contracts of 2025 with both dates.
export const B14_CLOSE_LATE_DAYS = 30;
// B16: how the winner was chosen (TipoCriterioAdjudicacao, filled on 99.1% of the contracts of 2025). The file writes the two CCP modalities
// (art. 74.º) under two spellings each: the current one and the one of older notices. Any other value stops the build (a new spelling
// would otherwise fall out of both counts). Measured 1 Nov 2026, 2025, contracts with competition (no direct award): Multifator 15,464
// (11.4%) holding 40.9% of the euros.
// Not a contest, whatever the procedure is called: «Contratação excluída» (outside the CCP), «Setores especiais – isenção» (an exemption) and
// «Ao abrigo de acordo-quadro» (a call-off; some carry no framework number). B16 and the buyer pages leave them out, next to direct awards and
// framework contracts (QA audit, 8 Nov 2026: in 2025, 15,155 + 1,412 + 34 of 98,217 contracts, 1.26 mil M€; the rest is concurso público,
// consulta prévia, concurso limitado, negociação…).
export const NON_COMPETITIVE_PROCEDURE = /contrata[cç][aã]o exclu[ií]da|isen[cç][aã]o|ao abrigo de acordo-quadro/i;
export const AWARD_CRITERIA = [
  { key: 'price', label: 'Só preço ou custo (monofator)', values: ['Monofator', 'Preço ou custo'] },
  { key: 'multi', label: 'Vários fatores (multifator)', values: ['Multifator', 'Melhor relação qualidade – preço'] }
];
// B15: the 90 days before a general local election, against the same calendar days of the one and two years before.
export const ELECTION_WINDOW_DAYS = 90;
export const ELECTION_COMPARE_YEARS = [1, 2];
export const CNE_INDEX_URL = 'https://www.cne.pt/content/eleicoes-referendos';
export const CNE_SITE = 'https://www.cne.pt';
export const CNE_MIN_LOCAL_ELECTIONS = 14;   // general local elections on the index on 23 Oct 2026 (1976–2025); fewer = the page changed shape

/* ---------- Names (R3, M2) ---------- */
// Legal forms the search ignores: "Alfa, Lda" and "Alfa" find each other.
export const NAME_LEGAL_FORMS = ['lda', 'sa', 'unipessoal', 'crl', 'eip', 'ep', 'epe', 'sgps'];
// Words that mark a designation as an organisation, not a person (stop check 4). The gate is the range, never the name.
export const ORG_MARKERS = [
  'lda', 'limitada', 's.a.', 'sa', 'unipessoal', 'cooperativa', 'crl', 'associação', 'fundação', 'câmara', 'município', 'freguesia',
  'união', 'junta', 'instituto', 'empresa', 'sociedade', 'agrupamento', 'escola', 'hospital', 'centro', 'universidade', 'comunidade',
  'santa casa', 'misericórdia', 'grupo', 'clube', 'serviços', 'direção', 'administração', 'autoridade', 'agência', 'gabinete',
  'conselho', 'ordem', 'federação', 'epe', 'ip', 'snc', 'sgps', 'sucursal', 'filial', 'ltd', 'gmbh', 'inc', 'llc', 'bv', 'nv', 'sl',
  'sarl', 'company', 'group', 'consultoria', 'engenharia', 'construções', 'comércio', 'transportes', 'medical', 'farmácia', 'clínica',
  'lar', 'creche', 'casa', 'desportivo', 'futebol', 'bombeiros', 'voluntários', 'sindicato', 'igreja', 'paróquia', 'mutualidade',
  'seguros', 'banco', 'caixa', 'turismo', 'hotel', 'restaurante', 'mercado'
];

/* ---------- Contract object text (R15) ---------- */
export const OBJECT_MAX_CHARS = 200;
export const PERSON_TITLE_NAME = /\b(Dr|Dra|Eng|Eng\.ª|Arq|Arq\.ª|Prof|Profª|Sr|Sra|Mestre|Doutor|Doutora)\.?\s+[A-ZÀ-Ú][a-zà-ú]+(\s+[A-ZÀ-Ú][a-zà-ú]+)?/;
export const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
export const PHONE_LIKE = /(?<!\d)[29]\d{8}(?!\d)/;
export const NINE_DIGITS = /(?<!\d)\d{9}(?!\d)/;
export const ID_WORDS = /cart[aã]o de cidad[aã]o|bilhete de identidade|passaporte|n\.?\s*[º°o]\s*(de\s+)?(cc|bi)\b/i;
export const OBJECT_OMITTED_TEXT = 'Objeto omitido (pode conter dados pessoais). Ver no Portal BASE.';

/* ---------- Stop checks (§9) ---------- */
export const STOP = {
  currentYearGrowthPerWeek: 0.10,   // the current year may grow ≤10% per week since the last stored run (2026 grew +2.6% in one week)
  currentYearShrink: 0.005,         // … and shrink ≤0.5%
  pastYearGrowthPerRun: 0.05,       // a past year may grow ≤5% per run (late publication: p90 lag 111 days)
  pastYearShrink: 0.005,
  noNifSupplierShare: [0.05, 0.20], // suppliers with no NIF: measured 9.7–11.7% a year
  winnerInOwnBidders: 0.97,         // measured 98.57% (53,559 of 54,337)
  coreMissing: 0.02,                // core fields missing on at most 2%
  negativeLagShare: 0.01,           // B11: contracts published before they were signed, at most 1% of a year (measured below; reported, never hidden)
  unmatchedModificationShare: 0.01, // B12: modified contracts absent from the contracts file, at most 1%
  b13UsedShare: [0.5, 1],           // B13: comparable procedures (price, base price and a bidder with a NIF) among single-contract tenders; 2025: 46,749 of 66,418 = 70%
  noCriterionShare: 0.05,           // B16: contracts with competition (no framework) and no award criterion, at most 5% of a shown year (1 Nov 2026: 2024 1.8%, 2025 0.9%, 2026 0.6%; 2022 had ~10%)
  coreFields: ['idcontrato', 'adjudicante', 'precoContratual', 'dataCelebracaoContrato', 'prazoExecucao', 'tipoprocedimento'],
  entityJsonKb: 150, districtShardMbGzip: 0.7
};

/* ---------- Release, retention, takedown, flags ---------- */
export const RETENTION_DAYS = 90;
export const TAKEDOWN_FILE = 'tools/takedown.json';
/**
 * The week derived/ belongs to: the date (UTC, YYYY-MM-DD) of that week's Monday. derived/ is rebuilt once a week, on the first
 * run of each Monday (IMPIC republishes the BASE zips weekly); the rest of the week reuses it. Used by derived.mjs (refreshedIn)
 * and derived-key.mjs (the CI cache key), so both turn over at the same moment.
 */
export function derivedWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // back to Monday (getUTCDay: Sunday 0 … Saturday 6)
  return d.toISOString().slice(0, 10);
}

// Bump when a rule changes the numbers: a published derived/ built under an older version is rebuilt at once.
export const DERIVED_RULES_VERSION = 15; // 15: categorias.json flow names 60 buyers (was 12), 3 sellers each, drawn in three stages on Ministérios («Mostrar mais»); 14: reads the 8 Nov 2026 shape of the BASE contracts (parties as objects, CPV list, criterion per lot), B16 and the buyer tile count contests only (not «Contratação excluída», isenções, acordo-quadro), lots with different criteria apart, framework name filtered for personal data; 13: B10/B12 read the modifications of every contract year (2022–26), B14 compares the reported close with the planned end, B16 (award criterion), entity pages gain the framework's name, the tender documents link, the price-only share of a buyer's competitive euros and the contracts resolved, revoked or annulled; contracts.mjs retired; 12: EU funds carry PRR project dates, amounts and loans (F5–F6), PT2030 eligible cost executed (F7), PRR by head office on municipios.json (F8); 11: a page also for 1 M€ or more in contracts (PAGE_MIN_EUROS), however few; 10: EU funds (D4) on the entity pages, funds-only pages for recipients without contracts, fundos.json, two fund columns in entidades-lista.json; 9: agenda/painel.json (cross-filter cells + biggest contracts); 8: agenda/index.json outlook gains pairs (who buys from whom), months (when it ends, by award kind) and a kinds count per district; 7: B11–B15 (publication, modifications over time, discount by bidders, committed future, local elections); 6: entidades-lista.json, entity ending/topCategories/buyerType; 5: agenda/perfis.json (buyer type, buyer history, holder volume); 4: agenda/index.json outlook (O meu mercado before a choice); 3: categorias.json (one market per CPV division); 2: grounds of direct awards (v1.1), modifications on rows (v1.2), supplier direct-award share
export const FLAGS = {
  refresh: 'VP_DERIVED_REFRESH',    // =1 rebuilds even when derived/ was already built this week
  sioe: 'VP_SIOE',                  // =0 skips the SIOE export (on by default: the licence answer is not awaited, user 22 Oct 2026)
  outDir: 'VP_DERIVED_DIR',         // where derived/ is written (default web/public/derived)
  key: 'VP_DERIVED_KEY'             // the cache key of the CI job: derived/ restored under the same key is as new as it can be (exit 3)
};

/* ---------- Raio-X (M5): subsector code prefixes of SIOE, never the label text ---------- */
export const SIOE_SUBSECTORS = {
  municipios: 'S131322', fundosAutonomos: 'S13112', estado: 'S13111', freguesias: 'S131323',
  empresasCentrais: 'S11001AC', empresasMunicipais: 'S11001AA', servicosAutonomosLocais: 'S131324'
};

/* ---------- Primeira vez a votar (primeira-vez.mjs): CNE FAQ + Portal do Eleitor ---------- */
// The CNE FAQ lists are one page per election type: /faq2/<topic>/<election>. 3 is the Legislativas. The facts read here (registration age,
// documents, opening hours, early voting) read the same for every election, so one election is read, as a constant and not a choice.
export const CNE_FAQ_ELECTION = 3;
export const CNE_FAQ_TOPICS = { 95: 'Recenseamento / Direito de Voto em Portugal', 106: 'Voto antecipado em Portugal', 108: 'Votação em Portugal' };
export const cneFaqUrl = topic => `${CNE_SITE}/faq2/${topic}/${CNE_FAQ_ELECTION}`;
export const PORTAL_ELEITOR = {
  'pe-voto-antecipado': 'https://www.portaldoeleitor.pt/pt/Eleitor/VotarAntecipadamente',
  'pe-onde-se-vota': 'https://www.portaldoeleitor.pt/pt/Eleitor/OndeSeVota'
};
/** The questions the art reads, matched on their exact text: a reworded question may carry a changed fact, so the step stops. */
export const PRIMEIRA_VEZ_QUESTIONS = {
  registo: { topic: 95, q: 'Sou cidadão português e resido em território nacional. O que devo fazer para me inscrever no recenseamento eleitoral?' },
  mudeiMorada: { topic: 95, q: 'Mudei de residência. O que devo fazer para transferir o meu recenseamento?' },
  dezoito: { topic: 95, q: 'Posso votar se fizer 18 anos no dia da eleição?' },
  documentos: { topic: 108, q: 'Quais os documentos de que preciso para votar?' },
  semDocumento: { topic: 108, q: 'Não tenho documento de identificação. Posso votar?' },
  horario: { topic: 108, q: 'No dia da eleição, em que horário posso votar?' },
  antecipado: { topic: 106, q: 'O que é o voto antecipado em mobilidade e onde se exerce?' },
  local: { topic: 108, q: 'Posso votar pela internet? E por sms?' },
  assinalar: { topic: 108, q: 'Como assinalo o meu voto?' },
  enganar: { topic: 108, q: 'Se me enganar a pôr a cruz no boletim o que devo fazer?' },
  segredo: { topic: 108, q: 'Posso revelar o meu sentido de voto?' },
  prioridade: { topic: 108, q: 'Quem tem prioridade nas filas para votar?' }
};
/** A card is a question that speaks to the voter (one of these whole words) and whose official answer starts with Sim or Não. */
export const FIRST_PERSON_WORDS = ['posso', 'sou', 'estou', 'tenho', 'mudei', 'inscrevi-me', 'meu', 'minha', 'me'];
export const MIN_CARDS = 8;
export const MIN_CARDS_PER_VERDICT = 3;
/** Share by which the card pool may shrink against the published file before the run log says so. */
export const CARDS_DROP_SHARE = 1 / 3;
/** «sétimo dia anterior»: read through this fixed map, never guessed; an unknown word stops the step. */
export const ORDINALS = { primeiro: 1, segundo: 2, terceiro: 3, quarto: 4, quinto: 5, sexto: 6, 'sétimo': 7, oitavo: 8, nono: 9, 'décimo': 10 };
export const PRIMEIRA_VEZ_LICENCE = 'Licença não indicada pela CNE: perguntas e respostas copiadas palavra por palavra, com a ligação à página';
/** The CNE's «Esclarecimentos · Dia da eleição · Território nacional» (a PDF per election; Legislativas 2025 is the latest). */
export const CNE_CADERNO = {
  id: 'cne-caderno-dia-eleicao',
  name: 'CNE · Esclarecimentos · Dia da eleição (território nacional)',
  url: 'https://www.cne.pt/sites/default/files/dl/eleicoes/2025_ar/docs_apoio/2025_ar_caderno_esclarecimentos_dia_eleicao_tn.pdf'
};
/** The government's guide «Votar em eleições portuguesas» on gov.pt (plain HTML): the blank and the null vote, the early-vote letter and its day, the document. */
export const GOV_GUIA = { id: 'gov-guia-votar', name: 'gov.pt · Votar em eleições portuguesas', url: 'https://www.gov.pt/pt/guias/votar' };
export const GOV_LICENCE = 'Licença não indicada pelo gov.pt: texto copiado palavra por palavra, com a ligação à página';
export const CADERNO_LICENCE = 'Licença não indicada pela CNE: texto copiado palavra por palavra, com a ligação ao documento';
export const PORTAL_LICENCE = 'Licença não indicada pelo Portal do Eleitor: texto copiado palavra por palavra, com a ligação à página';
