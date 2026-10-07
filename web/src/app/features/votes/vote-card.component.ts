import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Vote } from '../../core/models/vote.models';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { VoteColumnsComponent } from './vote-columns.component';
import { NO_THEME, POSITION_LABEL, authorsText, dissentSummary, ptDate, voteItems } from './vote-receipts';

/** One first-reading vote: the same card on /votacoes and on the vote's own page (/votacao/:id). */
@Component({
  selector: 'vp-vote-card',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, VoteColumnsComponent],
  template: `
    @let v = vote();
    <div class="meta">
      <span class="num">{{ v.type.value }} {{ v.number }}</span>
      <span class="date">{{ date(v.dates.generalidade) }}</span>
      <span class="theme">{{ v.theme.name ?? noTheme }}</span>
      <vp-src class="chip" [items]="items(v)" [title]="v.type.value + ' ' + v.number" />
    </div>

    @if (linkTitle()) {
      <h3><a [routerLink]="['/votacao', v.id]">{{ v.title.value }}</a></h3>
    } @else {
      <h1>{{ v.title.value }}</h1>
    }
    @if (v.description) { <p class="official-note"><b>Descrição oficial da votação:</b> {{ v.description.value }}</p> }
    @if (v.phaseNote) { <p class="official-note"><b>Nota oficial:</b> {{ v.phaseNote.value }}</p> }
    @if (v.alsoRecordedAs.length) {
      <p class="official-note">Votação registada também em
        @for (o of v.alsoRecordedAs; track o.id; let last = $last) { {{ o.type }} {{ o.number }}{{ last ? '' : ', ' }} }
        (mesma data, reunião, descrição, nota da fase, linha e resultado). Conta uma vez no Vota tu e nas percentagens de «Como vota» e «Com quem vota».</p>
    }

    <div class="outcome">
      <span class="res">{{ v.result.value ?? '—' }}</span>
      @if (v.finalResult) { <span class="final">Votação final global: {{ v.finalResult.value }} ({{ date(v.dates.finalGlobal) }})</span> }
      <span class="by">Proposto por {{ authorText(v) }}</span>
    </div>

    @if (v.conflict) {
      <p class="conflict"><b>A fonte contradiz-se.</b> {{ v.conflict }}</p>
    }
    @if (v.unanimous && !v.conflict) {
      <p class="unan">Marcada como unânime no ficheiro oficial.@if (v.vote.line) { Linha oficial: {{ v.vote.line }} }</p>
    } @else if (v.vote.positions) {
      <vp-vote-columns [vote]="v" [parties]="parties()" />
      @if (dissent(v).length) {
        <details class="dissent" [open]="!linkTitle()">
          <summary>
            @for (d of dissent(v); track d.party + d.position; let last = $last) {
              {{ d.count }} {{ d.count === 1 ? 'deputado' : 'deputados' }} do {{ d.party }} na coluna {{ positionLabel[d.position].toLowerCase() }}{{ last ? '' : ' · ' }}
            }
          </summary>
          <p>
            @for (d of dissent(v); track d.party + d.position) {
              @if (d.names.length) { <span><b>{{ d.party }}, {{ positionLabel[d.position].toLowerCase() }}:</b> {{ d.names.join(', ') }}</span> }
            }
          </p>
        </details>
      }
    }

    <div class="links">
      <a [href]="v.links.official" target="_blank" rel="noopener">Página oficial ↗</a>
      @if (v.links.text) { <a [href]="v.links.text" target="_blank" rel="noopener">Texto integral ↗</a> }
      @if (v.links.notaTecnica) { <a [href]="v.links.notaTecnica" target="_blank" rel="noopener">Nota técnica ↗</a> }
    </div>
  `,
  styles: `
    :host { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); padding: 16px 18px; display: grid; gap: 10px; }
    .meta { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; font-size: 13px; color: var(--muted); }
    .num { font-size: 13px; font-weight: 600; color: var(--ink); }
    .meta .chip { margin-left: auto; }
    h3 { margin: 0; font-size: 16px; font-weight: 600; line-height: 1.4; text-wrap: pretty; }
    h3 a { color: var(--ink); text-decoration: none; }
    h3 a:hover { color: var(--green); text-decoration: underline; }
    h1 { margin: 0; font-size: clamp(20px, 2.6vw, 26px); line-height: 1.3; text-wrap: pretty; }
    .outcome { display: flex; flex-wrap: wrap; gap: 6px 14px; align-items: center; font-size: 13px; color: var(--muted); }
    .res { font-weight: 600; font-size: 13.5px; color: var(--ink); }
    .unan { margin: 0; font-size: 13px; color: var(--muted); white-space: pre-line; }
    .official-note { margin: 0; font-size: 13px; line-height: 1.45; color: var(--ink); white-space: pre-line; }
    .conflict { margin: 0; font-size: 13.5px; line-height: 1.45; color: var(--ink); background: var(--band); border-left: 3px solid var(--green-2); border-radius: 0 6px 6px 0; padding: 8px 12px; }
    .dissent { font-size: 13px; }
    .dissent summary { cursor: pointer; color: var(--ink); font-weight: 600; }
    .dissent p { margin: 6px 0 0; display: grid; gap: 4px; color: var(--muted); }
    .links { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 13px; }
    .links a { color: var(--green); }
  `
})
export class VoteCardComponent {
  readonly vote = input.required<Vote>();
  /** Party codes in the official order. */
  readonly parties = input.required<string[]>();
  /** In a list the title links to the vote's page; on that page it is the page heading. */
  readonly linkTitle = input(true);

  readonly positionLabel = POSITION_LABEL;
  readonly noTheme = NO_THEME;
  readonly authorText = authorsText;
  readonly items = voteItems;
  readonly dissent = dissentSummary;
  readonly date = ptDate;
}
