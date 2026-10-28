import { AfterViewInit, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { filter, switchMap, take } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AnalyticsService, NO_RESULT } from '../../core/analytics.service';
import { DeputiesService } from '../../core/deputies.service';
import { DerivedService } from '../../core/derived.service';
import { normaliseName } from '../../core/entity-name';
import { PartiesService } from '../../core/parties.service';
import { fold } from '../../core/text';
import { InfluenceService } from '../../core/influence.service';
import { lawPath, lawsOf } from '../influencia/laws';
import { todayIso } from '../influencia/influencia.util';
import { VotesService } from '../../core/votes.service';
import { ptDate } from '../votes/vote-receipts';
import { VoteCardComponent } from '../votes/vote-card.component';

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
  imports: [RouterLink, VoteCardComponent],
  template: `
    <h1>Procurar</h1>
    <label class="box">
      <span class="sr-only">Procurar partidos, deputados, votações, empresas e leis</span>
      <input #box type="search" [value]="query()" (input)="onInput($any($event.target).value)"
             [placeholder]="phone ? 'Partido, deputado, lei…' : 'Partido, deputado, título ou número (ex.: habitação, 761/XVII)'" autocomplete="off">
    </label>
    <!-- Phones, before anything is typed: the lists themselves, one tap away. -->
    @if (!q()) {
      <nav class="sugg" aria-label="Ver as listas">
        <a routerLink="/partidos">Partidos</a><a routerLink="/deputados">Deputados</a><a routerLink="/votacoes">Votações</a>
        <a routerLink="/iniciativas">Iniciativas</a><a routerLink="/entidades">Empresas</a><a routerLink="/leis">Leis</a>
      </nav>
    }

    @if (q()) {
      @if (loading()) {
        <p class="note" data-loading>A carregar…</p>
      } @else {
        <p class="note" role="status">{{ total() }} {{ total() === 1 ? 'resultado' : 'resultados' }} para «{{ query().trim() }}»</p>

        @if (parties().length) {
          <section>
            <div class="section-head"><h2>Partidos <small>{{ parties().length }}</small></h2></div>
            <ul class="hits">
              @for (p of parties(); track p.slug) {
                <li><a [routerLink]="['/partido', p.slug]"><b>{{ p.name.value }}</b><small>{{ p.code }} · {{ p.inParliament ? 'no Parlamento' : 'registado no Tribunal Constitucional' }}</small></a></li>
              }
            </ul>
          </section>
        }

        @if (deputies().length) {
          <section>
            <div class="section-head"><h2>Deputados <small>{{ deputies().length }}</small></h2></div>
            <ul class="hits">
              @for (d of deputies(); track d.id) {
                <li><a [routerLink]="['/deputado', d.id]"><b>{{ d.name.value }}</b><small>{{ d.party.value }} · {{ d.district.value }}</small></a></li>
              }
            </ul>
          </section>
        }

        @if (entities().length) {
          <section>
            <div class="section-head"><h2>Empresas e organismos <small>{{ entities().length }}</small></h2></div>
            <ul class="hits">
              @for (e of entities(); track e.nif) {
                <li><a [routerLink]="['/entidade', e.nif]" (click)="chose(e.nif)"><b>{{ e.name }}</b><small>NIF {{ e.nif }}</small></a></li>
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
            <ul class="hits">
              @for (l of laws().slice(0, lawLimit); track l.id) {
                <li><a [routerLink]="lawPath(l.stage)" [queryParams]="{ abrir: l.id }"><b>{{ l.title }}</b><small>{{ l.kind }}@if (l.stage) { · {{ l.stage.label }} } · {{ l.heard }} {{ l.heard === 1 ? 'registo' : 'registos' }} de quem foi ouvido</small></a></li>
              }
            </ul>
            @if (laws().length > lawLimit) {
              <a class="more" routerLink="/em-discussao" [queryParams]="{ q: query().trim() }">Ver as {{ laws().length }} leis em Influência ›</a>
            }
          </section>
        }

        @if (votes().length) {
          <section>
            <div class="section-head"><h2>Votações <small>{{ votes().length }}</small></h2></div>
            <ol class="items">
              @for (v of votes().slice(0, voteLimit); track v.id) {
                <li><vp-vote-card [vote]="v" [parties]="voteParties()" [compact]="true" /></li>
              }
            </ol>
            @if (votes().length > voteLimit) {
              <a class="more" routerLink="/votacoes" [queryParams]="{ q: query().trim() }">Ver as {{ votes().length }} votações em Votações ›</a>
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
      .hits a { min-height: 44px; padding: 12px 0; }
      .hits small { font-size: 13px; }
    }
    section { display: grid; gap: 8px; }
    .section-head { margin-top: 8px; }
    .hits { list-style: none; margin: 0; padding: 0; display: grid; }
    .hits a { display: grid; gap: 2px; padding: 10px 0; border-bottom: 1px solid var(--line); color: var(--ink); text-decoration: none; }
    .hits a:hover b { color: var(--green); text-decoration: underline; }
    .hits b { font-weight: 600; line-height: 1.4; text-wrap: pretty; }
    .hits small { font-size: 12.5px; color: var(--muted); }
  `
})
export class SearchComponent implements AfterViewInit {
  private readonly router = inject(Router);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  private readonly partiesFile = toSignal(inject(PartiesService).file$);
  private readonly deputiesFile = toSignal(inject(DeputiesService).file$);
  private readonly votesFile = toSignal(inject(VotesService).file$);

