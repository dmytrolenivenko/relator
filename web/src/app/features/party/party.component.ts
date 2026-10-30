import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ActivityService } from '../../core/activity.service';
import { noIndex, pageTitle } from '../../core/page-title';
import { partyDescription } from '../../core/seo-text';
import { TermComponent } from '../../core/glossary/term.component';
import { ActivityFile, Initiative, PartyActivity } from '../../core/models/activity.models';
import { Position, Vote } from '../../core/models/vote.models';
import { VotesService } from '../../core/votes.service';
import { POSITION_LABEL, ptDate, voteItems } from '../votes/vote-receipts';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { PartiesService } from '../../core/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { BIO_URL, GROUPS_URL, REGISTER_URL, partyCardItems, registerDate } from '../../core/provenance/party-receipts';
import { NO_THEME_LABEL, allyItems, closestItems, contestedItems, lawItems, profileItems, proposalItems, themeItems } from './activity-receipts';
import { InitiativeListComponent } from './initiative-list.component';
import { PARTY_COLOR_RULE, partyColor } from '../../core/party-colors';
import { VoteListComponent } from './vote-list.component';
import { LIST_PAGE } from '../../core/list-page';

/** Rows shown in a pair's list before "Ver todas" (same as every other list on the page). */
const ALLY_PAGE = LIST_PAGE;
const isSingle = (x: Position | null | undefined): boolean => x === 'F' || x === 'C' || x === 'A';

/** One party: identity, seats, leader, deputies by district, what it proposes, who it votes with. */
@Component({
  selector: 'vp-party',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, TermComponent, DatePipe, InitiativeListComponent, VoteListComponent, CheckedTagComponent, NgTemplateOutlet],
  // The party's colour (--pc): the stripe by its name and its own bars (party-colors.ts, "cores indicativas").
  host: { '[style.--pc]': 'pc()' },
  templateUrl: './party.component.html',
  styleUrl: './party.component.css'
})
export class PartyComponent {
  /** The key under Quem vota com quem: three party colours side by side. */
  readonly keyGradient = `linear-gradient(90deg, ${partyColor('PSD')} 0 33%, ${partyColor('CH')} 33% 66%, ${partyColor('PS')} 66%)`;
  /** Route param, bound by withComponentInputBinding. */
  readonly slug = input.required<string>();

  private readonly file = toSignal(inject(PartiesService).file$);

  readonly legislature = computed(() => this.file()?.legislature ?? '');
  private readonly title = pageTitle(
    () => this.loaded() ? this.party()?.name.value ?? 'Partido não encontrado' : null,
    () => {
      const p = this.party();
      if (!p) return null;
      return partyDescription(p.name.value, p.code, p.inParliament);
    }
  );
  private readonly notFound = noIndex(() => this.loaded() && !this.party());
  readonly loaded = computed(() => this.file() !== undefined);
  readonly party = computed(() => this.file()?.parties.find(p => p.slug === this.slug()));
  readonly pc = computed(() => partyColor(this.party()?.code ?? ''));
  readonly color = partyColor;
  readonly colorRule = PARTY_COLOR_RULE;

  /** Deputies of this party the official file gives no current situation for (not counted in the seats). */
  readonly gap = computed(() => (this.file()?.noCurrentStatus?.deputies ?? []).filter(x => x.party === this.party()?.code));
  readonly gapSrc = computed(() => this.file()?.noCurrentStatus?.src ?? null);
  readonly date = ptDate;

  readonly activityFile = toSignal(inject(ActivityService).file$);
  readonly activity = computed(() => { const p = this.party(); return p ? this.activityFile()?.byParty[p.code] ?? null : null; });
  readonly proposalsTotal = computed(() => this.activity()?.proposals.reduce((n, x) => n + x.count, 0) ?? 0);

  /**
   * Initiatives by type for the bar, largest first: one segment per type, so every segment opens its own list
   * (no "Outras"). Shades run from the party's colour to a light tint of it; the type rows carry the same swatch.
   */
  readonly typeParts = computed(() => {
    const ps = [...(this.activity()?.proposals ?? [])].sort((a, b) => b.count - a.count);
    const last = Math.max(1, ps.length - 1);
    return ps.map((p, i) => ({ label: p.type, count: p.count, color: `color-mix(in oklab, var(--pc) ${100 - Math.round(75 * i / last)}%, var(--surface))` }));
  });

