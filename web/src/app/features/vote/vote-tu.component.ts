import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Position, Vote } from '../../core/models/vote.models';
import { RegistoService } from '../../core/reader/registo.service';
import { RegistoAns } from '../../core/reader/registo-rules';
import { partyColor } from '../../core/site/party-colors';

const ANSWERS: { pos: RegistoAns; label: string }[] = [
  { pos: 'F', label: 'A favor' }, { pos: 'C', label: 'Contra' }, { pos: 'A', label: 'Abstenção' }
];
const WORD: Record<RegistoAns, string> = { F: 'a favor', C: 'contra', A: 'abstenção' };

/**
 * «Votar» on a vote's own page (owner 09-12-2026: the page lacked a button to act): the home card's question for this one law.
 * The answer goes to the reader's voting record in this browser (RegistoService, via 'dia', as the home card) and the block then
 * says which parties voted the same way. Already answered (here, on the home or in a game): the answer shows, and can be changed.
 */
@Component({
  selector: 'vp-vote-tu',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (vote().vote.positions) {
      <div class="vt" [class.done]="mine()">
        @if (mine(); as a) {
          <p class="q">Votaste <b>{{ word[a] }}</b>.
            @if (same().length) { Votaram como tu: } @else { Nenhum partido votou como tu. }
          </p>
          @if (same().length) {
            <p class="with">@for (k of same(); track k) { <span class="chip"><span class="dot" [style.--c]="color(k)"></span>{{ k }}</span> }</p>
          }
          <p class="nx">
            <a class="go" routerLink="/vota-tu" [queryParams]="{ jogo: 'mini' }">Votar em mais 10 leis ›</a>
            <span class="chg">Mudar:
              @for (o of answers; track o.pos) { @if (o.pos !== a) { <button type="button" class="ln" (click)="pick(o.pos)">{{ o.label }}</button> } }
            </span>
          </p>
        } @else {
          <p class="q">E tu, como votavas?</p>
          <div class="ch" role="group" aria-label="O teu voto">
            @for (o of answers; track o.pos) { <button type="button" (click)="pick(o.pos)">{{ o.label }}</button> }
          </div>
        }
      </div>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .vt { display: grid; gap: 10px; padding: 16px 18px; border-radius: var(--radius); background: var(--green-soft); }
    .q { margin: 0; font-size: 17px; font-weight: 600; color: var(--ink); }
    .q b { color: var(--green); }
    .ch { display: grid; grid-template-columns: repeat(3, minmax(0, 160px)); gap: 8px; }
    .ch button { min-height: 46px; padding: 0 12px; border: 0; border-radius: 999px; background: var(--green); color: #fff; font: 700 16px var(--sans); cursor: pointer; transition: filter .15s; }
    .ch button:hover, .ch button:focus-visible { filter: brightness(1.12); }
    .with { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
    .chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px 2px 7px; border-radius: 999px; background: var(--surface); font-size: 13px; font-weight: 600; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--c); }
    .nx { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 18px; margin: 0; font-size: 14px; }
    .go { font-weight: 700; color: var(--green); text-decoration: none; }
    .go:hover { text-decoration: underline; text-underline-offset: 3px; }
    .chg { color: var(--muted); }
    .ln { padding: 0 0 0 6px; border: 0; background: none; color: var(--muted); font: inherit; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }
    .ln:hover { color: var(--ink); }
    @media (max-width: 560px) {
      .vt { padding: 14px; }
      .ch { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
      .ch button { font-size: 14px; padding: 0 6px; }
    }
  `
})
export class VoteTuComponent {
  readonly vote = input.required<Vote>();
  private readonly registo = inject(RegistoService);
  readonly answers = ANSWERS;
  readonly word = WORD;
  readonly color = partyColor;

  readonly mine = computed((): RegistoAns | null => this.registo.votes()[this.vote().id]?.a ?? null);
  readonly same = computed(() => {
    const a = this.mine();
    return a ? Object.entries(this.vote().vote.positions ?? {}).filter(([, p]) => p === (a as Position)).map(([k]) => k) : [];
  });

  pick(a: RegistoAns): void {
    const v = this.vote();
    this.registo.recordMany([{ id: v.id, a, pos: v.vote.positions as Record<string, string | null> }], 'dia');
  }
}
