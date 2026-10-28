import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesService } from '../../core/parties.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { REGISTER_URL } from '../../core/provenance/party-receipts';
import { SummaryService } from '../../core/summary.service';
import { HemicycleComponent } from './hemicycle.component';
import { HomeExplainerComponent } from './home-explainer.component';
import { HomeFeedComponent } from './home-feed.component';
import { HomeLayersComponent } from './home-layers.component';
import { HomeTickerComponent } from './home-ticker.component';
import { HomeVoteComponent } from './home-vote.component';
import { LatestVotesComponent } from './latest-votes.component';

/**
 * Home, short on purpose: a real vote to answer next to the seats (which light up the parties that voted as the reader),
 * the "Como funciona o Parlamento" explainer, then today (open consultations, laws just approved, the latest votes)
 * and the three ways into the site. Reads parties.json and summary.json; influencia.json only for the open consultations.
 */
@Component({
  selector: 'vp-home',
  standalone: true,
  imports: [RouterLink, CheckedTagComponent, HomeTickerComponent, HemicycleComponent, HomeVoteComponent, HomeExplainerComponent, HomeFeedComponent, LatestVotesComponent, HomeLayersComponent],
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

  /** The ways into Vota tu: three answers to "who do I vote for?", the same three the Vota tu hub offers (?jogo= opens one). Shortest first.
   *  Each card leads with a question to the reader (pre + you + post, the pronoun stressed); the game's name is the small tag above it. */
  readonly ways = [
    { id: 'cartas', name: 'Cartas · 1 min', pre: 'Qual é o ', you: 'teu', post: ' partido?', text: 'Descobre-o carta a carta' },
    { id: 'funil', name: 'Funil', pre: 'O que ', you: 'te', post: ' preocupa?', text: 'Do teu problema até ao teu partido' },
    { id: 'cegas', name: 'Às cegas', pre: 'Quem vota como ', you: 'tu', post: '?', text: 'Escolhe leis sem saber de quem são' }
  ];
}