  /** First-reading outcome of the party's bills, one linked segment each; key = the /iniciativas ?generalidade= value. */
  genParts(a: PartyActivity): { key: string; label: string; n: number; cls: string }[] {
    return [
      { key: 'aprovado', label: 'Aprovados', n: a.laws.genApproved, cls: 'ok' },
      { key: 'rejeitado', label: 'Rejeitados', n: a.laws.genRejected, cls: 'no' },
      { key: 'sem', label: 'Sem esta votação', n: a.laws.genNotVoted, cls: 'wait' }
    ].filter(g => g.n);
  }

  typeColor(type: string): string | null {
    return this.typeParts().find(t => t.label === type)?.color ?? null;
  }

  /** Named committees first, most initiatives first; "no committee named" last. */
  readonly themes = computed(() => {
    const all = this.activity()?.themes ?? [];
    return [...all.filter(t => t.id), ...all.filter(t => !t.id)];
  });
  readonly themeMax = computed(() => Math.max(1, ...this.themes().map(t => t.count)));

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

  /** The same list on /votacoes, where it can be filtered and sorted (same rule as votesAt). */
  voteLink(code: string, scope: 'all' | 'gov', pos: string): Record<string, string> {
    return scope === 'gov' ? { partido: code, posicao: pos, autor: 'Governo' } : { partido: code, posicao: pos };
  }

  readonly positions: { key: 'F' | 'A' | 'C' | 'other'; label: string }[] = [
    { key: 'F', label: 'A favor' }, { key: 'A', label: 'Abstenção' }, { key: 'C', label: 'Contra' }, { key: 'other', label: 'Sem posição única' }
  ];

  /** Which count is expanded into its list: "type:…", "theme:…", "approved" or "pos:{scope}:{position}". */
  readonly open = signal<string | null>(null);
  /** Phones: "Temas das iniciativas" shows five until "Ver todos". */
  readonly allThemes = signal(false);

  /** #o-que-propoe, #como-vota, #com-quem-vota: the section, once the activity is in. */
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private readonly toFragment = effect(() => {
    const id = this.fragment();
    if (!id || !this.activity()) return;
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
  });

  /** "?votos=C" (from the Partidos page chart): opens that position's list in "Como vota" and scrolls to it. */
  readonly votos = input<string>();
  private readonly openFromLink = effect(() => {
    const v = this.votos();
    if (!v || !['F', 'A', 'C', 'other'].includes(v) || !this.activity()) return;
    untracked(() => {
      this.open.set('pos:all:' + v);
      setTimeout(() => document.getElementById('como-vota')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    });
  });

    /** Every initiative of this party, most recent entry first. */
  readonly allInitiatives = computed((): Initiative[] => {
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

  /** The rows behind the old "Maior / Menor" sentence: a small tag on the highest and lowest percentage (ties tagged too). */
  rankTag(party: string): { label: string; title: string } | null {
    const c = this.closest();
    if (!c) return null;
    if (c.near.includes(party)) return { label: 'maior', title: 'Maior percentagem no mesmo sentido' };
    if (c.far.includes(party)) return { label: 'menor', title: 'Menor percentagem no mesmo sentido' };
    return null;
  }

  /** Highest "Todas" percentage: its bar is the dark green one (ties too). */
  readonly topAllyPct = computed(() => Math.max(-1, ...(this.activity()?.allies ?? []).map(a => a.all.percentage ?? -1)));

  /** Government tick on the agreement track, kept inside the track at 0% and 100%. */
  tickLeft(pct: number): string {
    return `clamp(0px, calc(${pct}% - 1.5px), calc(100% - 3px))`;
  }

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
    if (kind === 'type') return this.allInitiatives().filter(i => i.type === value);
    if (kind === 'gen') {
      const result = ({ aprovado: 'Aprovado', rejeitado: 'Rejeitado', sem: null } as Record<string, string | null>)[value];
      return this.allInitiatives().filter(i => i.type === 'Projeto de Lei' && (i.genResult ?? null) === result);
    }
    return this.allInitiatives().filter(i => (i.themeId ?? 'none') === value);
  }

  readonly noThemeLabel = NO_THEME_LABEL;
  /** Same words on the page and in the receipt. */
  readonly noLeader = 'Nenhum registado';
  readonly profileItems = profileItems;
  readonly closestItems = closestItems;
  readonly proposalItems = proposalItems;
  readonly lawItems = lawItems;
  readonly themeItems = themeItems;
  readonly allyItems = allyItems;
  readonly contestedItems = contestedItems;

  readonly identityItems = computed(() => { const p = this.party(); return p ? partyCardItems(p) : []; });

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
