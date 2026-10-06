import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesFile, Party, SourceRef } from '../../core/models/party.models';
import { PartiesService } from '../../core/parties.service';
import {
  BIO_URL, DEPUTIES_LIST_URL, GROUPS_URL, REGISTER_URL, partyCardItems
} from '../../core/provenance/party-receipts';
import { ptDate } from '../votes/vote-receipts';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

type Uncounted = NonNullable<PartiesFile['noCurrentStatus']>['deputies'][number];

/** Home: every party that legally exists, the ones in parliament first. */
@Component({
  selector: 'vp-parties',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, CheckedTagComponent],
  templateUrl: './parties.component.html',
  styleUrl: './parties.component.css'
})
export class PartiesComponent {
  private readonly file = toSignal(inject(PartiesService).file$);

  readonly data = computed(() => this.file());
  readonly checkedFiles = computed(() => [this.file()]);
  readonly inParliament = computed(() => this.file()?.parties.filter(p => p.inParliament) ?? []);
  readonly outside = computed(() => this.file()?.parties.filter(p => !p.inParliament) ?? []);

  // Counts shown in the headline are computed here, so they get their own receipts.
  private readonly sources = computed(() => this.file()?.sources);

  readonly registeredSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.sources(), 'tc-registo'), field: 'Partidos registados',
    rule: 'Número de partidos na lista de partidos registados do Tribunal Constitucional (linhas com nome, sigla, símbolo e data).'
  }));
  readonly groupsSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.sources(), 'ar-base'), field: 'GruposParlamentares[]',
    rule: 'Número de siglas na lista GruposParlamentares[] do ficheiro Informação Base da legislatura atual.'
  }));
  readonly totalSeatsSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.sources(), 'ar-base'), field: 'Deputados[]',
    rule: 'Soma dos deputados com situação atual "Efetivo…" (DepSituacao em vigor na data de geração) de todos os partidos.'
  }));

  /** "Os outros 14" = registered − in parliament. Both halves have their own source. */
  readonly othersItems = computed<ReceiptItem[]>(() => {
    const total = this.file()?.parties.length ?? 0;
    const inside = this.inParliament().length;
    return [
      { label: 'Partidos registados', value: String(total), src: this.registeredSrc(), verifyUrl: REGISTER_URL },
      { label: 'Na lista do Parlamento', value: String(inside), src: this.groupsSrc(), verifyUrl: GROUPS_URL },
      {
        label: 'Registados fora da lista do Parlamento', value: String(total - inside),
        src: { source: sourceKey(this.sources(), 'tc-registo'), field: 'Partidos registados', rule: `${total} registados − ${inside} na lista do Parlamento = ${total - inside}.` },
        verifyUrl: REGISTER_URL
      }
    ];
  });

  /** Parties with counted seats: a party with 0 gets no segment in the bar. */
  readonly withSeats = computed(() => this.inParliament().filter(p => p.seats.value > 0));

  /** Deputies the file gives no current situation for (N1), by party. Shown on the party's card, not counted. */
  private readonly uncountedBy = computed(() => {
    const map = new Map<string, Uncounted[]>();
    for (const x of this.file()?.noCurrentStatus?.deputies ?? []) {
      const key = x.party ?? '';
      map.set(key, [...(map.get(key) ?? []), x]);
    }
    return map;
  });

  /** Not counted and with no party in the parliamentary list to show them under (none in the current file). */
  readonly uncountedElsewhere = computed(() => {
    const codes = new Set(this.inParliament().map(p => p.code));
    return [...this.uncountedBy().entries()].filter(([code]) => !codes.has(code)).flatMap(([, list]) => list);
  });

  /** The legend repeats each party's seats; one receipt lists them all, and the deputies not counted. */
  readonly legendItems = computed<ReceiptItem[]>(() => [
    ...this.inParliament().map(p => ({
      label: `Lugares contados de ${p.code}`, value: String(p.seats.value), src: p.seats.src, verifyUrl: GROUPS_URL
    })),
    ...this.uncountedItems(this.file()?.noCurrentStatus?.deputies ?? [])
  ]);

  readonly date = ptDate;
  readonly cardItems = partyCardItems;
  readonly deputiesListUrl = DEPUTIES_LIST_URL;
  readonly groupsUrl = GROUPS_URL;
  readonly registerUrl = REGISTER_URL;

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

  seatsText(p: Party): string {
    return p.seats.value + (p.seats.value === 1 ? ' lugar' : ' lugares');
  }

  share(seats: number): number {
    const total = this.file()?.totalSeats ?? 0;
    return total ? (100 * seats) / total : 0;
  }

  year(iso: string | undefined): string {
    return iso ? iso.slice(0, 4) : '';
  }
}
