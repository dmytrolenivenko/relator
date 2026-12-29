import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { filter, forkJoin, of, switchMap, take } from 'rxjs';
import { NO_THEME_FILTER, THEME_SUBS, ThemeFilter, matchesMinistry, ministryArea, readThemeFilter, themeFilterOn, themeFilterParams, THEMES } from '../../core/site/themes';
import { ThemeActiveComponent, ThemePickComponent } from '../../shared/theme-pick.component';
import { DerivedService } from '../../core/data/derived.service';
import { EventsService } from '../../core/data/events.service';
import { FollowService } from '../../core/reader/follow.service';
import { Follow, FollowKind, FollowLine, followKey, linesFor } from '../../core/reader/follow-rules';
import { Entity } from '../../core/models/derived.models';
import { pageTitle } from '../../core/site/page-title';
import { partyColor } from '../../core/site/party-colors';
import { RowListComponent } from '../../shared/list-row/row-list.component';
import { ListRow } from '../../shared/list-row/list-row';
import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { MoreComponent } from '../../shared/ui/more.component';
import { erRow, nameFact } from '../financas/er-row';
import { baseId, ptDate } from '../barometro/barometro.util';
import { eurS } from '../financas/fin-format';
import { FlowComponent, FlowLink, FlowNode } from '../../shared/viz/flow.component';
import { MonthItem, MonthStackComponent } from '../../shared/viz/month-stack.component';
import { MONTHS_SHORT } from '../../core/format';
import { AvisosService } from '../../core/reader/avisos.service';
import { AvisosState, onlyHere } from '../../core/reader/avisos-rules';
import { AvisosFormComponent } from './avisos-form.component';

interface NewContract {
  id: string;
  euros: number;
  published: string;
  /** "como comprador" / "como adjudicatário". */
  side: string;
  /** The other side's name when it has a page; null prints "entidade sem página". */
  counterpart: { nif: string; name: string } | null;
  url: string;
}

interface FollowedEntity {
  nif: string;
  name: string;
  /** The page's own name, when the entity has a page. */
  page: boolean;
  news: NewContract[];
}

/** A followed party, law or theme with its lines from the events. */
interface FollowedRow { f: Follow; link: string[]; lines: FollowLine[]; novo: number }

/** The Parliament kinds, in the order of the page, with their heading. */
const PARL: readonly { kind: FollowKind; title: string }[] = [
  { kind: 'partido', title: 'Partidos' },
  { kind: 'deputado', title: 'Deputados' },
  { kind: 'iniciativa', title: 'Leis e iniciativas' },
  { kind: 'tema', title: 'Temas' }
];
/** Lines shown per follow before «Mostrar mais». */
const LINES = 5;
/** Days of events read (the folder keeps 90). */
const WITHIN = 30;

/**
 * Seguir: what is new in what this browser follows. The list lives in localStorage (FollowService) and is read here only; nothing is
 * sent anywhere. Parties, laws and themes: the lines of the day's events (data/events/, tools/events.mjs) of the last 30 days, "Novo" =
 * a day file Relator wrote after the last visit (the day Relator saw the change, not the official date). Companies and bodies: their
 * contracts, "novo" = published after the day of the last visit, from the monthly files. The last-visit time is read first, shown, and
 * only then moved to now. Plan: docs/ToDo/plano-seguir-email.md §1, F2.
 * The same screen is the private page /eu/<token> (eu.component.ts, F4): `eu` set = the server's state; the heading is «A sua página», a
 * follow the server does not hold is marked «Só neste aparelho», and the page's own blocks go in [eu-top] and [eu-end].
 */
