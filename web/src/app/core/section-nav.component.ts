import { Component, ElementRef, NgZone, OnDestroy, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Params, Router, RouterLink } from '@angular/router';
import { filter, map, of, switchMap } from 'rxjs';
import { ActivityService } from './activity.service';
import { IconComponent } from './icon.component';
import { SECTIONS, SectionKey, Screen, THEME_STRIP, screenOf, themeScreenOf } from './sections';
import { readThemeFilter, themeOf } from './themes';
import { SummaryService } from './summary.service';
import { InfluenceService } from './influence.service';

/**
 * The card strip on top of every screen of a section (Partidos · Deputados · Votações · Iniciativas; Orçamento · Contratos · Concorrência · Oportunidades):
 * one card per screen, the section's name over them linking to its landing page. It lives in the app shell, not in the pages,
 * so moving from one screen to the next keeps it in place and the green card slides across instead of the whole row redrawing.
 * Votações and Iniciativas keep the filters that mean the same thing on both lists (see `carry`).
 */
@Component({
  selector: 'vp-section-nav',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    @if (here(); as h) {
      <nav class="sn" [attr.aria-label]="h.section.label" [style.--sec]="h.section.tint" [style.--sec-band]="h.section.band">
        <div class="sn-top">
          <a class="sn-hub" [routerLink]="h.section.hub" [style.view-transition-name]="'vt-sec-' + h.section.key">{{ h.section.label }}</a>
          @if (h.section.extra; as x) { <a class="sn-extra" [routerLink]="x.link">♡ {{ x.label }}</a> }
        </div>
        <div #row class="sn-row" [class.ready]="ready()" [class.more]="more()" (scroll)="edge()">
          @for (s of screens(); track s.key) {
            <a class="sn-card" [routerLink]="s.link" [queryParams]="carry()[s.key] ?? null" [attr.data-key]="s.key"
               [class.on]="s.key === h.screen.key" [attr.aria-current]="s.key === h.screen.key ? 'page' : null">
              <span class="sn-l"><vp-icon [name]="s.key" /><span class="sn-t">{{ s.label }}</span></span>
              <span class="sn-n">@if (counts()[s.key]; as n) { <b>{{ n }}</b> }{{ s.note }}</span>
            </a>
          }
        </div>
      </nav>
    } @else { @if (themeHere(); as th) {
      <!-- Inside a theme (/tema/:key/<screen>, docs/design.md §6.6): the theme's nine screens in place of a section's, on the neutral
           band, the theme's square in place of a section's tint; "‹ theme" goes up to its page. Each card keeps the sub-theme. -->
      <nav class="sn tn" [attr.aria-label]="th.label">
        <div class="sn-top">
          <a class="sn-hub" [routerLink]="['/tema', th.key]" [queryParams]="th.sub ? { sub: th.sub } : null"><i class="sq" [style.background]="th.color" aria-hidden="true"></i>{{ th.label }}</a>
        </div>
        <div #row class="sn-row" [class.ready]="ready()" [class.more]="more()" (scroll)="edge()">
          @for (s of themeStrip; track s.key) {
            <a class="sn-card" [routerLink]="s.themed ? ['/tema', th.key, s.link] : s.link" [queryParams]="s.themed ? themeCarry()[s.key] : null" [attr.data-key]="s.key"
               [style.--ic]="tint[s.section]" [class.on]="s.key === th.screen" [attr.aria-current]="s.key === th.screen ? 'page' : null">
              <span class="sn-l"><vp-icon [name]="s.key" /><span class="sn-t">{{ s.label }}</span></span>
              <span class="sn-n">{{ s.note }}</span>
            </a>
          }
        </div>
      </nav>
    } }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    /* min-width 0 all the way down: on a phone the row scrolls inside itself and must never widen the page. */
    /* A faint band of the section's colour behind the strip (docs/design.md §5): navigation only, never data. */
    .sn { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; min-width: 0; margin-bottom: 22px; padding: 10px 12px 12px; border-radius: 12px; background: var(--sec-band, transparent); }
    .sn-hub { justify-self: start; flex: none; white-space: nowrap; font: 700 12px var(--sans); letter-spacing: .06em; text-transform: uppercase; color: var(--muted); text-decoration: none; padding: 2px 0; }
    .sn-hub:hover { color: var(--green); }
    .sn-hub::after { content: ' ›'; }
    .sn-top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; min-width: 0; }
    .sn-extra { font-size: 13.5px; font-weight: 600; color: var(--green); text-decoration: none; }
    .sn-extra:hover { text-decoration: underline; text-underline-offset: 3px; }
    .sn-row { position: relative; min-width: 0; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 8px; }
    .sn-card { display: grid; gap: 1px; min-width: 0; padding: 10px 14px 11px; border: 1px solid var(--line-strong); border-radius: var(--radius);
      color: var(--ink); text-decoration: none; transition: border-color .15s, box-shadow .15s, background-color .15s, color .15s; }
    .sn-card:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    /* The chosen card wears the section's colour (--sec, set from sections.ts); hover stays the site's green, as on every link. */
    .sn-card.on { border-color: var(--sec, var(--green)); background: var(--sec-band, var(--green-soft)); box-shadow: 0 0 0 1px var(--sec, var(--green)); }
    .sn-l { display: flex; align-items: center; gap: 8px; font-size: 17px; font-weight: 600; line-height: 1.25; color: var(--green); }
    .sn-l vp-icon { font-size: 19px; color: var(--sec, var(--green)); }
    .on .sn-l { color: var(--sec, var(--green)); }
    .sn-n { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sn-n b { margin-right: 5px; font-weight: 600; color: var(--ink); }
    .on .sn-n b { color: var(--sec, var(--green)); }
    /*
     * Phones: one slim row of chips on a faint band of the section's colour, each a symbol and its name (a symbol alone said nothing
     * to a new reader), 44px to tap. Four or five names do not fit a phone: the row scrolls sideways inside itself (place() keeps the
     * chosen one in view) and fades at the edge that has more. The page title under it is not needed (see fin-head).
     */
    @media (max-width: 720px) {
      .sn { gap: 4px; margin-bottom: 14px; padding: 6px 10px 8px; border-radius: 12px; background: var(--sec-band, var(--band)); }
      .sn-hub { display: inline-flex; gap: 4px; font: 600 12.5px var(--sans); letter-spacing: 0; text-transform: none; color: var(--sec, var(--green)); }
      /* ::before is the site's larger tap area for this link (styles.css), so the arrow is ::after, moved in front. */
      .sn-hub::after { content: '‹'; order: -1; }
      .sn-extra { font-size: 12.5px; }
      .sn-row { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; overscroll-behavior-x: contain; }
      .sn-row::-webkit-scrollbar { display: none; }
      .sn-row.more { -webkit-mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); mask-image: linear-gradient(90deg, #000 calc(100% - 28px), transparent); }
      .sn-card { flex: 0 0 auto; display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 12px;
        border-color: var(--line-strong); border-radius: 10px; background: var(--surface); }
      .sn-card.on { background: var(--surface); box-shadow: inset 0 0 0 1px var(--sec, var(--green)); }
      .sn-l { gap: 6px; font-size: 13.5px; font-weight: 600; color: var(--ink); white-space: nowrap; }
      .sn-l vp-icon { font-size: 19px; color: var(--sec, var(--green)); }
      .on .sn-l { font-weight: 700; color: var(--sec, var(--green)); }
      .sn-n { display: none; }
    }
    /* Where the page has 16px gutters, the band runs edge to edge. */
    @media (max-width: 640px) { .sn { margin-inline: -16px; padding-inline: 16px; border-radius: 0; } }
    /* Phones: a detail page already has its one "‹ step back" above (docs/design.md §10.14): the strip drops its "‹ Section" so the
       page does not open on two back links. The section stays one tap away in the tab bar. */
    @media (max-width: 560px) {
      :host-context(main.has-back) .sn-hub { display: none; }
      :host-context(main.has-back) .sn-top:not(:has(.sn-extra)) { display: none; }
    }
    /*
     * The theme's strip: the neutral band, "‹ theme" with its square, nine smaller cards whose symbols keep their section's tint
     * (--ic); the chosen card stays the site's green (a theme colour is for data, never for navigation).
     */
    .tn { background: var(--band); }
    .tn .sq { display: inline-block; width: 10px; height: 10px; margin-right: 7px; border-radius: 2px; vertical-align: -1px; }
    .tn .sn-hub::after { content: none; }
    .tn .sn-hub::before { content: '‹ '; }
    /* Nine cards share one row: the symbol over the name, no note (the theme page's cards carry the numbers). */
    .tn .sn-row { gap: 6px; }
    .tn .sn-card { padding: 8px 4px 7px; background: var(--surface); }
    .tn .sn-card.on { border-color: var(--green); background: var(--green-soft); box-shadow: var(--hover-ring); }
    .tn .sn-l { flex-direction: column; gap: 3px; font-size: 13.5px; text-align: center; white-space: nowrap; }
    .tn .sn-l vp-icon { font-size: 19px; color: var(--ic, var(--green)); }
    .tn .on .sn-l { color: var(--green); }
    .tn .sn-n { display: none; }
    @media (max-width: 720px) {
      .tn { background: var(--band); }
      .tn .sn-hub { color: var(--green); }
      .tn .sn-hub::before { content: none; }
      .tn .sn-hub::after { content: '‹'; order: -1; }
      .tn .sn-row { overflow-x: auto; scrollbar-width: none; gap: 4px; }
      .tn .sn-row::-webkit-scrollbar { display: none; }
      .tn .sn-card { padding: 0 10px; }
      .tn .sn-l { flex-direction: row; gap: 6px; font-size: 13px; }
      /* Nine symbols do not fit a phone: the row scrolls (place() keeps the chosen one in view), so the chosen card never shrinks. */
      .tn .sn-card.on { flex: 0 0 auto; background: var(--surface); box-shadow: inset 0 0 0 1px var(--green); }
      .tn .sn-l vp-icon { font-size: 19px; color: inherit; }
      .tn .sn-card:not(.on) .sn-l vp-icon { color: var(--ic, inherit); }
    }
  `
})
export class SectionNavComponent implements OnDestroy {
  private readonly router = inject(Router);
  private readonly zone = inject(NgZone);
  private readonly row = viewChild<ElementRef<HTMLElement>>('row');
  private readonly summaryService = inject(SummaryService);
  private readonly activityService = inject(ActivityService);
  private readonly influenceService = inject(InfluenceService);

  private readonly url = toSignal(this.router.events.pipe(
    filter((e): e is NavigationEnd => e instanceof NavigationEnd), map(e => e.urlAfterRedirects)
  ), { initialValue: this.router.url });
  private readonly segments = computed(() => this.url().split(/[?#]/)[0].split('/').filter(Boolean).map(decodeURIComponent));
  private readonly params = computed((): Params => this.router.parseUrl(this.url()).queryParams);

  readonly here = computed(() => screenOf(this.segments()));
  readonly screens = computed((): Screen[] => this.here()?.section.screens ?? []);

  /* ---------- inside a theme: /tema/:key/<screen> shows the theme's nine screens (sections.ts THEME_STRIP) */
  readonly themeStrip = THEME_STRIP;
  /** Each section's tint, for the symbols of the theme's strip (navigation only). */
  readonly tint = Object.fromEntries(Object.values(SECTIONS).map(s => [s.key, s.tint])) as Record<SectionKey, string>;
  readonly themeHere = computed(() => {
    const at = themeScreenOf(this.segments());
    const f = at ? readThemeFilter(at.key, this.params()['sub'] ?? null) : null;
    if (!at || !f?.theme) return null;
    const t = themeOf(f.theme);
    return { key: t.key, sub: f.sub, screen: at.screen, label: t.label, color: t.color };
  });
  /** The sub-theme goes with every card of the theme's strip; Contratos opens its Ministérios list, the one a theme filters. */
  readonly themeCarry = computed((): Record<string, Params> => {
    const sub = this.themeHere()?.sub ?? null;
    return Object.fromEntries(THEME_STRIP.map(s => [s.key, { sub, ...(s.key === 'contratos' ? { lista: 'ministerios' } : {}) }]));
  });

  /* ---------- the numbers on the cards: only from files the screen already has, or the small summary. */
  private readonly summary = toSignal(toObservable(computed(() => this.here()?.section.key === 'parlamento')).pipe(
    switchMap(on => on ? this.summaryService.file$ : of(undefined))
  ));
  /** Iniciativas' total is in activity.json (MBs): read only on the two lists that load it anyway. */
  /** Influência's screens all read influencia.json (registo-ue.json only on its own screen): the counts come from the same files. */
  private readonly influence = toSignal(toObservable(computed(() => this.here()?.section.key === 'influencia')).pipe(
    switchMap(on => on ? this.influenceService.optional$ : of(null))
  ));
  private readonly eu = toSignal(toObservable(computed(() => this.here()?.screen.key === 'registo-ue')).pipe(
    switchMap(on => on ? this.influenceService.eu$ : of(null))
  ));
  private readonly activity = toSignal(toObservable(computed(() => ['votacoes', 'iniciativas'].includes(this.here()?.screen.key ?? ''))).pipe(
    switchMap(on => on ? this.activityService.file$ : of(undefined))
  ));
  readonly counts = computed((): Record<string, string> => {
    const s = this.summary()?.numbers, a = this.activity(), n = (x: number) => x.toLocaleString('pt-PT');
    const out: Record<string, string> = {};
    if (s) { out['partidos'] = n(s.parties.value); out['deputados'] = n(s.seats.value); out['votacoes'] = n(s.votes.value); }
    if (a?.initiatives) out['iniciativas'] = n(Object.keys(a.initiatives).length);
    const inf = this.influence(), eu = this.eu();
    if (inf) {
      out['audiencias'] = n(inf.audiencias.length); out['audicoes'] = n(inf.audicoes.length);
      out['pareceres'] = n(new Set(inf.opinions.map(o => o.ini)).size); out['consultas'] = n(inf.consultations.length);
    }
    if (eu) out['registo-ue'] = n(eu.rows.length);
    return out;
  });

  /**
   * Votações ⇄ Iniciativas keep theme, search, signing deputy, order, author (?partido= on /iniciativas, ?autor= on /votacoes, where
   * ?partido= is how a party voted), "laws only" (?tipo=leis / ?tipo=lei) and "approved in the final overall vote". Month and dates
   * do not go across: on /votacoes they are the vote's date, on /iniciativas the date the initiative came in.
   */
  /*
   * Every screen of the section also keeps the theme (?tema=, ?sub=, docs/design.md §6.6 "It travels"): a reader who chose Saúde
   * stays in Saúde from screen to screen until they clear it. A screen that cannot be filtered keeps it in its address and says so.
   */
  readonly carry = computed((): Partial<Record<string, Params>> => {
    const h = this.here(), key = h?.screen.key, p = this.params();
    const theme = p['tema'] ? pick(p, ['tema', 'sub']) : null;
    const out: Partial<Record<string, Params>> = theme ? Object.fromEntries((h?.section.screens ?? []).map(s => [s.key, theme])) : {};
    if (key !== 'votacoes' && key !== 'iniciativas') return out;
    const common = pick(p, ['tema', 'sub', 'q', 'deputado', 'ordem']);
    const final = p['resultado'] === 'final-aprovado' ? 'final-aprovado' : null;
    return key === 'votacoes'
      ? { ...out, iniciativas: { ...common, partido: p['autor'] ?? null, resultado: final, tipo: p['tipo'] === 'lei' ? 'leis' : null } }
      : { ...out, votacoes: { ...common, autor: p['partido'] ?? null, resultado: final, tipo: p['tipo'] === 'leis' ? 'lei' : null } };
  });

  /* ---------- keep the chosen card in view */
  readonly ready = signal(false);
  /** Phones: the row has more chips past its right edge (it fades there). */
  readonly more = signal(false);
  private readonly onResize = () => this.place();

  constructor() {
    effect(() => {
      this.here(); this.screens(); this.themeHere();
      // After the row has its new classes and cards.
      queueMicrotask(() => requestAnimationFrame(() => this.place()));
    });
    afterNextRender(() => this.zone.runOutsideAngular(() => addEventListener('resize', this.onResize, { passive: true })));
  }

  ngOnDestroy(): void { removeEventListener('resize', this.onResize); }

  edge(): void {
    const row = this.row()?.nativeElement;
    const more = !!row && row.scrollLeft + row.clientWidth < row.scrollWidth - 4;
    if (more !== this.more()) this.more.set(more);
  }

  private place(): void {
    const row = this.row()?.nativeElement, key = this.here()?.screen.key ?? this.themeHere()?.screen;
    const card = row?.querySelector<HTMLElement>(`[data-key="${key}"]`);
    if (!row || !card) { this.ready.set(false); return; }
    // Bring the chosen card into view on a phone, without moving the page.
    if (row.scrollWidth > row.clientWidth) {
      const target = card.offsetLeft - 16;
      if (target < row.scrollLeft || card.offsetLeft + card.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: target, behavior: this.ready() ? 'smooth' : 'auto' });
    }
    this.edge();
    // The first placement jumps; every one after it slides.
    if (!this.ready()) requestAnimationFrame(() => this.zone.run(() => this.ready.set(true)));
  }
}

function pick(p: Params, keys: string[]): Params {
  return Object.fromEntries(keys.map(k => [k, p[k] ?? null]));
}
