import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, HostListener, NgZone, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { FlagsNoticeComponent } from './core/flags/flags-notice.component';
import { FlagsService } from './core/flags/flags.service';
import { InfoComponent } from './core/ui/info.component';
import { LoadErrorService } from './core/data/load-error.service';
import { PartiesService } from './core/data/parties.service';
import { BackService } from './core/ui/back.service';
import { PageCheckedService } from './core/provenance/page-checked.service';
import { PageMissing, canonicalUrls } from './core/site/page-title';
import { ReceiptPanelComponent } from './core/provenance/receipt-panel.component';
import { VotaTuLobbyService } from './features/vota-tu/vota-tu-lobby.service';
import { ALL_GAMES, DEFENDEM, PERCURSO } from './features/vota-tu/catalogo';
import { SectionNavComponent } from './core/ui/section-nav.component';
import { IconComponent } from './core/ui/icon.component';
import { AutoRevealService } from './core/ui/auto-reveal.service';
import { TapPeekService } from './core/ui/tap-peek.service';
import { PageScroll } from './core/site/list-page';
import { SECTIONS, SectionKey, sectionOf, segmentsOf } from './core/site/sections';
import { THEMES } from './core/site/themes';

const AR_PAGES = 'https://www.parlamento.pt/Cidadania/Paginas/';

/** Every first address segment that belongs to a section. */
function allSegments(key: SectionKey): string[] {
  const s = SECTIONS[key];
  return [s.key, ...(s.extra ? [s.extra.key] : []), ...s.screens.flatMap(segmentsOf)];
}

/**
 * Acompanhar, the branch that holds everything to follow (docs/design.md §6.1): its own landing page, every page of the three
 * sections, Para empresas (Finanças' data) and Temas (the sections seen through one filter). Seguidos has its own menu entry, so
 * Finanças' extra page lights that one, not this one.
 */
const FOLLOW = ['seguir'];
const ACOMPANHAR = ['acompanhar', ...(Object.keys(SECTIONS) as SectionKey[]).flatMap(allSegments), 'empresas', 'temas', 'tema']
  .filter(s => !FOLLOW.includes(s));

/** The menu sheet's Acompanhar columns: one per section, its landing page then its screens; Temas last, then its six themes. */
const PANEL = [
  ...Object.values(SECTIONS).map(s => ({ label: s.label, link: s.hub, icon: s.key as string, tint: s.tint,
    items: s.screens.map(x => ({ label: x.label, link: x.link, icon: x.key, segments: segmentsOf(x), tint: s.tint })) })),
  { label: 'Temas', link: '/temas', icon: 'temas', tint: 'var(--green)',
    // Each theme in its own colour (its square, its hover, its chosen fill), as the Temas page shows it.
    items: THEMES.map(t => ({ label: t.label, link: '/tema/' + t.key, icon: '', segments: [] as string[], tint: t.color })) }
];

/**
 * Vota tu's lines in the menu sheet (its first band, 23-12-2026), in this order: where to start (the 3-minute game, the journey), the
 * other games, and what helps to prepare (the explainer, O que defendem, Posso votar?, the reader's own answers). Names and minutes come
 * from catalogo.ts. A game is a `?jogo=` link; on the Vota tu page itself the click also asks the open page to switch
 * (VotaTuLobbyService.openGame).
 */
interface VtItem { label: string; note: string; link: string; jogo: string | null; plain?: boolean }
/** A line's minutes, kept on one line with the number ("4 min", never "4 / min"). */
const mins = (n: number) => `${n} min`;
/** A game's line without its closing full stop, then « · N min». */
const gameNote = (text: string, min: number) => `${text.replace(/\.$/, '')} · ${mins(min)}`;
const VT_PANEL: { label: string; items: VtItem[] }[] = [
  { label: 'Começa aqui', items: [
    ...ALL_GAMES.filter(g => g.id === 'mini').map(g => ({ label: g.name, note: gameNote(g.text, g.min), link: '/vota-tu', jogo: g.id })),
    { label: PERCURSO.name, note: `Do que queres mudar até ao boletim · ${mins(PERCURSO.min)}`, link: '/vota-tu', jogo: PERCURSO.id }
  ] },
  // Each game by what you do in it (testers, 04-12-2026: «Às cegas», «A dois» say nothing alone), its minutes after.
  { label: 'Jogos', items: ALL_GAMES.filter(g => g.id !== 'mini').map(g => ({ label: g.name, note: gameNote(g.text, g.min), link: '/vota-tu', jogo: g.id })) },
  { label: 'Ler e preparar', items: [
    // The explainer is part of Vota tu (owner, 04-12-2026); a static page outside Angular, so a plain link.
    { label: 'Como funciona o Parlamento', note: 'Quatro animações curtas', link: '/explicador/', jogo: null, plain: true },
    { label: DEFENDEM.name, note: 'Programas, propostas e votos, tema a tema', link: DEFENDEM.href, jogo: null },
    { label: 'Posso votar?', note: `6 perguntas da CNE · ${mins(1)}`, link: '/vota-tu', jogo: 'primeira' },
    { label: 'As tuas respostas', note: 'Todas as leis em que votaste', link: '/vota-tu/registo', jogo: null }
  ] }
];

