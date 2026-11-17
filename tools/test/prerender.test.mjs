import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATIC_PAGES, deputyPage, entityPage, hearingLastmod, hearingPage, initiativeLastmod, initiativePage, llmsTxt, orgLastmod, orgPage, partyPage, prerenderedEntities, render, staticPage, urlset, voteLastmod, votePage } from '../lib/prerender.mjs';
import { deputyDescription, entityDescription, hearingDescription, hearingName, initiativeDescription, orgDescription, orgName, partyDescription, voteDescription } from '../../web/src/app/core/site/seo-text.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

// The built index.html's head and body, as `ng build` writes them (the tags render() edits).
const TEMPLATE = `<!doctype html><html lang="pt-PT"><head><title>Relator.pt</title>
<meta name="description" content="Site description.">
<meta property="og:title" content="Relator.pt">
<meta property="og:description" content="Site description.">
<meta property="og:url" content="https://relator.pt/">
<base href="/"></head><body><vp-root></vp-root></body></html>`;

const party = { code: 'PSD', slug: 'psd', inParliament: true, name: { value: 'Partido Social Democrata' }, seats: { value: 89 }, leader: { value: 'Hugo Soares' },
  registeredOn: { value: '1975-01-17' }, deputies: [{ id: '4300', name: 'Hugo Soares', district: 'Braga' }] };
const deputy = { id: '4300', name: { value: 'Hugo Soares' }, party: { value: 'PSD' }, district: { value: 'Braga' }, status: { value: 'Efetivo' } };
const vote = { id: '193218', iniId: '377299', type: { value: 'Projeto de Resolução' }, number: '1288/XVII', title: { value: ' Pela valorização\n dos bombeiros ' }, description: null,
  authors: { kind: 'grupo', names: ['PAN'] }, theme: { name: null }, dates: { generalidade: '2026-10-21' }, result: { value: 'Rejeitado' }, stage: { label: 'Rejeitada na generalidade' },
  vote: { line: 'A Favor: CH, PAN\nContra:PSD\nAbstenção:PS', positions: { PSD: 'C', CH: 'F', PS: 'A', BE: 'M', L: 'X', JPP: null } }, links: { official: 'https://www.parlamento.pt/x' } };
const initiative = { iniId: '377299', type: 'Projeto de Resolução', number: '1288/XVII', title: 'Pela valorização', entrada: '2026-09-25', status: 'Votação na generalidade (2026-10-21)',
  url: 'https://www.parlamento.pt/y', authors: { groups: ['PAN'], other: null, committee: null, deputies: [] } };

const text = html => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

test('a page keeps the words the components give the tab: one source for both readers', () => {
  const p = partyPage(party);
  assert.equal(p.description, partyDescription('Partido Social Democrata', 'PSD', true));
  assert.equal(deputyPage(deputy, 'XVII', c => (c === 'PSD' ? party : undefined)).description, deputyDescription('Hugo Soares', 'XVII'));
  assert.equal(votePage(vote, new Set()).description, voteDescription('Rejeitado', '2026-10-21', 'Pela valorização dos bombeiros'));
  assert.equal(initiativePage(initiative).description, initiativeDescription('Projeto de Resolução', '1288/XVII', '2026-09-25', 'PAN', 'Pela valorização'));
  assert.equal(entityPage(['500006148', 'ABBOTT, LDA.', 0, 0, 272, 42444746, -1, 78, -1, -1, -1, 0, 0], [2025, 2026]).description, entityDescription('ABBOTT, LDA.', '500006148', false));
});

