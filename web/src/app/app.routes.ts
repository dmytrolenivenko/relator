import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';

export const routes: Routes = [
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
  // The previous hub and its side games, retired for the three games: old shared links land on the hub.
  { path: 'vota-tu/finalistas', redirectTo: 'vota-tu' },
  { path: 'vota-tu/adivinha', redirectTo: 'vota-tu' },
  { path: 'vota-tu/antigo', redirectTo: 'vota-tu' },
  {
    path: 'vota-tu',
    loadComponent: () => import('./features/vota-tu/vota-tu.component').then(m => m.VotaTuComponent),
    title: 'Relator.pt · Vota tu'
  },
  // Parlamento: Votações and Iniciativas are its two tabs, each at its own address (shared links keep working).
  { path: 'parlamento', redirectTo: 'votacoes' },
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
  {
    path: 'procurar',
    loadComponent: () => import('./features/search/search.component').then(m => m.SearchComponent),
    title: 'Relator.pt · Procurar'
  },
  // Old addresses, now tabs of Sobre: "/dados" was Como funciona, "/dados#fontes" was Fontes.
  { path: 'dados', redirectTo: ({ fragment }) => inject(Router).createUrlTree(['/sobre'], { fragment: fragment || 'como-funciona' }) },
  { path: 'como-funciona', redirectTo: () => inject(Router).createUrlTree(['/sobre'], { fragment: 'como-funciona' }) },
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
];
