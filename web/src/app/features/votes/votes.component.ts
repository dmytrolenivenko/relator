import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { take } from 'rxjs';
import { TermComponent } from '../../core/glossary/term.component';
import { Vote } from '../../core/models/vote.models';
import { sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/text';
import { VotesService } from '../../core/votes.service';
import { VoteCardComponent } from './vote-card.component';
import { NO_THEME } from './vote-receipts';

type KindFilter = 'lei' | 'recomendacao' | 'todas';

const PAGE = 40;

/** Result filter value: approved in the final overall vote (the home page's "Aprovados recentemente"). */
const FINAL_APPROVED = 'final-aprovado';

/** "Votações": every first-reading plenary vote, filterable, no game. */
@Component({
  selector: 'vp-votes',
  standalone: true,
  imports: [FormsModule, DatePipe, SourceChipComponent, TermComponent, CheckedTagComponent, VoteCardComponent],
  templateUrl: './votes.component.html',
  styleUrl: './votes.component.css'
})
export class VotesComponent {
  private readonly votes = inject(VotesService);
  readonly file = toSignal(this.votes.file$);
  readonly checkedFiles = computed(() => [this.file()]);

  readonly kind = signal<KindFilter>('lei');
  readonly theme = signal<string>('all');     // theme id, 'none' or 'all'
  readonly month = signal<string>('all');     // 'YYYY-MM' or 'all'
  readonly result = signal<string>('all');
  readonly author = signal<string>('all');
  readonly hideUnanimous = signal(false);
  readonly newestFirst = signal(true);
  readonly query = signal('');
  readonly limit = signal(PAGE);
  /** Phones: the filter panel starts folded. */
  readonly filtersOpen = signal(false);

  /** How many filters differ from the defaults (shown on the phone's Filtros button). */
  readonly activeFilters = computed(() =>
    [this.kind() !== 'lei', this.theme() !== 'all', this.month() !== 'all', this.result() !== 'all',
      this.author() !== 'all', this.hideUnanimous(), !!this.query().trim()].filter(Boolean).length);

  private readonly byKind = computed(() =>
    (this.file()?.votes ?? []).filter(v => this.kind() === 'todas' || v.kind === this.kind()));

  readonly months = computed(() =>
    [...new Set(this.byKind().map(v => (v.dates.generalidade ?? '').slice(0, 7)).filter(Boolean))].sort().reverse());

  readonly authors = computed(() =>
    [...new Set(this.byKind().flatMap(v => v.authors.kind === 'deputados' ? [] : v.authors.names))].sort((a, b) => a.localeCompare(b, 'pt')));

  /** Votes per theme id ('none' = no theme) for the chosen type: themes with none are not offered. */
  readonly themeCounts = computed(() => {
    const counts = new Map<string, number>();
    for (const v of this.byKind()) {
      const id = v.theme.id ?? 'none';
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  });

  readonly filtered = computed(() => {
    const q = fold(this.query().trim());
    const rows = this.byKind().filter(v =>
      (this.theme() === 'all' || (this.theme() === 'none' ? !v.theme.id : v.theme.id === this.theme())) &&
      (this.month() === 'all' || (v.dates.generalidade ?? '').startsWith(this.month())) &&
      (this.result() === 'all' || (this.result() === FINAL_APPROVED ? v.finalResult?.value === 'Aprovado' : v.result.value === this.result())) &&
      (this.author() === 'all' || v.authors.names.includes(this.author())) &&
      (!this.hideUnanimous() || !v.unanimous) &&
      (!q || fold(v.title.value).includes(q) || fold(v.number).includes(q)));
    return this.newestFirst() ? rows : [...rows].reverse();
  });

  /** Rows vs initiatives: an initiative voted more than once at first reading has a row per vote. */
  readonly initiativesShown = computed(() => new Set(this.filtered().map(v => v.iniId)).size);

  /** Visible rows grouped by month of the vote, in the current order. */
  readonly groups = computed(() => {
    const out: { month: string; total: number; votes: Vote[] }[] = [];
    const totals = new Map<string, number>();
    for (const v of this.filtered()) {
      const m = (v.dates.generalidade ?? '').slice(0, 7);
      totals.set(m, (totals.get(m) ?? 0) + 1);
    }
    for (const v of this.filtered().slice(0, this.limit())) {
      const m = (v.dates.generalidade ?? '').slice(0, 7);
      if (out.at(-1)?.month !== m) out.push({ month: m, total: totals.get(m) ?? 0, votes: [] });
      out.at(-1)!.votes.push(v);
    }
    return out;
  });

  readonly totalItems = computed(() => {
    const f = this.file();
    if (!f) return [];
    const laws = f.votes.filter(v => v.kind === 'lei').length;
    const key = sourceKey(f.sources, 'ar-iniciativas');
    return [
      { label: 'Votações na generalidade', value: String(f.votes.length), src: { source: key, field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[]', rule: 'Uma linha por cada votação registada na fase "Votação na generalidade" de projetos de lei, propostas de lei e projetos de resolução, na legislatura atual. Projetos de resolução votados só na fase "Votação Deliberação" não estão incluídos. Uma votação registada em mais de uma iniciativa aparece em cada uma delas.' } },
      { label: 'Projetos e propostas de lei', value: String(laws), src: { source: key, field: 'IniDescTipo', rule: 'IniDescTipo = "Projeto de Lei" ou "Proposta de Lei".' } },
      { label: 'Projetos de resolução', value: String(f.votes.length - laws), src: { source: key, field: 'IniDescTipo', rule: 'IniDescTipo = "Projeto de Resolução".' } }
    ];
  });

  readonly noTheme = NO_THEME;
  readonly finalApproved = FINAL_APPROVED;

  /**
   * ?tema=<id> (the home page's theme chips): opens with that theme and type "Todas", the count the chip shows.
   * Read once on load; an id that is not an option of the filter (a theme id or 'none') is ignored.
   */
  constructor() {
    const params = inject(ActivatedRoute).snapshot.queryParamMap;
    // ?q=<text> (from Procurar): the same title search, over every type.
    if (params.get('resultado') === FINAL_APPROVED) this.result.set(FINAL_APPROVED);
    const q = params.get('q');
    if (q) {
      this.kind.set('todas');
      this.query.set(q);
    }
    const tema = params.get('tema');
    if (!tema) return;
    this.votes.file$.pipe(take(1), takeUntilDestroyed()).subscribe(f => {
      if (tema !== 'none' && !f.themes.some(t => t.id === tema)) return;
      this.kind.set('todas');
      this.theme.set(tema);
    });
  }

  set<T>(sig: { set(v: T): void }, value: T): void {
    sig.set(value);
    this.limit.set(PAGE);
  }

  reset(): void {
    this.kind.set('lei'); this.theme.set('all'); this.month.set('all'); this.result.set('all');
    this.author.set('all'); this.hideUnanimous.set(false); this.newestFirst.set(true); this.query.set('');
    this.limit.set(PAGE);
  }

  more(): void {
    this.limit.update(n => n + PAGE);
  }

  monthStart(month: string): string {
    return `${month}-01`;
  }
}
