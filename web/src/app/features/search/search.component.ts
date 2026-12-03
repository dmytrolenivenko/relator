import { AfterViewInit, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { filter, switchMap, take } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AnalyticsService, NO_RESULT } from '../../core/site/analytics.service';
import { DeputiesService } from '../../core/data/deputies.service';
import { DerivedService } from '../../core/data/derived.service';
import { normaliseName } from '../../core/util/entity-name';
import { PartiesService } from '../../core/data/parties.service';
import { fold } from '../../core/util/text';
import { InfluenceService } from '../../core/data/influence.service';
import { Law, inForce, lawsOf } from '../influencia/laws';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { todayIso } from '../influencia/influencia.util';
import { VotesService } from '../../core/data/votes.service';
import { ptDate } from '../votes/vote-receipts';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { OpenRowDirective } from '../../shared/open-row.directive';
import { ListRow } from '../../shared/list-row/list-row';
import { voteRow } from '../votes/vote-row';
import { lawRow } from '../influencia/law-row';
import { Vote } from '../../core/models/vote.models';
import { NO_THEME_FILTER, THEMES, THEME_SUBS, ThemeFilter, committeeCode, matchesCommitteeName, matchesMinistry, ministryArea, readThemeFilter, subOfCommittee, themeFilterOn, themeFilterParams } from '../../core/site/themes';
import { ThemeActiveComponent, ThemePickComponent } from '../../shared/theme-pick.component';

/** The theme picker's keys an item counts under ('social', 'social:saude'), from its sub-theme. */
const pickKeys = (s: { theme: string; key: string } | undefined): string[] => s ? [s.theme, `${s.theme}:${s.key}`] : [];

/** Votes shown here; the rest are one click away on /votacoes with the same search. */
const VOTE_LIMIT = 15;
/** Companies and bodies shown here (alphabetical, never ranked). */
const ENTITY_LIMIT = 15;
/** Laws shown here (newest record first, as on /leis); the rest are one click away there with the same search. */
const LAW_LIMIT = 10;

/**
 * One search box for parties, deputies, votes, companies and public bodies, and laws with who was heard on them (official
 * title or number, e.g. "761/XVII", or a name heard, e.g. "Ordem dos Médicos"). The site's only search: no hub has its own.
 * Only matches text as the official files write it; no ranking of our own beyond "newest vote first".
 */
