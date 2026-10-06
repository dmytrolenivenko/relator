import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ActivityService } from '../../core/activity.service';
import { pageTitle } from '../../core/page-title';
import { TermComponent } from '../../core/glossary/term.component';
import { ActivityFile, Initiative } from '../../core/models/activity.models';
import { Deputy } from '../../core/models/party.models';
import { Position, Vote } from '../../core/models/vote.models';
import { VotesService } from '../../core/votes.service';
import { POSITION_LABEL, ptDate, voteItems } from '../votes/vote-receipts';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { PartiesService } from '../../core/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { BIO_URL, DEPUTIES_LIST_URL, GROUPS_URL, REGISTER_URL, partyCardItems, registerDate } from '../../core/provenance/party-receipts';
import { NO_THEME_LABEL, allyItems, closestItems, contestedItems, lawItems, profileItems, proposalItems, summaryItems, themeItems } from './activity-receipts';
import { InitiativeListComponent } from './initiative-list.component';
import { VoteListComponent } from './vote-list.component';

const ALLY_PAGE = 20;
const isSingle = (x: Position | null | undefined): boolean => x === 'F' || x === 'C' || x === 'A';

/** One party: identity, seats, leader, deputies by district, what it proposes, who it votes with. */
@Component({
  selector: 'vp-party',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, TermComponent, DatePipe, InitiativeListComponent, VoteListComponent, CheckedTagComponent],
  templateUrl: './party.component.html',
  styleUrl: './party.component.css'
})
export class PartyComponent {
  /** Route param, bound by withComponentInputBinding. */
  readonly slug = input.required<string>();

  private readonly file = toSignal(inject(PartiesService).file$);

  readonly legislature = computed(() => this.file()?.legislature ?? '');
  private readonly title = pageTitle(() => this.loaded() ? this.party()?.name.value ?? 'Partido não encontrado' : null);
  readonly loaded = computed(() => this.file() !== undefined);
  readonly party = computed(() => this.file()?.parties.find(p => p.slug === this.slug()));

  /** Deputies grouped by electoral district, in the order tools/ sorted them. */
  readonly districts = computed(() => {
    const groups = new Map<string, Deputy[]>();
    for (const d of this.party()?.deputies ?? []) {
      groups.set(d.district, [...(groups.get(d.district) ?? []), d]);
    }
    return [...groups.entries()].map(([name, deputies]) => ({ name, deputies }));
  });

  /** Deputies of this party the official file gives no current situation for (not counted in the seats). */
  readonly gap = computed(() => (this.file()?.noCurrentStatus?.deputies ?? []).filter(x => x.party === this.party()?.code));
  readonly gapSrc = computed(() => this.file()?.noCurrentStatus?.src ?? null);
  readonly date = ptDate;

  readonly activityFile = toSignal(inject(ActivityService).file$);
  readonly activity = computed(() => { const p = this.party(); return p ? this.activityFile()?.byParty[p.code] ?? null : null; });
  readonly proposalsTotal = computed(() => this.activity()?.proposals.reduce((n, x) => n + x.count, 0) ?? 0);

  /** Named committees first, most initiatives first; "no committee named" last. */
  readonly themes = computed(() => {
    const all = this.activity()?.themes ?? [];
    return [...all.filter(t => t.id), ...all.filter(t => !t.id)];
  });
  readonly themeMax = computed(() => Math.max(1, ...this.themes().map(t => t.count)));

  /** The named committee with most initiatives; none when there is a tie at the top. */
  readonly topTheme = computed(() => {
    const named = this.themes().filter(t => t.id);
    return named.length && named[0].count !== named[1]?.count ? named[0] : null;
  });

  /** Parties sharing the highest and the lowest agreement percentage. */
  readonly closest = computed(() => {
    const allies = (this.activity()?.allies ?? []).filter(a => a.all.percentage !== null);
    if (allies.length < 2) return null;
    const pcts = allies.map(a => a.all.percentage!);
    const nearPct = Math.max(...pcts), farPct = Math.min(...pcts);
    return {
      near: allies.filter(a => a.all.percentage === nearPct).map(a => a.party), nearPct,
      far: allies.filter(a => a.all.percentage === farPct).map(a => a.party), farPct
    };
  });

  /** Same file as /votacoes, so a vote looks the same everywhere. */
  readonly votesFile = toSignal(inject(VotesService).file$);
  readonly checkedFiles = computed(() => [this.file(), this.activityFile(), this.votesFile()]);

  /** First-reading vote of each initiative (the most recent one if there were several). */
  readonly votesByIni = computed(() => {
    const map = new Map<string, Vote>();
    for (const v of this.votesFile()?.votes ?? []) {
      const prev = map.get(v.iniId);
      if (!prev || (v.dates.generalidade ?? '') > (prev.dates.generalidade ?? '')) map.set(v.iniId, v);
    }
    return map;
  });

  readonly voteParties = computed(() => this.votesFile()?.parties ?? []);

