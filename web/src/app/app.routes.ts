import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/parties/parties.component').then(m => m.PartiesComponent),
    title: 'Vota Patriota · Partidos'
  },
  {
    path: 'partido/:slug',
    loadComponent: () => import('./features/party/party.component').then(m => m.PartyComponent),
    title: 'Vota Patriota · Partido'
  },
  {
    path: 'deputados',
    loadComponent: () => import('./features/deputies/deputies.component').then(m => m.DeputiesComponent),
    title: 'Vota Patriota · Deputados'
  },
  {
    path: 'deputado/:id',
    loadComponent: () => import('./features/deputy/deputy.component').then(m => m.DeputyComponent),
    title: 'Vota Patriota · Deputado'
  },
  {
    path: 'vota-tu',
    loadComponent: () => import('./features/game/game.component').then(m => m.GameComponent),
    title: 'Vota Patriota · Vota tu'
  },
  {
    path: 'votacoes',
    loadComponent: () => import('./features/votes/votes.component').then(m => m.VotesComponent),
    title: 'Vota Patriota · Votações'
  },
  {
    path: 'dados',
    loadComponent: () => import('./features/sources/sources.component').then(m => m.SourcesComponent),
    title: 'Vota Patriota · Como funciona'
  },
  { path: 'como-funciona', redirectTo: 'dados' },
  { path: '**', redirectTo: '' }
];