@Component({
  selector: 'vp-search',
  standalone: true,
  imports: [RouterLink, ListRowComponent, OpenRowDirective, ThemePickComponent, ThemeActiveComponent],
  template: `
    <h1>Procurar</h1>
    <label class="box">
      <span class="sr-only">Procurar partidos, deputados, votações, empresas e leis</span>
      <input #box type="search" [value]="query()" (input)="onInput($any($event.target).value)" (focus)="onFocus()"
             [placeholder]="phone ? 'Partido, deputado, lei…' : 'Partido, deputado, título ou número (ex.: habitação, 761/XVII)'" autocomplete="off">
    </label>
    <!-- Phones, before anything is typed: the lists themselves, one tap away. -->
    @if (!q()) {
      <nav class="sugg" aria-label="Ver as listas">
        <a routerLink="/partidos">Partidos</a><a routerLink="/deputados">Deputados</a><a routerLink="/votacoes">Votações</a>
        <a routerLink="/iniciativas">Iniciativas</a><a routerLink="/entidades">Empresas</a><a routerLink="/leis">Leis publicadas</a>
      </nav>
      <!-- The six themes (docs/design.md §6.2: on a phone, Temas lives here). -->
      <nav class="temas" aria-labelledby="h-temas">
        <h2 id="h-temas">Temas</h2>
        <ul class="go-rows">
          @for (t of themes; track t.key) {
            <li><a class="go-row" [routerLink]="['/tema', t.key]"><span class="go-t"><i [style.background]="t.color"></i>{{ t.label }}<span class="go" aria-hidden="true"> ›</span></span></a></li>
          }
        </ul>
      </nav>
    }

    @if (q()) {
      @if (loading()) {
        <p class="note" data-loading>A carregar…</p>
      } @else {
        <div class="filter-row">
          <div class="theme-field"><span class="theme-label">Tema</span>
            <vp-theme-pick [value]="themeF()" [counts]="themeCounts()" (themeChange)="setTheme($event)" />
          </div>
        </div>
        <p class="note" role="status"><vp-theme-active [value]="themeF()" (clear)="setTheme(noTheme)" /> {{ total() }} {{ total() === 1 ? 'resultado' : 'resultados' }} para «{{ query().trim() }}»</p>
        @if (themeOn() && hiddenNoTheme()) {
          <p class="note">{{ hiddenNoTheme() }} {{ hiddenNoTheme() === 1 ? 'resultado sem tema não aparece' : 'resultados sem tema não aparecem' }}: só as votações e leis (pela comissão) e os organismos de um ministério têm tema.</p>
        }

        @if (parties().length) {
          <section>
            <div class="section-head"><h2>Partidos <small>{{ parties().length }}</small></h2></div>
            <ul class="go-rows">
              @for (p of parties(); track p.slug) {
                <li><a class="go-row" [routerLink]="['/partido', p.slug]"><span class="go-t">{{ p.name.value }}<span class="go" aria-hidden="true"> ›</span></span><small>{{ p.code }} · {{ p.inParliament ? 'no Parlamento' : 'registado no Tribunal Constitucional' }}</small></a></li>
              }
            </ul>
          </section>
        }

        @if (deputies().length) {
          <section>
            <div class="section-head"><h2>Deputados <small>{{ deputies().length }}</small></h2></div>
            <ul class="go-rows">
              @for (d of deputies(); track d.id) {
                <li><a class="go-row" [routerLink]="['/deputado', d.id]"><span class="go-t">{{ d.name.value }}<span class="go" aria-hidden="true"> ›</span></span><small>{{ d.party.value }} · {{ d.district.value }}</small></a></li>
              }
            </ul>
          </section>
        }

        @if (entities().length) {
          <section>
            <div class="section-head"><h2>Empresas e organismos <small>{{ entities().length }}</small></h2></div>
            <ul class="go-rows">
              @for (e of entities(); track e.nif) {
                <li><a class="go-row" [routerLink]="['/entidade', e.nif]" (click)="chose(e.nif)"><span class="go-t">{{ e.name }}<span class="go" aria-hidden="true"> ›</span></span><small>NIF {{ e.nif }}</small></a></li>
              }
            </ul>
            @if (entityMatches() > entities().length) {
              <p class="note">Mostram-se {{ entities().length }} de {{ entityMatches() }}, por ordem alfabética. Escreva mais do nome ou o NIF para reduzir.</p>
            }
          </section>
        }

        @if (laws().length) {
          <section>
            <div class="section-head"><h2>Leis e quem foi ouvido <small>{{ laws().length }}</small></h2></div>
            <div class="ltab">
              <ol class="lrows">
                @for (l of laws().slice(0, lawLimit); track l.id) {
                  <li [vpOpenRow]="abrir() === 'l:' + l.id"><vp-list-row [row]="lRow(l)" [open]="abrir() === 'l:' + l.id" (toggle)="toggle('l:' + l.id)" /></li>
                }
              </ol>
            </div>
            @if (laws().length > lawLimit) {
              <a class="more" routerLink="/em-discussao" [queryParams]="moreParams()">Ver as {{ laws().length }} leis ›</a>
            }
          </section>
        }

        @if (votes().length) {
          <section>
            <div class="section-head"><h2>Votações <small>{{ votes().length }}</small></h2></div>
            <div class="ltab">
              <ol class="lrows">
                @for (v of votes().slice(0, voteLimit); track v.id) {
                  <li [vpOpenRow]="abrir() === 'v:' + v.id"><vp-list-row [row]="vRow(v)" [parties]="voteParties()" [open]="abrir() === 'v:' + v.id" (toggle)="toggle('v:' + v.id)" /></li>
                }
              </ol>
            </div>
            @if (votes().length > voteLimit) {
              <a class="more" routerLink="/votacoes" [queryParams]="moreParams()">Ver as {{ votes().length }} votações em Votações ›</a>
            }
          </section>
        }
      }
    } @else {
      <p class="note">Procura nos partidos registados, nos deputados com situação atual "Efetivo…", nos títulos e números das votações na generalidade, nas empresas e organismos com contratos públicos e nas leis com quem foi ouvido sobre elas.</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 20px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); }
    /* The global field (styles.css), a little taller: it is the page's one control. */
    .box input { width: 100%; min-height: 52px; font-size: 16px; }
    .note { margin: 0; color: var(--muted); }
    .sugg { display: none; }
    @media (max-width: 560px) {
      h1 { font-size: 28px; }
      .box input { min-height: 48px; }
      .sugg { display: flex; flex-wrap: wrap; gap: 8px; margin-top: -6px; }
      .sugg a { display: inline-flex; align-items: center; min-height: 40px; padding: 0 14px; border: 1px solid var(--line-strong); border-radius: 999px;
        background: var(--surface); font: 600 14px var(--sans); color: var(--green); text-decoration: none; }
    }
    section { display: grid; gap: 8px; }
    .section-head { margin-top: 8px; }
    .filter-row { display: flex; flex-wrap: wrap; gap: 12px; }
    .filter-row .theme-field { width: min(100%, 320px); }
    /* The six themes: the Procurar list (go-rows) with the theme's square before the name (docs/design.md §6.2). */
    .temas { display: grid; gap: 4px; }
    .temas h2 { margin: 0; font-size: 15px; font-weight: 600; color: var(--muted); }
    .temas i { display: inline-block; width: 10px; height: 10px; margin-right: 10px; border-radius: 2px; }
    @media (min-width: 561px) { .temas ul { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 24px; } }
  `
})
export class SearchComponent implements AfterViewInit {
  private readonly router = inject(Router);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  private readonly partiesFile = toSignal(inject(PartiesService).file$);
  private readonly deputies$ = inject(DeputiesService).file$;
  private readonly votes$ = inject(VotesService).file$;

