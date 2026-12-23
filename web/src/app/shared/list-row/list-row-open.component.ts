import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { ResumosService } from '../../core/data/resumos.service';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { PercursoService } from '../../core/data/percurso.service';
import { routeSteps, stepWindow } from '../../core/util/percurso-steps';
import { resumoSentences } from '../../features/initiatives/resumo.component';
import { VoteBarComponent } from '../../features/votes/vote-bar.component';
import { ptDate, sinceText } from '../../features/votes/vote-receipts';
import { Stage } from '../../core/models/activity.models';
import { partyColor } from '../../core/site/party-colors';
import { ListRow } from './list-row';
import { ExplMoreComponent } from './expl-more.component';

/**
 * What a row of the seven lists opens in place (docs/design.md §7.3), in one order: the «Percurso» mini timeline (initiative lists:
 * three steps with the real dates of percurso.json), the text (the AI summary, labelled, or else the fact line; a hearing's subject),
 * one block (the vote bar, who was heard, an organisation's interests), the facts, and the actions. It is drawn only while the row is
 * open, so percurso.json and resumos.json are read when a first row opens, not before.
 */
@Component({
  selector: 'vp-list-row-open',
  standalone: true,
  imports: [RouterLink, VoteBarComponent, NgTemplateOutlet, ExplMoreComponent],
  host: { class: 'lod', '[class.no-tl]': '!window().length' },
  template: `
    @let r = row();
    @let o = r.open;
    @if (window().length) {
      <div class="lod-tl"><h4>Percurso</h4>
        <ol>
          @for (s of window(); track s.key) {
            <li [class]="look(s.state)"><b>{{ s.name }}</b><small>{{ when(s) }}</small></li>
          }
        </ol>
      </div>
    }
    <div class="lod-main">
    <!-- The id and state line opens the opened part (owner, 09-12-2026): the header stays chip, title, date and number, open or closed. -->
    <div class="lr-kick"><b>@if (r.kicker.idTitle) { <abbr [title]="r.kicker.idTitle">{{ r.kicker.id }}</abbr> } @else { {{ r.kicker.id }} }</b>@if (r.kicker.hook; as h) { · <span class="lhook" [title]="h.why">{{ h.text }}</span> }@for (p of r.kicker.parts; track $index) { · {{ p }} }@if (r.kicker.flag) { · <span class="lflag">{{ r.kicker.flag }}</span> }@if (r.date) { <span class="lr-pdate"> · <span class="nw">{{ ptDate(r.date) }}</span></span> }</div>
    @switch (o.kind) {
      @case ('initiative') {
        @if (expl(); as x) {
          <!-- The law's explanation package: its card text (the simple title stays the row's title), then «Ler mais». -->
          <div class="lod-txt">
            <span class="ai-tag" title="Explicação feita por IA. Pode conter erros. Só o texto oficial faz fé.">Explicado com IA</span>
            <p class="lod-card">{{ x.cardText }}</p>
            <vp-expl-more [x]="x" />
            <p class="lod-note">Pode conter erros. Só o texto oficial faz fé.</p>
          </div>
        } @else if (text()) {
          <div class="lod-txt">
            @if (ai()) { <span class="ai-tag" title="Resumo feito por IA. Pode conter erros. Só o texto oficial faz fé.">Resumo automático, feito por IA</span> }
            <p>{{ text() }}</p>
            @if (ai()) { <p class="lod-note">Pode conter erros. Só o texto oficial faz fé.</p> }
          </div>
        }
        <dl class="lod-facts">
          @if (!o.unknown?.includes('committee')) { <div><dt>Comissão</dt><dd>{{ o.committee ?? (o.ended ? 'Sem comissão' : 'Ainda sem comissão') }}</dd></div> }
          @if (o.authors) { <div><dt>Proposto por</dt><dd>{{ o.authors }}</dd></div> }
          @if (last()) { <div><dt>Último passo</dt><dd>{{ last() }}</dd></div> }
          @for (f of o.facts ?? []; track $index) { <div><dt>{{ f.label }}</dt><dd>@if (f.link) { <a [routerLink]="f.link" [queryParams]="f.query">{{ f.value }} ›</a> } @else { {{ f.value }} }</dd></div> }
        </dl>
        @if (o.vote && o.vote.vote.positions && !o.vote.unanimous && parties().length) {
          <div class="lod-vis"><vp-vote-bar variant="parties" [vote]="o.vote" [parties]="parties()" /></div>
        }
      }
      @case ('hearing') {
        <div class="lod-txt"><p>{{ o.subject }}</p></div>
        <ul class="lod-who">@for (w of o.who; track $index) { <li>{{ w }}</li> }</ul>
        <ng-container *ngTemplateOutlet="facts; context: { $implicit: o.facts }" />
      }
      @case ('plenary') {
        @for (v of o.votes; track $index) {
          <div class="lod-txt">
            <p>@if (v.result) { <span class="result" [class.ok]="v.tone === 'ok'" [class.no]="v.tone === 'no'">{{ v.result }}</span> } {{ v.head }}</p>
            @if (v.positions && parties().length) { <div class="lod-vis"><vp-vote-bar variant="parties" [positions]="v.positions" [parties]="parties()" /></div> }
            @if (v.line) { <p class="lod-line">{{ v.line }}</p> }
            @else if (!v.positions) { <p class="lod-note">O ficheiro não traz a posição de cada partido nesta votação.</p> }
          </div>
        }
        @if (o.authors?.length) { <p class="lod-tags">@for (a of o.authors; track a) { <span class="ptag"><i [style.background]="color(a)"></i>{{ a }}</span> }</p> }
        @if (o.who.length) { <ul class="lod-who">@for (w of o.who; track $index) { <li>{{ w }}</li> }</ul> }
        @if (o.note) { <div class="lod-txt"><p>{{ o.note }}</p></div> }
        <ng-container *ngTemplateOutlet="facts; context: { $implicit: o.facts }" />
      }
      @case ('org') {
        @if (o.text) { <div class="lod-txt"><p>{{ o.text }}</p></div> }
        @if (o.tags.length) {
          <p class="lod-tags">@for (t of shownTags(o.tags); track t) { <span>{{ t }}</span> }@if (o.tags.length > TAGS && !allTags()) { <button type="button" class="lod-more" (click)="allTags.set(true)">Mais {{ o.tags.length - TAGS }}</button> }</p>
        }
        <ng-container *ngTemplateOutlet="facts; context: { $implicit: o.facts }" />
      }
    }
    <div class="lod-act">
      @if (r.link) { <a class="lrow-go" [routerLink]="r.link" [queryParams]="r.linkQuery">Ver página completa ›</a> }
      @for (a of r.official; track a.href) { <a class="lrow-alt" [href]="a.href" target="_blank" rel="noopener">{{ a.label }} ↗<span class="sr-only"> (abre noutro separador)</span></a> }
      <!-- Says the opened part folds back, at its end, where the reader finishes (owner, 09-12-2026). -->
      <button type="button" class="lod-close" [attr.aria-controls]="'lr-' + r.key" (click)="close.emit()">Fechar</button>
    </div>
    </div>
    <ng-template #facts let-list>
      @if (list.length) {
        <dl class="lod-facts">
          @for (f of list; track $index) {
            <div><dt>{{ f.label }}</dt><dd>@if (f.link) { <a [routerLink]="f.link" [queryParams]="f.query">{{ f.value }} ›</a> } @else { {{ f.value }} }</dd></div>
          }
        </dl>
      }
    </ng-template>
  `,
  styles: `
    .lod-line { white-space: pre-line; }
  `
})
export class ListRowOpenComponent {
  readonly row = input.required<ListRow>();
  readonly parties = input<string[]>([]);
  readonly ptDate = ptDate;
  /** «Fechar»: the row closes (vp-list-row toggles it). */
  readonly close = output<void>();

