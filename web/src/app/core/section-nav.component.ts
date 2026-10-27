import { Component, ElementRef, NgZone, OnDestroy, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Params, Router, RouterLink } from '@angular/router';
import { filter, map, of, switchMap } from 'rxjs';
import { ActivityService } from './activity.service';
import { Screen, screenOf } from './sections';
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
  imports: [RouterLink],
  template: `
    @if (here(); as h) {
      <nav class="sn" [attr.aria-label]="h.section.label">
        <div class="sn-top">
          <a class="sn-hub" [routerLink]="h.section.hub" [style.view-transition-name]="'vt-sec-' + h.section.key">{{ h.section.label }}</a>
          @if (h.section.extra; as x) { <a class="sn-extra" [routerLink]="x.link">♡ {{ x.label }}</a> }
        </div>
        <div #row class="sn-row" [class.ready]="ready()">
          @for (s of screens(); track s.key) {
            <a class="sn-card" [routerLink]="s.link" [queryParams]="carry()[s.key] ?? null" [attr.data-key]="s.key"
               [class.on]="s.key === h.screen.key" [attr.aria-current]="s.key === h.screen.key ? 'page' : null">
              <span class="sn-l">{{ s.label }}</span>
              <span class="sn-n">@if (counts()[s.key]; as n) { <b>{{ n }}</b> }{{ s.note }}</span>
            </a>
          }
        </div>
      </nav>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    /* min-width 0 all the way down: on a phone the row scrolls inside itself and must never widen the page. */
    .sn { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; min-width: 0; margin-bottom: 22px; }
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
    .sn-card.on { border-color: var(--green); background: var(--green-soft); box-shadow: var(--hover-ring); }
    .sn-l { font-size: 17px; font-weight: 600; line-height: 1.25; color: var(--green); }
    .sn-n { font-size: 12.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sn-n b { margin-right: 5px; font-weight: 600; color: var(--ink); }
    .on .sn-n b { color: var(--green); }
    /* Phones: no sideways scroll (it always left a card cut off at an edge). The cards wrap to a second row where they must,
       names only: the grey line under each name does not fit a phone, and the page title right below says the same. */
    @media (max-width: 720px) {
      .sn { margin-bottom: 16px; }
      .sn-row { display: flex; flex-wrap: wrap; gap: 8px; }
      /* Four screens (Parlamento): one row where they fit; on narrower phones two by two, never three and one left alone. */
      .sn-row:has(> :nth-child(4):last-child) { flex-wrap: nowrap; }
      .sn-row:has(> :nth-child(4):last-child) > .sn-card { padding-inline: 10px; }
      .sn-card { flex: 1 1 auto; justify-content: center; min-height: 40px; padding: 6px 14px; text-align: center; align-content: center; border-color: var(--line); border-radius: 999px; }
      .sn-card.on { background: var(--green); border-color: var(--green); box-shadow: none; }
      .sn-card.on .sn-l { color: #fff; }
      .sn-n { display: none; }
      .sn-l { font-size: 14.5px; }
    }
    @media (max-width: 380px) { .sn-row:has(> :nth-child(4):last-child) { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); } }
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
  readonly carry = computed((): Partial<Record<string, Params>> => {
    const key = this.here()?.screen.key, p = this.params();
    if (key !== 'votacoes' && key !== 'iniciativas') return {};
    const common = pick(p, ['tema', 'q', 'deputado', 'ordem']);
    const final = p['resultado'] === 'final-aprovado' ? 'final-aprovado' : null;
    return key === 'votacoes'
      ? { iniciativas: { ...common, partido: p['autor'] ?? null, resultado: final, tipo: p['tipo'] === 'lei' ? 'leis' : null } }
      : { votacoes: { ...common, autor: p['partido'] ?? null, resultado: final, tipo: p['tipo'] === 'leis' ? 'lei' : null } };
  });

  /* ---------- keep the chosen card in view */
  readonly ready = signal(false);
  private readonly onResize = () => this.place();

  constructor() {
    effect(() => {
      this.here(); this.screens();
      // After the row has its new classes and cards.
      queueMicrotask(() => requestAnimationFrame(() => this.place()));
    });
    afterNextRender(() => this.zone.runOutsideAngular(() => addEventListener('resize', this.onResize, { passive: true })));
  }

  ngOnDestroy(): void { removeEventListener('resize', this.onResize); }

  private place(): void {
    const row = this.row()?.nativeElement, key = this.here()?.screen.key;
    const card = row?.querySelector<HTMLElement>(`[data-key="${key}"]`);
    if (!row || !card) { this.ready.set(false); return; }
    // Bring the chosen card into view on a phone, without moving the page.
    if (row.scrollWidth > row.clientWidth) {
      const target = card.offsetLeft - 16;
      if (target < row.scrollLeft || card.offsetLeft + card.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: target, behavior: this.ready() ? 'smooth' : 'auto' });
    }
    // The first placement jumps; every one after it slides.
    if (!this.ready()) requestAnimationFrame(() => this.zone.run(() => this.ready.set(true)));
  }
}

function pick(p: Params, keys: string[]): Params {
  return Object.fromEntries(keys.map(k => [k, p[k] ?? null]));
}
