import { inject } from '@angular/core';
import { CanActivateFn, Params, Route, Router, Routes } from '@angular/router';
import { THEMES } from './core/site/themes';
import { THEME_SCREENS } from './core/site/theme-route';

/** A Contratos list (?lista=, the first is the default), keeping the old address's own choices; `fragment` scrolls to the list. */
const contratos = (lista: string, queryParams: Params, fragment?: string) =>
  inject(Router).createUrlTree(['/contratos'], { queryParams: { ...queryParams, lista: lista === 'ministerios' ? null : lista }, fragment });

/** A theme page opens only with a known theme key; any other (a typo, a theme renamed long ago) lands on the list of themes. */
const knownTheme: CanActivateFn = route => THEMES.some(t => t.key === route.paramMap.get('key')) || inject(Router).createUrlTree(['/temas']);

/**
 * Inside a theme (docs/design.md §6.6) each screen opens at /tema/:key/<screen> with the theme fixed by the path: the SAME component
 * and data as its plain address (the screen reads the theme from the :key param, core/site/theme-route.ts). Built from the plain routes so
 * the two never drift apart; placed before the catch-all.
 */
function withThemes(all: Routes): Routes {
  const themed = THEME_SCREENS.map((screen): Route => {
    const plain = all.find(r => r.path === screen)!;
    return { ...plain, path: `tema/:key/${screen}`, canActivate: [knownTheme] };
  });
  const last = all.findIndex(r => r.path === '**');
  return [...all.slice(0, last), ...themed, ...all.slice(last)];
}