@Component({
  selector: 'vp-follow-page',
  standalone: true,
  imports: [AvisosFormComponent, RouterLink, RowListComponent, FlowComponent, MonthStackComponent, ThemePickComponent, ThemeActiveComponent, SectionHeadComponent, MoreComponent],
  template: `
    <header class="head">
      <h1>{{ eu() ? 'A sua página' : 'Seguir' }}</h1>
    </header>
    <ng-content select="[eu-top]" />

    @if (follow.follows().length === 0) {
      <section class="empty">
        <p>Ainda não segue nada. Abra a página de um partido, de uma lei, de um tema ou de uma empresa e clique em «Seguir».</p>
        <ul class="doors">
          <li><a routerLink="/partidos">Partidos</a></li>
          <li><a routerLink="/iniciativas">Leis e iniciativas</a></li>
          <li><a routerLink="/temas">Temas</a></li>
          <li><a routerLink="/entidades">Empresas e organismos</a></li>
        </ul>
        <p class="hint">Só neste aparelho.</p>
      </section>
    } @else if (ready()) {
      <p class="hint">
        @if (newCount()) { <b class="new-n">{{ newCount() === 1 ? '1 novidade' : newCount() + ' novidades' }} {{ sinceEmail() ? 'desde o último email' : 'desde a última visita' }}.</b> }
        @if (avisos.link()) { A lista está neste navegador e na sua página, para os avisos por email. }
        @else { A lista fica só neste navegador; só é enviada se pedir os avisos por email. }
      </p>

      @for (g of parl(); track g.kind) {
        <section class="grp" [attr.aria-labelledby]="'h-' + g.kind">
          <vp-section-head [id]="'h-' + g.kind" [title]="g.title" [note]="g.rows.length + ''" />
          <ul class="follows">
            @for (r of g.rows; track r.f.ref) {
              <li class="fl">
                <div class="fl-h">
                  <a class="go-t fl-n" [routerLink]="r.link">
                    @if (r.f.kind === 'partido') { <span class="ptag"><i [style.background]="color(r.f.ref)"></i>{{ r.f.ref }}</span> }
                    @if (r.f.kind === 'tema') { <i class="sq" aria-hidden="true" [style.background]="themeColor(r.f.ref)"></i> }
                    {{ r.f.name }}<span class="go" aria-hidden="true">›</span></a>
                  @if (here().has(r.f.kind + ':' + r.f.ref)) { <span class="fl-here" title="Não está na lista dos avisos por email">Só neste aparelho</span> }
                  <button type="button" class="od-btn" (click)="follow.flip(r.f.kind, r.f.ref, r.f.name)">Deixar de seguir</button>
                </div>
                @if (r.lines.length) {
                  <ol class="ev">
                    @for (l of shownLines(r); track $index) {
                      <li class="ev-r" [class.novo]="l.novo">
                        <span class="ev-d">@if (l.novo) { <b class="ev-new">Novo</b> }{{ ptDate(l.day) }}</span>
                        <span class="ev-t">{{ l.text }}</span>
                        <span class="ev-l">
                          @if (l.ini && r.f.kind !== 'iniciativa') { <a [routerLink]="['/iniciativa', l.ini]">Ver a iniciativa ›</a> }
                          @if (l.url) { <a [href]="l.url" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (página oficial, abre noutro separador)</span></a> }
                        </span>
                      </li>
                    }
                  </ol>
                  @if (r.lines.length > lines) {
                    <vp-more mode="all" [shown]="lines" [total]="r.lines.length" [expanded]="open().has(r.f.kind + ':' + r.f.ref)" (more)="toggleOpen(r)" />
                  }
                } @else {
                  <p class="hint">Sem novidades nos últimos {{ within }} dias.</p>
                }
              </li>
            }
          </ul>
        </section>
      }

      @if (follow.entities().length) {
        @let list = rows()!;
        <section class="grp" aria-labelledby="h-entidade">
          <vp-section-head id="h-entidade" title="Empresas e organismos" [note]="list.length + ''" />
          <p class="hint">Dados publicados em {{ ptDate(day()) }}; a lista atualiza-se uma vez por semana, à segunda-feira. Os contratos aparecem no Portal BASE com atraso.</p>
          @if (!seenDay) { <p class="hint">Sem novidades desde que começou a seguir.</p> }
          <div class="theme-field"><span class="theme-label">Tema</span>
            <vp-theme-pick [value]="themeF()" [counts]="themeCounts()" (themeChange)="setTheme($event)" />
          </div>
          @if (themeOn()) {
            <p class="hint"><vp-theme-active [value]="themeF()" (clear)="setTheme(noTheme)" />
              {{ shown().length }} de {{ list.length }}.
              @if (unknown()) { {{ unknown() === 1 ? '1 não tem tema conhecido' : unknown() + ' não têm tema conhecido' }} (só um organismo de um ministério tem tema) e só {{ unknown() === 1 ? 'aparece' : 'aparecem' }} em «Todos os temas». }
            </p>
          }
          <!-- What the ones you follow have at stake: when their contracts end, and with whom the money moves. -->
          @if (endings().length) {
            <section class="vis" aria-labelledby="h-end">
              <h2 id="h-end">Quando terminam os seus contratos <span class="n">os próximos de cada um</span></h2>
              <vp-month-stack [months]="endings()" label="Contratos a terminar de quem segue, mês a mês" />
            </section>
          }
          @if (fan().links.length) {
            <section class="vis" aria-labelledby="h-fan">
              <h2 id="h-fan">Com quem negoceiam <span class="n">por valor, 2025 e 2026</span></h2>
              <vp-flow [left]="fan().left" [right]="fan().right" [links]="fan().links" leftCaption="Quem segue" rightCaption="Com quem negoceiam" [height]="fan().h" label="Quem segue e as entidades com que mais negoceia" />
            </section>
          }
          <ul class="follows">
            @for (f of shown(); track f.nif) {
              <li class="fl">
                <div class="fl-h">
                  @if (f.page) { <a class="go-t fl-n" [routerLink]="['/entidade', f.nif]">{{ f.name }}<span class="go" aria-hidden="true">›</span></a> } @else { <span class="go-t fl-n">{{ f.name }}</span> }
                  <button type="button" class="od-btn" (click)="follow.toggle(f.nif, f.name)">Deixar de seguir</button>
                </div>
                @if (f.news.length) {
                  <h3>Novos desde a última visita <span class="n">({{ f.news.length }})</span></h3>
                  <vp-row-list [rows]="newsRows(f.news)" label="Novos contratos" />
                } @else {
                  <p class="hint">Sem novidades desde a última visita.</p>
                }
              </li>
            } @empty {
              <li class="hint">Nenhum dos que segue é deste tema.</li>
            }
          </ul>
        </section>
      }
      @if (!eu()) { <vp-avisos-form /> }
    } @else {
      <p class="loading" data-loading>A carregar…</p>
    }
    <ng-content select="[eu-end]" />
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
    .head { display: grid; gap: 10px; padding-top: 8px; }
    .theme-field { width: min(100%, 320px); }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); font-weight: 600; line-height: 1.05; letter-spacing: -.02em; }
    .hint { margin: 0; font-size: 14px; color: var(--muted); max-width: 70ch; }
    .new-n { color: var(--ink); font-weight: 600; }
    .loading { margin: 0; color: var(--muted); }
    .empty { display: grid; gap: 12px; }
    .empty p { margin: 0; max-width: 64ch; }
    .doors { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
    .doors a { display: inline-flex; align-items: center; min-height: 40px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 6px;
      background: var(--surface); font: 600 14px var(--sans); color: var(--green); text-decoration: none; }
    .doors a:hover, .doors a:focus-visible { border-color: var(--green); box-shadow: var(--hover-ring); }
    @media (max-width: 560px) {
      .head h1 { font-size: 28px; }
      .empty { gap: 14px; padding: 20px 16px; border-radius: var(--radius); background: var(--band); }
      .doors { display: grid; grid-template-columns: 1fr 1fr; }
      .doors a { justify-content: center; min-height: 48px; }
    }
    .grp { display: grid; gap: 10px; min-width: 0; }
    .follows { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line-strong); }
    .fl { display: grid; gap: 10px; padding: 14px 0 16px; border-bottom: 1px solid var(--line); min-width: 0; }
    .fl-h { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; }
    .fl-n { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; color: var(--ink); text-decoration: none; min-width: 0; }
    a.fl-n:hover { color: var(--green); }
    .fl-n .go { margin-left: 0; color: var(--green); }
    .fl-n .ptag { font-size: 13px; }
    .fl-here { margin-right: auto; padding: 1px 8px; border-radius: 4px; background: var(--band); color: var(--muted); font-size: 12px; font-weight: 600; }
    .sq { width: 12px; height: 12px; border-radius: 3px; flex: none; }
    h3 { margin: 0; font-size: 15px; font-weight: 600; }
    h2 .n, h3 .n { font-weight: 400; color: var(--muted); }
    .vis { display: grid; gap: 10px; min-width: 0; }
    .vis h2 { margin: 0; font-size: 20px; }
    /* The event lines: date (and «Novo»), the generated sentence, the links; hairlines, no boxes (design.md §3). */
    .ev { list-style: none; margin: 0; padding: 0; display: grid; }
    .ev-r { display: grid; grid-template-columns: 148px minmax(0, 1fr); gap: 2px 14px; padding: 8px 0; border-top: 1px solid var(--line); font-size: 14px; line-height: 1.45; }
    .ev-r:first-child { border-top: 0; }
    .ev-d { color: var(--muted); font-variant-numeric: tabular-nums; display: flex; align-items: baseline; gap: 6px; flex-wrap: nowrap; white-space: nowrap; }
    .ev-new { padding: 0 6px; border-radius: 4px; background: var(--green-soft); color: var(--green); font-size: 12px; font-weight: 700; }
    .ev-t { color: var(--ink); overflow-wrap: anywhere; }
    .ev-r.novo .ev-t { font-weight: 600; }
    .ev-l { grid-column: 2; display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 13px; font-weight: 600; }
    .ev-l a { color: var(--green); }
    @media (max-width: 560px) {
      .ev-r { grid-template-columns: minmax(0, 1fr); }
      .ev-l { grid-column: 1; }
    }
    a:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 3px; }
  `
})
export class FollowComponent {
  private readonly derived = inject(DerivedService);
  private readonly events = inject(EventsService);
  readonly follow = inject(FollowService);
  readonly avisos = inject(AvisosService);
  /** Set on /eu/<token>: the server's state (eu.component.ts). */
  readonly eu = input<AvisosState | null>(null);
  /** On /eu: the follows of this browser the server does not hold (kind:ref). */
  readonly here = computed(() => { const e = this.eu(); return e ? onlyHere(this.follow.follows(), e.follows) : new Set<string>(); });
  /** Contracts published since the last visit, as rows of the shared list (the official page is BASE). */
  newsRows(news: { id: string; euros: number; published: string; side: string; url: string; counterpart?: { nif: string; name: string } | null }[]): ListRow[] {
    return news.map(c => erRow({
      key: c.id, title: 'Contrato ' + c.side, official: [{ href: c.url, label: 'Página oficial (BASE)' }], date: c.published, id: 'Novo',
      sub: c.counterpart ? 'com ' + c.counterpart.name : 'com entidade sem página', euros: c.euros, word: 'valor',
      facts: c.counterpart ? [nameFact('Com', c.counterpart.name, c.counterpart.nif)] : []
    }));
  }
  readonly ptDate = ptDate;
  readonly color = partyColor;
  readonly themeColor = (k: string): string => THEMES.find(t => t.key === k)?.color ?? 'var(--line-strong)';
  readonly lines = LINES;
  readonly within = WITHIN;

