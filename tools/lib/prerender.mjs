/**
 * prerender.mjs (lib) — relator.pt
 *
 * Pure builders for the pages the build writes as plain HTML (tools/prerender.mjs does the reading and writing). A search engine or an
 * AI crawler that does not run JavaScript gets the page's real title, description and main facts; a browser gets the same text for the
 * moment before the app starts, and the app then replaces it (Angular clears <vp-root> when it starts).
 * Words come from web/src/app/core/site/seo-text.ts, the file the page components use too, so a crawler and a browser read the same thing.
 * Facts only: each page says what its data says, in the source's own words, and links to the official page. No score, no label.
 */
import {
  STATIC_PAGES, authorText, deputyDescription, dmy, entityDescription, hearingDescription, hearingName, initiativeDescription, initiativeName,
  orgDescription, orgName, partyDescription, voteDescription, voteName
} from '../../web/src/app/core/site/seo-text.ts';

export const SITE = 'https://relator.pt';
export const LEGISLATURE_SOURCE = 'Assembleia da República · Dados Abertos';
const SOURCE_URL = 'https://www.parlamento.pt/Cidadania/Paginas/DadosAbertos.aspx';
const BIO_URL = 'https://www.parlamento.pt/DeputadoGP/Paginas/Biografia.aspx?BID=';

