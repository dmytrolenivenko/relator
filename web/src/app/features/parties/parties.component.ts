import { ActivityService } from '../../core/activity.service';
import { ProfilesChartComponent } from './profiles-chart.component';
import { InfoComponent } from '../../core/info.component';
import { DOCUMENT } from '@angular/common';
import { Component, computed, effect, inject, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PartyActivity } from '../../core/models/activity.models';
import { PartiesFile, Party, SourceRef } from '../../core/models/party.models';
import { PartiesService } from '../../core/parties.service';
import { BIO_URL, GROUPS_URL, REGISTER_URL, partyCardItems } from '../../core/provenance/party-receipts';
import { ptDate } from '../votes/vote-receipts';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { partyColor } from '../../core/party-colors';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/** /partidos: the parties in Parliament, then every other party that legally exists. */
@Component({
  selector: 'vp-parties',
  standalone: true,
  imports: [InfoComponent, RouterLink, SourceChipComponent, CheckedTagComponent, ProfilesChartComponent],
  templateUrl: './parties.component.html',
  styleUrl: './parties.component.css'
})
export class PartiesComponent {
  private readonly file = toSignal(inject(PartiesService).file$);
  /** Votes per party (activity.json): the two charts. */
  readonly activity = toSignal(inject(ActivityService).file$);
  private readonly doc = inject(DOCUMENT);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private handledFragment: string | null = null;

  readonly data = computed(() => this.file());
  readonly checkedFiles = computed(() => [this.file()]);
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

  /** The card's receipts: identity and seats, then the leader and the activity numbers it shows. */
  parliamentCardItems(p: Party): ReceiptItem[] {
    const items = partyCardItems(p);
    if (p.leader?.value) items.push({ label: 'Líder parlamentar', value: p.leader.value, src: p.leader.src, verifyUrl: GROUPS_URL });
    const act = this.activity(), a = act?.byParty[p.code];
    if (act && a) {
      items.push({ label: 'Iniciativas', value: String(this.total(a)), src: act.src.proposals });
      if (a.laws.genVoted) items.push({ label: 'Projetos de lei aprovados na votação na generalidade', value: `${a.laws.genApproved} de ${a.laws.genVoted}`, src: act.src.laws });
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
      if (!id || id === this.handledFragment || !this.file()) return;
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