/** Phones: the app's tab bar at the bottom of the screen (home, the Acompanhar branch, Vota tu, Seguidos and search; Sobre and the
 *  rest sit in the footer). On a phone there is no header at the top: the brand is Início, and Vota tu is the raised disc in the
 *  middle (docs/design.md §10). Symbols from core/ui/icon.component.ts; the chosen tab sits in a filled green square. */
const TABS = [
  { label: 'Início', link: '/', segments: [''], icon: 'inicio' },
  { label: 'Acompanhar', link: '/acompanhar', segments: ACOMPANHAR, icon: 'acompanhar' },
  { label: 'Vota tu!', link: '/vota-tu', segments: ['vota-tu'], icon: 'vota-tu', disc: true },
  { label: 'Seguidos', link: '/seguir', segments: FOLLOW, icon: 'seguir' },
  // Procurar still opens with the six themes above the search field; a theme page itself lights Acompanhar.
  { label: 'Procurar', link: '/procurar', segments: ['procurar'], icon: 'procurar' }
];

/** The footer's pages: every way in, Sobre included (it left the header on 31-10-2026). */
const FOOTER = [
  { label: 'Início', link: '/' }, { label: 'Acompanhar', link: '/acompanhar' },
  ...Object.values(SECTIONS).map(s => ({ label: s.label, link: s.hub })),
  { label: 'Temas', link: '/temas' }, { label: 'Seguidos', link: '/seguir' }, { label: 'Vota tu', link: '/vota-tu' },
  { label: 'Procurar', link: '/procurar' }, { label: 'Para empresas', link: '/empresas' }, { label: 'Sobre', link: '/sobre' }
];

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
  imports: [DatePipe, NgTemplateOutlet, RouterOutlet, RouterLink, ReceiptPanelComponent, FlagsNoticeComponent, InfoComponent, SectionNavComponent, IconComponent],
  template: `
    <!-- Sticky: flag line, brand, menu and search stay on top; after a short scroll it shrinks to one slim row ("R" + mini flag). -->
    <a class="skip" href="#conteudo" (click)="$event.preventDefault(); main.focus()">Saltar para o conteúdo</a>
    <div class="slot"><div #masthead class="masthead" [class.compact]="compact()">
    <!-- The flag line: its green/red border slides to sit under the current menu item (and previews the one under the pointer). -->
    <div class="flag" aria-hidden="true"><span class="g" [style.width.px]="split()"></span><span class="r"></span></div>
    <header><div class="top">
      <a class="brand" routerLink="/" aria-label="Relator.pt, página inicial"><span class="initial">R</span><span class="rest">elator<span class="tld">.pt</span></span><span class="mark" aria-hidden="true"></span></a>
      <!-- The header (23-12-2026, owner picked option D of docs/prototipos/cabecalho-2026-12-23.html: «Vota tu is what I want to push»):
           three things. Procurar as a box that says what it finds (a link to /procurar, where the real field is), the filled «Vota tu!»
           button, and «Menu», which opens one sheet with everything: Vota tu first, then Acompanhar's four columns (docs/design.md §6.3). -->
      <a #searchLink id="site-search" class="search" routerLink="/procurar" aria-label="Procura uma lei, um deputado, uma empresa" title="Procurar"
         (mouseenter)="placeFlag(searchLink)" (mouseleave)="placeFlag()" (focus)="placeFlag(searchLink)" (blur)="placeFlag()"
         [class.on]="section() === 'procurar'" [attr.aria-current]="section() === 'procurar' ? 'page' : null">
        <svg class="lens" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
        <span class="sf" aria-hidden="true">Procura uma lei, um deputado, uma empresa</span>
      </a>
      <a #play class="play" routerLink="/vota-tu" (click)="votaTuLobby.open()" (mouseenter)="placeFlag(play)" (mouseleave)="placeFlag()" (focus)="placeFlag(play)" (blur)="placeFlag()"
         [class.on]="inVotaTu()" [attr.aria-current]="section() === 'vota-tu' ? 'page' : null"><vp-icon name="vota-tu" />Vota tu!</a>
      <button #menuBtn type="button" class="burger" aria-controls="site-menu" [attr.aria-expanded]="menuOpen()"
              (click)="menuOpen.set(!menuOpen())" (mouseenter)="placeFlag(menuBtn)" (mouseleave)="placeFlag()">
        <span class="bars" aria-hidden="true"></span><span class="m-label">Menu</span>
      </button>
      <nav id="site-menu" class="menu-sheet" aria-label="Menu" [class.open]="menuOpen()" (focusout)="onMenuFocusOut($event)">
        <div class="panel-in">
          <div class="cols-5">
            <!-- Vota tu first, a band across the sheet in its soft green: each game by what you do in it and its minutes (catalogo.ts). -->
            <div class="pcol vtcol">
              <a class="ph" routerLink="/vota-tu" [class.here]="inVotaTu()" (click)="pickVt(null); votaTuLobby.open()"><vp-icon name="vota-tu" />Vota tu</a>
              <ul>
                @for (x of vtItems; track x.label) {
                  @if (x.plain) {
                    <li><a [href]="x.link"><b>{{ x.label }}</b><small>{{ x.note }}</small></a></li>
                  } @else {
                    <li><a [routerLink]="x.link" [queryParams]="x.jogo ? { jogo: x.jogo } : null" (click)="pickVt(x.jogo)"><b>{{ x.label }}</b><small>{{ x.note }}</small></a></li>
                  }
                }
              </ul>
            </div>
            @for (c of panel; track c.link) {
              <div class="pcol" [style.--sec]="c.tint">
                <a class="ph" [routerLink]="c.link" [class.here]="c.link === here()"><vp-icon [name]="c.icon" />{{ c.label }}</a>
                <ul>
                  @for (x of c.items; track x.link) {
                    <li><a [routerLink]="x.link" [style.--sec]="x.tint" [class.here]="x.segments.includes(section()) || isHere(x.link)" [attr.aria-current]="x.segments.includes(section()) ? 'page' : null">
                      @if (x.icon) { <vp-icon [name]="x.icon" /> } @else { <span class="dot" aria-hidden="true"></span> }{{ x.label }}</a></li>
                  }
                </ul>
              </div>
            }
          </div>
          <div class="pfoot">
            <a routerLink="/acompanhar">Tudo em Acompanhar <span aria-hidden="true">›</span></a>
            <a routerLink="/seguir" [class.here]="section() === 'seguir'"><vp-icon name="seguir" />Seguidos <span aria-hidden="true">›</span></a>
          </div>
        </div>
      </nav>
    </div></header>
    </div></div>
    <main #main id="conteudo" tabindex="-1" [style.--amount]="amount()" [style.--amount-strong]="amount() ? 'color-mix(in srgb, ' + amount() + ' 75%, var(--ink))' : null" [class.load-failed]="loadError.failed()" [class.has-back]="!!back.crumbs() && !missing()">
      @if (loadError.failed()) {
        <p class="load-error" role="alert">Não foi possível carregar os dados. Verifica a ligação e recarrega a página.</p>
      }
      <!-- Nothing above the page (user, 23 Dec 2026): when an official source stops publishing, a date up here reads as our fault.
           When the data were collected, and the note on the data when there is one, are said once, in the footer. -->
      <!-- The trail back: where it started, "…", one step back, this page ("Deputados › … › Ana › Rui"). It comes from the address (BackService).
           One template, two homes: inside the section's card band when there is one (the strip takes it as [trail]), loose above the page otherwise. -->
      <ng-template #trail>
        @if (back.crumbs(); as c) {
          <nav class="page-back" [class.in-strip]="!!strip()?.hosting()" aria-label="Caminho">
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
      </ng-template>
      @if (!missing() && back.crumbs() && !strip()?.hosting()) {
        <ng-container [ngTemplateOutlet]="trail" />
      }
      <!-- The section's screens as cards (Parlamento, Finanças, Influência): here and not in the pages, so the chosen card slides from one to the next. -->
      <!-- Not over a "não encontrado" (vp-not-found): there is no screen to be in. -->
      <vp-section-nav [class.gone]="missing()" [trail]="!missing() && back.crumbs() ? trail : null" />
      <router-outlet />
    </main>
    <footer><div class="foot">
      <div class="cols">
        <div class="about">
          <a class="brand" routerLink="/">Relator<span>.pt</span></a>
          <p><strong>Não é uma recomendação de voto.</strong></p>
          <!-- When the data were collected: the one place the site says it. The note on the data, when the last run left one, sits in its (i). -->
          @if (verified(); as t) {
            <p class="checked-row"><a routerLink="/sobre" fragment="fontes">Dados recolhidos das fontes oficiais a <span class="nowrap">{{ t | date:'dd-MM-y, HH:mm':'':'pt' }}</span></a>
              @if (flags.items().length) {
                <vp-info label="Sobre os dados">
                  <span class="v-line">Todos os números vêm dos ficheiros públicos da Assembleia da República e do Tribunal Constitucional,
                  lidos diretamente. Cada «Fonte» abre o ficheiro, o campo e a regra de onde o número veio.</span>
                  <vp-flags-notice />
                </vp-info>
              }
            </p>
          }
        </div>
        <nav aria-label="Páginas">
          <h2>Páginas</h2>
          <ul>
            @for (m of footer; track m.link) {
              <li><a [routerLink]="m.link" (click)="m.link === '/vota-tu' && votaTuLobby.open()">{{ m.label }}</a></li>
            }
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
    <!-- Phones: the two branches, Seguidos and search as an app's tab bar, always at hand (no header at the top on a phone).
         Vota tu! is the raised disc in the middle. -->
    <nav class="tabbar" aria-label="Secções">
      @for (t of tabs; track t.link) {
        <a [routerLink]="t.link" [class.disc]="t.disc" (click)="t.disc && votaTuLobby.open()" [class.on]="t.segments.includes(section())" [attr.aria-current]="t.segments.includes(section()) ? 'page' : null">
          <span class="ti"><vp-icon [name]="t.icon" /></span><span>{{ t.label }}</span>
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
    /* The header row (23-12-2026, option D of docs/prototipos/cabecalho-2026-12-23.html): brand · the search box · «Vota tu!» · «Menu». */
    .top { justify-content: flex-start; gap: 12px; }
    /* Procurar: a box that reads as a field and says what it finds. */
    .search { display: flex; align-items: center; gap: 10px; flex: 1 1 auto; max-width: 440px; height: 44px; margin-left: auto; padding: 0 14px;
      background: var(--surface); border: 1px solid var(--line-strong); border-radius: 10px; color: var(--muted); font-size: 15px; text-decoration: none;
      transition: border-color .15s, box-shadow .15s, height .25s; }
    .search:hover, .search.on, .search:focus-visible { border-color: var(--green); box-shadow: var(--hover-ring); outline: none; }
    .sf { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    .lens { flex: none; width: 18px; height: 18px; fill: none; stroke: var(--green); stroke-width: 2.2; stroke-linecap: round; }
    /* «Vota tu!»: the one filled button, what the header pushes (owner, 23-12-2026). */
    .play { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 20px; border-radius: 10px; white-space: nowrap;
      background: var(--game); color: var(--game-ink); font: 700 16px var(--sans); text-decoration: none; transition: background .15s, height .25s; }
    .play vp-icon { font-size: 19px; }
    .play:hover, .play.on { background: var(--game-2); }
    .play:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
    /* «Menu»: three bars drawn in CSS (an X when open) and its name. */
    .burger { display: inline-flex; align-items: center; gap: 10px; height: 44px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 10px;
      background: var(--surface); color: var(--ink); font: 700 15px var(--sans); cursor: pointer; transition: border-color .15s, box-shadow .15s, height .25s; }
    .burger:hover, .burger[aria-expanded="true"] { border-color: var(--green); box-shadow: var(--hover-ring); }
    .burger:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
    .burger .bars, .burger .bars::before, .burger .bars::after { display: block; width: 18px; height: 2px; background: var(--green); border-radius: 1px; transition: transform .2s ease, background .2s ease; }
    .burger .bars { position: relative; }
    .burger .bars::before, .burger .bars::after { content: ''; position: absolute; left: 0; }
    .burger .bars::before { top: -6px; }
    .burger .bars::after { top: 6px; }
    .burger[aria-expanded="true"] .bars { background: transparent; }
    .burger[aria-expanded="true"] .bars::before { transform: translateY(6px) rotate(45deg); }
    .burger[aria-expanded="true"] .bars::after { transform: translateY(-6px) rotate(-45deg); }
    .compact .search, .compact .play, .compact .burger { height: 36px; }
    /* The menu sheet: white, under the whole header row (the .drop shadow, drops in from 4px), closes on Escape, a click outside,
       focus leaving it and navigation. */
    .menu-sheet { display: none; position: absolute; left: 0; right: 0; top: 100%; z-index: 25; max-height: calc(100dvh - 100% - 8px); overflow-y: auto; overscroll-behavior: contain;
      background: var(--bg); border-top: 1px solid var(--line); box-shadow: 0 12px 32px rgba(28, 38, 33, .16); }
    .menu-sheet.open { display: block; animation: panel-in .14s ease-out both; }
    @keyframes panel-in { from { opacity: 0; transform: translateY(-4px); } }
    @media (prefers-reduced-motion: reduce) { .menu-sheet.open { animation: none; } }
    .panel-in { max-width: 1120px; margin: 0 auto; padding: 18px 20px 14px; }
    .cols-5 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 20px; align-items: start; }
    .pcol ul { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 1px; }
    .pcol a { display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 6px 10px; border-radius: 8px; color: var(--ink); font-size: 15px; text-decoration: none; transition: background-color .12s, color .12s; }
    .pcol a vp-icon { font-size: 18px; color: var(--sec, var(--green)); }
    .pcol a.ph { font-size: 16px; font-weight: 600; }
    .pcol a.ph vp-icon { font-size: 21px; }
    /* A theme has no symbol: a space of the symbol's width keeps its name in line with the screens beside it. */
    .pcol .dot { flex: none; width: 18px; display: grid; place-items: center; }
    .pcol .dot::before { content: ""; width: 11px; height: 11px; border-radius: 3px; background: var(--sec); }
    /* Hover and the chosen line in the line's own colour (its section's tint, or its theme's colour; user's decision, 31-10-2026).
       The text is that colour darkened a little, so the lighter theme colours still read as text. */
    .pcol a { --txt: color-mix(in srgb, var(--sec, var(--green)) 78%, #000); }
    .pcol a:hover { color: var(--txt); background: color-mix(in srgb, var(--sec, var(--green)) 6%, #fff); }
    .pcol a:focus-visible { color: var(--txt); outline: 2px solid var(--sec, var(--green)); outline-offset: -2px; }
    .pcol a.here { color: var(--txt); font-weight: 600; }
    .pcol a.here:not(.ph) { background: color-mix(in srgb, var(--sec, var(--green)) 13%, #fff); }
    /* Vota tu: first, a band across the sheet on its soft green, its games four to a row, two lines each (name, then what you do in it and its minutes). */
    .vtcol { grid-column: 1 / -1; padding: 6px; border-radius: 12px; background: var(--green-soft); }
    .vtcol ul { grid-template-columns: repeat(4, minmax(0, 1fr)); column-gap: 8px; }
    .vtcol a:not(.ph) { flex-direction: column; align-items: flex-start; gap: 0; padding-block: 6px; }
    .vtcol a b { font-weight: 600; }
    .vtcol a small { font-size: 13px; line-height: 1.35; color: var(--muted); }
    .vtcol a:hover { background: var(--bg); }
    .pfoot { display: flex; justify-content: space-between; gap: 16px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); }
    .pfoot a { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 6px 10px; border-radius: 8px; color: var(--green); font-size: 14px; font-weight: 600; text-decoration: none; }
    .pfoot a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .pfoot a:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; }
    .pfoot a.here { color: var(--ink); }
    .pfoot vp-icon { font-size: 18px; }
    /* Up to 920px: brand, the magnifier, «Vota tu!» and the three bars on one row; the sheet opens below as part of the header. */
    @media (max-width: 920px) {
      .top { gap: 8px; }
      .search { flex: none; justify-content: center; width: 40px; height: 40px; max-width: none; padding: 0; }
      .sf { display: none; }
      .play { height: 40px; padding: 0 12px; font-size: 15px; }
      .burger { justify-content: center; width: 40px; height: 40px; padding: 0; }
      .m-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
      .menu-sheet { position: static; flex-basis: 100%; max-height: calc(100dvh - 72px); box-shadow: none; }
      .menu-sheet.open { animation: none; }
      .panel-in { padding: 10px 0 12px; }
      .cols-5 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 16px; }
      .vtcol ul { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .pfoot { margin-top: 6px; }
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
    .checked-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
    /* The footer's (i), only when there is a note on the data: small, ink, no coloured alarm. */
    .checked-row vp-info { --i-box: 18px; --i-size: 13px; --i-color: var(--ink); margin-left: 0; }
    .v-line { display: block; }
    .page-back { margin-bottom: 14px; font-size: 15px; }
    .page-back .trail { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; }
    .page-back a { position: relative; color: var(--green); font-weight: 600; text-decoration: none; }
    .page-back a:hover { text-decoration: underline; text-underline-offset: 3px; }
    /* A 32px tall target around each link without moving anything (WCAG 2.2: at least 24px). */
    .page-back a::before { content: ''; position: absolute; inset: -8px -4px; }
    .page-back .sep { color: var(--muted); }
    .page-back [aria-current] { color: var(--muted); }
    .page-back .step-back { display: none; }
    /* Inside the section's band the trail takes the place of its "PARLAMENTO ›" line: same small caps size, no margin of its own. */
    .page-back.in-strip a { color: var(--sec, var(--green)); }
    .page-back.in-strip { margin: 0; font-size: 17px; line-height: 1.4; padding-block: 2px; }
    @media (max-width: 560px) {
      .page-back { margin-bottom: 4px; }
      .page-back .trail { display: none; }
      /* One back link on phones, 44px tall to tap. */
      .page-back .step-back { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; margin-left: -2px; padding-right: 12px; }
      .page-back .step-back::before { display: none; }
      .page-back .step-back span { font-size: 20px; line-height: 1; }
      /* In the band the 44px tap row is the band's top: no extra space above or below it. */
      .page-back.in-strip { margin: 0; padding-block: 0; font-size: 15px; }
      .page-back.in-strip .step-back { min-height: 40px; margin-left: -4px; }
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
    .phone-src, .tabbar { display: none; }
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
      .tabbar { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); position: fixed; left: 0; right: 0; bottom: 0; z-index: 30;
        padding-bottom: env(safe-area-inset-bottom); background: rgba(255, 255, 255, .94); -webkit-backdrop-filter: saturate(1.4) blur(12px); backdrop-filter: saturate(1.4) blur(12px);
        border-top: 1px solid var(--line); }
      .tabbar a { display: grid; justify-items: center; align-content: center; gap: 3px; min-height: 56px; padding: 6px 0 5px; color: var(--muted);
        font: 600 12px/1.1 var(--sans); letter-spacing: -.01em; text-decoration: none; -webkit-tap-highlight-color: transparent; }
      /* A thin outline is hard to see in the bar's grey: the chosen tab gets a filled square in its section's colour, the symbol in white. */
      .tabbar .ti { display: grid; place-items: center; width: 40px; height: 28px; border-radius: 9px; font-size: 22px; transition: background-color .15s, color .15s; }
      .tabbar a.on { color: var(--ink); }
      .tabbar a.on .ti { background: var(--green); color: #fff; --icon-stroke: 1.9; }
      .tabbar a:active { background: var(--band); }
      /* Vota tu!: the raised green disc in the middle (docs/design.md §10), half above the bar, a white ring around it so it reads
         over any page; its name stays under it in green. Chosen, the disc darkens. */
      .tabbar a.disc { color: var(--green); }
      .tabbar a.disc .ti { width: 52px; height: 52px; margin-top: -24px; border-radius: 50%; font-size: 26px; background: var(--game); color: var(--game-ink); --icon-stroke: 1.9;
        box-shadow: 0 0 0 4px var(--bg), 0 6px 16px rgba(4, 106, 56, .28); transition: background-color .15s, transform .15s var(--ease-move); }
      .tabbar a.disc.on { color: var(--green); }
      .tabbar a.disc.on .ti { background: var(--game-2); }
      .tabbar a.disc:active { background: none; }
      .tabbar a.disc:active .ti { transform: scale(.95); }
      .tabbar a.disc:focus-visible { outline: none; }
      .tabbar a.disc:focus-visible .ti { box-shadow: 0 0 0 4px var(--bg), 0 0 0 6px var(--green); }
      footer { padding-bottom: var(--tabbar-h); }
    }
    /* The smallest phones: five names in 320px, a little tighter so "Acompanhar" and its neighbours never touch. */
    @media (max-width: 360px) { .tabbar a { padding-inline: 1px; font-size: 12px; letter-spacing: -.03em; } }
    @media (max-width: 560px) {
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
  readonly panel = PANEL;
  readonly vtItems = VT_PANEL.flatMap(c => c.items);
  readonly tabs = TABS;
  readonly footer = FOOTER;
  readonly back = inject(BackService);
  readonly votaTuLobby = inject(VotaTuLobbyService);
  readonly checked = inject(PageCheckedService);
  readonly flags = inject(FlagsService);
  readonly missing = inject(PageMissing).on;
  /** The card strip, to know whether it is the one holding the trail (see the #trail template). */
  readonly strip = viewChild(SectionNavComponent);
  private readonly canonical = canonicalUrls();

  /** Same-site link: let the router handle it (plain clicks only; Ctrl/middle click opens a tab as usual). */
  goBack(event: MouseEvent, url: string): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    this.router.navigateByUrl(url);
  }
  readonly sources = SOURCES;
  readonly arOpenData = AR_PAGES + 'dadosabertos.aspx';

  /** The current page's path, without filters or tab ("/tema/social/votacoes"). */
  readonly here = toSignal(
    inject(Router).events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map(e => e.urlAfterRedirects.split(/[?#]/)[0])
    ),
    { initialValue: '/' }
  );
  /** First path segment of the current page ('' on the home page). */
  readonly section = computed(() => this.here().split('/')[1] ?? '');
  /** Any page of the Acompanhar branch: its menu entry and its tab light up. */
  /** Inside a section, an amount bar takes the section's colour (docs/design.md §4.5); elsewhere --green-2 from :root. */
  readonly amount = computed(() => { const k = sectionOf(this.section()); return k ? SECTIONS[k].amount : null; });
  readonly inAcompanhar = computed(() => ACOMPANHAR.includes(this.section()));
  /** A panel line marks the page the reader is on, or a page under it (a theme's screens under the theme). */
  isHere(link: string): boolean {
    const p = this.here();
    return p === link || p.startsWith(link + '/');
  }

  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly searchLink = viewChild.required<ElementRef<HTMLElement>>('searchLink');
  private readonly playLink = viewChild.required<ElementRef<HTMLElement>>('play');
  private readonly menuBtn = viewChild.required<ElementRef<HTMLElement>>('menuBtn');

  private readonly masthead = viewChild.required<ElementRef<HTMLElement>>('masthead');
  private readonly mainEl = viewChild.required<ElementRef<HTMLElement>>('main');
  private readonly autoReveal = inject(AutoRevealService);
  private readonly tapPeek = inject(TapPeekService);

  /** Where the flag turns from green to red (px from the left); null = the flag's own 2/5. */
  readonly split = signal<number | null>(null);
  /** Scrolled past the top: the header shrinks to one slim row. */
  readonly compact = signal(false);
  /** The menu sheet is open (docs/design.md §6.3). Closes on Escape, a click outside, focus leaving it, and navigation. */
  readonly menuOpen = signal(false);
  /** The Vota tu pages: its button and its column light up. */
  readonly inVotaTu = computed(() => this.section() === 'vota-tu' || this.section() === 'o-que-defendem');

  /** Escape closes the menu (focus back on its button when it was inside). */
  @HostListener('document:keydown.escape')
  closeMenu(): void {
    if (!this.menuOpen()) return;
    const btn = this.menuBtn().nativeElement;
    const inside = !!document.activeElement?.closest('#site-menu') || document.activeElement === btn;
    this.menuOpen.set(false);
    if (inside) btn.focus();
  }

  /** A click anywhere outside the open menu (and its button) closes it. */
  @HostListener('document:click', ['$event'])
  closeMenuOutside(e: Event): void {
    const el = e.target as Element | null;
    if (this.menuOpen() && !el?.closest?.('#site-menu, .burger')) this.menuOpen.set(false);
  }

  /** Keyboard: tabbing out of the menu (to anything but its own button) closes it. */
  onMenuFocusOut(e: FocusEvent): void {
    const to = e.relatedTarget as Element | null;
    if (to && !to.closest('#site-menu') && to !== this.menuBtn().nativeElement) this.menuOpen.set(false);
  }

  constructor() {
    // A new page starts at the top, Back lands where the reader was, #lista on its element; other filters (?…) or a tab (#…) of the
    // same page keep their place (PageScroll).
    inject(PageScroll).start();

    // The menu opening or closing moves the split under its button and back. Only once the view is rendered: placeFlag() reads it.
    const rendered = signal(false);
    afterNextRender(() => rendered.set(true));
    effect(() => { this.menuOpen(); if (rendered()) untracked(() => this.placeFlag()); }, { allowSignalWrites: true });

    // After each navigation the menu closes and the split moves under the new page's button.
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => setTimeout(() => {
      this.menuOpen.set(false);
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
      this.listenForScroll();
    });
  }

  @HostListener('window:resize')
  onResize(): void {
    this.compactH = 0; // a breakpoint may have changed it; re-read the next time the header is slim
    this.placeFlag();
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

  /** The slot keeps the expanded height (the header is out of the page's flow); --header-h is the slim one once it has been seen. An open folded menu overlays the page instead of pushing it. */
  private measure(): void {
    const el = this.masthead().nativeElement;
    const h = el.offsetHeight;
    const root = document.documentElement.style;
    // A phone has no header at the top (hidden): sticky bars and the tap card start at the top edge, below a notch if any.
    if (!h) { root.setProperty('--header-h', 'env(safe-area-inset-top, 0px)'); return; }
    // Which state the header is physically in, read from the DOM: the signal can already say "expanded" while the class
    // has not been applied yet, and the slim height would then be stored as the expanded one (the slot too short, the
    // page's first lines hidden under the header).
    if (el.classList.contains('compact')) { if (!this.menuOpen()) this.compactH = h; }
    else if (!this.menuOpen()) this.expandedH = h;
    if (this.expandedH) root.setProperty('--slot-h', this.expandedH + 'px');
    root.setProperty('--header-h', (this.compactH || this.expandedH) + 'px');
  }

  /** Puts the split under the middle of `el`, else of the current page's button: «Vota tu!» on the Vota tu pages, the search on
   *  /procurar, «Menu» on every page of Acompanhar and Seguidos (and while the menu is open). Elsewhere the flag keeps its 2/5. */
  placeFlag(el?: Element | null): void {
    const s = this.section();
    const target = el
      ?? (this.menuOpen() ? this.menuBtn().nativeElement : null)
      ?? (this.inVotaTu() ? this.playLink().nativeElement : null)
      ?? (s === 'procurar' ? this.searchLink().nativeElement : null)
      ?? (this.inAcompanhar() || s === 'seguir' ? this.menuBtn().nativeElement : null);
    if (!target) { this.split.set(null); return; }
    const r = target.getBoundingClientRect();
    if (!r.width) { this.split.set(null); return; } // phones: no header, the flag keeps its own 2/5
    this.split.set(Math.max(0, Math.min(innerWidth, r.left + r.width / 2)));
  }

  /** A line of the Vota tu column: closes the menu; a game also asks an open Vota tu page to switch to it. */
  pickVt(jogo: string | null): void {
    this.menuOpen.set(false);
    if (jogo) this.votaTuLobby.openGame(jogo);
  }

  /** When the published data was built from the official files (one run builds every file). */
  readonly generatedAt = toSignal(inject(PartiesService).file$.pipe(map(f => f.generatedAt)), { initialValue: null });
  /** The date in the footer: the page's own check (vp-checked), else when the last run read the files. */
  readonly verified = computed(() => this.checked.at() ?? this.generatedAt());
}
