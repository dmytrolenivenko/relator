import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { ActivityService } from '../../core/data/activity.service';
import { ParliamentTabsComponent } from '../parliament/parliament-tabs.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { nf } from '../../core/format';
import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rank } from '../../core/util/rank';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PartyActivity } from '../../core/models/activity.models';
import { PartiesFile, Party, SourceRef } from '../../core/models/party.models';
import { PartiesService } from '../../core/data/parties.service';
import { DeputiesService } from '../../core/data/deputies.service';
import { VotesService } from '../../core/data/votes.service';
import { PartyWeekComponent } from './party-week.component';
import { BIO_URL, GROUPS_URL, REGISTER_URL, partyCardItems } from '../../core/provenance/party-receipts';
import { ptDate } from '../votes/vote-receipts';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { partyColor } from '../../core/site/party-colors';
import { SwitchComponent } from '../../shared/switch.component';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];
type PartyMetric = 'seats' | 'proposals' | 'laws' | 'votes';

/** /partidos: the parties in Parliament, then every other party that legally exists. */
@Component({
  selector: 'vp-parties',
  standalone: true,
  imports: [SectionHeadComponent, ParliamentTabsComponent, StatStripComponent, RouterLink, SourceChipComponent, CheckedTagComponent, PartyWeekComponent, SwitchComponent],
  templateUrl: './parties.component.html',
  styleUrl: './parties.component.css'
})
export class PartiesComponent {
  private readonly file = toSignal(inject(PartiesService).file$);
  /** Votes per party (activity.json): the two charts. */
  readonly activity = toSignal(inject(ActivityService).file$);
  /** For "A semana de cada partido". */
  readonly votes = toSignal(inject(VotesService).file$);
  /** Every current deputy's biography (deputies.json): women per party. */
  private readonly deputies = toSignal(inject(DeputiesService).file$);
  private readonly doc = inject(DOCUMENT);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private handledFragment: string | null = null;

  readonly data = computed(() => this.file());
  readonly checkedFiles = computed(() => [this.file(), this.activity(), this.votes(), this.deputies()]);
  readonly inParliament = computed(() => this.file()?.parties.filter(p => p.inParliament) ?? []);
  /** The key numbers under the tabs. */
  readonly stripCells = computed((): StatCell[] => {
    const d = this.file();
    if (!d) return [];
    return [
      { n: nf(this.inParliament().length), label: 'na lista do Parlamento',
        info: `A lista de grupos parlamentares do Parlamento na legislatura ${d.legislature} e os outros partidos registados no Tribunal Constitucional. Escolhe um partido para ver a sua página.` },
      { n: nf(this.outside().length), label: 'registados fora dela' }
    ];
  });
  readonly outside = computed(() => this.file()?.parties.filter(p => !p.inParliament) ?? []);

  private readonly sources = computed(() => this.file()?.sources);