test('a vote page shows the official line as written and only the positions the file gives', () => {
  const t = text(votePage(vote, new Set(['377299'])).body);
  assert.match(t, /A Favor: CH, PAN Contra: PSD Abstenção: PS/, 'the file words, one space after each label colon');
  assert.match(votePage(vote, new Set()).body, /A Favor: CH, PAN<br>Contra: PSD<br>Abstenção: PS/, 'one line per position');
  assert.match(t, /PSD: contra/);
  assert.match(t, /CH: a favor/);
  assert.match(t, /PS: abstenção/);
  assert.doesNotMatch(t, /BE:|L:|JPP:/, 'no single position (M, X, none): not written');
  assert.match(votePage(vote, new Set(['377299'])).body, /href="\/iniciativa\/377299"/);
  assert.doesNotMatch(votePage(vote, new Set()).body, /href="\/iniciativa\//, 'a link only to an initiative that has a page');
});

test('a law\'s AI summary goes in the page with its pages and label, never in the description or share tags', () => {
  const resumos = {
    377299: { link: 'https://app.parlamento.pt/t.pdf', modelLabel: 'Claude Sonnet 5.5', sentences: [{ text: 'Ficaria <proibido> X.', pages: [2] }, { text: 'Y mudaria.', pages: [3, 4] }] },
    1: { link: 'https://app.parlamento.pt/l.pdf', tooLong: true, pages: 282 },
    2: { link: 'https://app.parlamento.pt/f.pdf', failed: ['frase sem citação'] }
  };
  const ini = initiativePage(initiative, resumos);
  const t = text(ini.body);
  assert.match(t, /Resumo em linguagem simples Ficaria &lt;proibido&gt; X\. \(pág\. 2\) Y mudaria\. \(pág\. 3, 4\)/);
  assert.match(t, /Resumo automático, feito por IA \(Claude Sonnet 5\.5\)\. Pode conter erros\. Só o texto oficial faz fé\./);
  assert.match(ini.body, /Ficaria &lt;proibido&gt;/, 'the model\'s text is escaped like any other');
  assert.equal(ini.description, initiativePage(initiative).description, 'the description stays the official one');
  assert.doesNotMatch(render(TEMPLATE, ini).match(/<head>[\s\S]*<\/head>/)[0], /Ficaria|Resumo/);
  assert.match(text(votePage(vote, new Set(), resumos).body), /Resumo em linguagem simples/);
  assert.match(text(initiativePage({ ...initiative, iniId: '1' }, resumos).body), /Texto demasiado longo para resumir \(282 páginas\)/);
  assert.doesNotMatch(initiativePage({ ...initiative, iniId: '2' }, resumos).body, /Resumo|frase sem citação/, 'a failed summary: nothing');
  assert.doesNotMatch(initiativePage(initiative).body, /Resumo/);
});

test('a company page gives its own numbers, the years they cover and nothing it does not have', () => {
  const t = text(entityPage(['500006148', 'ABBOTT, LDA.', 0, 0, 272, 42444746, -1, 78, -1, -1, -1, 0, 0], [2025, 2026]).body);
  assert.match(t, /Como fornecedor \(2025–2026\) 272 contratos, 42 444 746 €/);
  assert.doesNotMatch(t, /Como comprador|Fundos europeus/);
  const f = entityPage(['509999999', 'Só fundos, SA', 0, 0, 0, 0, -1, -1, -1, -1, -1, 1000, 5000], [2025, 2026]);
  assert.equal(f.description, entityDescription('Só fundos, SA', '509999999', true));
  assert.match(text(f.body), /Fundos europeus \(PRR e Portugal 2030\) 5000 € contratados, 1000 € pagos/);
  assert.match(text(f.body), /Fonte: Recuperar Portugal \(PRR\) e AD&amp;C \(Portugal 2030\)\. /, 'a funds-only page does not credit the contracts portal');
  assert.match(text(entityPage(['500000001', 'X', 1, 5, 0, 0, -1, -1, -1, -1, -1, 0, 0], [2025, 2026]).body), /Fonte: IMPIC · Portal BASE\. /);
});

test('render writes title, description and address, escapes names, and puts the text inside vp-root', () => {
  const html = render(TEMPLATE, partyPage({ ...party, name: { value: 'A & "B" <C>' } }));
  assert.match(html, /<title>Relator\.pt · A &amp; &quot;B&quot; &lt;C&gt;<\/title>/);
  assert.match(html, /<meta name="description" content="A &amp; &quot;B&quot; &lt;C&gt; \(PSD\) na Assembleia/);
  assert.match(html, /<meta property="og:url" content="https:\/\/relator\.pt\/partido\/psd">/);
  assert.match(html, /<link rel="canonical" href="https:\/\/relator\.pt\/partido\/psd">/);
  assert.match(html, /<vp-root><main class="pre"><h1>A &amp; &quot;B&quot; &lt;C&gt;<\/h1>/);
  assert.doesNotMatch(html, /<vp-root><\/vp-root>/);
  assert.match(html, /<base href="\/">/, 'the rest of the template is untouched');
});

test('the home text goes into the shell with no canonical, so an address with no page of its own does not claim to be the home', () => {
  const html = render(TEMPLATE, staticPage(STATIC_PAGES[0], {}));
  assert.match(html, /<title>Relator\.pt<\/title>/);
  assert.doesNotMatch(html, /rel="canonical"/);
  assert.match(html, /<main class="pre"><h1>Relator\.pt<\/h1>/);
});

test('a template the build changed is refused, not guessed at', () => {
  assert.throws(() => render(TEMPLATE.replace('<vp-root></vp-root>', '<app-root></app-root>'), partyPage(party)), /no <vp-root><\/vp-root>/);
  assert.throws(() => render(TEMPLATE.replace('<title>Relator.pt</title>', ''), partyPage(party)), /no <title>/);
});

test('list pages link to their records and hubs to their sections', () => {
  const list = staticPage(STATIC_PAGES.find(s => s.path === '/partidos'), { '/partidos': [['/partido/psd', 'Partido Social Democrata']] });
  assert.match(list.body, /<a href="\/partido\/psd">Partido Social Democrata<\/a>/);
  const hub = staticPage(STATIC_PAGES.find(s => s.path === '/financas'), {});
  for (const p of ['/orcamento', '/contratos', '/concorrencia', '/mercado']) assert.match(hub.body, new RegExp(`href="${p}"`));
});

test('every static page is a real route and appears once', () => {
  const routes = fs.readFileSync(path.join(ROOT, 'web', 'src', 'app', 'app.routes.ts'), 'utf8');
  const paths = STATIC_PAGES.map(s => s.path);
  assert.equal(new Set(paths).size, paths.length);
  for (const p of paths) if (p !== '/') assert.ok(routes.includes(`path: '${p.slice(1)}'`), `${p} has no route in app.routes.ts`);
  for (const s of STATIC_PAGES) assert.ok(s.description.length >= 20 && s.name.trim(), `${s.path} needs a name and a description`);
});

test('every page has a file name of its own', () => {
  const files = [...STATIC_PAGES.filter(s => s.path !== '/').map(s => s.path.slice(1)), 'partido/psd', 'deputado/4300', 'votacao/1', 'iniciativa/1', 'entidade/500000000'];
  assert.equal(new Set(files).size, files.length);
});

test('llms.txt says what the site is, where the proof is and how many pages each kind has', () => {
  const t = llmsTxt({ parties: 24, deputies: 230, votes: 1235, initiatives: 2354, entities: 10000, hearings: 1015, audiences: 261, orgs: 271 });
  assert.match(t, /^# Relator\.pt\n\n> /);
  assert.match(t, /\/sobre#metodo/);
  assert.match(t, /\/sobre#fontes/);
  assert.match(t, /\/votacao\/<id> \(1235\)/);
  assert.match(t, /\/audicao\/<id> \(1015\)/);
  assert.match(t, /\/audiencia\/<id> \(261\)/);
  assert.match(t, /\/organizacao\/<id> \(271\)/);
  assert.match(t, /sitemap\.xml/);
});

test('the sitemap lists the entity pages written as HTML, the biggest first, and nothing the prerender skips', () => {
  const row = (nif, be, se, fc) => [nif, 'N' + nif, 1, be, 1, se, -1, -1, -1, -1, -1, 0, fc];
  const rows = [row('500000003', 10, 0, 0), row('500000001', 0, 50, 0), row('500000002', 0, 0, 30), row('500000004', 30, 0, 0)];
  assert.deepEqual(prerenderedEntities(rows, 3).map(r => r[0]), ['500000001', '500000002', '500000004'], 'by the largest of buyer, supplier, funds; ties by NIF');
  assert.equal(prerenderedEntities(rows, 3).length, 3);
  const xml = urlset([['/votacao/1', '2026-10-21'], ['/partidos', null]]);
  assert.ok(xml.includes('<url><loc>https://relator.pt/votacao/1</loc><lastmod>2026-10-21</lastmod></url>'));
  assert.ok(xml.includes('<url><loc>https://relator.pt/partidos</loc></url>'), 'no date known: no lastmod');
});

test('lastmod is the newest day the page carries, never a guess', () => {
  assert.equal(voteLastmod({ dates: { entrada: '2026-09-25', generalidade: '2026-10-21', finalGlobal: null } }), '2026-10-21');
  assert.equal(voteLastmod({ dates: { entrada: '2026-09-25', generalidade: '2026-10-21', finalGlobal: '2026-11-02' } }), '2026-11-02');
  assert.equal(voteLastmod({}), null);
  assert.equal(initiativeLastmod({ entrada: '2025-06-03', stage: { date: '2025-06-06' } }), '2025-06-06');
  assert.equal(initiativeLastmod({ entrada: 'n/a' }), null);
});

const hearing = { id: '190623', n: '132-COFAP-XVII', date: '2026-11-05', c: 'COFAP', who: ['Ministro da Defesa Nacional', 'Secretário de Estado Adjunto e da Defesa Nacional'],
  subject: ' Audição do Ministro\n da Defesa Nacional no âmbito da apreciação, na especialidade, da Proposta de Lei n.º 110/XVII/2.ª (GOV) ', g: 'governo', ini: ['377352', '999'] };
const audience = { id: '127840', n: '38-COFAP-XVII', date: '2026-11-05', c: 'COFAP', who: ['Ordem dos Contabilistas Certificados'], subject: 'Audiência da OCC no âmbito do Orçamento do Estado para 2027', g: 'outros', status: 'Concedida', ini: [] };
const committees = { COFAP: 'Comissão de Orçamento, Finanças e Administração Pública' };
const cited = { 377352: { type: 'Proposta de Lei', number: '110/XVII', title: 'Orçamento do Estado para 2027' } };
const org = { id: '224574241031-77', name: 'ADENE - Agência para a Energia', acronym: 'ADENE', form: 'Pessoa coletiva', category: 'Other organisations, public or mixed entities',
  registered: '2021-02-08', updated: '2026-09-17', costs: { min: 500000, max: 599999 }, revenue: null, budget: null, people: 2, clients: [{ name: 'Cliente Exemplo, Lda.', revenue: null, about: null }] };

test('a hearing page keeps the words of the component, gives who was heard and the law it cites, and links to the official page', () => {
  const p = hearingPage(hearing, 'audicao', committees, cited);
  assert.equal(p.path, '/audicao/190623');
  assert.equal(p.name, hearingName('audicao', hearing.who));
  assert.equal(p.description, hearingDescription('audicao', hearing.who, '2026-11-05', 'Audição do Ministro da Defesa Nacional no âmbito da apreciação, na especialidade, da Proposta de Lei n.º 110/XVII/2.ª (GOV)'));
  const t = text(p.body);
  assert.match(t, /Ministro da Defesa Nacional; Secretário de Estado Adjunto/);
  assert.match(t, /Comissão de Orçamento, Finanças e Administração Pública/);
  assert.ok(p.body.includes('href="/iniciativa/377352"'), 'a cited law links to its page');
  assert.ok(!p.body.includes('/iniciativa/999'), 'a law the file does not know is not linked');
  assert.ok(p.body.includes('DetalheAudicao.aspx?BID=190623'));
});

test('an audience has its own path and official page, and says its status', () => {
  const p = hearingPage(audience, 'audiencia', committees, cited);
  assert.equal(p.path, '/audiencia/127840');
  assert.ok(p.body.includes('DetalheAudiencia.aspx?BID=127840'));
  assert.match(text(p.body), /Estado do pedido Concedida/);
  assert.ok(!hearingPage({ ...audience, status: null }, 'audiencia').body.includes('Estado do pedido'), 'no status, no line');
});

test('a hearing with no names says so instead of an empty line', () => {
  const t = text(hearingPage({ ...hearing, who: [] }, 'audicao', committees, cited).body);
  assert.match(t, /Quem foi ouvido não indicado no ficheiro oficial/);
});

test('an organisation page says what it declares and nothing it does not', () => {
  const p = orgPage(org);
  assert.equal(p.path, '/organizacao/224574241031-77');
  assert.equal(p.name, orgName(org.name));
  assert.equal(p.description, orgDescription(org.name));
  const t = text(p.body);
  assert.match(t, /Custos de representação 500\s000\s€ a 599\s999\s€/);
  assert.match(t, /Cliente Exemplo, Lda\./);
  assert.ok(!t.includes('Receitas anuais'), 'a value the register does not give has no line');
  assert.ok(p.body.includes('transparency-register.europa.eu'));
});

test('hearings and organisations get a lastmod from their own day, never a guess', () => {
  assert.equal(hearingLastmod(hearing), '2026-11-05');
  assert.equal(hearingLastmod({ date: null }), null);
  assert.equal(orgLastmod(org), '2026-09-17');
  assert.equal(orgLastmod({ updated: null, registered: '2021-02-08' }), '2021-02-08');
  assert.equal(orgLastmod({}), null);
});

test('every path of a new page is a file of its own', () => {
  const paths = [hearingPage(hearing, 'audicao').path, hearingPage({ ...audience, id: '190623' }, 'audiencia').path, orgPage(org).path];
  assert.equal(new Set(paths).size, 3, 'an audição and an audiência with the same id do not collide');
});