export { STATIC_PAGES };

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const euros = n => `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 0 }).format(Math.round(n))} €`;
const link = (path, text) => `<a href="${esc(encodeURI(path))}">${esc(text)}</a>`;
const ext = (url, text) => `<a href="${esc(url)}" rel="noopener">${esc(text)}</a>`;
const list = items => items.length ? `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '';
const facts = rows => `<dl>${rows.filter(r => r[1] !== null && r[1] !== undefined && r[1] !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
const WORD = { F: 'a favor', C: 'contra', A: 'abstenção' };

/** The sections every page links to, so a crawler can walk the whole site from any one page. */
const NAV = [['/parlamento', 'Parlamento'], ['/financas', 'Finanças'], ['/influencia', 'Influência'], ['/vota-tu', 'Vota tu'], ['/sobre', 'Sobre'], ['/sobre#metodo', 'Método']];
export const nav = () => `<nav aria-label="Secções">${NAV.map(([p, t]) => link(p, t)).join(' · ')}</nav>`;

const FOOT = `<p>Cada valor vem de um ficheiro oficial, descarregado por um programa, e mostra a sua fonte no site. Não é uma recomendação de voto.
  ${link('/sobre#metodo', 'Como contamos e o que os dados não dizem')}.</p>`;

/** One page: its address, tab title, description and the HTML that goes inside <vp-root>. */
const page = (path, name, description, body) => ({ path, name, description, body: `<h1>${esc(name)}</h1><p>${esc(description)}</p>${body}${FOOT}${nav()}` });

/* ---------------- pages from records ---------------- */

export function partyPage(p) {
  const rows = [['Sigla', esc(p.code)], ['Lugares na Assembleia', p.inParliament ? esc(p.seats?.value) : null], ['Líder parlamentar', esc(p.leader?.value)],
    ['Registado no Tribunal Constitucional em', p.registeredOn?.value ? esc(dmy(p.registeredOn.value)) : null]];
  const deputies = (p.deputies ?? []).map(d => `${link(`/deputado/${d.id}`, d.name)} · ${esc(d.district)}`);
  return page(`/partido/${p.slug}`, p.name.value, partyDescription(p.name.value, p.code, p.inParliament),
    facts(rows) + (deputies.length ? `<h2>Deputados</h2>${list(deputies)}` : '')
    + `<p>Fonte: ${ext(SOURCE_URL, LEGISLATURE_SOURCE)} e ${ext('https://www.tribunalconstitucional.pt/tc/partidos.html', 'Tribunal Constitucional · Lista de Partidos')}.</p>`);
}

export function deputyPage(d, legislature, partyOf) {
  const party = partyOf(d.party?.value);
  return page(`/deputado/${d.id}`, d.name.value, deputyDescription(d.name.value, legislature),
    facts([['Partido', party ? link(`/partido/${party.slug}`, party.name.value) : esc(d.party?.value)], ['Círculo eleitoral', esc(d.district?.value)], ['Situação', esc(d.status?.value)],
      ['Biografia oficial', ext(BIO_URL + d.id, 'parlamento.pt')]])
    + `<p>Fonte: ${ext(SOURCE_URL, LEGISLATURE_SOURCE)}.</p>`);
}

/**
 * A law's AI summary (resumos.json, E3) as the page shows it: the sentences with their PDF pages, then the label. In the body only:
 * never in the description or the share tags, which stay official text.
 */
export function resumoBlock(entry) {
  if (entry?.sentences?.length) {
    const text = entry.sentences.map(s => `${esc(s.text)} (pág. ${esc(s.pages.join(', '))})`).join(' ');
    return `<h2>Resumo em linguagem simples</h2><p>${text}</p>`
      + `<p>Resumo automático, feito por IA (${esc(entry.modelLabel)}). Pode conter erros. Só o texto oficial faz fé. ${ext(entry.link, 'Texto oficial')}.</p>`;
  }
  if (entry?.tooLong) return `<p>Texto demasiado longo para resumir (${esc(entry.pages)} páginas). ${ext(entry.link, 'Texto oficial')}.</p>`;
  return '';
}

/**
 * The official vote line, one line per position as the file breaks it, with a space after each label's colon: the file writes
 * "Contra:PSD" on some lines and "A Favor: CH" on others. Words and order untouched.
 */
export function voteLineHtml(line) {
  return String(line ?? '').split(/\r?\n/).map(clean).filter(Boolean).map(l => esc(l.replace(/^([^:]+?)\s*:\s*/, '$1: '))).join('<br>');
}

export function votePage(v, initiativeIds, resumos = {}) {
  const positions = Object.entries(v.vote?.positions ?? {}).filter(([, c]) => WORD[c]).map(([party, c]) => `${esc(party)}: ${WORD[c]}`);
  const line = voteLineHtml(v.vote?.line);
  return page(`/votacao/${v.id}`, voteName(v.type.value, v.number), voteDescription(v.result?.value ?? null, v.dates?.generalidade ?? null, clean(v.title.value)),
    facts([['Autores', esc(authorLine(v.authors))], ['Resultado', esc(v.result?.value)], ['Data da votação na generalidade', v.dates?.generalidade ? esc(dmy(v.dates.generalidade)) : null],
      ['Etapa', esc(v.stage?.label)], ['Tema', esc(v.theme?.name)],
      ['Descrição oficial da votação', v.description?.value ? esc(clean(v.description.value)) : null]])
    + resumoBlock(resumos[String(v.iniId)])
    + (line ? `<h2>Linha oficial de votação</h2><p>${line}</p>` : '')
    + (positions.length ? `<h2>Posição de cada partido</h2>${list(positions)}` : '')
    + (initiativeIds.has(String(v.iniId)) ? `<p>${link(`/iniciativa/${v.iniId}`, 'Ver a iniciativa e o seu percurso')}</p>` : '')
    + (v.links?.official ? `<p>${ext(v.links.official, 'Página oficial da iniciativa')}</p>` : ''));
}

/** The authors of a vote or initiative as the data lists them (the party list, else the other named authors). */
function authorLine(a) {
  if (!a) return 'A fonte não indica';
  if (Array.isArray(a.names) && a.names.length) return a.names.join(', ');
  return authorText({ groups: a.groups ?? [], other: a.other ?? null, committee: a.committee ?? null, deputies: a.deputies ?? [] });
}

export function initiativePage(i, resumos = {}) {
  const title = clean(i.title);
  return page(`/iniciativa/${i.iniId}`, initiativeName(i.type, i.number), initiativeDescription(i.type, i.number, i.entrada, authorText(i.authors), title),
    facts([['Título oficial', esc(title)], ['Entrada', i.entrada ? esc(dmy(i.entrada)) : null], ['Autores', esc(authorText(i.authors))], ['Estado', esc(i.status)],
      ['Página oficial', i.url ? ext(i.url, 'parlamento.pt') : null]])
    + resumoBlock(resumos[String(i.iniId)])
    + `<p>Fonte: ${ext(SOURCE_URL, LEGISLATURE_SOURCE)}.</p>`);
}

const AR_PAGES = 'https://www.parlamento.pt/ActividadeParlamentar/Paginas/';
const EU_PAGE = 'https://transparency-register.europa.eu/search-register-or-update/organisation-detail_en?id=';

/** A hearing (kind 'audicao') or an audience ('audiencia') of influencia.json: who was heard, the subject, the committee and the laws it cites. */
export function hearingPage(h, kind, committees = {}, initiatives = {}) {
  const cites = (h.ini ?? []).map(i => initiatives[i] ? { id: i, ...initiatives[i] } : null).filter(Boolean);
  return page(`/${kind}/${h.id}`, hearingName(kind, h.who), hearingDescription(kind, h.who, h.date ?? null, clean(h.subject)),
    facts([['Quem foi ouvido', h.who.length ? esc(h.who.join('; ')) : 'não indicado no ficheiro oficial'], ['Assunto', esc(clean(h.subject))], ['Data', h.date ? esc(dmy(h.date)) : null],
      ['Comissão', h.c ? esc(committees[h.c] ?? h.c) : null], ['Número', esc(h.n)], ['Estado do pedido', kind === 'audiencia' && h.status ? esc(h.status) : null]])
    + (cites.length ? `<h2>Sobre</h2>${list(cites.map(c => link(`/iniciativa/${c.id}`, `${c.type} ${c.number}`) + ' · ' + esc(clean(c.title))))}` : '')
    + `<p>${ext(`${AR_PAGES}Detalhe${kind === 'audiencia' ? 'Audiencia' : 'Audicao'}.aspx?BID=${encodeURIComponent(h.id)}`, 'Página oficial')}</p>`);
}

/** A declared amount, as the register gives it, in few words: "533 549 €", "100 000 € a 199 999 €". */
function money(m) {
  if (!m) return null;
  if (m.abs != null) return euros(m.abs);
  if (m.min != null && m.max != null) return `${euros(m.min)} a ${euros(m.max)}`;
  if (m.max != null) return `até ${euros(m.max)}`;
  if (m.min != null) return `${euros(m.min)} ou mais`;
  return null;
}

/** An organisation of registo-ue.json: what it declares, in the register's own words. */
export function orgPage(r) {
  return page(`/organizacao/${r.id}`, orgName(r.name), orgDescription(clean(r.name)),
    facts([['Nome', esc(clean(r.name))], ['Sigla', r.acronym ? esc(r.acronym) : null], ['Forma jurídica', r.form ? esc(clean(r.form)) : null], ['Categoria no registo', esc(r.category)],
      ['Inscrita a', r.registered ? esc(dmy(r.registered)) : null], ['Atualizada a', r.updated ? esc(dmy(r.updated)) : null],
      ['Custos de representação', esc(money(r.costs))], ['Receitas anuais', esc(money(r.revenue))], ['Orçamento total', esc(money(r.budget))],
      ['Pessoas envolvidas', r.people != null ? esc(r.people) : null], ['Número no registo', esc(r.id)]])
    + (r.clients?.length ? `<h2>Clientes declarados</h2>${list(r.clients.map(c => esc(c.name)))}` : '')
    + `<p>${ext(EU_PAGE + encodeURIComponent(r.id), 'Página no Registo de Transparência da UE')}</p>`);
}

/** An entity row of derived/entidades-lista.json: [nif, name, buyerContracts, buyerEuros, supplierContracts, supplierEuros, …, fundsPaid, fundsCommitted]. */
export function entityPage(row, years) {
  const [nif, name, bc, be, sc, se, , , , , , fundsPaid = 0, fundsCommitted = 0] = row;
  const span = years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : String(years[0] ?? '');
  const fundsOnly = !bc && !sc;
  return page(`/entidade/${nif}`, name, entityDescription(name, nif, fundsOnly),
    facts([['NIF', esc(nif)],
      [`Como comprador (${span})`, bc ? `${esc(bc)} contratos, ${esc(euros(be))}` : null],
      [`Como fornecedor (${span})`, sc ? `${esc(sc)} contratos, ${esc(euros(se))}` : null],
      ['Fundos europeus (PRR e Portugal 2030)', fundsCommitted ? `${esc(euros(fundsCommitted))} contratados, ${esc(euros(fundsPaid))} pagos` : null]])
    + `<p>Fonte: ${[fundsOnly ? null : 'IMPIC · Portal BASE', fundsCommitted ? 'Recuperar Portugal (PRR) e AD&amp;C (Portugal 2030)' : null].filter(Boolean).join(' e ')}. Os valores, com o ficheiro oficial de cada um, estão na página.</p>`);
}

/**
 * Companies and bodies given their own HTML, biggest first (by the largest of their euros as buyer, as supplier, or in EU funds); ties
 * by NIF. The rest keep working in the app but get the shell's HTML, so the sitemap lists only these (sitemap.mjs uses this same
 * function). Cloudflare serves at most 20,000 files per version on the Free plan: prerender.mjs stops above FILE_LIMIT.
 */
export const ENTITY_PAGES = 10_000;
export function prerenderedEntities(rows, limit = ENTITY_PAGES) {
  const size = r => Math.max(r[3] || 0, r[5] || 0, r[12] || 0);
  return [...rows].sort((a, b) => size(b) - size(a) || String(a[0]).localeCompare(String(b[0]))).slice(0, limit);
}

/* ---------------- sitemap ---------------- */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const latestDay = days => days.map(d => String(d ?? '').slice(0, 10)).filter(d => DAY.test(d)).sort().pop() ?? null;
/** The newest day a vote page's facts carry (entry, first reading, final vote); null when the file gives none. */
export const voteLastmod = v => latestDay([v.dates?.entrada, v.dates?.generalidade, v.dates?.finalGlobal]);
/** The newest day an initiative page carries: its entry or the date of its latest stage. */
export const initiativeLastmod = i => latestDay([i.entrada, i.stage?.date]);
/** The day of a hearing; the day an organisation last updated its declaration (else when it registered). */
export const hearingLastmod = h => latestDay([h.date]);
export const orgLastmod = r => latestDay([r.updated, r.registered]);

/** sitemap.xml from [path, lastmod | null] pairs; <lastmod> only where a date is known (no build date passed off as one). */
export function urlset(entries) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + entries.map(([p, day]) => `  <url><loc>${esc(SITE + encodeURI(p))}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`).join('\n')
    + '\n</urlset>\n';
}

/* ---------------- pages that are not one record ---------------- */

/** What each hub and list page leads to, besides the sections in every footer. */
const LEADS = {
  '/': ['/parlamento', '/financas', '/influencia', '/vota-tu', '/sobre'],
  '/parlamento': ['/partidos', '/deputados', '/votacoes', '/iniciativas', '/vota-tu'],
  '/financas': ['/orcamento', '/contratos', '/concorrencia', '/mercado'],
  '/influencia': ['/leis', '/em-discussao', '/audicoes', '/audiencias', '/registo-ue', '/lei-do-lobby'],
  '/acompanhar': ['/parlamento', '/financas', '/influencia']
};

/** @param extras per list page, the links to its records: { '/partidos': [[path, text], …], … } */
export function staticPage(sp, extras = {}) {
  const leads = (LEADS[sp.path] ?? []).map(p => STATIC_PAGES.find(s => s.path === p)).filter(Boolean).map(s => `${link(s.path, s.name)}: ${esc(s.description)}`);
  const records = (extras[sp.path] ?? []).map(([p, t]) => link(p, t));
  const home = sp.path === '/';
  return {
    path: sp.path, name: home ? 'Relator.pt' : sp.name, description: sp.description,
    body: `<h1>${home ? 'Relator.pt' : esc(sp.name)}</h1><p>${esc(sp.description)}</p>${list(leads)}${records.length ? list(records) : ''}${FOOT}${nav()}`
  };
}

/* ---------------- the HTML file ---------------- */

const PRE_STYLE = '<style>main.pre{max-width:70ch;margin:0 auto;padding:24px 16px;font:16px/1.55 system-ui,sans-serif;color:#1a1a1a}main.pre h1{font-size:28px}main.pre dt{font-weight:600}main.pre dd{margin:0 0 8px}</style>';

const must = (html, re, what) => {
  if (!re.test(html)) throw new Error(`prerender.mjs: the built index.html has no ${what}; the template changed, update tools/lib/prerender.mjs.`);
};

/** The built index.html with this page's title, description, address and text. `pg.noCanonical` leaves the shell's own tags (the home / fallback). */
export function render(template, pg) {
  const title = pg.path === '/' ? 'Relator.pt' : `Relator.pt · ${pg.name}`;
  for (const [re, what] of [[/<title>[^<]*<\/title>/, '<title>'], [/<meta name="description" content="[^"]*">/, 'meta description'], [/<meta property="og:title" content="[^"]*">/, 'og:title'],
    [/<meta property="og:description" content="[^"]*">/, 'og:description'], [/<meta property="og:url" content="[^"]*">/, 'og:url'], [/<vp-root><\/vp-root>/, '<vp-root></vp-root>']]) must(template, re, what);
  const url = SITE + encodeURI(pg.path);
  let html = template
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, () => `<meta name="description" content="${esc(pg.description)}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, () => `<meta property="og:title" content="${esc(title)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, () => `<meta property="og:description" content="${esc(pg.description)}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, () => `<meta property="og:url" content="${esc(url)}">`)
    .replace(/<vp-root><\/vp-root>/, () => `<vp-root><main class="pre">${pg.body}</main></vp-root>`);
  html = html.replace('</head>', () => `${pg.path === '/' ? '' : `<link rel="canonical" href="${esc(url)}">`}${PRE_STYLE}</head>`);
  return html;
}