  readonly groupsSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.sources(), 'ar-base'), field: 'GruposParlamentares[]',
    rule: 'Número de siglas na lista GruposParlamentares[] do ficheiro Informação Base da legislatura atual.'
  }));

  /** "Mais 14" = registered − in parliament. Both halves have their own source. */
  readonly othersItems = computed<ReceiptItem[]>(() => {
    const total = this.file()?.parties.length ?? 0;
    const inside = this.inParliament().length;
    return [
      {
        label: 'Partidos registados', value: String(total), verifyUrl: REGISTER_URL,
        src: {
          source: sourceKey(this.sources(), 'tc-registo'), field: 'Partidos registados',
          rule: 'Número de partidos na lista de partidos registados do Tribunal Constitucional (linhas com nome, sigla, símbolo e data).'
        }
      },
      { label: 'Na lista do Parlamento', value: String(inside), src: this.groupsSrc(), verifyUrl: GROUPS_URL },
      {
        label: 'Registados fora da lista do Parlamento', value: String(total - inside), verifyUrl: REGISTER_URL,
        src: { source: sourceKey(this.sources(), 'tc-registo'), field: 'Partidos registados', rule: `${total} registados − ${inside} na lista do Parlamento = ${total - inside}.` }
      }
    ];
  });

  /** Deputies the file gives no current situation for (N1), by party. Shown on the party's card, not counted. */
  private readonly uncountedBy = computed(() => {
    const map = new Map<string, Uncounted[]>();
    for (const x of this.file()?.noCurrentStatus?.deputies ?? []) {
      const key = x.party ?? '';
      map.set(key, [...(map.get(key) ?? []), x]);
    }
    return map;
  });

  readonly color = partyColor;

  /** "Ordenar por": the parties in Parliament ranked by one number at a time. */
  readonly metrics: { key: PartyMetric; label: string }[] = [
    { key: 'seats', label: 'Deputados' },
    { key: 'proposals', label: 'Iniciativas' },
    { key: 'laws', label: 'Projetos de lei votados' },
    { key: 'votes', label: 'A favor e contra' }
  ];
  readonly metric = signal<PartyMetric>('seats');
  readonly metricLabel = computed(() => this.metrics.find(m => m.key === this.metric())!.label);

  /** The exact number the order uses (a share for the vote metrics, so rounding never decides a place). */
  private metricValue(p: Party): number | null {
    if (this.metric() === 'seats') return p.seats.value;
    const a = this.activity()?.byParty[p.code];
    if (!a) return null;
    const prof = a.profile.all;
    switch (this.metric()) {
      case 'proposals': return this.total(a);
      // Ordered by approved bills, then by votes "a favor" (the green part of each bar).
      case 'laws': return a.laws.genVoted ? a.laws.genApproved : null;
      case 'votes': return prof.total ? prof.F / prof.total : null;
    }
    return null;
  }

  readonly ranked = computed(() => {
    const rows = rank(this.inParliament(), p => this.metricValue(p));
    const share = this.metric() === 'votes';
    const max = Math.max(...rows.map(r => r.value ?? 0), 0);
    return rows.map(r => ({ ...r, bar: r.value === null ? 0 : share ? r.value * 100 : max ? (100 * r.value) / max : 0 }));
  });

  /** The value as shown: the file's own rounded percentage for votes, "x / y" for bills. */
  shown(p: Party): { n: string; small: string } {
    const a = this.activity()?.byParty[p.code];
    switch (this.metric()) {
      case 'seats': return { n: String(p.seats.value), small: '' };
      case 'proposals': return a ? { n: String(this.total(a)), small: '' } : { n: '—', small: '' };
      case 'laws': return a?.laws.genVoted ? { n: String(a.laws.genApproved), small: ' / ' + a.laws.genVoted } : { n: '—', small: '' };
      case 'votes': return a?.profile.all.pct.F != null ? { n: String(a.profile.all.pct.F), small: '%' } : { n: '—', small: '' };
    }
  }

  /** Where the chosen number comes from, next to "Ordenado por". */
  readonly metricSrc = computed<SourceRef | undefined>(() => {
    const act = this.activity();
    switch (this.metric()) {
      case 'seats': {
        const s = this.inParliament()[0]?.seats.src;
        return s && { ...s, rule: (s.rule ?? '').replace(/ é [A-Z][A-Za-z-]*\. /, ' é a sigla do partido. ') };
      }
      case 'proposals': return act?.src.proposals;
      case 'laws': return act?.src.laws;
      default: return act?.src.profile;
    }
  });

  /** Per party code: deputies with CadSexo "F" and "M", as the file writes it. A deputy with no value is in neither (never a guess). */
  readonly sexBy = computed(() => {
    const map = new Map<string, { f: number; m: number }>();
    for (const d of this.deputies()?.deputies ?? []) {
      const sex = d.bio?.sex?.value;
      if (sex !== 'F' && sex !== 'M') continue;
      const s = map.get(d.party.value) ?? { f: 0, m: 0 };
      if (sex === 'F') s.f++; else s.m++;
      map.set(d.party.value, s);
    }
    return map;
  });

  /** Laws voted at the first reading: the longest bar of "Projetos de lei votados". */
  private readonly maxVoted = computed(() =>
    Math.max(1, ...this.inParliament().map(p => this.activity()?.byParty[p.code]?.laws.genVoted ?? 0)));

  /**
   * Each bar in parts, a thin white line between them. Deputados: F | M and Iniciativas: projetos de lei | other
   * types, in the party colour. Aprovados e rejeitados (bar = laws voted at the first reading) and A favor e contra
   * (bar = every contested vote) in the vote colours: green, grey for abstenção, red, as on every vote of the site.
   * `bar` = the bar's length (% of the track), `segs` = its parts in order, `note` = the line under the number.
   * Null when the data is not in yet (the plain bar is shown).
   */
  split(p: Party, bar: number): { bar: number; segs: { n: number; color: string }[]; note: string; aria: string } | null {
    const c = this.color(p.code);
    const a = this.activity()?.byParty[p.code];
    switch (this.metric()) {
      case 'seats': {
        const s = this.sexBy().get(p.code);
        if (!s || !(s.f + s.m)) return null;
        const note = `${s.f} F · ${s.m} M`;
        return { bar, segs: [{ n: s.f, color: c }, { n: s.m, color: c }], note, aria: note };
      }
      case 'proposals': {
        if (!a) return null;
        const laws = a.proposals.find(x => x.type === 'Projeto de Lei')?.count ?? 0, rest = this.total(a) - laws;
        const note = `${laws} de lei · ${rest} ${rest === 1 ? 'outra' : 'outras'}`;
        return { bar, segs: [{ n: laws, color: c }, { n: rest, color: c }], note, aria: `${laws} projetos de lei, ${rest} de outros tipos` };
      }
      case 'laws': {
        if (!a?.laws.genVoted) return null;
        const { genApproved: ok, genRejected: no, genVoted: voted } = a.laws;
        return {
          bar: (100 * voted) / this.maxVoted(),
          segs: [{ n: ok, color: 'var(--pos-f)' }, { n: no, color: 'var(--pos-c)' }],
          note: no ? `${no} ${no === 1 ? 'rejeitado' : 'rejeitados'}` : '', aria: `${ok} aprovados, ${no} rejeitados, de ${voted} votados na generalidade`
        };
      }
      default: {
        const pr = a?.profile.all;
        if (!pr?.total) return null;
        return {
          bar: (100 * (pr.F + pr.A + pr.C)) / pr.total,
          segs: [{ n: pr.F, color: 'var(--pos-f)' }, { n: pr.A, color: 'var(--pos-a)' }, { n: pr.C, color: 'var(--pos-c)' }],
          note: `contra ${pr.pct.C}%`, aria: `a favor ${pr.pct.F}%, abstenção ${pr.pct.A}%, contra ${pr.pct.C}%`
        };
      }
    }
  }

  /**
   * The key over the list. Party-colour views: the words on each side of a small bar with a white line.
   * Vote-colour views: one square per colour, as the site's chart legends.
   */
  readonly splitKey = computed<{ left: string; right: string; swatches: { cls: string; label: string }[] }>(() => {
    switch (this.metric()) {
      case 'seats': return { left: 'F', right: 'M', swatches: [] };
      case 'proposals': return { left: 'Projetos de lei', right: 'Outros tipos', swatches: [] };
      case 'laws': return { left: '', right: '', swatches: [{ cls: 'F', label: 'Aprovados na generalidade' }, { cls: 'C', label: 'Rejeitados' }] };
      default: return { left: '', right: '', swatches: [{ cls: 'F', label: 'A favor' }, { cls: 'A', label: 'Abstenção' }, { cls: 'C', label: 'Contra' }] };
    }
  });

  readonly sexSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.deputies()?.sources, 'ar-bio'), field: 'CadSexo',
    rule: 'Deputados de cada partido com CadSexo "F" e "M" no Registo Biográfico, como o ficheiro escreve.'
  }));

  /** One receipt for the "No Parlamento" section (docs/design.md §7.8): each row's number as sorted, its split, its leader, and the seats not counted. */
  readonly rankItems = computed((): ReceiptItem[] => {
    const src = this.metricSrc(), seats = this.metric() === 'seats', items: ReceiptItem[] = [];
    for (const { item: p } of this.ranked()) {
      const v = this.shown(p);
      if (src) items.push({ label: `${p.code}: ${this.metricLabel()}`, value: v.n + v.small, src });
      const s = this.sexBy().get(p.code);
      if (seats && s) items.push({ label: `${p.code}: deputados por sexo`, value: `${s.f} F · ${s.m} M`, src: this.sexSrc() });
      if (p.leader?.value) items.push({ label: `${p.code}: líder parlamentar`, value: p.leader.value, src: p.leader.src, verifyUrl: GROUPS_URL });
    }
    return [...items, ...this.uncountedItems(this.file()?.noCurrentStatus?.deputies ?? [])];
  });

  /** One receipt for the registered list: every row's name, sigla and date. */
  readonly registeredItems = computed(() => this.outside().flatMap(p => partyCardItems(p).map(i => ({ ...i, label: `${p.code}: ${i.label}` }))));

  /** All initiatives of a party, every type. */
  total(a: PartyActivity): number {
    return a.proposals.reduce((n, x) => n + x.count, 0);
  }
  readonly registerUrl = REGISTER_URL;

  /** /partidos#registados (the "Ver todos" link under the seats on the home page): scroll there once the lists are in. */
  constructor() {
    effect(() => {
      const id = this.fragment();
      // The weekly and profile charts above the target load later and would push it down: wait for them too.
      if (!id || id === this.handledFragment || !this.file() || !this.votes() || !this.activity()) return;
      this.handledFragment = id;
      untracked(() => setTimeout(() => this.scrollTo(id)));
    });
  }

  uncounted(p: Party): Uncounted[] {
    return this.uncountedBy().get(p.code) ?? [];
  }

  names(list: Uncounted[]): string {
    return list.map(x => x.name).join(', ');
  }

  /** Each deputy not counted, as the file has them. */
  uncountedItems(list: Uncounted[]): ReceiptItem[] {
    const src = this.file()?.noCurrentStatus?.src;
    return src ? list.map(x => ({
      label: `Não contado: ${x.name}`,
      value: `${x.party ?? 'sem partido no ficheiro'} · ${x.district}\nÚltima situação registada: ${x.lastStatus ?? 'a fonte não indica'}, até ${ptDate(x.lastEnd)}`,
      src, verifyUrl: BIO_URL + x.id
    })) : [];
  }

  share(seats: number): number {
    const total = this.file()?.totalSeats ?? 0;
    return total ? (100 * seats) / total : 0;
  }

  /** Scroll there, then move focus (no anchor scrolling configured in the router). */
  private scrollTo(id: string): void {
    const el = this.doc.getElementById(id);
    if (!el) return;
    const calm = this.doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  }

  year(iso: string | undefined): string {
    return iso ? iso.slice(0, 4) : '';
  }
}
