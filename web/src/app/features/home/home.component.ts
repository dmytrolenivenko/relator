import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { PartiesService } from '../../core/data/parties.service';
import { RegistoService } from '../../core/reader/registo.service';
import { toSeatAnswers } from '../../core/reader/registo-rules';
import { RULE_SEAT, seatOf } from '../vota-tu/scoring';
import { shareSeatCard } from '../vota-tu/seat-card';
import { partyColor } from '../../core/site/party-colors';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { REGISTER_URL } from '../../core/provenance/party-receipts';
import { SummaryService } from '../../core/data/summary.service';
import { HemicycleComponent } from './hemicycle.component';
import { HomeExplainerComponent } from './home-explainer.component';
import { HomeLayersComponent } from './home-layers.component';
import { HomeNowComponent } from './home-now.component';
import { HomeVoteComponent } from './home-vote.component';
import { HomeVotaTuComponent } from './home-votatu.component';

/**
 * Home, in the owner's order (04-12-2026): Vota tu first (who it is for, a real vote to answer next to the seats, which light up the
 * parties that voted as the reader), then «Queres perceber o Parlamento?» (the explainer), then Acompanhar («Vê o país em
 * pormenor», the three questions), then Vota tu again (the journey, the games and its other doors), then «O Parlamento agora»
 * (open consultations and the newest votes, as the site's own list rows). Reads parties.json and summary.json; influencia.json
 * for the consultations.
 */
@Component({
  selector: 'vp-home',
  standalone: true,
  imports: [RouterLink, CheckedTagComponent, HemicycleComponent, HomeVoteComponent, HomeExplainerComponent, HomeNowComponent, HomeLayersComponent, HomeVotaTuComponent],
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

  private readonly registo = inject(RegistoService);
  /** Where the reader sits (the 231st seat), worked out from their own record with the published rule; null before the first answer. */
  readonly hasRecord = computed(() => this.registo.count() > 0);
  readonly ruleSeat = RULE_SEAT;
  readonly seat = computed(() => {
    // Without the parties list the rule would see no party and call a full record "poucos": wait for it.
    if (!this.registo.count() || !this.parties()) return null;
    const codes = (this.parties()?.parties ?? []).filter(p => p.inParliament).map(p => p.code);
    return seatOf(codes, toSeatAnswers({ v: 1, votes: this.registo.votes() }));
  });
  /** The party of the seat stays hidden until the reader taps (this screen may be seen by others); not remembered between visits. */
  readonly shown = signal(false);
  /** The seat as an image (9:16) to share or save: only offered once the reader has chosen to show their seat; made in the browser. */
  shareSeat(): void {
    const s = this.seat();
    if (!s?.measurable) return;
    const parties = (this.parties()?.parties ?? []).filter(p => p.inParliament && p.seats.value > 0).map(p => ({ code: p.code, seats: p.seats.value, color: partyColor(p.code) }));
    void shareSeatCard({ parties, code: s.code, pct: s.pct, n: s.n });
  }
  readonly you = computed(() => { const s = this.seat(); return s ? { code: s.measurable && this.shown() ? s.code : null, label: 'tu' } : null; });

  readonly registerUrl = REGISTER_URL;

}
