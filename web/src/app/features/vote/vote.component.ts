import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { noIndex, pageTitle } from '../../core/page-title';
import { voteDescription, voteName } from '../../core/seo-text';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { BudgetService } from '../../core/budget.service';
import { VotesService } from '../../core/votes.service';
import { VoteCardComponent } from '../votes/vote-card.component';
import { JointComponent } from '../initiatives/joint.component';
import { PercursoComponent } from '../initiatives/percurso.component';
import { ResumoComponent } from '../initiatives/resumo.component';
import { FLAGS } from '../../core/flags/flag-catalog';
import { flagSegments, flagVars } from '../../core/flags/flag-text';
import { FlagTextComponent } from '../../core/flags/flag-text.component';

/** One vote on its own page, so it can be linked and shared. Same card and receipts as /votacoes. */
@Component({
  selector: 'vp-vote',
  standalone: true,
  imports: [RouterLink, VoteCardComponent, CheckedTagComponent, FlagTextComponent, JointComponent, PercursoComponent, ResumoComponent],
  template: `
    @if (file(); as f) {
      @if (vote(); as v) {
        <vp-vote-card [vote]="v" [parties]="f.parties" [linkTitle]="false" />
        <!-- E3: the law's text in plain words, under its official title (laws only; nothing for other votes). -->
        <vp-resumo [iniId]="v.iniId" />
        @if (changedNote(); as s) {
          <p class="flag-note"><vp-flag-text [segments]="s" [href]="v.links.official" /></p>
        }
        <!-- The initiative's whole route: this vote is one step of it. -->
        @if (v.stage) { <vp-percurso [iniId]="v.iniId" [stage]="v.stage" [shownVote]="v.id" /> }
        <!-- The initiatives debated together with this one (often voted the same day); nothing when the file lists none. -->
        <vp-joint [iniId]="v.iniId" />
        @if (isBudget()) {
          <p class="same"><a routerLink="/orcamento">Ver o Orçamento do Estado</a></p>
        }
        <vp-checked [files]="[f]" />
        @if (v.alsoRecordedAs.length) {
          <p class="same">A mesma votação está registada também em
            @for (o of v.alsoRecordedAs; track o.id; let last = $last) {
              <a [routerLink]="['/votacao', o.id]">{{ o.type }} {{ o.number }}</a>{{ last ? '.' : ', ' }}
            }
            (mesma data, reunião, descrição, nota da fase, linha e resultado).@if (!v.unanimous) { Conta uma vez no Vota tu e nas percentagens de «Como vota» e «Com quem vota».}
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
    :host { display: grid; gap: 16px; }
    .back { font-size: 14px; justify-self: start; }
    h1 { margin: 0; font-size: clamp(28px, 4vw, 40px); }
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
  private readonly budget = toSignal(inject(BudgetService).file$);
  /** The vote is on a State Budget law (the one /orcamento shows the group votes of): the money side links to it. */
  readonly isBudget = computed(() => {
    const v = this.vote();
    return !!v && !!this.budget()?.years.some(y => y.vote?.law.value === `${v.type.value} ${v.number}`);
  });
  /** Set when this vote's result or official line changed in the file since it was first published. */
  readonly changed = computed(() => this.file()?.flags?.find(f => f.kind === 'vote-changed' && f.id === this.id()) ?? null);
  /** The note for a changed vote (sentence: flag-catalog.ts). */
  readonly changedNote = computed(() => {
    const c = this.changed();
    return c ? flagSegments(FLAGS['vote-changed'].page, flagVars({ ...c })) : null;
  });

  private readonly title = pageTitle(
    () => this.file() ? (this.vote() ? voteName(this.vote()!.type.value, this.vote()!.number) : 'Votação não encontrada') : null,
    () => {
      const v = this.vote();
      return v ? voteDescription(v.result.value, v.dates.generalidade, v.title.value) : null;
    }
  );
  private readonly notFound = noIndex(() => !!this.file() && !this.vote());

}
