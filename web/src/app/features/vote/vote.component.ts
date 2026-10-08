import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { pageTitle } from '../../core/page-title';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { VotesService } from '../../core/votes.service';
import { VoteCardComponent } from '../votes/vote-card.component';
import { ptDate } from '../votes/vote-receipts';
import { FLAGS } from '../../core/flags/flag-catalog';
import { flagSegments, flagVars } from '../../core/flags/flag-text';
import { FlagTextComponent } from '../../core/flags/flag-text.component';

/** One vote on its own page, so it can be linked and shared. Same card and receipts as /votacoes. */
@Component({
  selector: 'vp-vote',
  standalone: true,
  imports: [RouterLink, VoteCardComponent, CheckedTagComponent, FlagTextComponent],
  template: `
    @if (file(); as f) {
      @if (vote(); as v) {
        <vp-vote-card [vote]="v" [parties]="f.parties" [linkTitle]="false" />
        @if (changedNote(); as s) {
          <p class="flag-note"><vp-flag-text [segments]="s" [href]="v.links.official" /></p>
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
    h1 { margin: 0; font-size: clamp(28px, 4vw, 40px); }
    .bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .copy { min-height: 40px; font: 600 14px var(--sans); color: var(--ink); background: var(--surface); border: 1px solid var(--line-strong); border-radius: 6px; padding: 0 14px; cursor: pointer; }
    .copy:hover { border-color: var(--green); }
    .same { margin: 0; font-size: 14px; color: var(--muted); }
    /* A changed vote: soft, one paragraph of context. */
    .flag-note { margin: 0; padding: 8px 12px; border-left: 3px solid var(--line-strong); font-size: 14px; color: var(--muted); }
  `
})
export class VoteComponent {
  /** Route param (official vote id), bound by withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly file = toSignal(inject(VotesService).file$);
  readonly vote = computed(() => this.file()?.votes.find(v => v.id === this.id()));
  /** Set when this vote's result or official line changed in the file since it was first published. */
  readonly changed = computed(() => this.file()?.flags?.find(f => f.kind === 'vote-changed' && f.id === this.id()) ?? null);
  /** The note for a changed vote (sentence: flag-catalog.ts). */
  readonly changedNote = computed(() => {
    const c = this.changed();
    return c ? flagSegments(FLAGS['vote-changed'].page, flagVars({ ...c })) : null;
  });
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
