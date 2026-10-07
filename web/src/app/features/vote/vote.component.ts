import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { pageTitle } from '../../core/page-title';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { VotesService } from '../../core/votes.service';
import { VoteCardComponent } from '../votes/vote-card.component';
import { ptDate } from '../votes/vote-receipts';

/** One vote on its own page, so it can be linked and shared. Same card and receipts as /votacoes. */
@Component({
  selector: 'vp-vote',
  standalone: true,
  imports: [RouterLink, VoteCardComponent, CheckedTagComponent],
  template: `
    <a class="back" routerLink="/votacoes">← Todas as votações</a>
    @if (file(); as f) {
      @if (vote(); as v) {
        <p class="eyebrow">Votação na generalidade · Legislatura {{ f.legislature }}</p>
        <vp-vote-card [vote]="v" [parties]="f.parties" [linkTitle]="false" />
        @if (changed(); as c) {
          <p class="flag-note">
            Esta votação mudou no ficheiro oficial. Na versão@if (c.wasDate) { de {{ date(c.wasDate) }}}:
            @if (c.wasResult !== c.nowResult) { resultado <b>{{ c.wasResult ?? 'sem resultado' }}</b>@if (c.wasLine !== c.nowLine) {; } }
            @if (c.wasLine !== c.nowLine) { linha oficial «{{ c.wasLine ?? '—' }}» }.
            Mostramos o que o ficheiro diz agora. Uma votação não costuma mudar depois de publicada; pode valer a pena confirmar em
            <a [href]="v.links.official" target="_blank" rel="noopener">parlamento.pt ↗</a>.
          </p>
        }
        <div class="bar">
          <vp-checked [files]="[f]" />
          <button type="button" class="copy" (click)="copy()">{{ copied() ? 'Ligação copiada' : 'Copiar ligação' }}</button>
        </div>
        @if (v.alsoRecordedAs.length) {
          <p class="same">A mesma votação está registada também em
            @for (o of v.alsoRecordedAs; track o.id; let last = $last) {
              <a [routerLink]="['/votacao', o.id]">{{ o.type }} {{ o.number }}</a>{{ last ? '' : ', ' }}
            }.
          </p>
        }
      } @else {
        <h1>Votação não encontrada</h1>
        <p class="same">Não há nenhuma votação com este número nos dados publicados. <a routerLink="/votacoes">Ver todas as votações</a></p>
      }
    } @else {
      <p class="same" data-loading>A carregar…</p>
    }
  `,
  styles: `
    :host { display: grid; gap: 16px; max-width: 860px; }
    .back { font-size: 14px; justify-self: start; }
    .eyebrow { margin: 8px 0 0; font-size: 12px; font-weight: 600; color: var(--green); text-transform: uppercase; letter-spacing: .06em; }
    h1 { margin: 0; font-size: clamp(28px, 4vw, 40px); }
    .bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .copy { min-height: 40px; font: 600 14px var(--sans); color: var(--ink); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; padding: 0 14px; cursor: pointer; }
    .copy:hover { border-color: var(--green); }
    .same { margin: 0; font-size: 14px; color: var(--muted); }
    /* A changed vote: soft, one paragraph of context. */
    .flag-note { margin: 0; padding: 8px 12px; border-left: 3px solid var(--line-strong); font-size: 14px; color: var(--muted); }
    .flag-note b { color: var(--ink); font-weight: 600; }
  `
})
export class VoteComponent {
  /** Route param (official vote id), bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly file = toSignal(inject(VotesService).file$);
  readonly vote = computed(() => this.file()?.votes.find(v => v.id === this.id()));
  /** Set when this vote's result or official line changed in the file since it was first published. */
  readonly changed = computed(() => this.file()?.flags?.find(f => f.kind === 'vote-changed' && f.id === this.id()) ?? null);
  readonly date = ptDate;
  readonly copied = signal(false);

  private readonly title = pageTitle(
    () => this.file() ? (this.vote() ? `${this.vote()!.type.value} ${this.vote()!.number}` : 'Votação não encontrada') : null,
    () => {
      const v = this.vote();
      return v ? `${v.result.value ?? 'Votação'} na generalidade a ${ptDate(v.dates.generalidade)}: ${v.title.value}` : null;
    }
  );

  copy(): void {
    navigator.clipboard?.writeText(location.href).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2500);
    }, () => {});
  }
}
