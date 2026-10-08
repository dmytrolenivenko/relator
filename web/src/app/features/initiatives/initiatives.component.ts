import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { InfoComponent } from '../../core/info.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { take } from 'rxjs';
import { ActivityService } from '../../core/activity.service';
import { Initiative } from '../../core/models/activity.models';
import { Vote } from '../../core/models/vote.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/text';
import { VotesService } from '../../core/votes.service';
import { InitiativeListComponent } from '../party/initiative-list.component';
import { NO_THEME } from '../votes/vote-receipts';

const PAGE = 40;
const FINAL_APPROVED = 'final-aprovado';
/** ?generalidade= value → the official result it matches (null = no vote in that phase). */
const GEN_VALUES: Record<string, string | null> = { aprovado: 'Aprovado', rejeitado: 'Rejeitado', sem: null };

/** "Iniciativas": every initiative of the official file, any author, filterable. */
@Component({
  selector: 'vp-initiatives',
  standalone: true,
  imports: [InfoComponent, RouterLink, FormsModule, DatePipe, SourceChipComponent, CheckedTagComponent, InitiativeListComponent],
  templateUrl: './initiatives.component.html',
  styleUrls: ['../votes/votes.component.css', './initiatives.component.css']
})
export class InitiativesComponent {
  private readonly activity = inject(ActivityService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly file = toSignal(this.activity.file$);
  readonly votesFile = toSignal(inject(VotesService).file$);
  readonly checkedFiles = computed(() => [this.file()]);

  readonly author = signal('all');   // group code, or the file's other author name
  readonly type = signal('all');
  readonly theme = signal('all');    // theme id, 'none' or 'all'
  readonly phase = signal('all');    // last phase name, as in the file
  readonly month = signal('all');    // entry month 'YYYY-MM'
  readonly gen = signal('all');      // first-reading result: GEN_VALUES key or 'all'
  readonly finalOnly = signal(false);
  readonly newestFirst = signal(true);
  readonly query = signal('');
  readonly limit = signal(PAGE);
  readonly filtersOpen = signal(false);

  readonly noTheme = NO_THEME;

  /** Most recent entry first; the same tie rule as the party lists (higher IniId first). */
  private readonly all = computed(() =>
    Object.values(this.file()?.initiatives ?? {})
      .sort((a, b) => b.entrada.localeCompare(a.entrada) || Number(b.iniId) - Number(a.iniId)));

  readonly total = computed(() => this.all().length);
  readonly groups = computed(() => this.file()?.parties ?? []);
  readonly otherAuthors = computed(() =>
    [...new Set(this.all().filter(i => !i.authors.groups.length).map(i => i.authors.other).filter((x): x is string => !!x))]
      .sort((a, b) => a.localeCompare(b, 'pt')));
  readonly types = computed(() => [...new Set(this.all().map(i => i.type))].sort((a, b) => a.localeCompare(b, 'pt')));
  readonly phases = computed(() => [...new Set(this.all().map(i => phaseOf(i)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')));
  readonly months = computed(() => [...new Set(this.all().map(i => i.entrada.slice(0, 7)))].sort().reverse());

  readonly activeFilters = computed(() =>
    [this.author() !== 'all', this.type() !== 'all', this.theme() !== 'all', this.phase() !== 'all', this.month() !== 'all',
      this.gen() !== 'all', this.finalOnly(), !!this.query().trim()].filter(Boolean).length);

  readonly filtered = computed(() => {
    const q = fold(this.query().trim());
    const a = this.author(), groups = this.groups();
    const rows = this.all().filter(i =>
      (a === 'all' || (groups.includes(a) ? i.authors.groups.includes(a) : !i.authors.groups.length && i.authors.other === a)) &&
      (this.type() === 'all' || i.type === this.type()) &&
      (this.theme() === 'all' || (i.themeId ?? 'none') === this.theme()) &&
      (this.phase() === 'all' || phaseOf(i) === this.phase()) &&
      (this.month() === 'all' || i.entrada.startsWith(this.month())) &&
      (this.gen() === 'all' || (i.genResult ?? null) === GEN_VALUES[this.gen()]) &&
      (!this.finalOnly() || !!i.finalApproved) &&
      (!q || fold(i.title).includes(q) || fold(i.number).includes(q)));
    return this.newestFirst() ? rows : [...rows].reverse();
  });

  /** Visible rows grouped by month of entry, in the current order. */
  readonly monthGroups = computed(() => {
    const totals = new Map<string, number>();
    for (const i of this.filtered()) totals.set(i.entrada.slice(0, 7), (totals.get(i.entrada.slice(0, 7)) ?? 0) + 1);
    const out: { month: string; total: number; items: Initiative[] }[] = [];
    for (const i of this.filtered().slice(0, this.limit())) {
      const m = i.entrada.slice(0, 7);
      if (out.at(-1)?.month !== m) out.push({ month: m, total: totals.get(m) ?? 0, items: [] });
      out.at(-1)!.items.push(i);
    }
    return out;
  });

  /** First-reading vote of each initiative (the most recent one if there were several), as on the party page. */
  readonly votesByIni = computed(() => {
    const map = new Map<string, Vote>();
    for (const v of this.votesFile()?.votes ?? []) {
      const prev = map.get(v.iniId);
      if (!prev || (v.dates.generalidade ?? '') > (prev.dates.generalidade ?? '')) map.set(v.iniId, v);
    }
    return map;
  });
  readonly voteParties = computed(() => this.votesFile()?.parties ?? []);

  readonly totalItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? [{ label: 'Iniciativas na legislatura', value: String(this.all().length), src: f.src.all }] : [];
  });

  readonly shownItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? [{ label: 'Iniciativas com estes filtros', value: String(this.filtered().length), src: f.src.all }] : [];
  });

  /** Filters ↔ URL: ?partido=CH&tipo=…&tema=…&fase=…&mes=…&resultado=final-aprovado&q=…&ordem=antigas */
  constructor() {
    this.activity.file$.pipe(take(1), takeUntilDestroyed()).subscribe(() => {
      const p = this.route.snapshot.queryParamMap;
      const pick = (key: string, ok: string[]) => { const v = p.get(key); return v && ok.includes(v) ? v : 'all'; };
      this.author.set(pick('partido', [...this.groups(), ...this.otherAuthors()]));
      this.type.set(pick('tipo', this.types()));
      this.theme.set(pick('tema', ['none', ...(this.file()?.themes ?? []).map(t => t.id)]));
      this.phase.set(pick('fase', this.phases()));
      this.month.set(pick('mes', this.months()));
      this.gen.set(pick('generalidade', Object.keys(GEN_VALUES)));
      this.finalOnly.set(p.get('resultado') === FINAL_APPROVED);
      this.newestFirst.set(p.get('ordem') !== 'antigas');
      this.query.set(p.get('q') ?? '');
      this.ready.set(true);
    });
  }

  private readonly ready = signal(false);
  private readonly writeUrl = effect(() => {
    if (!this.ready()) return;
    const v = (s: string) => (s === 'all' ? null : s);
    const queryParams = {
      partido: v(this.author()), tipo: v(this.type()), tema: v(this.theme()), fase: v(this.phase()), mes: v(this.month()), generalidade: v(this.gen()),
      resultado: this.finalOnly() ? FINAL_APPROVED : null, ordem: this.newestFirst() ? null : 'antigas', q: this.query().trim() || null
    };
    // Outside the effect: navigating closes the receipt panel, a signal write effects may not do.
    queueMicrotask(() => this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true }));
  });

  set<T>(sig: { set(v: T): void }, value: T): void {
    sig.set(value);
    this.limit.set(PAGE);
  }

  reset(): void {
    this.author.set('all'); this.type.set('all'); this.theme.set('all'); this.phase.set('all'); this.month.set('all'); this.gen.set('all');
    this.finalOnly.set(false); this.newestFirst.set(true); this.query.set('');
    this.limit.set(PAGE);
  }

  more(): void {
    this.limit.update(n => n + PAGE);
  }

  monthStart(month: string): string {
    return `${month}-01`;
  }

  listTitle(month: string): string {
    return 'Iniciativas com entrada em ' + month.split('-').reverse().join('-');
  }
}

/** "Votação na generalidade (2026-09-18)" → "Votação na generalidade": the official phase name. */
function phaseOf(i: Initiative): string {
  return (i.status ?? '').replace(/\s*\(\d{4}-\d{2}-\d{2}\)$/, '');
}