  /** Contested votes where this group took position pos ("other" = absent, in more than one column or not in the line). Same rule as the counts. */
  votesAt(scope: 'all' | 'gov', pos: 'F' | 'A' | 'C' | 'other'): Vote[] {
    const code = this.party()?.code;
    if (!code) return [];
    return (this.votesFile()?.votes ?? []).filter(v => {
      if (v.unanimous || v.duplicateOf || !v.vote.positions) return false;
      if (scope === 'gov' && !(v.authors.kind === 'outro' && v.authors.names.includes('Governo'))) return false;
      const x = v.vote.positions[code];
      return pos === 'other' ? !(x === 'F' || x === 'A' || x === 'C') : x === pos;
    });
  }

  readonly positions: { key: 'F' | 'A' | 'C' | 'other'; label: string }[] = [
    { key: 'F', label: 'A favor' }, { key: 'A', label: 'Abstenção' }, { key: 'C', label: 'Contra' }, { key: 'other', label: 'Sem posição única' }
  ];

  /** Which count is expanded into its list: "type:…", "theme:…", "approved" or "pos:{scope}:{position}". */
  readonly open = signal<string | null>(null);

  readonly latest = computed(() => this.all().slice(0, this.activity()?.latestCount ?? 0));

  private readonly all = computed((): Initiative[] => {
    const f = this.activityFile(), a = this.activity();
    return f && a ? a.initiatives.map(id => f.initiatives[id]) : [];
  });

  /** "Com quem vota": the pair whose votes are listed, which half, how many shown. */
  readonly allyTab = signal<'diff' | 'same'>('diff');
  readonly allyLimit = signal(ALLY_PAGE);
  readonly allyPage = ALLY_PAGE;

  toggleAlly(code: string): void {
    this.allyTab.set('diff');
    this.allyLimit.set(ALLY_PAGE);
    this.toggle('ally:' + code);
  }

  setAllyTab(tab: 'diff' | 'same'): void {
    this.allyTab.set(tab);
    this.allyLimit.set(ALLY_PAGE);
  }

  /**
   * The votes behind one pair's percentage, same rule as tools/lib/activity.mjs: first-reading votes not marked
   * unanimous, counted once, where both groups have a single position (F, C or A). diff + same = compared.
   */
  readonly allyVotes = computed(() => {
    const key = this.open(), me = this.party()?.code;
    if (!me || !key?.startsWith('ally:')) return null;
    const other = key.slice(5);
    const diff: Vote[] = [], same: Vote[] = [];
    for (const v of this.votesFile()?.votes ?? []) {
      if (v.unanimous || v.duplicateOf || !v.vote.positions) continue;
      const a = v.vote.positions[me], b = v.vote.positions[other];
      if (!isSingle(a) || !isSingle(b)) continue;
      (a === b ? same : diff).push(v);
    }
    return { other, diff, same };
  });

  readonly allyShown = computed(() => {
    const x = this.allyVotes();
    return x ? (this.allyTab() === 'diff' ? x.diff : x.same).slice(0, this.allyLimit()) : [];
  });

  allyVoteItems(f: ActivityFile, code: string, x: { other: string; diff: Vote[]; same: Vote[] }): ReceiptItem[] {
    return [{
      label: `${code} e ${x.other}: votações que contam`,
      value: `${x.diff.length} em sentido diferente + ${x.same.length} no mesmo sentido = ${x.diff.length + x.same.length}`,
      src: f.src.allies
    }];
  }

  readonly positionLabel = POSITION_LABEL;
  readonly voteItems = voteItems;

  readonly profileRows = computed(() => {
    const a = this.activity();
    return a ? [
      { scope: 'all' as const, label: 'Todas as votações', c: a.profile.all },
      { scope: 'gov' as const, label: 'Iniciativas do Governo', c: a.profile.gov }
    ] : [];
  });

  themeKey(id: string | null): string {
    return 'theme:' + (id || 'none');
  }

  toggle(key: string): void {
    this.open.set(this.open() === key ? null : key);
  }

  listOf(key: string): Initiative[] {
    const f = this.activityFile(), a = this.activity();
    if (!f || !a) return [];
    if (key === 'approved') return a.approved.map(id => f.initiatives[id]);
    if (key === 'published') return a.publishedNoFinal.map(id => f.initiatives[id]);
    const [kind, value] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (kind === 'type') return this.all().filter(i => i.type === value);
    return this.all().filter(i => (i.themeId ?? 'none') === value);
  }

  readonly noThemeLabel = NO_THEME_LABEL;
  /** Same words on the page and in the receipt. */
  readonly noLeader = 'Nenhum registado';
  readonly profileItems = profileItems;
  readonly summaryItems = summaryItems;
  readonly closestItems = closestItems;
  readonly proposalItems = proposalItems;
  readonly lawItems = lawItems;
  readonly themeItems = themeItems;
  readonly allyItems = allyItems;
  readonly contestedItems = contestedItems;

  readonly identityItems = computed(() => { const p = this.party(); return p ? partyCardItems(p) : []; });

  readonly deputiesListUrl = DEPUTIES_LIST_URL;
  readonly groupsUrl = GROUPS_URL;
  readonly registerDate = registerDate;
  readonly registerUrl = REGISTER_URL;

  slugOf(code: string): string | null {
    return this.file()?.parties.find(p => p.code === code)?.slug ?? null;
  }

  bio(id: string | null): string | undefined {
    return id ? BIO_URL + id : undefined;
  }
}