  /** ?q= keeps the search in the address, so it can be shared and survives Back; the header's field writes it too. */
  readonly query = signal('');
  /** Phones: a short placeholder (the example would be cut mid-word). */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly q = computed(() => fold(this.query().trim()));
  /** The spinner shows only while a file the page wants is pending: an empty query shows the intro at once. */
  readonly loading = computed(() => !this.partiesFile() || (this.needPeople() && (!this.deputiesFile() || !this.votesFile())));

  /** The six themes, for the list under the field (each opens /tema/<key>). */
  readonly themes = THEMES;
  readonly noTheme = NO_THEME_FILTER;
  /**
   * The theme filter (docs/design.md §6.6), ?tema=&sub= in the address. It keeps what has a theme of its own: a vote or a law
   * by its competent committee, a public body by its ministry (tutelas.json). Parties, deputies, companies and bodies with no
   * ministry have none, so a chosen theme hides them, and a line says how many.
   */
  readonly themeF = signal<ThemeFilter>(NO_THEME_FILTER);
  readonly themeOn = computed(() => themeFilterOn(this.themeF()));

  /**
   * Deputies (~1 MB) and votes (~4.7 MB) are fetched only once the reader types a character, chooses a theme or puts the cursor in
   * the field (the reader's own focus: the automatic one on arrival does not count, so the intro costs nothing).
   */
  private readonly focused = signal(false);
  private autoFocus = false;
  private readonly needPeople = computed(() => this.query().trim().length >= 1 || this.themeOn());
  private readonly wantPeople = computed(() => this.needPeople() || this.focused());
  private readonly deputiesFile = toSignal(toObservable(this.wantPeople).pipe(filter(Boolean), take(1), switchMap(() => this.deputies$)));
  private readonly votesFile = toSignal(toObservable(this.wantPeople).pipe(filter(Boolean), take(1), switchMap(() => this.votes$)));
  onFocus(): void { if (this.autoFocus) { this.autoFocus = false; return; } this.focused.set(true); }

  private readonly allParties = computed(() => {
    const q = this.q();
    return q ? (this.partiesFile()?.parties ?? []).filter(p => fold(p.code).includes(q) || fold(p.name.value).includes(q)) : [];
  });
  readonly parties = computed(() => this.themeOn() ? [] : this.allParties());

  private readonly allDeputies = computed(() => {
    const q = this.q();
    return q ? (this.deputiesFile()?.deputies ?? [])
      .filter(d => fold(d.name.value).includes(q))
      .sort((a, b) => a.name.value.localeCompare(b.name.value, 'pt')) : [];
  });
  readonly deputies = computed(() => this.themeOn() ? [] : this.allDeputies());