  /** ?q= keeps the search in the address, so it can be shared and survives Back; the header's field writes it too. */
  readonly query = signal('');
  /** Phones: a short placeholder (the example would be cut mid-word). */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly q = computed(() => fold(this.query().trim()));
  readonly loading = computed(() => !this.partiesFile() || !this.deputiesFile() || !this.votesFile());

  readonly parties = computed(() => {
    const q = this.q();
    return q ? (this.partiesFile()?.parties ?? []).filter(p => fold(p.code).includes(q) || fold(p.name.value).includes(q)) : [];
  });

  readonly deputies = computed(() => {
    const q = this.q();
    return q ? (this.deputiesFile()?.deputies ?? [])
      .filter(d => fold(d.name.value).includes(q))
      .sort((a, b) => a.name.value.localeCompare(b.name.value, 'pt')) : [];
  });

  /** Newest first; a vote recorded under several initiatives appears under each, as on /votacoes. */
  readonly votes = computed(() => {
    const q = this.q();
    return q ? (this.votesFile()?.votes ?? [])
      .filter(v => fold(v.title.value).includes(q) || fold(v.number).includes(q))
      .sort((a, b) => (b.dates.generalidade ?? '').localeCompare(a.dates.generalidade ?? '')) : [];
  });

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
  readonly entityMatches = computed(() => this.entityHits().length);
  readonly entities = computed(() => this.entityHits().slice(0, ENTITY_LIMIT));

  /** The Influência file (~1.6 MB) is fetched, like the company index, only once the reader has typed 3 characters. */
  private readonly influence = inject(InfluenceService);
  private readonly influenceFile = toSignal(toObservable(this.wantEntities).pipe(
    filter(Boolean), take(1), switchMap(() => this.influence.file$)
  ));
  private readonly allLaws = computed(() => { const f = this.influenceFile(); return f ? lawsOf(f, todayIso()) : []; });
  readonly laws = computed(() => {
    const q = this.q();
    return q && this.wantEntities() ? this.allLaws().filter(l => l.hay.includes(q)) : [];
  });
  readonly lawLimit = LAW_LIMIT;
  readonly lawPath = lawPath;

  readonly total = computed(() => this.parties().length + this.deputies().length + this.votes().length + this.entities().length + this.laws().length);
  readonly voteLimit = VOTE_LIMIT;
  readonly date = ptDate;

  private readonly analytics = inject(AnalyticsService);
  /** Searches already counted as "(sem resultado)": once per distinct query. */
  private readonly counted = new Set<string>();

  constructor() {
    // A company search that finds nothing is counted once it has rested for a moment (not at every keystroke): never the typed text.
    effect(onCleanup => {
      const ready = this.entityIndex() && this.wantEntities(), key = this.q(), none = this.entityMatches() === 0;
      if (!ready || !none || this.counted.has(key)) return;
      const t = setTimeout(() => { this.counted.add(key); this.analytics.event('search', { q: NO_RESULT }); }, 1500);
      onCleanup(() => clearTimeout(t));
    });
    inject(ActivatedRoute).queryParamMap.pipe(takeUntilDestroyed()).subscribe(m => {
      const q = m.get('q') ?? '';
      if (q.trim() !== this.query().trim()) this.query.set(q);
    });
  }

  /** Focus the big field on arrival (also when coming from the header's magnifier), unless the reader is elsewhere on the page. */
  ngAfterViewInit(): void {
    const el = document.activeElement;
    if (!el || el === document.body || el.id === 'site-search') this.box().nativeElement.focus();
  }

  /** A click on a company or body: counted by the NIF of the page found, never by what was typed. */
  chose(nif: string): void {
    this.analytics.event('search', { q: nif });
  }

  onInput(value: string): void {
    this.query.set(value);
    this.router.navigate([], { queryParams: { q: value.trim() || null }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}
