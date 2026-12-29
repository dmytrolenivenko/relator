import { FollowButtonComponent } from '../../shared/follow-button.component';
import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, catchError, of, switchMap, take } from 'rxjs';
import { AnswerDocsFile, QuestionDocsFile } from '../../core/models/deputy-activity.models';
import { DeputyActivityService } from '../../core/data/deputy-activity.service';
import { LoadErrorService } from '../../core/data/load-error.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { deputyDescription } from '../../core/site/seo-text';
import { ptDate } from '../votes/vote-receipts';
import { ActivityListComponent } from './activity-list.component';
import { ActivityKey, FACETS, Tile, rows, tiles } from './deputy-activity';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ThemeFilter, readThemeFilter, themeFilterParams } from '../../core/site/themes';
import { EndsComponent } from '../deputies/ends.component';
import { DeputiesService } from '../../core/data/deputies.service';
import { TermComponent } from '../../core/glossary/term.component';
import { Fact } from '../../core/models/party.models';
import { LegislatureRow, Organ } from '../../core/models/deputy.models';
import { PartiesService } from '../../core/data/parties.service';
import { BIO_URL } from '../../core/provenance/party-receipts';
import { partyColor } from '../../core/site/party-colors';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { FLAGS } from '../../core/flags/flag-catalog';
import { flagSegments } from '../../core/flags/flag-text';
import { FlagTextComponent } from '../../core/flags/flag-text.component';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceRef } from '../../core/models/party.models';
import { circleOf } from '../../core/util/text';
import { PickComponent, PickOption } from '../../shared/pick.component';
import { MoreComponent } from '../../shared/ui/more.component';
import { TabsComponent, VpTab } from '../../shared/ui/tabs.component';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';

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
  imports: [FollowButtonComponent, SectionHeadComponent, MoreComponent, TabsComponent, L3HeadComponent, StatStripComponent, RouterLink, SourceChipComponent, TermComponent, ActivityListComponent, CheckedTagComponent, FlagTextComponent, EndsComponent, PickComponent],
  // Phones: a tap outside the list menu, or Escape, closes it.
  templateUrl: './deputy.component.html',
  styleUrl: './deputy.component.css'
})
export class DeputyComponent {
  /** Route param, bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly file = toSignal(inject(DeputiesService).file$);
  private readonly parties = toSignal(inject(PartiesService).file$);

  readonly loaded = computed(() => this.file() !== undefined);
  readonly legislature = computed(() => this.file()?.legislature ?? '');
  readonly deputy = computed(() => this.file()?.deputies.find(d => d.id === this.id()));
  private readonly title = pageTitle(
    () => this.loaded() ? this.deputy()?.name.value ?? 'Deputado não encontrado' : null,
    () => this.deputy()
      ? deputyDescription(this.deputy()!.name.value, this.legislature())
      : null
  );
  private readonly notFound = noIndex(() => this.loaded() && !this.deputy());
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
  /** Every deputy's counts, for the comparison chart. */
  readonly counts = toSignal(this.activityService.counts$);
  private readonly router = inject(Router);

  /** A click on another deputy's column in the comparison chart: their page. */
  goTo(id: string): void {
    if (id !== this.id()) this.router.navigate(['/deputado', id]);
  }
  // The competent committee of each initiative (the lists' theme filter) and its vote come in shared.json: the page does not load votes.json or activity.json.
  readonly checkedFiles = computed(() => [this.file(), this.parties(), this.activity(), this.shared(), this.counts()]);

