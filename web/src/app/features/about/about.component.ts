import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { pageTitle } from '../../core/page-title';
import { HistoryComponent } from '../history/history.component';
import { HowComponent } from '../how/how.component';
import { MethodComponent } from '../method/method.component';
import { SourcesComponent } from '../sources/sources.component';
import { AboutTextComponent } from './about-text.component';

/** Each tab and the address fragment that opens it, so links can point straight at one ("/sobre#fontes"). */
const TABS = [
  { id: '', label: 'Sobre' },
  { id: 'como-funciona', label: 'Como funciona' },
  { id: 'metodo', label: 'Método' },
  { id: 'fontes', label: 'Fontes' },
  { id: 'historico', label: 'Histórico' }
] as const;

/** "Sobre": the site, how it works, the method (cadence, rules, limits, errors), the files it uses now, and every file it ever archived. One tab at a time. */
@Component({
  selector: 'vp-about',
  standalone: true,
  imports: [RouterLink, AboutTextComponent, HowComponent, MethodComponent, SourcesComponent, HistoryComponent],
  template: `
    <h1>Sobre o Relator.pt</h1>
    <nav class="view-tabs" aria-label="Secções de Sobre">
      @for (t of tabs; track t.id) {
        <a routerLink="/sobre" [fragment]="t.id || undefined" [class.on]="tab().id === t.id" [attr.aria-current]="tab().id === t.id ? 'page' : null">{{ t.label }}</a>
      }
    </nav>

    @switch (tab().id) {
      @case ('como-funciona') { <vp-how /> }
      @case ('metodo') { <vp-method /> }
      @case ('fontes') { <vp-sources /> }
      @case ('historico') { <vp-history /> }
      @default { <vp-about-text /> }
    }
  `,
  styles: `
    /* The page title first, then the tabs (.view-tabs, styles.css), then the chosen tab. */
    :host { display: grid; gap: 24px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    .view-tabs { margin-top: -8px; }
  `
})
export class AboutComponent {
  readonly tabs = TABS;
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  /** An unknown or missing fragment opens Sobre. */
  readonly tab = computed(() => TABS.find(t => t.id && t.id === this.fragment()) ?? TABS[0]);

  private readonly title = pageTitle(() => this.tab().id ? this.tab().label : 'Sobre');
}
