import { AfterViewInit, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DeputiesService } from '../../core/deputies.service';
import { PartiesService } from '../../core/parties.service';
import { fold } from '../../core/text';
import { VotesService } from '../../core/votes.service';
import { ptDate } from '../votes/vote-receipts';

/** Votes shown here; the rest are one click away on /votacoes with the same search. */
const VOTE_LIMIT = 15;

/**
 * One search box for parties, deputies and votes (official title or number, e.g. "761/XVII").
 * Only matches text as the official files write it; no ranking of our own beyond "newest vote first".
 */
@Component({
  selector: 'vp-search',
  standalone: true,
  imports: [RouterLink],
  template: `
    <h1>Procurar</h1>
    <label class="box">
      <span class="sr-only">Procurar partidos, deputados e votações</span>
      <input #box type="search" [value]="query()" (input)="onInput($any($event.target).value)"
             placeholder="Partido, deputado, título ou número (ex.: habitação, 761/XVII)" autocomplete="off">
    </label>

    @if (q()) {
      @if (loading()) {
        <p class="note" data-loading>A carregar…</p>
      } @else {
        <p class="note" role="status">{{ total() }} {{ total() === 1 ? 'resultado' : 'resultados' }} para «{{ query().trim() }}»</p>

        @if (parties().length) {
          <section>
            <h2>Partidos <span>{{ parties().length }}</span></h2>
            <ul class="hits">
              @for (p of parties(); track p.slug) {
                <li><a [routerLink]="['/partido', p.slug]"><b>{{ p.name.value }}</b><small>{{ p.code }} · {{ p.inParliament ? 'no Parlamento' : 'registado no Tribunal Constitucional' }}</small></a></li>
              }
            </ul>
          </section>
        }

        @if (deputies().length) {
          <section>
            <h2>Deputados <span>{{ deputies().length }}</span></h2>
            <ul class="hits">
              @for (d of deputies(); track d.id) {
                <li><a [routerLink]="['/deputado', d.id]"><b>{{ d.name.value }}</b><small>{{ d.party.value }} · {{ d.district.value }}</small></a></li>
              }
            </ul>
          </section>
        }

        @if (votes().length) {
          <section>
            <h2>Votações <span>{{ votes().length }}</span></h2>
            <ul class="hits">
              @for (v of votes().slice(0, voteLimit); track v.id) {
                <li><a [routerLink]="['/votacao', v.id]"><b>{{ v.title.value }}</b><small>{{ v.type.value }} {{ v.number }} · {{ date(v.dates.generalidade) }} · {{ v.result.value ?? 'a fonte não indica' }}</small></a></li>
              }
            </ul>
            @if (votes().length > voteLimit) {
              <a class="more" routerLink="/votacoes" [queryParams]="{ q: query().trim() }">Ver as {{ votes().length }} votações em Votações</a>
            }
          </section>
        }
      }
    } @else {
      <p class="note">Procura nos partidos registados, nos deputados com situação atual "Efetivo…" e nos títulos e números das votações na generalidade da legislatura.</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 20px; max-width: 860px; }
    h1 { margin: 0; font-size: clamp(30px, 5vw, 48px); }
    .box input { width: 100%; min-height: 52px; font: 17px var(--sans); color: var(--ink); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 8px; padding: 10px 14px; }
    .box input:focus { outline: none; border-color: var(--green); box-shadow: var(--hover-ring); }
    .note { margin: 0; color: var(--muted); }
    section { display: grid; gap: 8px; }
    h2 { margin: 8px 0 0; padding-bottom: 8px; border-bottom: 1px solid var(--line-strong); font-size: 20px; }
    h2 span { margin-left: 6px; font-size: 14px; font-weight: 400; color: var(--muted); }
    .hits { list-style: none; margin: 0; padding: 0; display: grid; }
    .hits a { display: grid; gap: 2px; padding: 10px 0; border-bottom: 1px solid var(--line); color: var(--ink); text-decoration: none; }
    .hits a:hover b { color: var(--green); text-decoration: underline; }
    .hits b { font-weight: 600; line-height: 1.4; text-wrap: pretty; }
    .hits small { font-size: 13px; color: var(--muted); }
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

  readonly total = computed(() => this.parties().length + this.deputies().length + this.votes().length);
  readonly voteLimit = VOTE_LIMIT;
  readonly date = ptDate;

  constructor() {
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

  onInput(value: string): void {
    this.query.set(value);
    this.router.navigate([], { queryParams: { q: value.trim() || null }, replaceUrl: true });
  }
}