  /** The simple titles of the laws (ia/titulos.json), folded once: the rows show them, so typing their words must find the law too. */
  private readonly simpleTitles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  private readonly simpleFolded = computed(() => new Map(Object.entries(this.simpleTitles()).map(([id, t]) => [id, fold(t)])));

  /** Newest first; a vote recorded under several initiatives appears under each, as on /votacoes. */
  private readonly allVotes = computed(() => {
    const q = this.q();
    return q ? (this.votesFile()?.votes ?? [])
      .filter(v => fold(v.title.value).includes(q) || fold(v.number).includes(q) || !!this.simpleFolded().get(String(v.iniId))?.includes(q))
      .sort((a, b) => (b.dates.generalidade ?? '').localeCompare(a.dates.generalidade ?? '')) : [];
  });
  readonly votes = computed(() => { const f = this.themeF(); return this.allVotes().filter(v => matchesCommitteeName(v.theme.name, f)); });

  /** Party codes in the official order, for each vote's positions. */
  readonly voteParties = computed(() => this.votesFile()?.parties ?? []);

  /** Company and body names: the index (~1 MB) is fetched only once the reader has typed 3 characters or a 9-digit NIF. */
  private readonly wantEntities = computed(() => this.query().trim().length >= 3 || /^\d{9}$/.test(this.query().trim()));
  private readonly derived = inject(DerivedService);
  private readonly entityIndex = toSignal(toObservable(this.wantEntities).pipe(
    filter(Boolean), take(1), switchMap(() => this.derived.entityIndex$)
  ));
  /** nif, name and normalised name, normalised once. */
  private readonly entityNames = computed(() => (this.entityIndex() ?? []).map(([nif, name]) => ({ nif, name, key: normaliseName(name) })));
  private readonly entityHits = computed(() => {
    const text = this.query().trim();
    if (!this.wantEntities() || !this.entityIndex()) return [];
    const digits = /^\d+$/.test(text), key = normaliseName(text);
    if (!digits && !key) return [];
    return this.entityNames().filter(e => digits ? e.nif.startsWith(text) : e.key.includes(key)).sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  });
  /** Each public buyer's ministry (~150 KB), fetched with the company index: a body's theme is its ministry's. */
  private readonly tutelas = toSignal(toObservable(this.wantEntities).pipe(
    filter(Boolean), take(1), switchMap(() => this.derived.tutelas$)
  ));
  private ministryOf(nif: string): string | null {
    const t = this.tutelas(), i = t?.buyers[nif];
    return t && i !== undefined ? t.ministries[i]?.name ?? null : null;
  }
  private readonly themedEntityHits = computed(() => {
    const f = this.themeF();
    return themeFilterOn(f) ? this.entityHits().filter(e => matchesMinistry(this.ministryOf(e.nif), f)) : this.entityHits();
  });
  readonly entityMatches = computed(() => this.themedEntityHits().length);
  readonly entities = computed(() => this.themedEntityHits().slice(0, ENTITY_LIMIT));

  /** The Influência file (~1.6 MB) is fetched, like the company index, only once the reader has typed 3 characters. */
  private readonly influence = inject(InfluenceService);
  private readonly influenceFile = toSignal(toObservable(this.wantEntities).pipe(
    filter(Boolean), take(1), switchMap(() => this.influence.file$)
  ));
  private readonly allLaws = computed(() => { const f = this.influenceFile(); return f ? lawsOf(f, todayIso()) : []; });
  private readonly lawHits = computed(() => {
    const q = this.q();
    return q && this.wantEntities() ? this.allLaws().filter(l => l.hay.includes(q) || !!this.simpleFolded().get(String(l.id))?.includes(q)) : [];
  });
  /** A law passes when any of its committees is in the theme. */
  readonly laws = computed(() => {
    const f = this.themeF();
    return themeFilterOn(f) ? this.lawHits().filter(l => l.committees.some(c => matchesCommitteeName(c, f))) : this.lawHits();
  });

