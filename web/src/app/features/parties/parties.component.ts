import { ActivityService } from '../../core/activity.service';
import { ProfilesChartComponent } from './profiles-chart.component';
import { InfoComponent } from '../../core/info.component';
import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rank } from '../../core/rank';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PartyActivity } from '../../core/models/activity.models';
import { PartiesFile, Party, SourceRef } from '../../core/models/party.models';
import { PartiesService } from '../../core/parties.service';
import { VotesService } from '../../core/votes.service';
import { PartyWeekComponent } from './party-week.component';
import { BIO_URL, GROUPS_URL, REGISTER_URL, partyCardItems } from '../../core/provenance/party-receipts';
import { ptDate } from '../votes/vote-receipts';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { partyColor } from '../../core/party-colors';
import { PickComponent } from '../../shared/pick.component';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];
type PartyMetric = 'seats' | 'proposals' | 'approved' | 'rejected' | 'for' | 'against';

/** /partidos: the parties in Parliament, then every other party that legally exists. */
@Component({
  selector: 'vp-parties',
  standalone: true,
  imports: [InfoComponent, RouterLink, SourceChipComponent, CheckedTagComponent, ProfilesChartComponent, PartyWeekComponent, PickComponent],
  templateUrl: './parties.component.html',
  styleUrl: './parties.component.css'
})
export class PartiesComponent {
  private readonly file = toSignal(inject(PartiesService).file$);
  /** Votes per party (activity.json): the two charts. */
  readonly activity = toSignal(inject(ActivityService).file$);
  /** For "A semana de cada partido". */
  readonly votes = toSignal(inject(VotesService).file$);
  private readonly doc = inject(DOCUMENT);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private handledFragment: string | null = null;

  readonly data = computed(() => this.file());
  readonly checkedFiles = computed(() => [this.file(), this.activity(), this.votes()]);
  readonly inParliament = computed(() => this.file()?.parties.filter(p => p.inParliament) ?? []);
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
  readonly cardItems = partyCardItems;

  /** "Ordenar por": the parties in Parliament ranked by one number at a time. */
  readonly metrics: { key: PartyMetric; label: string }[] = [
    { key: 'seats', label: 'Deputados' },
    { key: 'proposals', label: 'Iniciativas' },
    { key: 'approved', label: 'Aprovados na generalidade' },
    { key: 'rejected', label: 'Rejeitados na generalidade' },
    { key: 'for', label: 'Votos a favor' },
    { key: 'against', label: 'Votos contra' }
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
      case 'approved': return a.laws.genVoted ? a.laws.genApproved : null;
      case 'rejected': return a.laws.genVoted ? a.laws.genRejected : null;
      case 'for': return prof.total ? prof.F / prof.total : null;
      case 'against': return prof.total ? prof.C / prof.total : null;
    }
    return null;
  }

  readonly ranked = computed(() => {
    const rows = rank(this.inParliament(), p => this.metricValue(p));
    const share = this.metric() === 'for' || this.metric() === 'against';
    const max = Math.max(...rows.map(r => r.value ?? 0), 0);
    return rows.map(r => ({ ...r, bar: r.value === null ? 0 : share ? r.value * 100 : max ? (100 * r.value) / max : 0 }));
  });

  /** The value as shown: the file's own rounded percentage for votes, "x / y" for bills. */
  shown(p: Party): { n: string; small: string } {
    const a = this.activity()?.byParty[p.code];
    switch (this.metric()) {
      case 'seats': return { n: String(p.seats.value), small: '' };
      case 'proposals': return a ? { n: String(this.total(a)), small: '' } : { n: '—', small: '' };
      case 'approved': return a?.laws.genVoted ? { n: String(a.laws.genApproved), small: ' / ' + a.laws.genVoted } : { n: '—', small: '' };
      case 'rejected': return a?.laws.genVoted ? { n: String(a.laws.genRejected), small: ' / ' + a.laws.genVoted } : { n: '—', small: '' };
      case 'for': return a?.profile.all.pct.F != null ? { n: String(a.profile.all.pct.F), small: '%' } : { n: '—', small: '' };
      case 'against': return a?.profile.all.pct.C != null ? { n: String(a.profile.all.pct.C), small: '%' } : { n: '—', small: '' };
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
      case 'approved':
      case 'rejected': return act?.src.laws;
      default: return act?.src.profile;
    }
  });

  /** The card's receipts: identity and seats, then the leader and the activity numbers it shows. */
  parliamentCardItems(p: Party): ReceiptItem[] {
    const items = partyCardItems(p);
    if (p.leader?.value) items.push({ label: 'Líder parlamentar', value: p.leader.value, src: p.leader.src, verifyUrl: GROUPS_URL });
    const act = this.activity(), a = act?.byParty[p.code];
    if (act && a) {
      items.push({ label: 'Iniciativas', value: String(this.total(a)), src: act.src.proposals });
      if (a.laws.genVoted) items.push({ label: 'Projetos de lei aprovados na votação na generalidade', value: `${a.laws.genApproved} de ${a.laws.genVoted}`, src: act.src.laws });
      const prof = a.profile.all;
      if (prof.total) {
        items.push({ label: 'Votos a favor', value: `${prof.pct.F}% (${prof.F} de ${prof.total})`, src: act.src.profile });
        items.push({ label: 'Votos contra', value: `${prof.pct.C}% (${prof.C} de ${prof.total})`, src: act.src.profile });
      }
    }
    return items;
  }

  /** All initiatives of a party, every type. */
  total(a: PartyActivity): number {
    return a.proposals.reduce((n, x) => n + x.count, 0);
  }
  readonly groupsUrl = GROUPS_URL;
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
