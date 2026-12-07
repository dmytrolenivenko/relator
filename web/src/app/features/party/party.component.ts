import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ActivityService } from '../../core/data/activity.service';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { partyDescription } from '../../core/site/seo-text';
import { TermComponent } from '../../core/glossary/term.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { Initiative, PartyActivity } from '../../core/models/activity.models';
import { Position, Vote } from '../../core/models/vote.models';
import { VotesService } from '../../core/data/votes.service';
import { POSITION_LABEL, ptDate } from '../votes/vote-receipts';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { PartiesService } from '../../core/data/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { BIO_URL, GROUPS_URL, REGISTER_URL, partyCardItems, registerDate } from '../../core/provenance/party-receipts';
import { closestItems, contestedItems, lawItems, profileItems, proposalItems } from './activity-receipts';
import { InitiativeListComponent } from './initiative-list.component';
import { PartyThemesComponent } from './party-themes.component';
import { PARTY_COLOR_RULE, partyColor } from '../../core/site/party-colors';
import { VoteListComponent } from './vote-list.component';
import { LIST_PAGE } from '../../core/site/list-page';
import { MoreComponent } from '../../shared/ui/more.component';
import { TabsComponent } from '../../shared/ui/tabs.component';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { OrowComponent, OrowNameComponent } from '../../shared/orow/orow.component';

/** Rows shown in a pair's list before "Ver todas" (same as every other list on the page). */
const ALLY_PAGE = LIST_PAGE;
const isSingle = (x: Position | null | undefined): boolean => x === 'F' || x === 'C' || x === 'A';

/** One party: identity, seats, leader, deputies by district, what it proposes, who it votes with. */
@Component({
  selector: 'vp-party',
  standalone: true,
  imports: [OrowComponent, OrowNameComponent, SectionHeadComponent, L3HeadComponent, MoreComponent, TabsComponent, RouterLink, SourceChipComponent, TermComponent, StatStripComponent, DatePipe, InitiativeListComponent, VoteListComponent, CheckedTagComponent, NgTemplateOutlet, PartyThemesComponent],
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

  /** The bar in words: "Projeto de Lei 120, Projeto de Resolução 90, …". */
  readonly typesText = computed(() => this.typeParts().map(t => `${t.label} ${t.count}`).join(', '));

  typeColor(type: string): string | null {
    return this.typeParts().find(t => t.label === type)?.color ?? null;
  }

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

  /** Which count is expanded into its list: "gen:…", "approved", "published", "pos:{scope}:{position}" or "ally:…". */
  readonly open = signal<string | null>(null);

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

  readonly positionLabel = POSITION_LABEL;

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

  toggle(key: string): void {
    this.open.set(this.open() === key ? null : key);
  }

  listOf(key: string): Initiative[] {
    const f = this.activityFile(), a = this.activity();
    if (!f || !a) return [];
    if (key === 'approved') return a.approved.map(id => f.initiatives[id]);
    if (key === 'published') return a.publishedNoFinal.map(id => f.initiatives[id]);
    const [kind, value] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
    if (kind === 'gen') {
      const result = ({ aprovado: 'Aprovado', rejeitado: 'Rejeitado', sem: null } as Record<string, string | null>)[value];
      return this.allInitiatives().filter(i => i.type === 'Projeto de Lei' && (i.genResult ?? null) === result);
    }
    return [];
  }

  /** Same words on the page and in the receipt. */
  readonly noLeader = 'Nenhum registado';

  /** The key numbers under the header: seats, parliamentary leader, register date, share of bills approved at first reading. */
  readonly stripCells = computed((): StatCell[] => {
    const p = this.party();
    if (!p) return [];
    const out: StatCell[] = [];
    if (p.inParliament) {
      const gap = this.gap().length;
      out.push({
        n: String(p.seats.value), label: 'Deputados',
        note: gap ? `+ ${gap} não ${gap === 1 ? 'contado' : 'contados'}` : undefined,
        go: p.seats.value > 0 || gap ? { label: 'Ver a lista ›', to: '/deputados', fragment: p.slug, aria: `${p.seats.value} deputados de ${p.code}: ver a lista` } : undefined
      });
      const leader = p.leader?.value;
      out.push({ n: leader ?? '', label: 'Líder parlamentar', text: true, note: leader ? undefined : this.noLeader, to: leader && p.leaderId ? ['/deputado', p.leaderId] : undefined });
    }
    if (p.registeredOn) out.push({ n: registerDate(p.registeredOn.value), label: 'Registo no Tribunal Constitucional', text: true });
    const a = this.activity();
    if (p.inParliament && this.activityFile() && a && a.laws?.genPercentage !== null) {
      out.push({
        n: String(a.laws.genApproved), label: 'Projetos aprovados na generalidade', note: `de ${a.laws.genVoted} (${a.laws.genPercentage}%)`,
        term: { t: 'Votação na Generalidade', word: 'generalidade' },
        info: 'Aprovar depende sobretudo dos lugares do partido e de quem vota com ele (o Governo e os seus aliados aprovam mais). Não mede a qualidade das propostas.'
      });
    }
    return out;
  });
  readonly profileItems = profileItems;
  readonly closestItems = closestItems;
  readonly proposalItems = proposalItems;
  readonly lawItems = lawItems;
  readonly contestedItems = contestedItems;

  /** The page header and its figures strip are one card: one receipt for all of it (docs/design.md §7.8). */
  readonly headItems = computed((): ReceiptItem[] => {
    const p = this.party();
    if (!p) return [];
    const items = partyCardItems(p);
    if (p.leader) items.push({ label: 'Líder parlamentar', value: p.leader.value ?? this.noLeader, src: p.leader.src, verifyUrl: this.bio(p.leaderId) });
    const f = this.activityFile(), a = this.activity();
    if (p.inParliament && f && a && a.laws.genPercentage !== null) items.push(...lawItems(f, p.code, a).slice(0, 2));
    const gap = this.gap(), gapSrc = this.gapSrc();
    if (gap.length && gapSrc) items.push({ label: 'Lugares não contados', value: String(gap.length), src: gapSrc, verifyUrl: this.bio(gap[0].id) });
    return items;
  });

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
