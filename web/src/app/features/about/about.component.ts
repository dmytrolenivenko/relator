import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { pageTitle } from '../../core/page-title';
import { HistoryComponent } from '../history/history.component';
import { HowComponent } from '../how/how.component';
import { SourcesComponent } from '../sources/sources.component';
import { AboutTextComponent } from './about-text.component';

/** Each tab and the address fragment that opens it, so links can point straight at one ("/sobre#fontes"). */
const TABS = [
  { id: '', label: 'Sobre' },
  { id: 'como-funciona', label: 'Como funciona' },
  { id: 'fontes', label: 'Fontes' },
  { id: 'historico', label: 'Histórico' }
] as const;

/** "Sobre": the site, the method, the files it uses now, and every file it ever archived. One tab at a time. */
@Component({
  selector: 'vp-about',
  standalone: true,
  imports: [RouterLink, AboutTextComponent, HowComponent, SourcesComponent, HistoryComponent],
  template: `
    <nav class="tabs" aria-label="Secções">
      @for (t of tabs; track t.id) {
        <a routerLink="/sobre" [fragment]="t.id || undefined" [class.on]="tab().id === t.id" [attr.aria-current]="tab().id === t.id ? 'page' : null">{{ t.label }}</a>
      }
    </nav>

    @switch (tab().id) {
      @case ('como-funciona') { <vp-how /> }
      @case ('fontes') { <vp-sources /> }
      @case ('historico') { <vp-history /> }
      @default { <vp-about-text /> }
    }
  `,
  styles: `
    :host { display: grid; gap: 32px; }
    .tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--line-strong); margin-bottom: -8px; overflow-x: auto; }
    .tabs a { display: flex; align-items: center; min-height: 44px; padding: 0 14px; margin-bottom: -1px; font-size: 15px; font-weight: 600; color: var(--muted); text-decoration: none; border-bottom: 3px solid transparent; white-space: nowrap; }
    .tabs a:hover { color: var(--ink); }
    .tabs a.on { color: var(--green); border-bottom-color: var(--green); }
  `
})
export class AboutComponent {
  readonly tabs = TABS;
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  /** An unknown or missing fragment opens Sobre. */
  readonly tab = computed(() => TABS.find(t => t.id && t.id === this.fragment()) ?? TABS[0]);

  private readonly title = pageTitle(() => this.tab().id ? this.tab().label : 'Sobre');
}
