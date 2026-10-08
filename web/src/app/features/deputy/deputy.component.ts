import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, catchError, of, switchMap } from 'rxjs';
import { DeputyActivityService } from '../../core/deputy-activity.service';
import { LoadErrorService } from '../../core/load-error.service';
import { pageTitle } from '../../core/page-title';
import { ptDate } from '../votes/vote-receipts';
import { Vote } from '../../core/models/vote.models';
import { VotesService } from '../../core/votes.service';
import { ActivityListComponent } from './activity-list.component';
import { ActivityKey, FACETS, Tile, rows, tiles } from './deputy-activity';
import { RouterLink } from '@angular/router';
import { DeputiesService } from '../../core/deputies.service';
import { TermComponent } from '../../core/glossary/term.component';
import { Fact } from '../../core/models/party.models';
import { Organ } from '../../core/models/deputy.models';
import { PartiesService } from '../../core/parties.service';
import { BIO_URL } from '../../core/provenance/party-receipts';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FLAGS } from '../../core/flags/flag-catalog';
import { flagSegments } from '../../core/flags/flag-text';
import { FlagTextComponent } from '../../core/flags/flag-text.component';

/** Text lists of the biography, under the official biography page's own headings. */
const TEXT_SECTIONS = [
  { key: 'education', title: 'Habilitações literárias' },
  { key: 'currentRoles', title: 'Cargos que desempenha' },
  { key: 'pastRoles', title: 'Cargos exercidos' },
  { key: 'titles', title: 'Títulos académicos e científicos' },
  { key: 'decorations', title: 'Condecorações e Louvores' },
  { key: 'works', title: 'Obras Publicadas' }
] as const;

const ORGAN_SECTIONS = [
  { key: 'committees', title: 'Comissões Parlamentares a que pertence' },
  { key: 'subcommittees', title: 'Subcomissões' },
  { key: 'workingGroups', title: 'Grupos de trabalho' }
] as const;

/** One deputy: every field of the official biography, word for word. */
@Component({
  selector: 'vp-deputy',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, TermComponent, ActivityListComponent, CheckedTagComponent, FlagTextComponent],
  templateUrl: './deputy.component.html',
  styleUrl: './deputy.component.css'
})
export class DeputyComponent {
  /** Route param, bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  private readonly file = toSignal(inject(DeputiesService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);

  readonly loaded = computed(() => this.file() !== undefined);
  readonly legislature = computed(() => this.file()?.legislature ?? '');
  readonly deputy = computed(() => this.file()?.deputies.find(d => d.id === this.id()));
  private readonly title = pageTitle(() => this.loaded() ? this.deputy()?.name.value ?? 'Deputado não encontrado' : null);
  readonly party = computed(() => { const d = this.deputy(); return d ? this.parties()?.parties.find(p => p.code === d.party.value) : undefined; });
  readonly bioUrl = computed(() => BIO_URL + this.id());
  readonly date = ptDate;

  private readonly activityService = inject(DeputyActivityService);
  private readonly loadError = inject(LoadErrorService);
  /** null = this deputy has no activity file; undefined = still loading (or failed: the shell says so). */
  readonly activity = toSignal(toObservable(this.id).pipe(
    switchMap(id => this.activityService.get(id).pipe(catchError((err: HttpErrorResponse) => {
      // No file: 404, or the static host answering with the app's index.html (200, not JSON).
      // Anything else (offline, server error) is not "the source has no entry".
      if (err.status === 404 || err.status === 200) return of(null);
      this.loadError.failed.set(true);
      return EMPTY;
    })))
  ));
  readonly shared = toSignal(this.activityService.shared$);
  private readonly votesFile = toSignal(inject(VotesService).file$);
  readonly checkedFiles = computed(() => [this.file(), this.parties(), this.activity(), this.shared(), this.votesFile()]);

  private readonly votesByIni = computed(() => {
    const map = new Map<string, Vote>();
    for (const v of this.votesFile()?.votes ?? []) {
      const prev = map.get(v.iniId);
      if (!prev || (v.dates.generalidade ?? '') > (prev.dates.generalidade ?? '')) map.set(v.iniId, v);
    }
    return map;
  });
  readonly voteParties = computed(() => this.votesFile()?.parties ?? []);

