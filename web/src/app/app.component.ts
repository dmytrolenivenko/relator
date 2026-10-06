import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LoadErrorService } from './core/load-error.service';
import { ReceiptPanelComponent } from './core/provenance/receipt-panel.component';

@Component({
  selector: 'vp-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ReceiptPanelComponent],
  template: `
    <div class="flag" aria-hidden="true"><span class="g"></span><span class="r"></span></div>
    <header class="top">
      <a class="brand" routerLink="/">Relator<span>.pt</span></a>
      <nav>
        <a routerLink="/" routerLinkActive="on" [routerLinkActiveOptions]="{ exact: true }">Partidos</a>
        <a routerLink="/deputados" routerLinkActive="on">Deputados</a>
        <a routerLink="/vota-tu" routerLinkActive="on">Vota tu</a>
        <a routerLink="/votacoes" routerLinkActive="on">Votações</a>
        <a routerLink="/dados" routerLinkActive="on">Como funciona</a>
      </nav>
    </header>
    <main [class.load-failed]="loadError.failed()">
      @if (loadError.failed()) {
        <p class="load-error" role="alert">Não foi possível carregar os dados. Verifica a ligação e recarrega a página.</p>
      }
      <router-outlet />
    </main>
    <footer>
      Dados da
      <a href="https://www.parlamento.pt/Cidadania/Paginas/dadosabertos.aspx" target="_blank" rel="noopener">Assembleia da República ↗</a>
      e do <a href="https://www.tribunalconstitucional.pt/tc/partidos.html" target="_blank" rel="noopener">Tribunal Constitucional ↗</a>.
      Não é uma recomendação de voto.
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
    nav { display: flex; flex-wrap: wrap; gap: 4px; }
    nav a { font-size: 14px; color: var(--muted); text-decoration: none; padding: 6px 10px; border-radius: 8px; }
    nav a:hover { color: var(--ink); background: var(--bg); }
    nav a.on { color: var(--green); background: var(--green-soft); font-weight: 600; }
    main { padding-block: 16px 64px; }
    .load-error { margin: 0 0 16px; padding: 10px 14px; border: 1px solid var(--red); border-left-width: 4px; border-radius: 8px; background: var(--surface); font-size: 14px; }
    footer { padding-block: 24px 40px; border-top: 1px solid var(--line); font-size: 13px; color: var(--muted); }
  `
})
export class AppComponent {
  readonly loadError = inject(LoadErrorService);
}