export const routes: Routes = withThemes([
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent),
    title: 'Relator.pt · Como votam os partidos'
  },
  {
    path: 'partidos',
    loadComponent: () => import('./features/parties/parties.component').then(m => m.PartiesComponent),
    title: 'Relator.pt · Partidos'
  },
  // O que defendem os partidos (demo, invented data until the programs are read): by theme or by party, from the programs.
  {
    path: 'o-que-defendem',
    loadComponent: () => import('./features/defendem/defendem.component').then(m => m.DefendemComponent),
    title: 'Relator.pt · O que defendem os partidos'
  },
  {
    path: 'partido/:slug',
    loadComponent: () => import('./features/party/party.component').then(m => m.PartyComponent),
    title: 'Relator.pt · Partido'
  },
  {
    path: 'deputados',
    loadComponent: () => import('./features/deputies/deputies.component').then(m => m.DeputiesComponent),
    title: 'Relator.pt · Deputados'
  },
  {
    path: 'deputado/:id',
    loadComponent: () => import('./features/deputy/deputy.component').then(m => m.DeputyComponent),
    title: 'Relator.pt · Deputado'
  },
  {
    path: 'governo',
    loadComponent: () => import('./features/governo/governo.component').then(m => m.GovernoComponent),
    title: 'Relator.pt · Governo'
  },
  {
    path: 'ministro/:slug',
    loadComponent: () => import('./features/governo/ministro.component').then(m => m.MinistroComponent),
    title: 'Relator.pt · Ministro'
  },
  // The previous hub and its side games, retired for the three games: old shared links land on the hub.
  // The journey's own address: the same page, straight into «O teu percurso» (a query, so the header link keeps the page and its state).
  { path: 'vota-tu/percurso', redirectTo: '/vota-tu?jogo=percurso' },
  { path: 'vota-tu/finalistas', redirectTo: 'vota-tu' },
  { path: 'vota-tu/adivinha', redirectTo: 'vota-tu' },
  { path: 'vota-tu/antigo', redirectTo: 'vota-tu' },
  // «Esquerda ou direita?» (plano-cofre-tres-partes.md step 5): a values test, parties placed by the Chapel Hill survey only.
  {
    path: 'vota-tu/esquerda-ou-direita',
    loadComponent: () => import('./features/vota-tu/lado.component').then(m => m.LadoComponent),
    title: 'Relator.pt · Esquerda ou direita?'
  },
  {
    path: 'vota-tu/registo',
    loadComponent: () => import('./features/vota-tu/registo.component').then(m => m.RegistoComponent),
    title: 'Relator.pt · O meu registo'
  },
  // «Palavras e votos» (called «Às claras» until 28-11-2026): the same page, straight into the game (data.jogo is read like ?jogo=).
  // It replaced «Diz e faz»; the old addresses, «Às claras»'s included, land on it.
  {
    path: 'vota-tu/palavras-e-votos',
    loadComponent: () => import('./features/vota-tu/vota-tu.component').then(m => m.VotaTuComponent),
    title: 'Relator.pt · Dizem e fazem?',
    data: { jogo: 'claras' }
  },
  { path: 'vota-tu/as-claras', redirectTo: 'vota-tu/palavras-e-votos' },
  { path: 'vota-tu/diz-e-faz', redirectTo: 'vota-tu/palavras-e-votos' },
  { path: 'vota-tu/ideias', redirectTo: 'vota-tu/palavras-e-votos' },
  {
    path: 'vota-tu',
    loadComponent: () => import('./features/vota-tu/vota-tu.component').then(m => m.VotaTuComponent),
    title: 'Relator.pt · Vota tu'
  },
  // Acompanhar: the landing page of the branch that holds everything to follow (docs/design.md §6.1): one card per section, then
  // Temas and Seguidos.
  {
    path: 'acompanhar',
    loadComponent: () => import('./features/acompanhar/acompanhar.component').then(m => m.AcompanharComponent),
    title: 'Relator.pt · Acompanhar'
  },
  // Parlamento: the section's landing page, one card per screen (Partidos, Deputados, Votações, Iniciativas), as /financas.
  {
    path: 'parlamento',
    loadComponent: () => import('./features/parliament/parliament-hub.component').then(m => m.ParliamentHubComponent),
    title: 'Relator.pt · Parlamento'
  },
  {
    path: 'votacoes',
    loadComponent: () => import('./features/votes/votes.component').then(m => m.VotesComponent),
    title: 'Relator.pt · Parlamento · Votações'
  },
  {
    path: 'iniciativas',
    loadComponent: () => import('./features/initiatives/initiatives.component').then(m => m.InitiativesComponent),
    title: 'Relator.pt · Parlamento · Iniciativas'
  },
  {
    path: 'iniciativa/:id',
    loadComponent: () => import('./features/initiatives/initiative.component').then(m => m.InitiativeComponent),
    title: 'Relator.pt · Iniciativa'
  },
  {
    path: 'votacao/:id',
    loadComponent: () => import('./features/vote/vote.component').then(m => m.VoteComponent),
    title: 'Relator.pt · Votação'
  },
  {
    path: 'orcamento',
    loadComponent: () => import('./features/budget/budget.component').then(m => m.BudgetComponent),
    title: 'Relator.pt · Orçamento do Estado'
  },
  // Finanças (was Dinheiro): four screens, Orçamento · Contratos · Concorrência · Oportunidades (core/site/sections.ts).
  {
    path: 'financas',
    loadComponent: () => import('./features/financas/financas.component').then(m => m.FinancasComponent),
    title: 'Relator.pt · Finanças'
  },
  { path: 'dinheiro', redirectTo: 'financas' },
  // Contratos: one screen, four lists as tabs (?lista=). The lists' old addresses, and the pages of a category and of a município,
  // now open that list with the row open in place; only a company or body keeps a page of its own (/entidade/:nif).
  {
    path: 'contratos',
    loadComponent: () => import('./features/financas/contratos.component').then(m => m.ContratosComponent),
    title: 'Relator.pt · Contratos'
  },
  { path: 'ministerios', redirectTo: ({ queryParams }) => contratos('ministerios', queryParams) },
  { path: 'categorias', redirectTo: ({ queryParams }) => contratos('categorias', queryParams) },
  { path: 'categoria/:cpv', redirectTo: ({ params }) => contratos('categorias', { abrir: String(params['cpv'] ?? '').padStart(2, '0').slice(0, 2) }, 'lista') },
  // Entidades: every company and public body, the list of the pages /entidade/:nif (was the Contratos tab ?lista=empresas).
  {
    path: 'entidades',
    loadComponent: () => import('./features/financas/entidades.component').then(m => m.EntidadesComponent),
    title: 'Relator.pt · Entidades'
  },
  { path: 'municipios', redirectTo: ({ queryParams }) => contratos('municipios', queryParams) },
  { path: 'municipio/:nif', redirectTo: ({ params }) => contratos('municipios', { abrir: params['nif'] }, 'lista') },
  // Oportunidades: the contracts that end in the next twelve months, one panel (features/painel). The Agenda's list now lives in it.
  {
    path: 'mercado',
    loadComponent: () => import('./features/painel/painel.component').then(m => m.PainelComponent),
    title: 'Relator.pt · Oportunidades'
  },
  // Concorrência: every Barómetro figure as a row that opens in place (?figura=, level 2) and leads to its own page
  // (/concorrencia/:id, level 3). Embeds keep /barometro/embed/…; the old figure pages (/barometro/:id) go to the figure's page.
  {
    path: 'concorrencia',
    loadComponent: () => import('./features/barometro/barometro.component').then(m => m.BarometroComponent),
    title: 'Relator.pt · Concorrência'
  },
  {
    path: 'concorrencia/:id',
    loadComponent: () => import('./features/barometro/barometro-figure-page.component').then(m => m.BarometroFigurePageComponent),
    title: 'Relator.pt · Concorrência'
  },
  { path: 'barometro', pathMatch: 'full', redirectTo: 'concorrencia' },
  {
    path: 'barometro/embed/:id',
    loadComponent: () => import('./features/barometro/barometro-embed.component').then(m => m.BarometroEmbedComponent),
    title: 'Relator.pt · Gráfico do Barómetro'
  },
  { path: 'barometro/:id', redirectTo: ({ params }) => inject(Router).createUrlTree(['/concorrencia', String(params['id'] ?? '').toLowerCase()]) },
  // An Orçamento area on its own page (level 3 of an area row: /orcamento?area= opens it in place, «Ver área completa ›» leads here).
  {
    path: 'orcamento/area/:code',
    loadComponent: () => import('./features/budget/budget-area.component').then(m => m.BudgetAreaComponent),
    title: 'Relator.pt · Orçamento do Estado'
  },
  // A contract ending (level 3 of a Mercado row): read from its district's Agenda file (?d=), else from the files with no district.
  {
    path: 'contrato/:id',
    loadComponent: () => import('./features/contrato/contrato.component').then(m => m.ContratoComponent),
    title: 'Relator.pt · Contrato'
  },
  {
    path: 'entidade/:nif',
    loadComponent: () => import('./features/entity/entity.component').then(m => m.EntityComponent),
    title: 'Relator.pt · Empresa ou organismo'
  },
  {
    path: 'privacidade',
    loadComponent: () => import('./features/privacy/privacy.component').then(m => m.PrivacyComponent),
    title: 'Relator.pt · Privacidade'
  },
  { path: 'agenda', redirectTo: ({ queryParams }) => inject(Router).createUrlTree(['/mercado'], { queryParams: { d: queryParams['distrito'] || null, c: String(queryParams['categoria'] ?? '').slice(0, 2) || null }, fragment: 'contratos' }) },
  {
    path: 'seguir',
    loadComponent: () => import('./features/follow/follow.component').then(m => m.FollowComponent),
    title: 'Relator.pt · Seguir'
  },
  // The email alerts (docs/ToDo/plano-seguir-email.md F4): never prerendered, never in the sitemap, noindex, no referrer (_headers).
  {
    path: 'confirmar',
    loadComponent: () => import('./features/follow/confirm.component').then(m => m.ConfirmComponent),
    title: 'Relator.pt · Confirmar o email'
  },
  {
    path: 'eu/:token',
    loadComponent: () => import('./features/follow/eu.component').then(m => m.EuComponent),
    title: 'Relator.pt · A sua página'
  },
  // Influência: the section's landing page, its three screens (core/site/sections.ts) and the lobbying law's page. Audiências and
  // Audições are two tabs of one screen; /pareceres and /consultas became views of Leis, their addresses kept as redirects.
  {
    path: 'influencia',
    loadComponent: () => import('./features/influencia/influencia.component').then(m => m.InfluenciaComponent),
    title: 'Relator.pt · Influência'
  },
  {
    path: 'audiencias',
    loadComponent: () => import('./features/influencia/hearings.component').then(m => m.HearingsComponent),
    data: { kind: 'audiencia' },
    title: 'Relator.pt · Influência · Audiências'
  },
  {
    path: 'audicoes',
    loadComponent: () => import('./features/influencia/hearings.component').then(m => m.HearingsComponent),
    data: { kind: 'audicao' },
    title: 'Relator.pt · Influência · Audições'
  },
  // One hearing or audience on its own page: two id series, so two paths and one component (the route's data.kind).
  {
    path: 'audicao/:id',
    loadComponent: () => import('./features/influencia/hearing.component').then(m => m.HearingPageComponent),
    data: { kind: 'audicao' },
    title: 'Relator.pt · Influência · Audição'
  },
  {
    path: 'audiencia/:id',
    loadComponent: () => import('./features/influencia/hearing.component').then(m => m.HearingPageComponent),
    data: { kind: 'audiencia' },
    title: 'Relator.pt · Influência · Audiência'
  },
  {
    path: 'leis',
    loadComponent: () => import('./features/influencia/leis.component').then(m => m.LeisComponent),
    data: { mode: 'vigor' },
    title: 'Relator.pt · Influência · Leis'
  },
  {
    path: 'em-discussao',
    loadComponent: () => import('./features/influencia/leis.component').then(m => m.LeisComponent),
    data: { mode: 'discussao' },
    title: 'Relator.pt · Influência · Em discussão'
  },
  { path: 'pareceres', redirectTo: ({ queryParams }) => inject(Router).createUrlTree(['/em-discussao'], { queryParams: { q: queryParams['q'] || null } }) },
  { path: 'consultas', redirectTo: ({ queryParams }) => inject(Router).createUrlTree(['/em-discussao'], { queryParams: { ver: 'consulta', q: queryParams['q'] || null } }) },
  {
    path: 'registo-ue',
    loadComponent: () => import('./features/influencia/eu-register.component').then(m => m.EuRegisterComponent),
    title: 'Relator.pt · Influência · Registo de Transparência da UE'
  },
  {
    path: 'organizacao/:id',
    loadComponent: () => import('./features/influencia/eu-org.component').then(m => m.EuOrgComponent),
    title: 'Relator.pt · Influência · Organização no Registo UE'
  },
  {
    path: 'lei-do-lobby',
    loadComponent: () => import('./features/influencia/lobby-law-page.component').then(m => m.LobbyLawPageComponent),
    title: 'Relator.pt · Influência · Lei do lobby'
  },
  {
    path: 'empresas',
    loadComponent: () => import('./features/empresas/empresas.component').then(m => m.EmpresasComponent),
    title: 'Relator.pt · Para empresas'
  },
  // Temas: the six themes, then one page per theme (cards over its nine screens, each opened with the theme fixed: withThemes above).
  {
    path: 'temas',
    loadComponent: () => import('./features/temas/temas.component').then(m => m.TemasComponent),
    title: 'Relator.pt · Temas'
  },
  {
    path: 'tema/:key',
    canActivate: [knownTheme],
    loadComponent: () => import('./features/temas/tema.component').then(m => m.TemaComponent),
    title: 'Relator.pt · Tema'
  },
  {
    path: 'procurar',
    loadComponent: () => import('./features/search/search.component').then(m => m.SearchComponent),
    title: 'Relator.pt · Procurar'
  },
  // Old addresses, now tabs of Sobre: "/dados" was Como funciona, "/dados#fontes" was Fontes.
  { path: 'dados', redirectTo: ({ fragment }) => inject(Router).createUrlTree(['/sobre'], { fragment: fragment || 'como-funciona' }) },
  { path: 'como-funciona', redirectTo: () => inject(Router).createUrlTree(['/sobre'], { fragment: 'como-funciona' }) },
  // The address people type or cite for the method: the Método tab of Sobre.
  { path: 'metodologia', redirectTo: () => inject(Router).createUrlTree(['/sobre'], { fragment: 'metodo' }) },
  {
    path: 'sobre',
    loadComponent: () => import('./features/about/about.component').then(m => m.AboutComponent),
    title: 'Relator.pt · Sobre'
  },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.component').then(m => m.NotFoundComponent),
    title: 'Relator.pt · Página não encontrada'
  }
]);
