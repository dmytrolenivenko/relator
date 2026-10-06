import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { LoadErrorService } from './core/load-error.service';
import { PartiesService } from './core/parties.service';
import { ReceiptPanelComponent } from './core/provenance/receipt-panel.component';

const AR_PAGES = 'https://www.parlamento.pt/Cidadania/Paginas/';

/** Menu entry and the first URL segments that belong to it (a party page is under Partidos, a deputy under Deputados). */
const MENU = [
  { label: 'Partidos', link: '/', segments: ['', 'partido'] },
  { label: 'Deputados', link: '/deputados', segments: ['deputados', 'deputado'] },
  { label: 'Vota tu', link: '/vota-tu', segments: ['vota-tu'] },
  { label: 'Votações', link: '/votacoes', segments: ['votacoes'] },
  { label: 'Como funciona', link: '/dados', segments: ['dados'] }
];

/** The official files the site is built from, as their publishers name them. */
const SOURCES = [
  { label: 'Informação Base', url: AR_PAGES + 'DAInformacaoBase.aspx' },
  { label: 'Composição de Órgãos', url: AR_PAGES + 'DAComposicaoOrgaos.aspx' },
  { label: 'Iniciativas', url: AR_PAGES + 'DAIniciativas.aspx' },
  { label: 'Registo Biográfico', url: AR_PAGES + 'DARegistoBiografico.aspx' },
  { label: 'Atividade dos Deputados', url: AR_PAGES + 'DAAtividadeDeputado.aspx' },
  { label: 'Perguntas e Requerimentos', url: AR_PAGES + 'DAPerguntasRequerimentos.aspx' },
  { label: 'Glossário', url: 'https://www.parlamento.pt/Paginas/Glossario.aspx' }
];

@Component({
  selector: 'vp-root',
  standalone: true,
  imports: [DatePipe, RouterOutlet, RouterLink, ReceiptPanelComponent],
  template: `
    <div class="flag" aria-hidden="true"><span class="g"></span><span class="r"></span></div>
    <header class="top">
      <a class="brand" routerLink="/">Relator<span>.pt</span></a>
      <nav>
        @for (m of menu; track m.link) {
          <a [routerLink]="m.link" [class.on]="m.segments.includes(section())" [attr.aria-current]="m.segments.includes(section()) ? 'page' : null">{{ m.label }}</a>
        }
      </nav>
    </header>
    <main [class.load-failed]="loadError.failed()">
      @if (loadError.failed()) {
        <p class="load-error" role="alert">Não foi possível carregar os dados. Verifica a ligação e recarrega a página.</p>
      }
      <router-outlet />
    </main>
    <footer>
      <div class="cols">
        <div class="about">
          <a class="brand" routerLink="/">Relator<span>.pt</span></a>
          <p>Dados oficiais da Assembleia da República e do Tribunal Constitucional, com a fonte de cada número.</p>
          <p><strong>Não é uma recomendação de voto.</strong></p>
          @if (generatedAt(); as t) {
            <p><a routerLink="/dados" fragment="fontes">Dados recolhidos das fontes oficiais a <span class="nowrap">{{ t | date:'dd-MM-y, HH:mm':'':'pt' }}</span></a></p>
          }
        </div>
        <nav aria-label="Páginas">
          <h2>Páginas</h2>
          <ul>
            @for (m of menu; track m.link) { <li><a [routerLink]="m.link">{{ m.label }}</a></li> }
          </ul>
        </nav>
        <div>
          <h2>Fontes oficiais</h2>
          <p class="pub">Assembleia da República · <a [href]="arOpenData" target="_blank" rel="noopener">Dados Abertos ↗</a></p>
          <ul>
            @for (s of sources; track s.url) { <li><a [href]="s.url" target="_blank" rel="noopener">{{ s.label }} ↗</a></li> }
          </ul>
          <p class="pub">Tribunal Constitucional</p>
          <ul>
            <li><a href="https://www.tribunalconstitucional.pt/tc/partidos.html" target="_blank" rel="noopener">Partidos registados ↗</a></li>
          </ul>
        </div>
      </div>
    </footer>
    <vp-receipt-panel />
  `,
  styles: `
    :host { display: block; }
    /* The flag in its real proportions: 2/5 green, 3/5 red. */
    .flag { display: flex; height: 4px; }
    .flag .g { flex: 2; background: var(--green); }
    .flag .r { flex: 3; background: var(--red); }
    .top, main, footer { max-width: 1040px; margin: 0 auto; padding-inline: 20px; }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; padding-block: 18px; }
    .brand { font-size: 20px; font-weight: 700; letter-spacing: -.02em; color: var(--ink); text-decoration: none; }
    .brand span { color: var(--green); }
    .brand::after { content: ""; display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: var(--yellow); margin-left: 4px; box-shadow: 0 0 0 1px rgb(0 0 0 / .08); }
    .top nav { display: flex; flex-wrap: wrap; gap: 4px; }
    .top nav a { font-size: 14px; color: var(--muted); text-decoration: none; padding: 6px 10px; border-radius: 8px; }
    .top nav a:hover { color: var(--ink); background: var(--bg); }
    .top nav a.on { color: var(--green); background: var(--green-soft); font-weight: 600; }
    main { padding-block: 16px 64px; }
    .load-error { margin: 0 0 16px; padding: 10px 14px; border: 1px solid var(--red); border-left-width: 4px; border-radius: 8px; background: var(--surface); font-size: 14px; }
    footer { padding-block: 28px 40px; border-top: 1px solid var(--line); font-size: 13px; color: var(--muted); }
    .cols { display: grid; grid-template-columns: 1.4fr 1fr 1.4fr; gap: 24px 32px; }
    @media (max-width: 700px) { .cols { grid-template-columns: 1fr; } }
    footer .brand { font-size: 17px; }
    footer p { margin: 8px 0 0; max-width: 40ch; }
    footer h2 { margin: 0 0 8px; font-size: 12px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--ink); }
    footer ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
    footer .pub { margin: 0 0 4px; color: var(--ink); }
    footer .pub + ul { margin-bottom: 12px; }
    footer a { color: var(--muted); }
    footer a.brand { color: var(--ink); text-decoration: none; }
    .nowrap { white-space: nowrap; }
    footer a:hover { color: var(--green); }
  `
})
export class AppComponent {
  readonly loadError = inject(LoadErrorService);
  readonly menu = MENU;
  readonly sources = SOURCES;
  readonly arOpenData = AR_PAGES + 'dadosabertos.aspx';

  /** First path segment of the current page ('' on the home page). */
  readonly section = toSignal(
    inject(Router).events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects.split(/[?#]/)[0].split('/')[1] ?? '')
    ),
    { initialValue: '' }
  );

  /** When the published data was built from the official files (one run builds every file). */
  readonly generatedAt = toSignal(inject(PartiesService).file$.pipe(map(f => f.generatedAt)), { initialValue: null });
}