  readonly tiles = computed((): Tile[] => {
    const a = this.activity(), s = this.shared();
    return a && s ? tiles(a, s) : [];
  });

  /** Counts published with a flag: the tile's label, the previous count and the day of that file version (sentence: flag-catalog.ts). */
  readonly flagNotes = computed(() => {
    const a = this.activity();
    return (a?.flags ?? []).map(f => {
      const label = this.tiles().find(t => t.key === f.list)?.label ?? f.list;
      return { ...f, label, segments: flagSegments(FLAGS.deputy.page, { ...f, label }) };
    });
  });
  isFlagged(key: ActivityKey): boolean {
    return this.flagNotes().some(f => f.list === key);
  }
  /** The deputy's activity page on parlamento.pt, to check a flagged count. */
  officialActivityUrl(a: { id: string; legislature: string }): string {
    return `https://www.parlamento.pt/DeputadoGP/Paginas/ActividadeDeputado.aspx?BID=${encodeURIComponent(a.id)}&lg=${encodeURIComponent(a.legislature)}`;
  }

  readonly open = signal<ActivityKey | null>(null);
  readonly facets = FACETS;
  readonly openTile = computed(() => this.tiles().find(t => t.key === this.open()) ?? null);
  readonly openRows = computed(() => {
    const key = this.open(), a = this.activity(), s = this.shared();
    return key && a && s ? rows(key, a, s, this.votesByIni()) : [];
  });

  toggle(key: ActivityKey): void {
    this.open.set(this.open() === key ? null : key);
  }

  /** Every tile value, for the receipt of the answer line. */
  tileItems() {
    return this.tiles().map(t => ({ label: t.label, value: String(t.count) + (t.detail ? ' (' + t.detail + ')' : ''), src: t.src }));
  }

  tileCount(key: ActivityKey): number {
    return this.tiles().find(t => t.key === key)?.count ?? 0;
  }

  tileDetail(key: ActivityKey): string | null {
    return this.tiles().find(t => t.key === key)?.detail ?? null;
  }

  readonly textSections = computed(() => {
    const bio = this.deputy()?.bio;
    return bio ? TEXT_SECTIONS.map(s => ({ ...s, fact: bio[s.key] as Fact<string[]> | null })) : [];
  });

  readonly organSections = computed(() => {
    const bio = this.deputy()?.bio;
    return bio ? ORGAN_SECTIONS.map(s => ({ ...s, fact: bio[s.key] as Fact<Organ[]> | null })) : [];
  });

  /** Long lists show their first SHORT items until opened ("Mostrar todos"); committees always show in full. */
  readonly short = 3;
  private readonly openLists = signal(new Set<string>());
  isOpen(key: string): boolean {
    return this.openLists().has(key);
  }
  toggleList(key: string): void {
    const next = new Set(this.openLists());
    if (next.has(key)) next.delete(key); else next.add(key);
    this.openLists.set(next);
  }
  shown<T>(key: string, list: T[]): T[] {
    return this.isOpen(key) || list.length <= this.short ? list : list.slice(0, this.short);
  }

  /** Headings the source gives nothing for, named once at the end instead of empty boxes. */
  readonly notGiven = computed(() => [...this.textSections(), ...this.organSections()].filter(s => !s.fact).map(s => s.title));

  /** The receipt repeats the value exactly as shown. */
  joined(list: string[]): string {
    return list.join(' · ');
  }

  organText(o: Organ): string {
    return [o.name, o.membership, ...o.roles].filter(Boolean).join(' · ');
  }

  organsText(list: Organ[]): string {
    return list.map(o => this.organText(o)).join(' | ');
  }

  legislaturesText(fact: Fact<{ legislature: string; district: string | null; group: string | null; party: string | null; note: string | null }[]>): string {
    return fact.value.map(l => [l.legislature, l.district, l.group, l.party, l.note].filter(Boolean).join(' · ')).join(' | ');
  }
}