  private readonly title = pageTitle(() => this.eu() ? 'A sua página' : 'Seguir');

  /** The previous visit, read before anything on this page can move it. Empty = nothing is "new". */
  private readonly seenAt = this.follow.seen();
  /** Its day, for the contracts (published dates are days). */
  readonly seenDay = this.seenAt.slice(0, 10);

  /* ---------- Parties, laws, themes: the events */
  private readonly wantsEvents = computed(() => this.follow.follows().some(f => f.kind !== 'entidade'));
  /** The day files of the last 30 days, fetched only once a party, law or theme is followed; [] when there are none. */
  private readonly eventDays = toSignal(toObservable(this.wantsEvents).pipe(
    filter(Boolean), take(1), switchMap(() => this.events.recent$(new Date().toISOString().slice(0, 10), WITHIN))
  ));
  /** On /eu, after an email: «Novo» = after the last email's day (what that email could not hold); else the last visit. */
  readonly sinceEmail = computed(() => this.eu()?.lastSentDay ?? null);
  private readonly lineMap = computed(() => { const d = this.sinceEmail(); return linesFor(this.eventDays() ?? [], this.follow.follows(), d ? `${d}T23:59:59.999Z` : this.seenAt); });
  readonly parl = computed(() => {
    const m = this.lineMap(), all = this.follow.follows();
    return PARL.map(g => ({
      ...g,
      rows: all.filter(f => f.kind === g.kind).map((f): FollowedRow => {
        const lines = m.get(followKey(f)) ?? [];
        return { f, link: linkOf(f), lines, novo: lines.filter(l => l.novo).length };
      })
    })).filter(g => g.rows.length);
  });
  readonly newCount = computed(() => this.parl().reduce((t, g) => t + g.rows.reduce((s, r) => s + r.novo, 0), 0) + (this.rows() ?? []).reduce((t, r) => t + r.news.length, 0));
  /** The follows whose lines are all shown (kind:ref). */
  readonly open = signal<ReadonlySet<string>>(new Set());
  shownLines(r: FollowedRow): FollowLine[] { return this.open().has(followKey(r.f)) ? r.lines : r.lines.slice(0, LINES); }
  toggleOpen(r: FollowedRow): void { const k = followKey(r.f), s = new Set(this.open()); if (s.has(k)) s.delete(k); else s.add(k); this.open.set(s); }

