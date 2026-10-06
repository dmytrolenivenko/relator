import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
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
  {
    path: 'vota-tu',
    loadComponent: () => import('./features/game/game.component').then(m => m.GameComponent),
    title: 'Relator.pt · Vota tu'
  },
  {
    path: 'votacoes',
    loadComponent: () => import('./features/votes/votes.component').then(m => m.VotesComponent),
    title: 'Relator.pt · Votações'
  },
  {
    path: 'dados',
    loadComponent: () => import('./features/sources/sources.component').then(m => m.SourcesComponent),
    title: 'Relator.pt · Como funciona'
  },
  { path: 'como-funciona', redirectTo: 'dados' },
  {
    path: '**',
    loadComponent: () => import('./features/not-found/not-found.component').then(m => m.NotFoundComponent),
    title: 'Relator.pt · Página não encontrada'
  }
];
