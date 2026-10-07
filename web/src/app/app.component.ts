import { DatePipe } from '@angular/common';
import { Component, ElementRef, HostListener, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { FlagsNoticeComponent } from './core/flags-notice.component';
import { LoadErrorService } from './core/load-error.service';
import { PartiesService } from './core/parties.service';
import { ReceiptPanelComponent } from './core/provenance/receipt-panel.component';

const AR_PAGES = 'https://www.parlamento.pt/Cidadania/Paginas/';

/** Menu entry and the first URL segments that belong to it (a party page is under Partidos, a deputy under Deputados). */
const MENU = [
  { label: 'Início', link: '/', segments: [''] },
  { label: 'Partidos', link: '/partidos', segments: ['partidos', 'partido'] },
  { label: 'Deputados', link: '/deputados', segments: ['deputados', 'deputado'] },
  { label: 'Vota tu', link: '/vota-tu', segments: ['vota-tu'] },
  { label: 'Votações', link: '/votacoes', segments: ['votacoes', 'votacao'] },
  { label: 'Sobre', link: '/sobre', segments: ['sobre'] }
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
  imports: [DatePipe, RouterOutlet, RouterLink, ReceiptPanelComponent, FlagsNoticeComponent],
  template: `
    <!-- Sticky: flag line, brand, menu and search stay on top; after a short scroll it shrinks to one slim row ("R" + mini flag). -->
    <div #masthead class="masthead" [class.compact]="compact()">
    <!-- The flag line: its green/red border slides to sit under the current menu item (and previews the one under the pointer). -->
    <div class="flag" aria-hidden="true"><span class="g" [style.width.px]="split()"></span><span class="r"></span></div>
    <header><div class="top">
      <a class="brand" routerLink="/" aria-label="Relator.pt, página inicial"><span class="initial">R</span><span class="rest">elator<span class="tld">.pt</span></span><span class="mark" aria-hidden="true"></span></a>
      <nav #nav id="site-menu" aria-label="Menu" [class.more]="navMore()" [class.open]="menuOpen()" (scroll)="onNavScroll()" (mouseleave)="placeFlag()">
        @for (m of menu; track m.link) {
          <a [routerLink]="m.link" (mouseenter)="placeFlag($any($event.target))" [class.on]="m.segments.includes(section())" [attr.aria-current]="m.segments.includes(section()) ? 'page' : null">{{ m.label }}</a>
        }
      </nav>
      <!-- A magnifier that opens into a field; typing goes to /procurar and keeps the text in the address. -->
      <form #searchForm class="search" role="search" (focusin)="placeFlag(searchForm)" (focusout)="placeFlag()" (submit)="$event.preventDefault(); search(box.value, 0)">
        <label class="sr-only" for="site-search">Procurar partidos, deputados e votações</label>
        <svg class="lens" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
        <input #box id="site-search" type="search" placeholder="Partidos, deputados, votações" autocomplete="off" enterkeyhint="search"
               [value]="headerQuery()" (input)="search(box.value)">
      </form>
      <button type="button" class="burger" aria-controls="site-menu" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.set(!menuOpen())">
        <span class="sr-only">{{ menuOpen() ? 'Fechar menu' : 'Abrir menu' }}</span><span class="bars" aria-hidden="true"></span>
      </button>
    </div></header>
    </div>
    <main [class.load-failed]="loadError.failed()">
      @if (loadError.failed()) {
        <p class="load-error" role="alert">Não foi possível carregar os dados. Verifica a ligação e recarrega a página.</p>
      }
      <vp-flags-notice />
      <router-outlet />
    </main>
    <footer><div class="foot">
      <div class="cols">
        <div class="about">
          <a class="brand" routerLink="/">Relator<span>.pt</span></a>
          <p>Dados oficiais da Assembleia da República e do Tribunal Constitucional, com a fonte de cada número.</p>
          <p><strong>Não é uma recomendação de voto.</strong></p>
          @if (generatedAt(); as t) {
            <p><a routerLink="/sobre" fragment="fontes">Dados recolhidos das fontes oficiais a <span class="nowrap">{{ t | date:'dd-MM-y, HH:mm':'':'pt' }}</span></a></p>
          }
        </div>
        <nav aria-label="Páginas">
          <h2>Páginas</h2>
          <ul>
            @for (m of menu; track m.link) { <li><a [routerLink]="m.link">{{ m.label }}</a></li> }
            <li><a routerLink="/procurar">Procurar</a></li>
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
    </div></footer>
    <vp-receipt-panel />
  `,
  styles: `
    :host { display: block; }
    /* The flag in its real proportions: 2/5 green, 3/5 red. */
    .masthead { position: sticky; top: 0; z-index: 20; background: var(--bg); }
    .masthead.compact { box-shadow: 0 2px 12px rgba(15, 61, 42, .08); }
    .flag { display: flex; height: 5px; }
    .flag .g { flex: none; width: 40%; background: var(--green); transition: width .6s cubic-bezier(.22, .8, .24, 1); }
    .flag .r { flex: 1; background: var(--red); }
    .top, main, .foot { max-width: 1120px; margin: 0 auto; padding-inline: 20px; }
    header { border-bottom: 1px solid var(--line); }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; padding-block: 14px; transition: padding .25s ease; }
    .compact .top { padding-block: 4px; }
    /* "Relator.pt" + mini flag; compact: the letters after the R fold away. */
    .brand { display: inline-flex; align-items: center; font-size: 22px; font-weight: 700; letter-spacing: -.02em; color: var(--ink); text-decoration: none; white-space: nowrap; }
    .brand .rest { display: inline-block; max-width: 6em; overflow: hidden; transition: max-width .3s ease, opacity .2s ease; }
    .brand .tld { color: var(--green); }
    .compact .brand .rest { max-width: 0; opacity: 0; }
    /* The brand mark: the flag again, small (2/5 green, 3/5 red). */
    .brand .mark { display: inline-block; width: 18px; height: 6px; margin-left: 8px; border-radius: 1px; background: linear-gradient(90deg, var(--green) 0 40%, var(--red) 40% 100%); }
    .compact .brand .mark { margin-left: 5px; }
    .top nav { display: flex; flex-wrap: wrap; gap: 4px; }
    .top nav a { font-size: 13px; font-weight: 500; text-transform: uppercase; letter-spacing: .06em; color: var(--ink); text-decoration: none; padding: 10px 12px; border-bottom: 3px solid transparent; transition: padding .25s ease; }
    .compact .top nav a { padding-block: 8px; }
    .top nav a:hover { color: var(--green); }
    .top nav a.on { color: var(--green); border-bottom-color: var(--green); font-weight: 600; }
    .top nav { margin-left: auto; }
    /* The menu button: phones only (see the media query). Three bars drawn in CSS, an X when open. */
    .burger { display: none; align-items: center; justify-content: center; width: 40px; height: 38px; padding: 0; border: 1px solid var(--line-strong); border-radius: 6px; background: var(--surface); cursor: pointer; }
    .burger:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .burger .bars, .burger .bars::before, .burger .bars::after { display: block; width: 18px; height: 2px; background: var(--green); border-radius: 1px; transition: transform .2s ease, background .2s ease; }
    .burger .bars { position: relative; }
    .burger .bars::before, .burger .bars::after { content: ''; position: absolute; left: 0; }
    .burger .bars::before { top: -6px; }
    .burger .bars::after { top: 6px; }
    .burger[aria-expanded="true"] .bars { background: transparent; }
    .burger[aria-expanded="true"] .bars::before { transform: translateY(6px) rotate(45deg); }
    .burger[aria-expanded="true"] .bars::after { transform: translateY(-6px) rotate(-45deg); }
    /* Closed: a 40px magnifier button. Open (focused or with text): a field. */
    .search { position: relative; margin: 0; }
    .lens { position: absolute; left: 11px; top: 50%; width: 18px; height: 18px; transform: translateY(-50%); fill: none; stroke: var(--green); stroke-width: 2.2; stroke-linecap: round; pointer-events: none; }
    .search input {
      width: 40px; height: 40px; padding: 0 12px 0 36px; font: 500 14px var(--sans); color: var(--ink); cursor: pointer;
      background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; transition: width .25s ease, border-color .2s, box-shadow .2s;
    }
    .search input::placeholder { color: transparent; }
    .search input::-webkit-search-cancel-button { display: none; }
    .search input:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .search input:focus, .search input:not(:placeholder-shown) { width: 280px; cursor: text; border-color: var(--green); outline: none; box-shadow: var(--hover-ring); }
    .search input:focus::placeholder { color: var(--muted); }
    /*
     * Phones: brand, magnifier and menu button on one row; the button opens the menu as a list
     * below it (closes on navigation and Escape). Compact: the same row, slimmer, with just "R".
     */
    @media (max-width: 640px) {
      /* Phones: brand, magnifier and a menu button on one row; the menu opens as a list below it. */
      .top { padding-inline: 16px; padding-block: 8px; gap: 8px; }
      .search { order: 1; margin-left: auto; }
      .search input { height: 38px; }
      .search input:focus, .search input:not(:placeholder-shown) { width: calc(100vw - 190px); }
      .burger { display: inline-flex; order: 2; }
      .top nav { display: none; order: 3; flex-basis: 100%; flex-direction: column; gap: 0; margin: 0; border-top: 1px solid var(--line); }
      .top nav.open { display: flex; }
      .top nav a { padding: 12px 10px; min-height: 44px; display: flex; align-items: center; border-bottom: 1px solid var(--line); border-left: 3px solid transparent; }
      .top nav a.on { border-bottom-color: var(--line); border-left-color: var(--green); }
      .compact .top { padding-block: 4px; }
      /* Compact + typing: the field takes the row. */
      .compact .top:has(.search input:focus) .search { flex: 1; }
      .compact .search input:focus { width: 100%; }
      .compact .search input:not(:focus):not(:placeholder-shown) { width: 40px; }
      main { padding-inline: 16px; }
      .foot { padding-inline: 16px; }
    }
    main { padding-block: 24px 72px; }
    .load-error { margin: 0 0 16px; padding: 10px 14px; border: 1px solid var(--red); border-left-width: 4px; border-radius: 8px; background: var(--surface); font-size: 14px; }
    footer { background: var(--band); border-top: 1px solid var(--line); }
    .foot { padding-block: 32px 44px; font-size: 13px; color: var(--muted); }
    .cols { display: grid; grid-template-columns: 1.4fr 1fr 1.4fr; gap: 24px 32px; }
    @media (max-width: 700px) { .cols { grid-template-columns: 1fr; } }
    footer .brand { font-size: 17px; }
    footer p { margin: 8px 0 0; max-width: 40ch; }
    footer h2 { margin: 0 0 8px; font-size: 14px; font-weight: 600; letter-spacing: 0; color: var(--ink); }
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

  private readonly router = inject(Router);
  private readonly nav = viewChild.required<ElementRef<HTMLElement>>('nav');
  private readonly searchForm = viewChild.required<ElementRef<HTMLElement>>('searchForm');

  private readonly masthead = viewChild.required<ElementRef<HTMLElement>>('masthead');

  /** Where the flag turns from green to red (px from the left); null = the flag's own 2/5. */
  readonly split = signal<number | null>(null);
  /** Scrolled past the top: the header shrinks to one slim row. */
  readonly compact = signal(false);
  /** Phones: the menu has more items to the right (shows a fade). */
  readonly navMore = signal(false);
  /** Phones: the menu list under the header is open (burger button). Closes on navigation and Escape. */
  readonly menuOpen = signal(false);

  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.menuOpen.set(false);
  }

  constructor() {
    // After each navigation the underlined item has changed: bring it into view in the menu, move the split under it.
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => setTimeout(() => {
      this.menuOpen.set(false);
      this.revealActive();
      this.placeFlag();
    }));

    // The header's height, as --header-h, so sticky bars and anchored sections land below it.
    afterNextRender(() => {
      const el = this.masthead().nativeElement;
      const set = (): void => document.documentElement.style.setProperty('--header-h', el.offsetHeight + 'px');
      const ro = new ResizeObserver(() => { set(); this.placeFlag(); });
      ro.observe(el);
      set();
      this.onNavScroll();
    });
  }

  @HostListener('window:resize')
  onResize(): void {
    this.placeFlag();
    this.onNavScroll();
  }

  /** Shrinks after 60px of scroll, grows back above 10px (the gap stops it flickering at the threshold). */
  @HostListener('window:scroll')
  onScroll(): void {
    const y = scrollY;
    if (!this.compact() && y > 60) this.compact.set(true);
    else if (this.compact() && y < 10) this.compact.set(false);
  }

  onNavScroll(): void {
    const n = this.nav().nativeElement;
    this.navMore.set(n.scrollLeft + n.clientWidth < n.scrollWidth - 4);
    this.placeFlag();
  }

  /** Phones: scroll the menu so the current page's item is visible. */
  private revealActive(): void {
    const n = this.nav().nativeElement;
    const a = n.querySelector<HTMLElement>('a.on');
    if (!a || n.scrollWidth <= n.clientWidth) return;
    if (a.offsetLeft < n.scrollLeft || a.offsetLeft + a.offsetWidth > n.scrollLeft + n.clientWidth) {
      n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2;
    }
    this.onNavScroll();
  }

  /** Puts the split under the middle of `el`, else of the current page's menu item (or the search on /procurar). */
  placeFlag(el?: Element | null): void {
    const target = el
      ?? this.nav().nativeElement.querySelector('a.on')
      ?? (this.section() === 'procurar' ? this.searchForm().nativeElement : null);
    if (!target) { this.split.set(null); return; }
    const r = target.getBoundingClientRect();
    if (!r.width) { this.split.set(null); return; } // phones, menu closed: the flag keeps its own 2/5
    this.split.set(Math.max(0, Math.min(innerWidth, r.left + r.width / 2)));
  }

  private searchTimer: ReturnType<typeof setTimeout> | undefined;

  /** The search text in the address while on /procurar, so the header field shows it. */
  readonly headerQuery = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => {
        const url = this.router.parseUrl(e.urlAfterRedirects);
        return url.root.children['primary']?.segments[0]?.path === 'procurar' ? url.queryParams['q'] ?? '' : '';
      })
    ),
    { initialValue: '' }
  );

  /** Typing waits a moment before searching; Enter searches at once. An empty field leaves the page alone. */
  search(value: string, delay = 250): void {
    clearTimeout(this.searchTimer);
    const q = value.trim();
    const here = this.section() === 'procurar';
    if (!q && !here) return;
    this.searchTimer = setTimeout(() =>
      this.router.navigate(['/procurar'], { queryParams: { q: q || null }, replaceUrl: here }), delay);
  }

  /** When the published data was built from the official files (one run builds every file). */
  readonly generatedAt = toSignal(inject(PartiesService).file$.pipe(map(f => f.generatedAt)), { initialValue: null });
}