  /** The picker's keys of every hit that has a theme, before the theme filter (a law with two committees counts once per key). */
  private readonly hitKeys = computed(() => {
    const ofCommittee = (name: string | null) => pickKeys(subOfCommittee(committeeCode(name)));
    const ofEntity = (nif: string) => { const m = this.ministryOf(nif), a = m ? ministryArea(m) : null; return pickKeys(a ? THEME_SUBS.find(s => s.area === a) : undefined); };
    return [
      ...this.allVotes().map(v => ofCommittee(v.theme.name)),
      ...this.lawHits().map(l => [...new Set(l.committees.flatMap(ofCommittee))]),
      ...this.entityHits().map(e => ofEntity(e.nif))
    ];
  });
  readonly themeCounts = computed(() => {
    const m = new Map<string, number>();
    for (const keys of this.hitKeys()) for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return m;
  });
  /** Hits with no theme of their own, hidden while a theme is chosen. */
  readonly hiddenNoTheme = computed(() => this.allParties().length + this.allDeputies().length + this.hitKeys().filter(k => !k.length).length);

  /** "Ver as … ›": the same search and theme on the full list. */
  readonly moreParams = computed(() => ({ q: this.query().trim(), ...themeFilterParams(this.themeF()) }));
  setTheme(f: ThemeFilter): void {
    this.themeF.set(f);
    this.router.navigate([], { queryParams: { ...themeFilterParams(f), abrir: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  readonly lawLimit = LAW_LIMIT;

  /** The opened row (?abrir=v:<vote id> or l:<initiative id>): one at a time across both lists, in the address. A key beyond the caps matches no row. */
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap);
  readonly abrir = computed(() => this.params()?.get('abrir') ?? null);
  toggle(k: string): void {
    this.router.navigate([], { queryParams: { abrir: this.abrir() === k ? null : k }, queryParamsHandling: 'merge', replaceUrl: true });
  }
  private readonly vRows = new Map<string, ListRow>();
  private readonly lRows = new Map<string, ListRow>();
  /** A row is made once (the same object on every pass, so it does not redraw). Keys are prefixed: vote and initiative ids can collide. */
  vRow(v: Vote): ListRow { let r = this.vRows.get(v.id); if (!r) this.vRows.set(v.id, r = { ...voteRow(v), key: 'v:' + v.id }); return r; }
  lRow(l: Law): ListRow { let r = this.lRows.get(l.id); if (!r) this.lRows.set(l.id, r = { ...lawRow(l, inForce(l)), key: 'l:' + l.id }); return r; }

  readonly total = computed(() => this.parties().length + this.deputies().length + this.votes().length + this.entities().length + this.laws().length);
  readonly voteLimit = VOTE_LIMIT;
  readonly date = ptDate;

  private readonly analytics = inject(AnalyticsService);
  /** Searches already counted as "(sem resultado)": once per distinct query. */
  private readonly counted = new Set<string>();

  constructor() {
    // A company search that finds nothing is counted once it has rested for a moment (not at every keystroke): never the typed text.
    effect(onCleanup => {
      const ready = this.entityIndex() && this.wantEntities(), key = this.q(), none = this.entityHits().length === 0;
      if (!ready || !none || this.counted.has(key)) return;
      const t = setTimeout(() => { this.counted.add(key); this.analytics.event('search', { q: NO_RESULT }); }, 1500);
      onCleanup(() => clearTimeout(t));
    });
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(m => {
      const q = m.get('q') ?? '';
      if (q.trim() !== this.query().trim()) this.query.set(q);
      // ?tema=&sub= (an old ?tema=<committee> or ?comissao=<code> is read as its sub-theme).
      const f = readThemeFilter(m.get('tema'), m.get('sub'), m.get('comissao')), cur = this.themeF();
      if (f.theme !== cur.theme || f.sub !== cur.sub) this.themeF.set(f);
    });
  }

  /** Focus the big field on arrival (also when coming from the header's magnifier), unless the reader is elsewhere on the page. */
  ngAfterViewInit(): void {
    const el = document.activeElement;
    if (!el || el === document.body || el.id === 'site-search') { this.autoFocus = true; this.box().nativeElement.focus(); setTimeout(() => this.autoFocus = false); }
  }

  /** A click on a company or body: counted by the NIF of the page found, never by what was typed. */
  chose(nif: string): void {
    this.analytics.event('search', { q: nif });
  }

  onInput(value: string): void {
    this.query.set(value);
    this.router.navigate([], { queryParams: { q: value.trim() || null, abrir: null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