  /** Everything this page waits for: the events when a party, law or theme is followed, the contracts when a company or body is. */
  readonly ready = computed(() => (!this.wantsEvents() || this.eventDays() !== undefined) && (!this.follow.entities().length || this.rows() !== null));

  /* ---------- Companies and bodies: the contracts */
  private readonly index = toSignal(this.derived.index$);

  /** One entity per follow (null = no page), undefined while loading. */
  private readonly entities = toSignal(toObservable(this.follow.entities).pipe(
    switchMap(list => list.length ? forkJoin(list.map(f => this.derived.entity$(f.nif))) : of([] as (Entity | null)[]))
  ));

  /** The names index (~1 MB) only labels new contracts: fetched once a followed entity has one newer than the last visit. */
  private readonly needNames = computed(() => !!this.seenDay && (this.entities() ?? []).some(e =>
    [e?.buyer, e?.supplier].some(v => (v?.recent ?? []).some(r => r.published > this.seenDay))));
  private readonly pages = toSignal(toObservable(this.needNames).pipe(filter(Boolean), take(1), switchMap(() => this.derived.entityIndex$)));

  /** The oldest publication day among the files behind the followed pages (R18). */
  readonly day = computed(() => {
    const dates = this.index()?.sourceDates ?? {};
    const ids = new Set((this.entities() ?? []).flatMap(e => e?.sources ?? []).map(baseId));
    const days = [...ids].map(i => dates[i]).filter((d): d is string => !!d).sort();
    return days[0] ?? this.index()?.asOf ?? null;
  });

