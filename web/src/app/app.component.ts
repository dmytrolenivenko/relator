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
import { SECTIONS, SectionKey, THEME_STRIP, screenOf, sectionOf, segmentsOf, themePathOf } from './core/site/sections';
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

/** The Acompanhar panel (PC): one column per section, its landing page then its screens; Temas last, then its six themes. */
const PANEL = [
  ...Object.values(SECTIONS).map(s => ({ label: s.label, link: s.hub, icon: s.key as string, tint: s.tint,
    items: s.screens.map(x => ({ label: x.label, link: x.link, icon: x.key, segments: segmentsOf(x), tint: s.tint })) })),
  { label: 'Temas', link: '/temas', icon: 'temas', tint: 'var(--green)',
    // Each theme in its own colour (its square, its hover, its chosen fill), as the Temas page shows it.
    items: THEMES.map(t => ({ label: t.label, link: '/tema/' + t.key, icon: '', segments: [] as string[], tint: t.color })) }
];

/**
 * The Vota tu panel (PC, 04-12-2026, owner: the header looked like an Acompanhar site): Vota tu is a menu entry like Acompanhar,
 * before it, with its own panel. Three columns: where to start (the 3-minute game, the journey), the other games, and what helps to
 * prepare (O que defendem, Posso votar?, the reader's own answers). Names and minutes come from catalogo.ts. A game is a
 * `?jogo=` link; on the Vota tu page itself the click also asks the open page to switch (VotaTuLobbyService.openGame).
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

/**
 * Where the reader is inside Acompanhar, for the slim header (docs/design.md §6.3): the screen's name after "Acompanhar ›", and
 * the screens beside it for the quick menu. A section's screen or its detail page (screenOf), a section's landing page, or a theme
 * (its page, or one of its nine screens). Null anywhere else: the button then stays plain "Acompanhar".
 */
interface WhereItem { key: string; label: string; note: string; link: string[]; icon: string; tint: string; on: boolean }
interface Where { label: string; icon: string | null; square: string | null; pre: string | null; tint: string; band: string; headIcon: string | null; head: string; headLink: string[]; items: WhereItem[] }

