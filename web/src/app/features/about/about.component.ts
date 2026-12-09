import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { TabsComponent, VpTab } from '../../shared/ui';
import { pageTitle } from '../../core/site/page-title';
import { HowComponent } from '../how/how.component';
import { MethodComponent } from '../method/method.component';
import { SourcesComponent } from '../sources/sources.component';
import { AboutTextComponent } from './about-text.component';

/** Each tab and the address fragment that opens it, so links can point straight at one ("/sobre#fontes"). */
const TABS = [
  { id: '', label: 'Sobre' },
  { id: 'como-funciona', label: 'Como funciona' },
  { id: 'metodo', label: 'Método' },
  { id: 'fontes', label: 'Fontes' }
] as const;

/** "Sobre": the site, how it works, the method (cadence, rules, limits, errors) and the files it uses now. One tab at a time. */
@Component({
  selector: 'vp-about',
  standalone: true,
  imports: [TabsComponent, AboutTextComponent, HowComponent, MethodComponent, SourcesComponent],
  template: `
    <h1>Sobre o Relator.pt</h1>
    <vp-tabs [tabs]="items" [active]="tab().id" label="Secções de Sobre" />

    @switch (tab().id) {
      @case ('como-funciona') { <vp-how /> }
      @case ('metodo') { <vp-method /> }
      @case ('fontes') { <vp-sources /> }
      @default { <vp-about-text /> }
    }
  `,
  styles: `
    /* The page title first, then the tabs (vp-tabs), then the chosen tab. */
    :host { display: grid; gap: 24px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; letter-spacing: -.02em; }
    vp-tabs { margin-top: -8px; }
  `
})
export class AboutComponent {
  readonly tabs = TABS;
  /** The tab key is the fragment id; Sobre itself has the empty one. */
  readonly items: VpTab[] = TABS.map(t => ({ key: t.id, label: t.label, link: '/sobre', fragment: t.id || undefined }));
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  /** An unknown or missing fragment opens Sobre. */
  readonly tab = computed(() => TABS.find(t => t.id && t.id === this.fragment()) ?? TABS[0]);

  private readonly title = pageTitle(() => this.tab().id ? this.tab().label : 'Sobre');
}
