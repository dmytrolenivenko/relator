import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { InfoComponent } from '../../core/info.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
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
  imports: [InfoComponent, RouterLink, FormsModule, DatePipe, SourceChipComponent, TermComponent, CheckedTagComponent, VoteCardComponent],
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
  /** "How did party X vote": a group code and its position (F, A, C or 'other' = no single position). */
  readonly party = signal<string>('all');
  readonly position = signal<string>('all');
  /** Pair: another group, and whether the two voted the same way ('mesmo') or not ('diferente'). */
  readonly other = signal<string>('all');
  readonly sense = signal<string>('all');
  readonly hideUnanimous = signal(false);
  readonly newestFirst = signal(true);
  readonly query = signal('');
  readonly limit = signal(PAGE);
  /** Phones: the filter panel starts folded. */
  readonly filtersOpen = signal(false);

  /** How many filters differ from the defaults (shown on the phone's Filtros button). */
  readonly activeFilters = computed(() =>
    [this.kind() !== 'lei', this.theme() !== 'all', this.month() !== 'all', this.result() !== 'all',
      this.author() !== 'all', this.party() !== 'all', this.hideUnanimous(), !!this.query().trim()].filter(Boolean).length);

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
      this.matchesPosition(v) && this.matchesPair(v) &&
      (!this.hideUnanimous() || !v.unanimous) &&
      (!q || fold(v.title.value).includes(q) || fold(v.number).includes(q)));
    return this.newestFirst() ? rows : [...rows].reverse();
  });

  /** Party filter on: the votes behind the party page's "Como vota" counts, same rule (not marked unanimous, counted once, a line with positions). */
  readonly positionOn = computed(() => this.party() !== 'all' && this.position() !== 'all');

  private matchesPosition(v: Vote): boolean {
    if (!this.positionOn()) return true;
    if (v.unanimous || v.duplicateOf || !v.vote.positions) return false;
    const x = v.vote.positions[this.party()];
    const single = x === 'F' || x === 'A' || x === 'C';
    return this.position() === 'other' ? !single : x === this.position();
  }

  /** Pair filter on: the votes behind the party page's "Com quem vota" percentage, same rule (both with a single position). */
  readonly pairOn = computed(() => this.party() !== 'all' && this.other() !== 'all' && this.other() !== this.party() && this.sense() !== 'all');

  private matchesPair(v: Vote): boolean {
    if (!this.pairOn()) return true;
    if (v.unanimous || v.duplicateOf || !v.vote.positions) return false;
    const a = v.vote.positions[this.party()], b = v.vote.positions[this.other()];
    const single = (x: unknown) => x === 'F' || x === 'A' || x === 'C';
    if (!single(a) || !single(b)) return false;
    return this.sense() === 'mesmo' ? a === b : a !== b;
  }

  readonly positionOptions = [
    { key: 'F', label: 'A favor' }, { key: 'A', label: 'Abstenção' }, { key: 'C', label: 'Contra' }, { key: 'other', label: 'Sem posição única' }
  ];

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
    // ?partido=CH&posicao=F[&autor=Governo] (from a party page's "Como vota"): every type, only that position.
    const partido = params.get('partido'), posicao = params.get('posicao'), autor = params.get('autor');
    // ?partido=CH&com=JPP&sentido=mesmo|diferente (from "Com quem vota").
    const com = params.get('com'), sentido = params.get('sentido');
    if (partido || autor) {
      this.votes.file$.pipe(take(1), takeUntilDestroyed()).subscribe(f => {
        if (partido && f.parties.includes(partido) && this.positionOptions.some(o => o.key === posicao)) {
          this.kind.set('todas'); this.party.set(partido); this.position.set(posicao!);
        }
        if (partido && com && partido !== com && f.parties.includes(partido) && f.parties.includes(com) && (sentido === 'mesmo' || sentido === 'diferente')) {
          this.kind.set('todas'); this.party.set(partido); this.other.set(com); this.sense.set(sentido);
        }
        if (autor && f.votes.some(v => v.authors.names.includes(autor))) { this.kind.set('todas'); this.author.set(autor); }
      });
    }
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
    this.author.set('all'); this.party.set('all'); this.position.set('all'); this.other.set('all'); this.sense.set('all'); this.hideUnanimous.set(false); this.newestFirst.set(true); this.query.set('');
    this.limit.set(PAGE);
  }

  more(): void {
    this.limit.update(n => n + PAGE);
  }

  monthStart(month: string): string {
    return `${month}-01`;
  }
}