/* ---------------- llms.txt ---------------- */

/** The short guide for AI assistants (llmstxt.org): what the site is, where the proof is, and the pages worth citing. */
export function llmsTxt(counts) {
  const pages = STATIC_PAGES.filter(s => s.path !== '/').map(s => `- [${s.name}](${SITE}${s.path}): ${s.description}`);
  return `# Relator.pt

> Quem decide, quem paga e quem influencia em Portugal, com a fonte de cada número: votações e iniciativas do Parlamento, contratos e orçamento públicos, e quem é ouvido nas leis. Tudo vem de ficheiros oficiais, descarregados por um programa; nada é escrito à mão. Não é uma recomendação de voto.

Como citar: cada página tem o seu endereço próprio e, ao lado de cada valor, um botão «fonte» com o ficheiro oficial, o campo lido, a regra usada e a impressão digital (SHA-256) do ficheiro. Os dados são da legislatura XVII; os contratos são de 2025 e 2026.

## O que o site tem
${pages.join('\n')}

## Uma página por registo
- Partidos: ${SITE}/partido/<sigla> (${counts.parties})
- Deputados: ${SITE}/deputado/<id> (${counts.deputies})
- Votações: ${SITE}/votacao/<id> (${counts.votes})
- Iniciativas: ${SITE}/iniciativa/<id> (${counts.initiatives})
- Audições: ${SITE}/audicao/<id> (${counts.hearings}) · Audiências: ${SITE}/audiencia/<id> (${counts.audiences})
- Organizações do Registo de Transparência da UE: ${SITE}/organizacao/<id> (${counts.orgs})
- Empresas e organismos públicos: ${SITE}/entidade/<NIF> (${counts.entities} com página escrita no HTML; o site tem mais)
- Mapa completo: ${SITE}/sitemap.xml

## Como ler os dados
- [Método](${SITE}/sobre#metodo): quando cada fonte é lida, como se conta, o que os dados não dizem e os erros que já corrigimos.
- [Fontes](${SITE}/sobre#fontes): cada ficheiro oficial, com licença e impressão digital.
`;
}
