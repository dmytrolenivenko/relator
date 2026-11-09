import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ResumosService } from '../../core/resumos.service';
import { PercursoService } from '../../core/percurso.service';
import { routeSteps, stepWindow } from '../../core/percurso-steps';
import { resumoSentences } from '../../features/initiatives/resumo.component';
import { VoteBarComponent } from '../../features/votes/vote-bar.component';
import { ptDate, sinceText } from '../../features/votes/vote-receipts';
import { Stage } from '../../core/models/activity.models';
import { ListRow } from './list-row';

/**
 * What a row of the initiative and vote lists opens in place (docs/design.md §7.3): the «Percurso» mini timeline (three steps with the real
 * dates of percurso.json), the AI summary (labelled) or else the fact line, three facts, on Votações the vote bar and its counts, and
 * the two actions. It is drawn only while the row is open, so percurso.json and resumos.json are read when a first row opens, not before.
 */
@Component({
  selector: 'vp-list-row-open',
  standalone: true,
  imports: [RouterLink, VoteBarComponent],
  host: { class: 'lod', '[class.no-tl]': '!window().length' },
  template: `
    @let r = row();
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
    @if (text(); as t) {
      <div class="lod-txt">
        @if (ai()) { <span class="ai-tag" title="Resumo feito por IA. Pode conter erros. Só o texto oficial faz fé.">✦ Resumo automático, feito por IA</span> }
        <p>{{ t }}</p>
        @if (ai()) { <p class="lod-note">Pode conter erros. Só o texto oficial faz fé.</p> }
      </div>
    }
    <dl class="lod-facts">
      <div><dt>Comissão</dt><dd>{{ r.committee ?? (r.ended ? 'Sem comissão' : 'Ainda sem comissão') }}</dd></div>
      @if (r.authors) { <div><dt>Proposto por</dt><dd>{{ r.authors }}</dd></div> }
      @if (last()) { <div><dt>Último passo</dt><dd>{{ last() }}</dd></div> }
    </dl>
    @if (r.vote && r.vote.vote.positions && !r.vote.unanimous && parties().length) {
      <div class="lod-vis"><vp-vote-bar variant="bar" [vote]="r.vote" [parties]="parties()" style="--vb-h: 8px" /><vp-vote-bar variant="line" [vote]="r.vote" [parties]="parties()" /></div>
    }
    <div class="lod-act">
      <a class="lrow-go" [routerLink]="r.link">Ver página completa ›</a>
      @if (r.official) { <a class="lrow-alt" [href]="r.official" target="_blank" rel="noopener">Página oficial ↗<span class="sr-only"> (abre noutro separador)</span></a> }
    </div>
    </div>
  `
})
export class ListRowOpenComponent {
  readonly row = input.required<ListRow>();
  readonly parties = input<string[]>([]);

  private readonly percurso = toSignal(inject(PercursoService).optional$, { initialValue: null });
  private readonly resumos = toSignal(inject(ResumosService).optional$, { initialValue: null });

  /**
   * The three steps of the route to show; empty until percurso.json is in, or when it has no entry for this initiative. A row whose data
   * has no step number (Leis, Em discussão) takes it from percurso.json itself: the step of the latest dated event.
   */
  readonly window = computed(() => {
    const r = this.row(), f = this.percurso();
    let at: Pick<Stage, 'i' | 'end'> | null = r.stage;
    if (!at) {
      const ini = f?.initiatives[r.iniId];
      const i = ini ? Math.max(-1, ...ini.e.map(e => e[2])) : -1;
      at = i >= 0 ? { i, end: r.end } : null;
    }
    const steps = at ? routeSteps(f, r.iniId, at) : null;
    return steps && at && steps.length ? stepWindow(steps, at.i) : [];
  });
  /** The dot of a step: done, the one reached (now, or how it ended: ok published, no rejected, stop withdrawn or lapsed), or still to come. */
  look(state: string): string { return state === 'never' ? 'todo' : state; }
  when(s: { state: string; to: string | null }): string {
    if (s.state === 'never') return 'não chegou aqui';
    if (s.state === 'todo') return 'a seguir';
    return ptDate(s.to ?? (s.state === 'done' ? null : this.row().stage?.date ?? null));
  }

  private readonly summary = computed(() => resumoSentences(this.resumos(), this.row().iniId));
  readonly ai = computed(() => !!this.summary());
  readonly text = computed(() => this.summary() ?? this.row().fact);
  readonly last = computed(() => {
    const r = this.row();
    return !r.lastDate ? '' : r.ended ? ptDate(r.lastDate) : sinceText(r.lastDate);
  });
}
