import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DeputyActivityService } from '../../core/data/deputy-activity.service';
import { InfoComponent } from '../../core/ui/info.component';
import { RecipientAnswers } from '../../core/models/deputy-activity.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { fold } from '../../core/util/text';
import { LIST_PAGE } from '../../core/site/list-page';
import { SwitchComponent } from '../../shared/switch.component';
import { ptDate } from '../votes/vote-receipts';

type Side = 'governo' | 'outras';
const nf = (n: number) => n.toLocaleString('pt-PT').replace(/[  ]/g, ' ');

/**
 * "Respostas às perguntas": how each recipient answered the questions deputies sent it (deputados/respostas.json,
 * tools/lib/respostas.mjs). About the recipients, never the deputies. A neutral table in alphabetical order, never ranked:
 * the Government first, every other body behind a switch. Folded at the end of /deputados; nothing without the file.
 */
@Component({
  selector: 'vp-answers',
  standalone: true,
  imports: [InfoComponent, SourceChipComponent, SwitchComponent],
  template: `
    @if (file(); as f) {
      <details class="fold" id="respostas">
        <summary>Respostas às perguntas dos deputados <small>quem respondeu, e em quanto tempo, por destinatário</small></summary>
        <div class="fold-body">
          <p class="section-note">Perguntas e requerimentos com o prazo de resposta terminado a {{ date(f.asOf) }}, a data mais recente do ficheiro.
            <vp-info label="Como se conta">{{ f.src.rule }}</vp-info>
            <vp-src [items]="items()" title="Respostas às perguntas dos deputados" /></p>
          <vp-switch label="Destinatários" [options]="sides()" [value]="side()" (pick)="setSide($any($event))" />
          @if (list().length > 10 || query()) {
            <label class="search"><span class="sr-only">Procurar destinatário</span>
              <input type="search" [value]="query()" (input)="setQuery($any($event.target).value)" placeholder="Procurar destinatário" autocomplete="off">
            </label>
          }
          @if (shown().length) {
            <div class="ans" role="table" aria-label="Respostas por destinatário">
              <div class="ans-row ans-head" role="row">
                <span class="who" role="columnheader">Destinatário, de A a Z</span>
                <span role="columnheader">Enviadas</span>
                <span role="columnheader">Prazo terminado</span>
                <span role="columnheader">Respondidas</span>
                <span role="columnheader">Sem resposta registada</span>
                <span role="columnheader">Mediana</span>
              </div>
              @for (r of shown().slice(0, limit()); track r.name) {
                <div class="ans-row" role="row">
                  <span class="who" role="cell">{{ r.name }}</span>
                  <span role="cell" data-l="enviadas">{{ n(r.sent) }}</span>
                  <span role="cell" data-l="prazo terminado">{{ n(r.due) }}</span>
                  <span role="cell" data-l="respondidas">{{ n(r.answered) }}@if (r.due) { <small>{{ pct(r.answered, r.due) }}</small> }</span>
                  <span role="cell" data-l="sem resposta">{{ n(r.open) }}</span>
                  <span role="cell" data-l="mediana">{{ r.median == null ? '—' : r.median + (r.median === 1 ? ' dia' : ' dias') }}</span>
                </div>
              }
            </div>
            @if (shown().length > limit()) {
              <button type="button" class="more" (click)="limit.set(limit() + page)">Mostrar mais ({{ shown().length - limit() }})</button>
            }
          } @else {
            <p class="section-note">Nenhum destinatário com este nome.</p>
          }
          <p class="note">Cada nome como o ficheiro o escreve: um ministério que mudou de nome aparece com os dois nomes.
            Mediana = dias entre o envio e a primeira resposta.</p>
        </div>
      </details>
    }
  `,
  styles: `
    :host { display: block; }
    .search input { width: 100%; max-width: 420px; }
    .ans { display: grid; font-size: 14px; }
    .ans-row { display: grid; grid-template-columns: minmax(0, 1fr) repeat(5, 92px); gap: 8px; align-items: baseline; padding: 8px 0; border-bottom: 1px solid var(--line); }
    .ans-row > span:not(.who) { text-align: right; font-variant-numeric: tabular-nums; }
    .ans-row small { margin-left: 4px; font-size: 12px; color: var(--muted); }
    .ans-head { font-size: 12.5px; font-weight: 600; color: var(--muted); border-bottom-color: var(--line-strong); padding-top: 0; align-items: end; }
    .who { overflow-wrap: anywhere; color: var(--ink); }
    .ans-head .who { color: var(--muted); }
    .note { margin: 0; font-size: 12.5px; color: var(--muted); max-width: 70ch; }
    /* Phones: the name, then the numbers as one wrapped line with their words. */
    @media (max-width: 560px) {
      .ans-row.ans-head { display: none; }
      .ans-row { display: flex; flex-wrap: wrap; gap: 2px 12px; padding: 10px 0; }
      .ans-row > span:not(.who) { text-align: left; font-size: 13px; color: var(--muted); }
      .ans-row .who { flex: 1 0 100%; font-weight: 600; }
      .ans-row > span[data-l]::after { content: ' ' attr(data-l); }
      .ans-row > span[data-l='mediana']::before { content: 'mediana '; }
      .ans-row > span[data-l='mediana']::after { content: none; }
    }
  `
})
export class AnswersComponent {
  readonly file = toSignal(inject(DeputyActivityService).answers$);
  readonly side = signal<Side>('governo');
  readonly query = signal('');
  readonly page = LIST_PAGE;
  readonly limit = signal(LIST_PAGE * 4);
  readonly n = nf;
  readonly date = ptDate;

  readonly sides = computed(() => {
    const rows = this.file()?.rows ?? [];
    const gov = rows.filter(r => r.gov).length;
    return [{ key: 'governo', label: 'Governo', count: gov }, { key: 'outras', label: 'Outras entidades', count: rows.length - gov }];
  });
  readonly list = computed((): RecipientAnswers[] => (this.file()?.rows ?? []).filter(r => r.gov === (this.side() === 'governo')));
  readonly shown = computed(() => {
    const q = fold(this.query().trim());
    return q ? this.list().filter(r => fold(r.name).includes(q)) : this.list();
  });
  setSide(s: Side): void { this.side.set(s); this.query.set(''); }
  setQuery(q: string): void { this.query.set(q); }
  /** A new list or search starts at the first page again. */
  private readonly resetPage = effect(() => { this.shown(); untracked(() => this.limit.set(LIST_PAGE * 4)); }, { allowSignalWrites: true });

  pct(a: number, b: number): string { return `${Math.floor(100 * a / b)}%`; }

  readonly items = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? this.shown().map(r => ({
      label: r.name,
      value: `${r.sent} enviadas, ${r.due} com prazo terminado, ${r.answered} respondidas, ${r.open} sem resposta, mediana ${r.median ?? '—'} dias`,
      src: f.src
    })) : [];
  });
}
