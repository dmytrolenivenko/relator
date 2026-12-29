import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesService } from '../../core/data/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { REGISTER_URL } from '../../core/provenance/party-receipts';
import { SummaryService } from '../../core/data/summary.service';
import { HemicycleComponent } from './hemicycle.component';
import { HomeDistritoComponent } from './home-distrito.component';
import { HomeAgendaComponent } from './home-agenda.component';
import { HomeExplainerComponent } from './home-explainer.component';
import { HomeLayersComponent } from './home-layers.component';
import { HomeNowComponent } from './home-now.component';
import { HomeVoteComponent } from './home-vote.component';
import { HomeVotaTuComponent } from './home-votatu.component';

/**
 * Home, in the owner's order (04-12-2026): Vota tu first (who it is for, a real vote to answer next to the seats, which light up the
 * parties that voted as the reader), then «Quem te representa?» (the reader's district and its deputies, Seguir), then «Queres perceber o Parlamento?» (the explainer), then Acompanhar («Vê o país em
 * pormenor», the three questions), then Vota tu again (the journey, the games and its other doors), then «O Parlamento agora»
 * (open consultations and the newest votes, as the site's own list rows). Reads parties.json and summary.json; influencia.json
 * for the consultations.
 */
@Component({
  selector: 'vp-home',
  standalone: true,
  imports: [RouterLink, CheckedTagComponent, HemicycleComponent, HomeDistritoComponent, HomeAgendaComponent, HomeVoteComponent, HomeExplainerComponent, HomeNowComponent, HomeLayersComponent, HomeVotaTuComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent {
  readonly parties = toSignal(inject(PartiesService).file$);
  readonly summary = toSignal(inject(SummaryService).file$);

  readonly checkedFiles = computed(() => [this.parties(), this.summary()]);

  /** Seats per party, for the vote card's "N deputados votaram como tu". */
  readonly seats = computed<Record<string, number>>(() =>
    Object.fromEntries((this.parties()?.parties ?? []).filter(p => p.inParliament).map(p => [p.code, p.seats.value])));

  /** The parties that voted as the reader on the card's vote; the hemicycle keeps them lit. */
  readonly matched = signal<string[] | null>(null);

  readonly registerUrl = REGISTER_URL;

}