  /**
   * The theme filter of the lists (docs/design.md §6.6), in the address (?tema=&sub=) so it stays from list to list and
   * from deputy to deputy, and travels on to Votações and Iniciativas.
   */
  private readonly route = inject(ActivatedRoute);
  private readonly query = toSignal(this.route.queryParamMap);
  readonly themeF = computed<ThemeFilter>(() => readThemeFilter(this.query()?.get('tema'), this.query()?.get('sub')));
  setTheme(f: ThemeFilter): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: themeFilterParams(f), queryParamsHandling: 'merge', replaceUrl: true });
  }
  readonly voteParties = computed(() => this.shared()?.voteParties ?? []);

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

  /** The tab the reader chose; until then, the first list with entries. */
  readonly open = signal<ActivityKey | null>(null);
  /** Phones: every list in one dropdown (the site's vp-pick), with its count; an empty list cannot be chosen. */
  readonly listOptions = computed<PickOption[]>(() => this.tiles().map(t => ({ key: t.key, label: t.label, count: t.count, disabled: !t.count })));
  readonly selected = computed(() => {
    const o = this.open();
    return (o && this.tiles().some(t => t.key === o && t.count) ? o : null) ?? this.tiles().find(t => t.count)?.key ?? null;
  });
  /** The page is reused from deputy to deputy (only the id changes): start each one fresh. */
  private readonly resetOnDeputy = effect(() => {
    this.id();
    untracked(() => { this.open.set(null); this.openLists.set(new Set()); });
  }, { allowSignalWrites: true });
  readonly facets = FACETS;
  /** The lists in two groups, as on the chart: in the plenary and committees, then outside them. */
  readonly tileGroups = computed(() => {
    const out = new Set<ActivityKey>(['hearings', 'trips', 'youth', 'friendship', 'delegations']);
    return [
      { name: 'Atividade', tiles: this.tiles().filter(t => !out.has(t.key)) },
      { name: 'Fora do plenário', tiles: this.tiles().filter(t => out.has(t.key)) }
    ].filter(g => g.tiles.length);
  });
  /** The group holding the open list (the first group when none is open). */
  readonly currentGroup = computed((): { name: string; tiles: Tile[] } | null => this.tileGroups().find(g => g.tiles.some(t => t.key === this.selected())) ?? this.tileGroups()[0] ?? null);
  /** A group tab: its first list with entries opens. */
  readonly groupTabs = computed<VpTab[]>(() => this.tileGroups().map(g => ({ key: g.name, label: g.name })));
  openGroupByName(name: string): void { const g = this.tileGroups().find(x => x.name === name); if (g) this.openGroup(g.tiles); }
  openGroup(tiles: Tile[]): void {
    const t = tiles.find(x => x.count) ?? tiles[0];
    if (t) this.open.set(t.key);
  }
  readonly openTile = computed(() => this.tiles().find(t => t.key === this.selected()) ?? null);
  /**
   * The answers' documents (PDF links, deputados/respostas-documentos.json): asked for the first time a question list opens,
   * so the other lists never load them. Absent file → the rows show no links.
   */
  readonly answerDocs = signal<AnswerDocsFile | null>(null);
  /** The questions' own documents (deputados/perguntas-documentos.json), asked for with the answers'. */
  readonly questionDocs = signal<QuestionDocsFile | null>(null);
  private docsAsked = false;
  private readonly loadDocs = effect(() => {
    if (this.selected() !== 'questions' || this.docsAsked) return;
    this.docsAsked = true;
    this.activityService.answerDocs$.pipe(take(1)).subscribe(f => this.answerDocs.set(f));
    this.activityService.questionDocs$.pipe(take(1)).subscribe(f => this.questionDocs.set(f));
  });
  readonly openRows = computed(() => {
    const key = this.selected(), a = this.activity(), s = this.shared();
    return key && a && s ? rows(key, a, s, this.answerDocs(), this.questionDocs()) : [];
  });

  /** Age today, from the biography's birth date (whole years). */
  readonly age = computed(() => {
    const iso = this.deputy()?.bio?.birthDate?.value;
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
    const now = new Date(), [y, m, d] = iso.slice(0, 10).split('-').map(Number);
    const before = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
    return now.getFullYear() - y - (before ? 1 : 0);
  });

  /** The short facts of the facts line, one receipt for all. */
  readonly color = partyColor;
  readonly factItems = computed((): ReceiptItem[] => {
    const d = this.deputy(), url = this.bioUrl();
    if (!d) return [];
    const b = d.bio;
    return [
      { label: 'Partido', value: d.party.value, src: d.party.src, verifyUrl: url },
      { label: 'Nome parlamentar', value: d.name.value, src: d.name.src, verifyUrl: url },
      { label: 'Círculo eleitoral', value: d.district.value, src: d.district.src, verifyUrl: url },
      { label: 'Situação', value: d.status.value, src: d.status.src, verifyUrl: url },
      ...(b?.profession ? [{ label: 'Profissão', value: b.profession.value, src: b.profession.src, verifyUrl: url }] : []),
      ...(b?.birthDate && this.age() ? [{ label: `Idade (calculada hoje a partir da data de nascimento, ${ptDate(b.birthDate.value)})`, value: `${this.age()} anos`, src: b.birthDate.src, verifyUrl: url }] : [])
    ];
  });

  /** The short facts under the head: círculo, situação, idade, profissão (words, so text cells). */
  readonly facts = computed((): StatCell[] => {
    const d = this.deputy();
    if (!d) return [];
    const age = this.age(), prof = d.bio?.profession;
    return [
      { label: 'Círculo', n: d.district.value, text: true, term: { t: 'Círculo Eleitoral', word: 'Círculo' } },
      { label: 'Situação', n: d.status.value, text: true },
      ...(age ? [{ label: 'Idade', n: age + ' anos', text: true }] : []),
      ...(prof ? [{ label: 'Profissão', n: prof.value, text: true }] : [])
    ];
  });

  /** One field's receipt (a bio section): the value exactly as shown, with the official page to check it on. */
  one(src: SourceRef, label: string, value: string): ReceiptItem[] {
    return [{ label, value, src, verifyUrl: this.bioUrl() }];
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
    // An entry written over several lines in the file (one post per line) becomes one row per line; the words stay the file's.
    const lines = (f: Fact<string[]> | null) => f ? { ...f, value: f.value.flatMap(t => t.split('\n').map(x => x.trim()).filter(Boolean)) } : null;
    return bio ? TEXT_SECTIONS.map(s => ({ ...s, fact: lines(bio[s.key] as Fact<string[]> | null) })) : [];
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
  /** Phones: each biography section is a closed row until tapped. */
  private readonly accOpenSet = signal(new Set<string>());
  accOpen(key: string): boolean {
    return this.accOpenSet().has(key);
  }
  toggleAcc(key: string): void {
    const next = new Set(this.accOpenSet());
    if (next.has(key)) next.delete(key); else next.add(key);
    this.accOpenSet.set(next);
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

  /** "do Porto", "dos Açores", "de Lisboa". */
  readonly circle = circleOf;

  /** The right-hand detail of an organ row: membership, then roles, as the file writes them. */
  organDetail(o: Organ): string {
    return [o.membership, ...o.roles].filter(Boolean).join(' · ');
  }

  /** The right-hand detail of a legislature row: the group's code and the party, once when they are the same. */
  legislatureParty(l: LegislatureRow): string {
    return [...new Set([l.group, l.party].filter(Boolean))].join(' · ');
  }

  organsText(list: Organ[]): string {
    return list.map(o => this.organText(o)).join(' | ');
  }

  legislaturesText(fact: Fact<{ legislature: string; district: string | null; group: string | null; party: string | null; note: string | null }[]>): string {
    return fact.value.map(l => [l.legislature, l.district, l.group, l.party, l.note].filter(Boolean).join(' · ')).join(' | ');
  }
}
