import { DatePipe } from '@angular/common';
import { Component, ElementRef, HostListener, NgZone, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { FlagsNoticeComponent } from './core/flags-notice.component';
import { InfoComponent } from './core/info.component';
import { LoadErrorService } from './core/load-error.service';
import { PartiesService } from './core/parties.service';
import { BackService } from './core/back.service';
import { PageCheckedService } from './core/provenance/page-checked.service';
import { PageMissing, canonicalUrls } from './core/page-title';
import { ReceiptPanelComponent } from './core/provenance/receipt-panel.component';
import { VotaTuLobbyService } from './features/vota-tu/vota-tu-lobby.service';
import { SectionNavComponent } from './core/section-nav.component';
import { IconComponent } from './core/icon.component';
import { AutoRevealService } from './core/auto-reveal.service';
import { TapPeekService } from './core/tap-peek.service';
import { PageScroll } from './core/list-page';
import { SECTIONS, SectionKey, segmentsOf } from './core/sections';

const AR_PAGES = 'https://www.parlamento.pt/Cidadania/Paginas/';

/** Menu entry and the first URL segments that belong to it (a party page is under Partidos, a deputy under Deputados). */
const MENU = [
  { label: 'Início', link: '/', segments: [''], tint: 'var(--green)' },
  // The two data sections open on their landing page (cards over their screens); every screen and detail page lights them up (core/sections.ts).
  ...Object.values(SECTIONS).map(s => ({ label: s.label, link: s.hub, segments: allSegments(s.key), tint: s.tint })),
  // Temas: not a fourth data section but the other three seen through one filter (docs/design.md §6.1); the site's green. A theme
  // page and its screens (/tema/:key/<screen>) light it, not the section the screen comes from. Phones reach it through Procurar.
  { label: 'Temas', link: '/temas', segments: ['temas', 'tema'], tint: 'var(--green)' },
  { label: 'Sobre', link: '/sobre', segments: ['sobre'], tint: 'var(--green)' }
];

/** Phones: the app's tab bar at the bottom of the screen (the sections, home, Vota tu and search; Sobre and the rest sit in the
 *  footer). On a phone there is no header at the top: the brand is Início, and Vota tu is a tab here. */
/* Symbols from core/icon.component.ts; the chosen tab sits in a filled square of its section's colour (sections.ts), green for the rest. */
const TABS = [
  { label: 'Início', link: '/', segments: [''], icon: 'inicio', tint: 'var(--green)' },
  { label: 'Parlamento', link: SECTIONS.parlamento.hub, segments: allSegments('parlamento'), icon: 'parlamento', tint: SECTIONS.parlamento.tint },
  // Para empresas is about Finanças' data (contracts, tenders): it lights Finanças, not nothing.
  { label: 'Finanças', link: SECTIONS.financas.hub, segments: [...allSegments('financas'), 'empresas'], icon: 'financas', tint: SECTIONS.financas.tint },
  { label: 'Influência', link: SECTIONS.influencia.hub, segments: allSegments('influencia'), icon: 'influencia', tint: SECTIONS.influencia.tint },
  { label: 'Vota tu!', link: '/vota-tu', segments: ['vota-tu'], icon: 'vota-tu', tint: 'var(--green)' },
  // Temas lives in Procurar on a phone (the tab opens with the six themes, docs/design.md §6.2): a theme and its screens light it.
  { label: 'Procurar', link: '/procurar', segments: ['procurar', 'temas', 'tema'], icon: 'procurar', tint: 'var(--green)' }
];

/** Every first address segment that belongs to a section. */
function allSegments(key: SectionKey): string[] {
  const s = SECTIONS[key];
  return [s.key, ...(s.extra ? [s.extra.key] : []), ...s.screens.flatMap(segmentsOf)];
}

/** The official files the site is built from, as their publishers name them. */
const SOURCES = [
  { label: 'Informação Base', url: AR_PAGES + 'DAInformacaoBase.aspx' },
  { label: 'Composição de Órgãos', url: AR_PAGES + 'DAComposicaoOrgaos.aspx' },
  { label: 'Iniciativas', url: AR_PAGES + 'DAIniciativas.aspx' },
  { label: 'Registo Biográfico', url: AR_PAGES + 'DARegistoBiografico.aspx' },
  { label: 'Atividade dos Deputados', url: AR_PAGES + 'DAAtividadeDeputado.aspx' },
  { label: 'Perguntas e Requerimentos', url: AR_PAGES + 'DAPerguntasRequerimentos.aspx' },
  { label: 'Atividades (audições e audiências)', url: AR_PAGES + 'DAatividades.aspx' },
  { label: 'Glossário', url: 'https://www.parlamento.pt/Paginas/Glossario.aspx' }
];

@Component({
  selector: 'vp-root',
  standalone: true,
  imports: [DatePipe, RouterOutlet, RouterLink, ReceiptPanelComponent, FlagsNoticeComponent, InfoComponent, SectionNavComponent, IconComponent],
  template: `
    <!-- Sticky: flag line, brand, menu and search stay on top; after a short scroll it shrinks to one slim row ("R" + mini flag). -->
    <a class="skip" href="#conteudo" (click)="$event.preventDefault(); main.focus()">Saltar para o conteúdo</a>
    <div class="slot"><div #masthead class="masthead" [class.compact]="compact()">
    <!-- The flag line: its green/red border slides to sit under the current menu item (and previews the one under the pointer). -->
    <div class="flag" aria-hidden="true"><span class="g" [style.width.px]="split()"></span><span class="r"></span></div>
    <header><div class="top">
      <a class="brand" routerLink="/" aria-label="Relator.pt, página inicial"><span class="initial">R</span><span class="rest">elator<span class="tld">.pt</span></span><span class="mark" aria-hidden="true"></span></a>
      <nav #nav id="site-menu" aria-label="Menu" [class.more]="navMore()" [class.open]="menuOpen()" (scroll)="onNavScroll()" (mouseleave)="placeFlag()">
        @for (m of menu; track m.link) {
          <a [routerLink]="m.link" [style.--sec]="m.tint" (mouseenter)="placeFlag($any($event.target))" [class.on]="m.segments.includes(section())" [attr.aria-current]="m.segments.includes(section()) ? 'page' : null">{{ m.label }}</a>
        }
      </nav>
      <!-- "Vota tu" is something to do, not a section: a call-to-action button after the menu, before the search, not a menu item. -->
      <a #play class="play" routerLink="/vota-tu" (click)="votaTuLobby.open()" (mouseenter)="placeFlag(play)" (mouseleave)="placeFlag()" (focus)="placeFlag(play)" (blur)="placeFlag()"
         [class.on]="section() === 'vota-tu'" [attr.aria-current]="section() === 'vota-tu' ? 'page' : null">Vota tu!</a>
      <!-- The magnifier opens Procurar, where the search box is (no field that expands in the header). -->
      <a #searchLink id="site-search" class="search" routerLink="/procurar" aria-label="Procurar" title="Procurar"
         (mouseenter)="placeFlag(searchLink)" (mouseleave)="placeFlag()" (focus)="placeFlag(searchLink)" (blur)="placeFlag()"
         [class.on]="section() === 'procurar'" [attr.aria-current]="section() === 'procurar' ? 'page' : null">
        <svg class="lens" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
      </a>
      <button type="button" class="burger" aria-controls="site-menu" [attr.aria-expanded]="menuOpen()" (click)="menuOpen.set(!menuOpen())">
        <span class="sr-only">{{ menuOpen() ? 'Fechar menu' : 'Abrir menu' }}</span><span class="bars" aria-hidden="true"></span>
      </button>
    </div></header>
    </div></div>
    <main #main id="conteudo" tabindex="-1" [class.load-failed]="loadError.failed()" [class.has-back]="!!back.crumbs() && !missing()">
      @if (loadError.failed()) {
        <p class="load-error" role="alert">Não foi possível carregar os dados. Verifica a ligação e recarrega a página.</p>
      }
      <!-- One quiet line on every page: when its files were checked, and the note on the data when there is one. A page that names
           no files of its own (a landing page, Temas, Procurar, 404) shows when the last run read the official files. -->
      <div class="page-top">
        @if (verified(); as t) {
          <span class="checked-row">
            <a class="checked" routerLink="/sobre" fragment="fontes" [title]="checked.at() ? 'Última verificação dos ficheiros oficiais desta página (a mais antiga, se forem vários). Ver todas as fontes.' : 'Última recolha dos ficheiros oficiais. Ver todas as fontes.'"><span class="long">Verificado na fonte a {{ t | date:'dd-MM-y, HH:mm':'':'pt' }}</span><span class="short">Verificado a {{ t | date:'d MMM, HH:mm':'':'pt' }}</span></a>
            <!-- How to check anything yourself: on every page, for whoever doubts a number (the landing text stays short). -->
            <vp-info label="Como verificar">Todos os números vêm dos ficheiros públicos da Assembleia da República e do Tribunal Constitucional,
              lidos diretamente. Cada «Fonte» abre o ficheiro, o campo e a regra de onde o número veio.</vp-info>
          </span>
        }
        <vp-flags-notice />
      </div>
      <!-- The trail back: where it started, "…", one step back, this page ("Deputados › … › Ana › Rui"). It comes from the address (BackService). -->
      @if (missing() ? null : back.crumbs(); as c) {
        <nav class="page-back" aria-label="Caminho">
          <!-- PC: the whole trail. Phones: only the step back ("‹ Partidos"); the page's own title sits right below. -->
          <span class="trail">
            <a [href]="c.root.url" (click)="goBack($event, c.root.url)">{{ c.root.label }}</a><span class="sep" aria-hidden="true">›</span>
            @if (c.cut) { <span class="sep">…</span><span class="sep" aria-hidden="true">›</span> }
            @if (c.prev; as p) { <a [href]="p.url" (click)="goBack($event, p.url)">{{ p.label }}</a><span class="sep" aria-hidden="true">›</span> }
            <span aria-current="page">{{ back.current() }}</span>
          </span>
          @let step = c.prev ?? c.root;
          <a class="step-back" [href]="step.url" (click)="goBack($event, step.url)"><span aria-hidden="true">‹</span> {{ step.label }}</a>
        </nav>
      }
      <!-- The section's screens as cards (Parlamento, Finanças, Influência): here and not in the pages, so the chosen card slides from one to the next. -->
      <!-- Not over a "não encontrado" (vp-not-found): there is no screen to be in. -->
      <vp-section-nav [class.gone]="missing()" />
      <router-outlet />
    </main>
    <footer><div class="foot">
      <div class="cols">
        <div class="about">
          <a class="brand" routerLink="/">Relator<span>.pt</span></a>
          <p>Dados oficiais da Assembleia da República e do Tribunal Constitucional, com a fonte de cada número.</p>
          <p><strong>Não é uma recomendação de voto.</strong></p>
          <!-- The same date as the line at the top of the page: one source, so the two never disagree. -->
          @if (verified(); as t) {
            <p><a routerLink="/sobre" fragment="fontes">Dados recolhidos das fontes oficiais a <span class="nowrap">{{ t | date:'dd-MM-y, HH:mm':'':'pt' }}</span></a></p>
          }
        </div>
        <nav aria-label="Páginas">
          <h2>Páginas</h2>
          <ul>
            @for (m of menu; track m.link) { <li><a [routerLink]="m.link">{{ m.label }}</a></li> }
            <li><a routerLink="/vota-tu" (click)="votaTuLobby.open()">Vota tu</a></li>
            <li><a routerLink="/procurar">Procurar</a></li>
            <li><a routerLink="/empresas">Para empresas</a></li>
          </ul>
        </nav>
        <a class="phone-src" routerLink="/sobre" fragment="fontes">Fontes oficiais ›</a>
        <div class="src-cols">
          <h2>Fontes oficiais</h2>
          <p class="pub">Assembleia da República · <a [href]="arOpenData" target="_blank" rel="noopener">Dados Abertos ↗</a></p>
          <ul>
            @for (s of sources; track s.url) { <li><a [href]="s.url" target="_blank" rel="noopener">{{ s.label }} ↗</a></li> }
          </ul>
          <p class="pub">Tribunal Constitucional</p>
          <ul>
            <li><a href="https://www.tribunalconstitucional.pt/tc/partidos.html" target="_blank" rel="noopener">Partidos registados ↗</a></li>
          </ul>
          <p class="pub">Comissão Europeia</p>
          <ul>
            <li><a href="https://transparency-register.europa.eu/" target="_blank" rel="noopener">Registo de Transparência da UE ↗</a></li>
          </ul>
        </div>
      </div>
    </div></footer>
    <!-- Phones: the sections, Vota tu and search as an app's tab bar, always at hand (no header at the top on a phone). -->
    <nav class="tabbar" aria-label="Secções">
      @for (t of tabs; track t.link) {
        <a [routerLink]="t.link" (click)="t.link === '/vota-tu' && votaTuLobby.open()" [class.on]="t.segments.includes(section())" [attr.aria-current]="t.segments.includes(section()) ? 'page' : null">
          <span class="ti" [style.--sec]="t.tint"><vp-icon [name]="t.icon" /></span><span>{{ t.label }}</span>
        </a>
      }
    </nav>
    <vp-receipt-panel />
  `,
  styles: `
    /* The footer sits at the bottom of the screen on a short page (404, Seguidos, Procurar), never over a white band under it. */
    :host { display: flex; flex-direction: column; min-height: 100vh; min-height: 100dvh; }
    main { flex: 1 0 auto; width: 100%; }
    /* Over a "não encontrado": no screen to be in. */
    vp-section-nav.gone { display: none; }
    /* The flag in its real proportions: 2/5 green, 3/5 red. */
    /* The header is fixed, not sticky, and .slot holds its expanded height in the page: the shrink animation then
       re-lays out the header alone, not the whole page under it on every frame. --slot-h / --header-h are set from the
       class (measure()): the slot keeps the expanded height, --header-h is the slim one the sticky bars below sit under. */
    .slot { height: var(--slot-h, 72px); }
    /* Its own compositing layer (will-change): without it, Chrome could leave the band the slim header and its shadow covered
       unrepainted when the header grew back at the top of a page, showing stale slices of the content scrolled past. */
    .masthead { position: fixed; top: 0; left: 0; right: 0; z-index: 20; background: var(--bg); will-change: transform; }
    /* The shadow lives on a pseudo-element faded by opacity: animating box-shadow itself repaints the header every frame. */
    .masthead::after { content: ""; position: absolute; left: 0; right: 0; top: 100%; height: 12px; pointer-events: none; opacity: 0; transition: opacity .2s ease; will-change: opacity;
      background: linear-gradient(rgba(15, 61, 42, .08), transparent); }
    .masthead.compact::after { opacity: 1; }
    .flag { display: flex; height: 5px; }
    .flag .g { flex: none; width: 40%; background: var(--green); transition: width .6s cubic-bezier(.22, .8, .24, 1); }
    .flag .r { flex: 1; background: var(--red); }
    .top, main, .foot { max-width: 1120px; margin: 0 auto; padding-inline: 20px; }
    /* Keyboard: the first Tab shows a link straight to the page content. */
    .skip { position: absolute; left: 12px; top: -60px; z-index: 50; padding: 10px 14px; background: var(--surface); color: var(--green); font-weight: 600; border: 1px solid var(--green); border-radius: 6px; }
    .skip:focus { top: 12px; }
    main:focus { outline: none; }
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
    /* The current section underlined in its own colour (sections.ts, docs/design.md §5); Início and Sobre stay green. */
    .top nav a.on { color: var(--sec, var(--green)); border-bottom-color: var(--sec, var(--green)); font-weight: 600; }
    .top nav { margin-left: auto; }
    /* Just above the menu button's width: tighter items so the entries stay on one row. */
    @media (max-width: 960px) { .top nav a { padding-inline: 7px; letter-spacing: .03em; } }
    /* "Vota tu": the one filled button in the header (the game's green), menu lettering, before the search. */
    .play {
      display: inline-flex; align-items: center; height: 40px; padding: 0 16px; border-radius: 6px; white-space: nowrap;
      background: var(--game); color: var(--game-ink); font: 600 13px var(--sans); text-transform: uppercase; letter-spacing: .06em; text-decoration: none; transition: background .15s, height .25s;
    }
    /* An invisible strip over the gap before the button: moving from the last menu item to the button never
       leaves a hover target, so the flag line slides straight across, as between two menu items. */
    .play { position: relative; }
    .play::before { content: ""; position: absolute; top: 0; bottom: 0; right: 100%; width: 18px; }
    .play:hover, .play.on { background: var(--game-2); }
    .play:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
    .compact .play { height: 34px; }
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
    /* The magnifier: a 40px button like the menu button (white, border, green; green ring on hover / on Procurar). */
    .search {
      display: inline-grid; place-items: center; width: 40px; height: 40px; position: relative;
      background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; transition: border-color .15s, box-shadow .15s;
    }
    .search:hover, .search.on, .search:focus-visible { border-color: var(--green); box-shadow: var(--hover-ring); outline: none; }
    .lens { width: 18px; height: 18px; fill: none; stroke: var(--green); stroke-width: 2.2; stroke-linecap: round; }
    /* A strip over the gap before it, as for the Vota tu button: the flag line slides straight across. */
    @media (min-width: 921px) { .search::before { content: ""; position: absolute; top: 0; bottom: 0; right: 100%; width: 18px; } }
    /*
     * Up to 920px (the full menu needs ~860px on one row): brand, Vota tu, magnifier and menu button on one row;
     * the button opens the menu as a list below it (closes on navigation and Escape). Compact: the same row, slimmer, with just "R".
     */
    @media (max-width: 920px) {
      .top { gap: 8px; }
      .search { order: 2; height: 38px; }
      .play { order: 1; margin-left: auto; height: 38px; padding: 0 10px; letter-spacing: .04em; }
      .burger { display: inline-flex; order: 3; }
      .top nav { display: none; order: 4; flex-basis: 100%; flex-direction: column; gap: 0; margin: 0; border-top: 1px solid var(--line); }
      .top nav.open { display: flex; }
      .top nav a { padding: 12px 10px; min-height: 44px; display: flex; align-items: center; border-bottom: 1px solid var(--line); border-left: 3px solid transparent; }
      .top nav a.on { border-bottom-color: var(--line); border-left-color: var(--sec, var(--green)); }
    }
    /* Phones: a slimmer row and 16px side gutters. */
    @media (max-width: 640px) {
      .top { padding-inline: 16px; padding-block: 8px; }
      .compact .top { padding-block: 4px; }
      main { padding-inline: 16px; }
      .foot { padding-inline: 16px; }
    }
    /* Smallest phones (≤360px): brand, Vota tu, magnifier and menu button still on one row. */
    @media (max-width: 360px) {
      .top { gap: 6px; padding-inline: 12px; }
      .brand { font-size: 19px; }
      .brand .mark { width: 14px; margin-left: 5px; }
      .play { padding: 0 8px; font-size: 12px; letter-spacing: .02em; }
      .search { width: 36px; }
      .burger { width: 36px; }
    }
    main { padding-block: 24px 72px; }
    .page-top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 16px; margin-bottom: 10px; font-size: 12px; }
    .checked-row { display: inline-flex; align-items: center; gap: 4px; }
    .checked { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); text-decoration: none; }
    .checked::before { content: ''; width: 7px; height: 7px; border-radius: 50%; background: var(--green); }
    .checked:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
    .page-back { margin-bottom: 14px; font-size: 15px; }
    .page-back .trail { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
    .page-back a { position: relative; color: var(--green); font-weight: 600; text-decoration: none; }
    .page-back a:hover { text-decoration: underline; text-underline-offset: 3px; }
    /* A 32px tall target around each link without moving anything (WCAG 2.2: at least 24px). */
    .page-back a::before { content: ''; position: absolute; inset: -8px -4px; }
    .page-back .sep { color: var(--muted); }
    .page-back [aria-current] { color: var(--muted); }
    .page-back .step-back { display: none; }
    @media (max-width: 560px) {
      .page-top { margin-bottom: 6px; }
      .page-back { margin-bottom: 4px; }
      .page-back .trail { display: none; }
      /* One back link on phones, 44px tall to tap. */
      .page-back .step-back { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; margin-left: -2px; padding-right: 12px; }
      .page-back .step-back::before { display: none; }
      .page-back .step-back span { font-size: 20px; line-height: 1; }
    }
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
    .checked .short, .phone-src, .tabbar { display: none; }
    /*
     * Phones: an app's frame. The sections live in a tab bar at the bottom (so the header drops the magnifier and the menu button:
     * brand and Vota tu only); the "verified" note is one short line; the footer keeps its pages and points to the sources page.
     * Touch tablets up to 1024px (768 portrait) get the same frame: a header menu of 13px links is a mouse's, not a finger's.
     */
    @media (max-width: 560px), (pointer: coarse) and (max-width: 1024px) {
      .search, .burger, .top nav { display: none !important; }
      /* No header at the top: brand and Vota tu live in the tab bar, so the page and its sticky bars start at the top edge. */
      .slot { display: none; }
      main { padding-top: env(safe-area-inset-top); }
      .tabbar { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); position: fixed; left: 0; right: 0; bottom: 0; z-index: 30;
        padding-bottom: env(safe-area-inset-bottom); background: rgba(255, 255, 255, .94); -webkit-backdrop-filter: saturate(1.4) blur(12px); backdrop-filter: saturate(1.4) blur(12px);
        border-top: 1px solid var(--line); }
      .tabbar a { display: grid; justify-items: center; align-content: center; gap: 3px; min-height: 56px; padding: 6px 0 5px; color: var(--muted);
        font: 600 10.5px/1.1 var(--sans); letter-spacing: .01em; text-decoration: none; -webkit-tap-highlight-color: transparent; }
      /* A thin outline is hard to see in the bar's grey: the chosen tab gets a filled square in its section's colour, the symbol in white. */
      .tabbar .ti { display: grid; place-items: center; width: 40px; height: 28px; border-radius: 9px; font-size: 22px; transition: background-color .15s, color .15s; }
      .tabbar a.on { color: var(--ink); }
      .tabbar a.on .ti { background: var(--sec); color: #fff; --icon-stroke: 1.9; }
      .tabbar a:active { background: var(--band); }
      footer { padding-bottom: var(--tabbar-h); }
    }
    /* The smallest phones: six names in 320px, a little tighter so "Parlamento" and "Finanças" never touch. */
    @media (max-width: 360px) { .tabbar a { padding-inline: 1px; font-size: 10px; letter-spacing: -.015em; } }
    @media (max-width: 560px) {
      .checked .long { display: none; }
      .checked .short { display: inline; }
      .foot { padding-block: 24px 28px; }
      .cols { gap: 18px; }
      footer nav ul { display: flex; flex-wrap: wrap; gap: 4px 16px; }
      footer nav li a { display: inline-block; padding: 6px 0; }
      .src-cols { display: none; }
      .phone-src { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; color: var(--green); }
    }
    footer a:hover { color: var(--green); }
  `
})
export class AppComponent {
  readonly loadError = inject(LoadErrorService);
  readonly menu = MENU;
  readonly tabs = TABS;
  readonly back = inject(BackService);
  readonly votaTuLobby = inject(VotaTuLobbyService);
  readonly checked = inject(PageCheckedService);
  readonly missing = inject(PageMissing).on;
  private readonly canonical = canonicalUrls();

  /** Same-site link: let the router handle it (plain clicks only; Ctrl/middle click opens a tab as usual). */
  goBack(event: MouseEvent, url: string): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    this.router.navigateByUrl(url);
  }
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
  private readonly zone = inject(NgZone);
  private readonly nav = viewChild.required<ElementRef<HTMLElement>>('nav');
  private readonly searchLink = viewChild.required<ElementRef<HTMLElement>>('searchLink');
  private readonly playLink = viewChild.required<ElementRef<HTMLElement>>('play');

  private readonly masthead = viewChild.required<ElementRef<HTMLElement>>('masthead');
  private readonly mainEl = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly autoReveal = inject(AutoRevealService);
  private readonly tapPeek = inject(TapPeekService);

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

  /** Phones: a tap anywhere outside the open menu (and its button) closes it. */
  @HostListener('document:click', ['$event'])
  closeMenuOutside(e: Event): void {
    const el = e.target as Element | null;
    if (this.menuOpen() && !el?.closest?.('#site-menu, .burger')) this.menuOpen.set(false);
  }

  constructor() {
    // A new page starts at the top, Back lands where the reader was, #lista on its element; other filters (?…) or a tab (#…) of the
    // same page keep their place (PageScroll).
    inject(PageScroll).start();

    // After each navigation the underlined item has changed: bring it into view in the menu, move the split under it.
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => setTimeout(() => {
      this.menuOpen.set(false);
      this.revealActive();
      this.placeFlag();
    }));

    // The header's height, as --header-h, so sticky bars and anchored sections land below it.
    afterNextRender(() => {
      // Every bar on every page rises the first time it is seen (design rule 21).
      this.autoReveal.start(this.mainEl().nativeElement);
      // Touch: a tap on a bar shows its name and value first; a tap on that card does what the click does.
      this.tapPeek.start();
      const ro = new ResizeObserver(() => { if (this.animating) return; this.measure(); this.placeFlag(); });
      ro.observe(this.masthead().nativeElement);
      this.measure();
      this.onNavScroll();
      this.listenForScroll();
    });
  }

  @HostListener('window:resize')
  onResize(): void {
    this.compactH = 0; // a breakpoint may have changed it; re-read the next time the header is slim
    this.placeFlag();
    this.onNavScroll();
  }

  /** Shrinks after 60px of scroll, grows back above 10px (the gap stops it flickering at the threshold).
   *  Listens outside the zone (passive): a scroll event no longer starts a change-detection pass unless the state flips. */
  private listenForScroll(): void {
    this.zone.runOutsideAngular(() => addEventListener('scroll', () => this.onScroll(), { passive: true }));
  }

  onScroll(): void {
    const y = scrollY;
    const next = !this.compact() && y > 60 ? true : this.compact() && y < 10 ? false : null;
    if (next === null) return;
    // Heights are read only once the transition has settled: mid-way they are in between, and would be written as the header's size.
    this.animating = true;
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => { this.animating = false; this.measure(); this.placeFlag(); }, 350);
    this.compact.set(next);
  }

  private animating = false;
  private settleTimer: ReturnType<typeof setTimeout> | undefined;
  private expandedH = 0;
  private compactH = 0;

  /** The slot keeps the expanded height (the header is out of the page's flow); --header-h is the slim one once it has been seen. A phone's open menu overlays the page instead of pushing it. */
  private measure(): void {
    const el = this.masthead().nativeElement;
    const h = el.offsetHeight;
    const root = document.documentElement.style;
    // A phone has no header at the top (hidden): sticky bars and the tap card start at the top edge, below a notch if any.
    if (!h) { root.setProperty('--header-h', 'env(safe-area-inset-top, 0px)'); return; }
    // Which state the header is physically in, read from the DOM: the signal can already say "expanded" while the class
    // has not been applied yet, and the slim height would then be stored as the expanded one (the slot too short, the
    // page's first lines hidden under the header).
    if (el.classList.contains('compact')) this.compactH = h;
    else if (!this.menuOpen()) this.expandedH = h;
    if (this.expandedH) root.setProperty('--slot-h', this.expandedH + 'px');
    root.setProperty('--header-h', (this.compactH || this.expandedH) + 'px');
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

  /** Puts the split under the middle of `el`, else of the current page's menu item (the search on /procurar, the Vota tu button on /vota-tu). */
  placeFlag(el?: Element | null): void {
    const target = el
      ?? this.nav().nativeElement.querySelector('a.on')
      ?? (this.section() === 'procurar' ? this.searchLink().nativeElement : null)
      ?? (this.section() === 'vota-tu' ? this.playLink().nativeElement : null);
    if (!target) { this.split.set(null); return; }
    const r = target.getBoundingClientRect();
    if (!r.width) { this.split.set(null); return; } // phones, menu closed: the flag keeps its own 2/5
    this.split.set(Math.max(0, Math.min(innerWidth, r.left + r.width / 2)));
  }

  /** When the published data was built from the official files (one run builds every file). */
  readonly generatedAt = toSignal(inject(PartiesService).file$.pipe(map(f => f.generatedAt)), { initialValue: null });
  /** The date on the page-top line and in the footer: the page's own check (vp-checked), else when the last run read the files. */
  readonly verified = computed(() => this.checked.at() ?? this.generatedAt());
}