function whereOf(path: string): Where | null {
  const segs = path.split('/').slice(1).filter(Boolean);
  const at = screenOf(segs);
  const fromSection = (key: SectionKey, current: string | null): Where => {
    const s = SECTIONS[key];
    const cur = s.screens.find(x => x.key === current);
    return {
      label: cur?.label ?? s.label, icon: cur?.key ?? s.key, square: null, pre: null, tint: s.tint, band: s.band, headIcon: s.key, head: s.label, headLink: [s.hub],
      items: s.screens.map(x => ({ key: x.key, label: x.label, note: x.note, link: [x.link], icon: x.key, tint: s.tint, on: x.key === current }))
    };
  };
  if (at) return fromSection(at.section.key, at.screen.key);
  const hub = segs.length === 1 ? sectionOf(segs[0]) : null;
  if (hub && SECTIONS[hub].hub === '/' + segs[0]) return fromSection(hub, null);
  const th = themePathOf(segs);
  const t = th ? THEMES.find(x => x.key === th.key) : undefined;
  if (!th || !t) return null;
  const cur = THEME_STRIP.find(x => x.key === th.screen);
  return {
    label: cur?.label ?? t.short, icon: null, square: t.color, pre: cur ? t.short : null, tint: 'var(--green)', band: 'var(--band)', headIcon: null, head: t.label, headLink: ['/tema', t.key],
    items: THEME_STRIP.map(x => ({ key: x.key, label: x.label, note: x.note, link: x.themed ? ['/tema', t.key, x.link] : [x.link], icon: x.key,
      tint: SECTIONS[x.section].tint, on: x.key === th.screen }))
  };
}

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
      <nav #nav id="site-menu" aria-label="Menu" [class.more]="navMore()" [class.open]="menuOpen()" (scroll)="onNavScroll()" (mouseleave)="placeFlag()">
        <a routerLink="/" (mouseenter)="placeFlag($any($event.target))" [class.on]="section() === ''" [attr.aria-current]="section() === '' ? 'page' : null">Início</a>
        <!-- Vota tu: a menu entry like Acompanhar, before it, in the game's green, with its own panel (04-12-2026, owner). Wide screens
             only: up to 920px the filled «Vota tu!» button beside the menu button stays (see .play). -->
        <!-- Two targets in one green button (04-12-2026, owner): the name goes to the Vota tu hub, the arrow part (own tint, a divider,
             «Menu» in its tooltip and label) opens the panel. -->
        <span #vtSplit class="vt-menu vt-split" [class.on]="section() === 'vota-tu' || section() === 'o-que-defendem'" [class.open]="vtOpen()" (mouseenter)="placeFlag(vtSplit)">
          <a class="vt-go" routerLink="/vota-tu" (click)="vtOpen.set(false); votaTuLobby.open()" title="Ir para o Vota tu">
            <vp-icon name="vota-tu" />Vota tu
          </a>
          <button #vtBtn type="button" class="vt-arrow" aria-controls="votatu-panel" aria-label="Abrir o menu do Vota tu" title="Abrir o menu do Vota tu"
                  [attr.aria-expanded]="vtOpen()" (click)="toggleVt()">
            <span class="chev" aria-hidden="true"></span>
          </button>
        </span>
        <div id="votatu-panel" class="acc-panel vt-panel" [class.open]="vtOpen()" (focusout)="onPanelFocusOut($event)">
          <div class="panel-in">
            <div class="cols-3">
              @for (c of vtPanel; track c.label) {
                <div class="pcol">
                  <p class="vh">{{ c.label }}</p>
                  <ul>
                    @for (x of c.items; track x.label) {
                      @if (x.plain) {
                        <li><a [href]="x.link"><b>{{ x.label }}</b><small>{{ x.note }}</small></a></li>
                      } @else {
                        <li><a [routerLink]="x.link" [queryParams]="x.jogo ? { jogo: x.jogo } : null" (click)="pickVt(x.jogo)"><b>{{ x.label }}</b><small>{{ x.note }}</small></a></li>
                      }
                    }
                  </ul>
                </div>
              }
            </div>
            <div class="pfoot">
              <a routerLink="/vota-tu" (click)="pickVt(null); votaTuLobby.open()">Tudo em Vota tu <span aria-hidden="true">›</span></a>
              <span class="pnote">Para quem vai votar e ainda não sabe em quem. Nada aqui é uma recomendação de voto.</span>
            </div>
          </div>
        </div>
        <!-- Acompanhar: a button that opens the panel with every section and its screens (docs/design.md §6.3), so no screen is
             further than one click. Underlined on every page of the sections and of Temas. -->
        <!-- Slim header (scrolled): the button also says where the reader is ("Acompanhar › Orçamento") and opens the quick menu
             of that section's screens instead of the whole panel; the strip that says it is out of view by then. -->
        <button #accBtn type="button" class="acc" aria-controls="acompanhar-panel"
                [attr.aria-expanded]="panelOpen()" [class.on]="inAcompanhar()" [class.open]="panelOpen()"
                (click)="togglePanel()" (mouseenter)="placeFlag(accBtn)">
          Acompanhar
          <span class="chev" aria-hidden="true"></span>
        </button>
        @if (where(); as w) {
          <!-- Slim header: where the reader is. Its own button, so a click on "Acompanhar" is always the full menu and a click here
               is this section's screens (docs/design.md §6.3). It slides out from behind Acompanhar. -->
          <button #whereBtn type="button" class="acc-w" [class.shown]="compact()" [class.open]="quickOpen()" [style.--sec]="w.tint"
                  [attr.aria-expanded]="quickOpen()" aria-controls="acompanhar-quick" [attr.tabindex]="compact() ? null : -1" (click)="toggleQuick()">
            <span class="acc-in"><span class="acc-sep" aria-hidden="true"></span>
            @if (w.square) { <i class="acc-sq" [style.background]="w.square" aria-hidden="true"></i> }
            @if (w.pre) { <span class="acc-pre">{{ w.pre }}</span><span class="acc-dot" aria-hidden="true">·</span> }
            @if (w.icon) { <vp-icon [name]="w.icon" /> }<span class="acc-name">{{ w.label }}</span>
            <span class="chev" aria-hidden="true"></span></span>
          </button>
          <div id="acompanhar-quick" class="acc-quick" [class.open]="quickOpen()" [style.left.px]="quickLeft()" [style.--sec]="w.tint" (focusout)="onPanelFocusOut($event)">
            <!-- One column of the Acompanhar panel: the section as its head, one line per screen (docs/design.md §6.3). -->
            <a class="q-hub" [routerLink]="w.headLink">
              @if (w.headIcon) { <vp-icon [name]="w.headIcon" /> }@if (w.square) { <i class="acc-sq" [style.background]="w.square" aria-hidden="true"></i> }{{ w.head }}</a>
            <ul>
              @for (x of w.items; track x.key) {
                <li><a class="q-card" [routerLink]="x.link" [style.--sec]="x.tint" [class.on]="x.on" [attr.aria-current]="x.on ? 'page' : null">
                  <span class="q-l"><vp-icon [name]="x.icon" />{{ x.label }}</span><span class="q-n">{{ x.note }}</span></a></li>
              }
            </ul>
            <div class="q-foot">
              <button type="button" (click)="openFullPanel($event)">Todas as secções <span aria-hidden="true">›</span></button>
              <a routerLink="/seguir">Seguidos <span aria-hidden="true">›</span></a>
            </div>
          </div>
        }
        <div id="acompanhar-panel" class="acc-panel" [class.open]="panelOpen()" (focusout)="onPanelFocusOut($event)">
          <div class="panel-in">
            <div class="cols-4">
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
              <a routerLink="/seguir"><vp-icon name="seguir" />O que segue <span aria-hidden="true">›</span></a>
            </div>
          </div>
        </div>
        <a routerLink="/seguir" (mouseenter)="placeFlag($any($event.target))" [class.on]="section() === 'seguir'" [attr.aria-current]="section() === 'seguir' ? 'page' : null">Seguidos</a>
      </nav>
      <!-- The filled «Vota tu!» button: up to 920px only (brand, Vota tu, magnifier and menu button on one row). On wide screens
           Vota tu is the menu entry with its panel, above (04-12-2026). It goes to the Vota tu page (docs/design.md §10.1). -->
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
    <main #main id="conteudo" tabindex="-1" [style.--amount]="amount()" [style.--amount-strong]="amount() ? 'color-mix(in srgb, ' + amount() + ' 75%, var(--ink))' : null" [class.load-failed]="loadError.failed()" [class.has-back]="!!back.crumbs() && !missing()">
      @if (loadError.failed()) {
        <p class="load-error" role="alert">Não foi possível carregar os dados. Verifica a ligação e recarrega a página.</p>
      }
      <!-- One quiet line on every page: when its files were checked, and the note on the data when there is one. A page that names
           no files of its own (a landing page, Temas, Procurar, 404) shows when the last run read the official files. -->
      <div class="page-top">
        @if (verified(); as t) {
          <span class="checked-row" [class.warn]="flags.items().length > 0">
            <a class="checked" [class.stale]="isStale(t)" routerLink="/sobre" fragment="fontes" [title]="checked.at() ? 'Última verificação dos ficheiros oficiais desta página (a mais antiga, se forem vários). Ver todas as fontes.' : 'Última recolha dos ficheiros oficiais. Ver todas as fontes.'">Verificado a {{ t | date:'d MMM':'':'pt' }}</a>
            <!-- How to check anything yourself: on every page, for whoever doubts a number (the landing text stays short).
                 The exact time lives here, not on the line: the date is what is read at a glance. -->
            <!-- The note on the data lives in the same pop-up (one thing to open, not three), with a small mark on the (i) when there is one. -->
            <vp-info [label]="flags.items().length ? 'Sobre os dados' : 'Como verificar'">
              <span class="v-line">Verificado na fonte a {{ t | date:'dd-MM-y, HH:mm':'':'pt' }}. Todos os números vêm dos ficheiros públicos da Assembleia da República e do Tribunal Constitucional,
              lidos diretamente. Cada «Fonte» abre o ficheiro, o campo e a regra de onde o número veio.</span>
              <vp-flags-notice />
            </vp-info>
          </span>
        }
      </div>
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
    .top nav { display: flex; flex-wrap: wrap; gap: 4px; }
    /* The menu's own items (Início, the Acompanhar button, Seguidos); the panel's links are styled apart. */
    .top nav > a, .top nav > .acc { font: 500 13px var(--sans); text-transform: uppercase; letter-spacing: .06em; color: var(--ink); text-decoration: none; padding: 10px 12px; border: 0; border-bottom: 3px solid transparent; border-radius: 0; background: none; transition: padding .25s ease; }
    .compact .top nav > a, .compact .top nav > .acc { padding-block: 8px; }
    .top nav > a:hover, .top nav > .acc:hover, .top nav > .acc.open { color: var(--green); }
    /* The current item underlined in the site green (docs/design.md §4.5: the sections' tints live one level down since 31-10-2026). */
    .top nav > .on { color: var(--green); border-bottom-color: var(--green); font-weight: 600; }
    .top nav > a:focus-visible, .top nav > .acc:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; border-radius: 4px; }
    .top nav { margin-left: auto; }
    /* Acompanhar: a button with the dropdown's green chevron, which turns when the panel is open. */
    .acc { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }
    .acc .chev { width: 7px; height: 7px; border-right: 1.7px solid var(--green); border-bottom: 1.7px solid var(--green); transform: translateY(-2px) rotate(45deg); transition: transform .2s var(--ease-move); }
    .acc.open .chev { transform: translateY(1px) rotate(225deg); }
    /*
     * Where the reader is, after "Acompanhar" in the slim header: "› [symbol] Orçamento" in the section's tint, sentence case.
     * It folds open from zero width as the header shrinks (and back), so the row re-lays out once, smoothly; hidden (and out of
     * the accessible name) while folded. Wide screens only: the folded menu (≤1023) has no room for it.
     */
    .acc-w { padding: 0; border: 0; background: none; font-family: var(--sans); cursor: pointer; display: grid; grid-template-columns: 0fr; visibility: hidden;
      margin-left: -4px; text-transform: none; letter-spacing: 0; font-size: 14.5px; font-weight: 600; color: var(--sec);
      transition: grid-template-columns .5s var(--ease-move), visibility 0s .5s; }
    .compact .acc-w.shown { grid-template-columns: 1fr; visibility: visible; transition: grid-template-columns .5s var(--ease-move), visibility 0s; }
    .acc-in { display: inline-flex; align-items: center; gap: 7px; min-width: 0; overflow: hidden; white-space: nowrap; }
    .acc-in > * { flex: none; }
    /* It is a drawer on Acompanhar's right edge: always opaque, only its width opens (the nav is right-aligned, so Acompanhar slides left as it grows). No fade, no travel: it never appears from nothing. */
    .acc-w:hover .acc-name { text-decoration: underline; text-underline-offset: 3px; }
    .acc-w:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 4px; }
    .acc-w .chev { width: 6px; height: 6px; margin-left: 3px; border-right: 1.7px solid currentColor; border-bottom: 1.7px solid currentColor; transform: translateY(-2px) rotate(45deg); transition: transform .2s var(--ease-move); }
    .acc-w.open .chev { transform: translateY(1px) rotate(225deg); }
    .top nav > .acc:has(+ .acc-w) { padding-right: 6px; }
    /* A thin divider, not an arrow: "⌄ ›" side by side read as two arrows. Slim and with a label beside it, Acompanhar's own chevron
       folds away and the label's chevron is the only one (the panel still opens from Acompanhar's name). */
    .acc-sep { width: 1px; height: 16px; background: var(--line-strong); margin: 0 3px 0 1px; }
    .acc .chev { transition: transform .2s var(--ease-move), width .5s var(--ease-move), margin .5s var(--ease-move), opacity .3s ease; }
    .compact .top nav > .acc:has(+ .acc-w) .chev { width: 0; margin-left: -8px; opacity: 0; }
    .acc-w vp-icon { font-size: 17px; }
    .acc-pre { color: var(--ink); }
    .acc-dot { color: var(--muted); }
    .acc-sq { flex: none; width: 10px; height: 10px; border-radius: 2.5px; }
    .top nav > .acc.on .acc-w { font-weight: 600; }
    @media (max-width: 1023px) { .acc-w { display: none; } }
    @media (prefers-reduced-motion: reduce) { .acc-w, .compact .acc-w.shown { transition: none; } }
    /* The quick menu: one column of the Acompanhar panel (.pcol), as its own small sheet under the slim header's button: the same
       white sheet and shadow, the section's name as the column head, one line per screen (symbol in the tint, name in ink, the
       strip's note beneath), hover and the current line in the section's tint, the panel's foot. No boxes inside it (design.md §1.7). */
    /* It fades in both ways (not display: none, which would cut the close short); closed, it takes no clicks or focus. */
    .acc-quick { position: absolute; top: calc(100% + 6px); z-index: 25; width: 320px; padding: 10px 10px 6px; background: var(--bg);
      border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 12px 32px rgba(28, 38, 33, .16);
      opacity: 0; visibility: hidden; pointer-events: none; transform: translateY(-4px);
      transition: opacity .14s ease, transform .14s ease-out, visibility 0s .14s; }
    .acc-quick.open { opacity: 1; visibility: visible; pointer-events: auto; transform: none; transition: opacity .14s ease, transform .14s ease-out, visibility 0s; }
    @media (prefers-reduced-motion: reduce) { .acc-quick, .acc-quick.open { transition: none; } }
    @media (max-width: 1023px) { .acc-quick { display: none !important; } }
    .acc-quick ul { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 1px; }
    .q-hub, .q-card { --txt: color-mix(in srgb, var(--sec, var(--green)) 78%, #000); display: flex; align-items: center; gap: 10px; border-radius: 8px; color: var(--ink); text-decoration: none; transition: background-color .12s, color .12s; }
    .q-hub { min-height: 36px; padding: 6px 10px; font-size: 16px; font-weight: 600; }
    .q-hub vp-icon { font-size: 21px; color: var(--sec, var(--green)); }
    .q-hub .acc-sq { margin: 0 4px; }
    .q-hub::after { content: '›'; margin-left: auto; color: var(--muted); font-weight: 400; }
    .q-card { display: grid; grid-template-columns: 18px 1fr; column-gap: 10px; align-items: center; padding: 6px 10px; }
    .q-l { display: contents; font-size: 15px; line-height: 1.3; }
    .q-l vp-icon { grid-row: span 2; font-size: 18px; color: var(--sec, var(--green)); }
    .q-n { grid-column: 2; font-size: 12.5px; color: var(--muted); line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .q-hub:hover, .q-card:hover { color: var(--txt); background: color-mix(in srgb, var(--sec, var(--green)) 6%, #fff); }
    .q-hub:focus-visible, .q-card:focus-visible { color: var(--txt); outline: 2px solid var(--sec, var(--green)); outline-offset: -2px; }
    .q-card.on { color: var(--txt); font-weight: 600; background: color-mix(in srgb, var(--sec, var(--green)) 13%, #fff); }
    .q-foot { display: flex; justify-content: space-between; gap: 16px; margin-top: 6px; padding-top: 4px; border-top: 1px solid var(--line); }
    .q-foot button, .q-foot a { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 6px 10px; border: 0; border-radius: 8px; background: none;
      color: var(--green); font: 600 14px var(--sans); text-decoration: none; cursor: pointer; }
    .q-foot button:hover, .q-foot a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .q-foot button:focus-visible, .q-foot a:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; }
    /* The Acompanhar panel: a white sheet under the whole header row, four columns (docs/design.md §6.3). */
    .acc-panel { display: none; position: absolute; left: 0; right: 0; top: 100%; z-index: 25; background: var(--bg); border-top: 1px solid var(--line); box-shadow: 0 12px 32px rgba(28, 38, 33, .16); }
    .acc-panel.open { display: block; animation: panel-in .14s ease-out both; }
    @keyframes panel-in { from { opacity: 0; transform: translateY(-4px); } }
    @media (prefers-reduced-motion: reduce) { .acc-panel.open { animation: none; } .acc .chev { transition: none; } }
    .panel-in { max-width: 1120px; margin: 0 auto; padding: 18px 20px 14px; }
    .cols-4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 24px; }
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
    .pfoot { display: flex; justify-content: space-between; gap: 16px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--line); }
    .pfoot a { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 6px 10px; border-radius: 8px; color: var(--green); font-size: 14px; font-weight: 600; text-decoration: none; }
    .pfoot a:hover { text-decoration: underline; text-underline-offset: 3px; }
    .pfoot a:focus-visible { outline: 2px solid var(--green); outline-offset: -2px; }
    .pfoot vp-icon { font-size: 18px; }
    /* Vota tu in the menu: a filled button in the game's green with its symbol (04-12-2026, owner: «Vota tu has to be more defined»),
       before Acompanhar; its panel has three columns of two-line links (name, then what it is). */
    /* Split button (04-12-2026): the name is a link to the hub, the arrow part (a darker tint, a divider) opens the panel. */
    .top nav > .vt-split { display: inline-flex; align-items: stretch; margin: 0 6px; border-radius: 8px; background: var(--game); color: var(--game-ink); overflow: hidden; transition: background .15s; }
    .top nav > .vt-split.on, .top nav > .vt-split.open { background: var(--game-2); }
    .vt-go, .vt-arrow { display: inline-flex; align-items: center; gap: 8px; border: 0; background: none; color: inherit; font: 700 13px var(--sans); text-transform: uppercase; letter-spacing: .06em; text-decoration: none; cursor: pointer; }
    .vt-go { padding: 9px 12px 9px 14px; }
    .vt-arrow { padding: 0 11px; border-left: 1px solid rgba(255, 255, 255, .45); background: rgba(0, 0, 0, .16); transition: background .15s; }
    .compact .vt-go { padding-block: 7px; }
    .vt-go:hover { background: var(--game-2); }
    .vt-arrow:hover, .vt-split.open .vt-arrow { background: rgba(0, 0, 0, .32); }
    .vt-arrow .chev { width: 7px; height: 7px; border-right: 1.7px solid currentColor; border-bottom: 1.7px solid currentColor; transform: translateY(-2px) rotate(45deg); transition: transform .2s var(--ease-move); }
    .vt-split.open .vt-arrow .chev { transform: translateY(1px) rotate(225deg); }
    .vt-go vp-icon { font-size: 18px; }
    .vt-go:focus-visible, .vt-arrow:focus-visible { outline: 2px solid #fff; outline-offset: -4px; }
    .cols-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px 24px; }
    .vt-panel .vh { margin: 0; padding: 6px 10px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--green); }
    .vt-panel .pcol a { flex-direction: column; align-items: flex-start; gap: 0; padding-block: 7px; }
    .vt-panel .pcol a b { font-weight: 600; }
    .vt-panel .pcol a small { font-size: 13px; color: var(--muted); line-height: 1.35; }
    .vt-panel .pnote { align-self: center; padding: 6px 10px; font-size: 13px; color: var(--muted); }
    /* Just above the menu button's width: tighter items so the entries stay on one row. */
    @media (max-width: 960px) { .top nav > a, .top nav > .acc { padding-inline: 7px; letter-spacing: .03em; } }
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
    /* Wide screens: Vota tu is the menu entry with its panel; the filled button is for the folded header only (04-12-2026). */
    @media (min-width: 921px) { .play { display: none; } }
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
      .top nav > a, .top nav > .acc { padding: 12px 10px; min-height: 44px; display: flex; align-items: center; border-bottom: 1px solid var(--line); border-left: 3px solid transparent; }
      .top nav > .acc { width: 100%; justify-content: space-between; text-align: left; }
      .top nav > .on { border-bottom-color: var(--line); border-left-color: var(--green); }
      /* Folded: the panel opens inside the list, under its row, as two columns of sections. */
      .acc-panel { position: static; box-shadow: none; border-top: 0; border-bottom: 1px solid var(--line); }
      .acc-panel.open { animation: none; }
      .panel-in { padding: 6px 0 10px; }
      .cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 16px; }
      .pfoot { margin-top: 6px; }
      /* Folded: Vota tu is the filled button on the row, so its menu entry and panel leave the list. */
      .top nav > .vt-menu, .vt-panel, .vt-panel.open { display: none; }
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
    /* The dot is the freshness: green for a recent check, grey once the files have not been read for a few days. */
    .checked.stale::before { background: var(--muted); }
    /* A small, grey (i): the line is a whisper, the detail is for whoever asks. With a note on the data it turns dark, no coloured alarm. */
    .checked-row vp-info { --i-box: 18px; --i-size: 13px; --i-color: var(--muted); margin-left: 0; }
    .checked-row.warn vp-info { --i-color: var(--ink); }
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
    .page-back.in-strip { margin: 0; font-size: 13.5px; line-height: 1.4; padding-block: 2px; }
    @media (max-width: 560px) {
      .page-top { justify-content: center; margin-top: 8px; margin-bottom: 6px; }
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
        font: 600 10.5px/1.1 var(--sans); letter-spacing: .01em; text-decoration: none; -webkit-tap-highlight-color: transparent; }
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
    @media (max-width: 360px) { .tabbar a { padding-inline: 1px; font-size: 10px; letter-spacing: -.015em; } }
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
  readonly vtPanel = VT_PANEL;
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

  /** The Acompanhar panel is open (docs/design.md §6.3). Closes on Escape, a click outside, focus leaving it, and navigation. */
  readonly panelOpen = signal(false);
  private readonly accBtn = viewChild.required<ElementRef<HTMLElement>>('accBtn');
  private readonly whereBtn = viewChild<ElementRef<HTMLElement>>('whereBtn');

  /** Where the reader is inside Acompanhar (null elsewhere): the slim header's label and the quick menu. */
  readonly where = computed(() => whereOf(this.here()));
  /** The quick menu (slim header, wide screens): the current section's screens under the button. */
  readonly quickOpen = signal(false);
  /** Its left edge, under the button's (the menu is absolute in the fixed header). */
  readonly quickLeft = signal(0);
  /** "Acompanhar" is always the whole menu; the quick menu belongs to the "› screen" button beside it. */
  togglePanel(): void {
    this.quickOpen.set(false);
    this.vtOpen.set(false);
    this.panelOpen.set(!this.panelOpen());
  }

  /** The Vota tu panel (wide screens): open at most one panel at a time. Closes like the Acompanhar one. */
  readonly vtOpen = signal(false);
  private readonly vtBtn = viewChild.required<ElementRef<HTMLElement>>('vtBtn');
  toggleVt(): void {
    this.panelOpen.set(false);
    this.quickOpen.set(false);
    this.vtOpen.set(!this.vtOpen());
  }

  /** The slim header's "› Leis": that section's screens. */
  toggleQuick(): void {
    this.panelOpen.set(false);
    this.vtOpen.set(false);
    if (this.quickOpen()) { this.quickOpen.set(false); return; }
    const b = this.whereBtn()?.nativeElement;
    if (b) this.quickLeft.set(Math.max(12, b.getBoundingClientRect().left - 6));
    this.quickOpen.set(true);
  }

  /** "Todas as secções": from the quick menu to the whole panel, focus on its first line. */
  openFullPanel(e: Event): void {
    e.stopPropagation();
    this.quickOpen.set(false);
    this.panelOpen.set(true);
    setTimeout(() => document.querySelector<HTMLElement>('#acompanhar-panel a')?.focus());
  }

  /** Escape closes the panel first (focus back on its button when it was inside), then the folded menu. */
  @HostListener('document:keydown.escape')
  closeMenu(): void {
    if (this.vtOpen()) {
      const btn = this.vtBtn().nativeElement;
      const inside = !!document.activeElement?.closest('#votatu-panel') || document.activeElement === btn;
      this.vtOpen.set(false);
      if (inside) btn.focus();
      return;
    }
    if (this.panelOpen() || this.quickOpen()) {
      const btn = this.accBtn().nativeElement;
      const inside = !!document.activeElement?.closest('#acompanhar-panel, #acompanhar-quick') || document.activeElement === btn;
      this.panelOpen.set(false);
      this.quickOpen.set(false);
      if (inside) btn.focus();
      return;
    }
    this.menuOpen.set(false);
  }

  /** A click anywhere outside the open menu (and its button), or outside the open panel (and its button), closes it. */
  @HostListener('document:click', ['$event'])
  closeMenuOutside(e: Event): void {
    const el = e.target as Element | null;
    if (this.panelOpen() && !el?.closest?.('#acompanhar-panel, .acc')) this.panelOpen.set(false);
    if (this.vtOpen() && !el?.closest?.('#votatu-panel, .vt-menu')) this.vtOpen.set(false);
    if (this.quickOpen() && !el?.closest?.('#acompanhar-quick, .acc-w')) this.quickOpen.set(false);
    if (this.menuOpen() && !el?.closest?.('#site-menu, .burger')) this.menuOpen.set(false);
  }

  /** Keyboard: tabbing out of the panel (to anything but its own button) closes it. */
  onPanelFocusOut(e: FocusEvent): void {
    const to = e.relatedTarget as Element | null;
    if (to && !to.closest('#acompanhar-panel, #acompanhar-quick') && to !== this.accBtn().nativeElement && to !== this.whereBtn()?.nativeElement) { this.panelOpen.set(false); this.quickOpen.set(false); }
    if (to && !to.closest('#votatu-panel') && to !== this.vtBtn().nativeElement) this.vtOpen.set(false);
  }

  constructor() {
    // A new page starts at the top, Back lands where the reader was, #lista on its element; other filters (?…) or a tab (#…) of the
    // same page keep their place (PageScroll).
    inject(PageScroll).start();

    // The panel opening or closing (click, Escape, a click outside, focus leaving it) moves the split under Acompanhar and back.
    // Only once the view is rendered: placeFlag() reads the menu's elements.
    const rendered = signal(false);
    afterNextRender(() => rendered.set(true));
    effect(() => { this.panelOpen(); this.quickOpen(); this.vtOpen(); if (rendered()) untracked(() => this.placeFlag()); }, { allowSignalWrites: true });

    // The slim header's "› Orçamento" changing to "› Contratos": the button eases from its old width to the new one (and the
    // name fades in) instead of jumping, and the flag line rides along under it.
    effect(() => {
      const w = this.where(); const slim = this.compact();
      if (!rendered()) return;
      untracked(() => requestAnimationFrame(() => {
        const el = this.whereBtn()?.nativeElement ?? null;
        const label = slim ? w?.label ?? null : null;
        const from = this.accWidth, changed = slim && this.accLabel !== null && label !== null && label !== this.accLabel;
        this.accLabel = label;
        if (!el) { this.accWidth = 0; return; }
        const to = el.getBoundingClientRect().width;
        this.accWidth = to;
        // Folding open or shut takes .3s: the width to start the next change from is the one it settles at.
        if (!changed) { setTimeout(() => this.accWidth = el.isConnected ? el.getBoundingClientRect().width : 0, 560); return; }
        if (!from || Math.abs(from - to) < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        el.animate([{ width: from + 'px' }, { width: to + 'px' }], { duration: 280, easing: 'cubic-bezier(.22, .8, .24, 1)' });
        el.querySelector('.acc-name')?.animate([{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
        this.followFlag(300);
      }));
    });

    // After each navigation the underlined item has changed: bring it into view in the menu, move the split under it.
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => setTimeout(() => {
      this.menuOpen.set(false);
      this.panelOpen.set(false);
      this.quickOpen.set(false);
      this.vtOpen.set(false);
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
    // The button grows or loses "› Orçamento" over .3s: the flag line follows it frame by frame, not once it has settled.
    if (this.where()) this.followFlag(520);
  }

  /** Re-places the flag line every frame for `ms`: a menu item is changing width under it (a few frames, then it stops). */
  private followFlag(ms: number): void {
    cancelAnimationFrame(this.followRaf);
    const end = performance.now() + ms;
    const step = () => { this.zone.run(() => this.placeFlag()); if (performance.now() < end) this.followRaf = requestAnimationFrame(step); };
    this.followRaf = requestAnimationFrame(step);
  }
  private followRaf = 0;
  private accWidth = 0;
  private accLabel: string | null = null;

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
    const a = n.querySelector<HTMLElement>(':scope > .on');
    if (!a || n.scrollWidth <= n.clientWidth) return;
    if (a.offsetLeft < n.scrollLeft || a.offsetLeft + a.offsetWidth > n.scrollLeft + n.clientWidth) {
      n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2;
    }
    this.onNavScroll();
  }

  /** Puts the split under the middle of `el`, else of the current page's menu item (the search on /procurar; on /vota-tu the Vota tu
   *  menu entry on wide screens, the filled button up to 920px, whichever is shown). */
  placeFlag(el?: Element | null): void {
    // While a panel is open the split stays under its button: the pointer leaving the menu row for the panel
    // must not send it back to the page's own item (or to the flag's 2/5 on a page outside the menu).
    const shown = (x: Element | null | undefined) => x && x.getBoundingClientRect().width ? x : null;
    const target = el
      ?? (this.vtOpen() ? this.vtBtn().nativeElement : null)
      ?? (this.panelOpen() ? this.accBtn().nativeElement : null)
      ?? shown(this.nav().nativeElement.querySelector(':scope > .on'))
      ?? (this.section() === 'procurar' ? this.searchLink().nativeElement : null)
      ?? (this.section() === 'vota-tu' ? this.playLink().nativeElement : null);
    if (!target) { this.split.set(null); return; }
    const r = target.getBoundingClientRect();
    if (!r.width) { this.split.set(null); return; } // phones, menu closed: the flag keeps its own 2/5
    this.split.set(Math.max(0, Math.min(innerWidth, r.left + r.width / 2)));
  }

  /** A line of the Vota tu panel: closes the panel; a game also asks an open Vota tu page to switch to it. */
  pickVt(jogo: string | null): void {
    this.vtOpen.set(false);
    if (jogo) this.votaTuLobby.openGame(jogo);
  }

  /** When the published data was built from the official files (one run builds every file). */
  readonly generatedAt = toSignal(inject(PartiesService).file$.pipe(map(f => f.generatedAt)), { initialValue: null });
  /** The date on the page-top line and in the footer: the page's own check (vp-checked), else when the last run read the files. */
  readonly verified = computed(() => this.checked.at() ?? this.generatedAt());

  /** Not read for three days: the run is overdue, so the dot stops saying "fresh". */
  isStale(at: string | number | Date): boolean {
    return Date.now() - new Date(at).getTime() > 3 * 24 * 3600 * 1000;
  }
}
