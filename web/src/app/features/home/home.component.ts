import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CopyLinkComponent } from '../../shared/copy-link.component';
import { Fact, SourceRef } from '../../core/models/party.models';
import { ApprovedInitiative } from '../../core/models/summary.models';
import { PartiesService } from '../../core/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { GROUPS_URL, REGISTER_URL } from '../../core/provenance/party-receipts';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { SummaryService } from '../../core/summary.service';
import { ptDate } from '../votes/vote-receipts';
import { DistrictDeputiesComponent } from './district-deputies.component';
import { HemicycleComponent } from './hemicycle.component';
import { HomeLayersComponent } from './home-layers.component';
import { HomeThemesComponent } from './home-themes.component';
import { LatestVotesComponent } from './latest-votes.component';

interface NumberTile { label: string; fact: Fact<number>; verifyUrl?: string; }

/**
 * Home: the seats, the ways in, the legislature in numbers, your district's deputies and the themes,
 * what was approved and voted last.
 * Reads parties.json and summary.json only; votes.json (several MB) stays on /votacoes.
 */
@Component({
  selector: 'vp-home',
  standalone: true,
  imports: [RouterLink, CopyLinkComponent, SourceChipComponent, CheckedTagComponent, HemicycleComponent, LatestVotesComponent, DistrictDeputiesComponent, HomeThemesComponent, HomeLayersComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent {
  readonly parties = toSignal(inject(PartiesService).file$);
  readonly summary = toSignal(inject(SummaryService).file$);

  readonly checkedFiles = computed(() => [this.parties(), this.summary()]);

  /** The hero's "Encontra os deputados do teu círculo": down to the district picker, ready to choose. */
  toDistrict(): void {
    // The dropdown on a phone; on a PC it is hidden and the district buttons take its place.
    const select = document.getElementById('district-select');
    const sel = select?.offsetParent ? select : document.querySelector<HTMLElement>('vp-district-deputies .d-chips button');
    sel?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    sel?.focus({ preventScroll: true });
  }
  readonly inParliament = computed(() => this.parties()?.parties.filter(p => p.inParliament).length ?? 0);

  readonly groupsSrc = computed<SourceRef>(() => ({
    source: sourceKey(this.parties()?.sources, 'ar-base'), field: 'GruposParlamentares[]',
    rule: 'Número de siglas na lista GruposParlamentares[] do ficheiro Informação Base da legislatura atual.'
  }));

  /** "A legislatura em números": each value with the rule tools/summary.mjs wrote for it. */
  readonly numbers = computed<NumberTile[]>(() => {
    const n = this.summary()?.numbers;
    if (!n) return [];
    return [
      { label: 'Votações na generalidade', fact: n.votes },
      { label: 'Projetos e propostas de lei aprovados na votação final global', fact: n.approved },
      { label: 'Lugares contados', fact: n.seats, verifyUrl: GROUPS_URL },
      { label: 'Partidos na lista do Parlamento', fact: n.parties, verifyUrl: GROUPS_URL }
    ];
  });

  /** Phones: one "Fontes" for the whole block instead of one per number (the same four receipts). */
  readonly numbersItems = computed<ReceiptItem[]>(() =>
    this.numbers().map(t => ({ label: t.label, value: String(t.fact.value), src: t.fact.src, verifyUrl: t.verifyUrl })));

  readonly date = ptDate;
  readonly groupsUrl = GROUPS_URL;
  readonly registerUrl = REGISTER_URL;

  authors(a: ApprovedInitiative): string {
    return a.authors.names.length ? a.authors.names.join(', ') : 'A fonte não indica';
  }

  /** Every value shown for one approved initiative, each with its source. */
  approvedItems(a: ApprovedInitiative): ReceiptItem[] {
    const verifyUrl = a.link;
    return [
      { label: 'Título oficial', value: a.title.value, src: a.title.src, verifyUrl },
      { label: 'Tipo e número', value: `${a.type.value} ${a.number}`, src: a.numberSrc, verifyUrl },
      { label: 'Proposto por', value: this.authors(a), src: a.authors.src, verifyUrl },
      { label: 'Data da votação final global', value: ptDate(a.finalDate.value), src: a.finalDate.src, verifyUrl },
      { label: 'Resultado na votação final global', value: a.finalResult.value ?? 'A fonte não indica', src: a.finalResult.src, verifyUrl },
      {
        label: 'Página oficial', value: a.link, verifyUrl,
        src: { source: a.title.src.source, field: 'IniId', rule: 'Página oficial = DetalheIniciativa.aspx?BID= seguido do IniId (o mesmo formato que o ficheiro usa no campo Links).' }
      }
    ];
  }
}