  private readonly percurso = toSignal(inject(PercursoService).optional$, { initialValue: null });
  private readonly resumosService = inject(ResumosService);
  private readonly resumos = toSignal(
    toObservable(computed(() => { const o = this.row().open; return o.kind === 'initiative' ? String(o.iniId) : ''; }))
      .pipe(switchMap(id => this.resumosService.for$(id))), { initialValue: null });

  /**
   * The three steps of the route to show; empty until percurso.json is in, when it has no entry for this initiative, or for a row that is
   * not an initiative. A row whose data has no step number (Leis, Em discussão) takes it from percurso.json itself: the step of the
   * latest dated event.
   */
  readonly window = computed(() => {
    const o = this.row().open, f = this.percurso();
    if (o.kind !== 'initiative' || o.unknown?.includes('route')) return [];
    let at: Pick<Stage, 'i' | 'end'> | null = o.stage;
    if (!at) {
      const ini = f?.initiatives[o.iniId];
      const i = ini ? Math.max(-1, ...ini.e.map(e => e[2])) : -1;
      at = i >= 0 ? { i, end: o.end } : null;
    }
    const steps = at ? routeSteps(f, o.iniId, at) : null;
    return steps && at && steps.length ? stepWindow(steps, at.i) : [];
  });
  /** The dot of a step: done, the one reached (now, or how it ended: ok published, no rejected, stop withdrawn or lapsed), or still to come. */
  look(state: string): string { return state === 'never' ? 'todo' : state; }
  when(s: { state: string; to: string | null }): string {
    if (s.state === 'never') return 'não chegou aqui';
    if (s.state === 'todo') return 'a seguir';
    const o = this.row().open;
    return ptDate(s.to ?? (s.state === 'done' ? null : (o.kind === 'initiative' ? o.stage?.date : null) ?? null));
  }

  private readonly explicacoesService = inject(ExplicacoesService);
  private readonly explicacoes = toSignal(
    toObservable(computed(() => { const o = this.row().open; return o.kind === 'initiative' ? String(o.iniId) : ''; }))
      .pipe(switchMap(id => this.explicacoesService.for$(id))), { initialValue: null });
  /** The initiative's explanation package, when it has one: it replaces the summary's first sentences in the opened row. */
  readonly expl = computed(() => { const o = this.row().open; return o.kind === 'initiative' ? this.explicacoes()?.items[String(o.iniId)] ?? null : null; });

  private readonly summary = computed(() => { const o = this.row().open; return o.kind === 'initiative' ? resumoSentences(this.resumos(), o.iniId) : null; });
  readonly ai = computed(() => !!this.summary());
  readonly text = computed(() => { const o = this.row().open; return this.summary() ?? (o.kind === 'initiative' ? o.fact : null); });
  readonly last = computed(() => {
    const o = this.row().open;
    return o.kind !== 'initiative' || !o.lastDate ? '' : o.ended ? ptDate(o.lastDate) : sinceText(o.lastDate);
  });

  /** An organisation's interests: the first few, the rest behind «Mais N». */
  readonly TAGS = 6;
  readonly color = partyColor;
  readonly allTags = signal(false);
  shownTags(tags: string[]): string[] { return this.allTags() ? tags : tags.slice(0, this.TAGS); }
}