  readonly rows = computed((): FollowedEntity[] | null => {
    const ents = this.entities(), pages = this.pages(), list = this.follow.entities();
    if (!ents || (this.needNames() && pages === undefined) || ents.length !== list.length) return null;
    const names = new Map(pages ?? []);
    return list.map((f, i) => {
      const e = ents[i];
      const news: NewContract[] = [];
      if (e && this.seenDay) {
        for (const [side, view] of [['como comprador', e.buyer], ['como adjudicatário', e.supplier]] as const) {
          for (const r of view?.recent ?? []) {
            if (r.published <= this.seenDay) continue;
            const name = names.get(r.counterpartNif);
            news.push({
              id: r.id, euros: r.euros, published: r.published, side,
              counterpart: name ? { nif: r.counterpartNif, name } : null,
              url: `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${r.id}`
            });
          }
        }
        news.sort((a, b) => a.published < b.published ? 1 : a.published > b.published ? -1 : Number(a.id) - Number(b.id));
      }
      return { nif: f.nif, name: e?.name ?? f.name, page: !!e, news };
    });
  });

  /**
   * The theme filter of the companies and bodies (docs/design.md §6.6), ?tema=&sub= in the address. A followed page has a theme only as
   * a public body under a ministry (tutelas.json → the ministry's budget area); a company, or a body with no ministry, has none and shows
   * only under "Todos os temas". The charts above the list follow the filter too.
   */
  readonly themeF = signal<ThemeFilter>(NO_THEME_FILTER);
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));
  readonly noTheme = NO_THEME_FILTER;
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  /** Each public buyer's ministry (~150 KB), fetched only once a company or body is followed. */
  private readonly tutelas = toSignal(toObservable(computed(() => this.follow.entities().length > 0)).pipe(
    filter(Boolean), take(1), switchMap(() => this.derived.tutelas$)
  ));
  private ministryOf(nif: string): string | null {
    const t = this.tutelas(), i = t?.buyers[nif];
    return t && i !== undefined ? t.ministries[i]?.name ?? null : null;
  }
  /** The sub-theme of a followed page, through its ministry's area; undefined = no theme known. */
  private subOf(nif: string) {
    const m = this.ministryOf(nif), a = m ? ministryArea(m) : null;
    return a ? THEME_SUBS.find(s => s.area === a) : undefined;
  }
  readonly shown = computed(() => {
    const f = this.themeF(), list = this.rows() ?? [];
    return themeFilterOn(f) ? list.filter(r => matchesMinistry(this.ministryOf(r.nif), f)) : list;
  });
  private readonly shownNifs = computed(() => new Set(this.shown().map(r => r.nif)));
  /** Followed pages with no theme known: hidden under a theme, said in one line. */
  readonly unknown = computed(() => (this.rows() ?? []).filter(r => !this.subOf(r.nif)).length);
  readonly themeCounts = computed(() => {
    const m = new Map<string, number>();
    for (const r of this.rows() ?? []) {
      const s = this.subOf(r.nif);
      if (s) for (const k of [s.theme, `${s.theme}:${s.key}`]) m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  });
  setTheme(f: ThemeFilter): void {
    this.themeF.set(f);
    void this.router.navigate([], { queryParams: themeFilterParams(f), queryParamsHandling: 'merge', replaceUrl: true });
  }
  constructor() {
    // ?tema=&sub= (an old ?tema=<committee> or ?comissao=<code> is read as its sub-theme).
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(q => this.themeF.set(readThemeFilter(q.get('tema'), q.get('sub'), q.get('comissao'))));
  }

  /** When the contracts of the followed pages end (the next few of each), by month and way of awarding. */
  readonly endings = computed((): MonthItem[] => {
    const by = new Map<string, number[]>(), shown = this.shownNifs();
    for (const e of (this.entities() ?? []).filter(x => x && shown.has(x.nif))) for (const v of [e?.buyer, e?.supplier]) for (const r of v?.ending?.rows ?? []) {
      const m = r.end.slice(0, 7), a = by.get(m) ?? [0, 0, 0, 0];
      a[r.kind] += r.euros; by.set(m, a);
    }
    return [...by].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, v]) => ({ key: k, label: `${MONTHS_SHORT[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`, values: v, text: eurS(v.reduce((t, x) => t + x, 0)) }));
  });
  /** The followed on the left, their biggest counterparts on the right; plain ribbons, by amount only. */
  readonly fan = computed((): { left: FlowNode[]; right: FlowNode[]; links: FlowLink[]; h: number } => {
    const shown = this.shownNifs(), ents = (this.entities() ?? []).filter((e): e is Entity => !!e && shown.has(e.nif));
    const right = new Map<string, FlowNode>(), links: FlowLink[] = [], left: FlowNode[] = [];
    for (const e of ents) {
      const v = [e.buyer, e.supplier].filter(x => !!x).sort((a, b) => (b!.counterparts[0]?.euros ?? 0) - (a!.counterparts[0]?.euros ?? 0))[0];
      const cs = (v?.counterparts ?? []).filter(c => !c.removed && c.nif && c.euros > 0).slice(0, 3);
      const total = cs.reduce((t, c) => t + c.euros, 0);
      if (!total) continue;
      left.push({ key: e.nif, label: e.name, value: total, text: eurS(total) });
      for (const c of cs) {
        const n = right.get(c.nif!) ?? { key: c.nif!, label: c.name ?? '', value: 0, text: '' };
        n.value += c.euros; n.text = eurS(n.value); right.set(c.nif!, n);
        links.push({ l: e.nif, r: c.nif!, value: c.euros, tone: 0 });
      }
    }
    return { left, right: [...right.values()].sort((a, b) => b.value - a.value), links, h: Math.min(520, 120 + 36 * Math.max(left.length * 3, right.size)) };
  });

  private marked = false;
  /** Moves the last visit to now, once per visit, after the page above has been drawn with the old value. */
  private readonly mark = effect(() => {
    if (!this.ready() || this.marked) return;
    this.marked = true;
    untracked(() => setTimeout(() => this.follow.markSeen(), 0));
  });
}

/** Where a followed party, deputy, law or theme opens. */
function linkOf(f: Follow): string[] {
  return f.kind === 'partido' ? ['/partido', f.ref.toLowerCase()] : f.kind === 'deputado' ? ['/deputado', f.ref] : f.kind === 'iniciativa' ? ['/iniciativa', f.ref] : f.kind === 'tema' ? ['/tema', f.ref] : ['/entidade', f.ref];
}
