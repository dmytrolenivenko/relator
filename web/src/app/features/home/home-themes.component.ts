import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SourceRef } from '../../core/models/party.models';
import { ThemeCount } from '../../core/models/summary.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { NO_THEME } from '../votes/vote-receipts';

/**
 * "Explorar por tema": one chip per option of the /votacoes theme filter, in the official committee
 * order (not by count), each opening /votacoes with that filter. Counts from summary.json.
 */
@Component({
  selector: 'vp-home-themes',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  template: `
    <div class="head">
      <div class="title-row">
        <h2 id="themes-title">Explorar por tema</h2>
        <vp-src [items]="items()" title="Votações por tema" />
      </div>
      <p class="note">Tema = a comissão parlamentar competente. Número de votações na generalidade de cada uma, pela ordem oficial das comissões.</p>
    </div>
    <ul class="chips">
      @for (t of themes(); track t.id) {
        <li>
          @if (t.count.value) {
            <a routerLink="/votacoes" [queryParams]="{ tema: t.id ?? 'none' }" [class.none]="!t.id">
              <span class="name">{{ t.name ?? noTheme }}</span>
              <span class="n">{{ t.count.value }}<span class="sr-only"> {{ t.count.value === 1 ? 'votação' : 'votações' }}</span></span>
            </a>
          } @else {
            <span class="chip off">
              <span class="name">{{ t.name ?? noTheme }}</span>
              <span class="n">0<span class="sr-only"> votações</span></span>
            </span>
          }
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
    .head { display: grid; gap: 4px; padding-bottom: 12px; border-bottom: 1px solid var(--line-strong); }
    .title-row { display: flex; align-items: baseline; gap: 10px; }
    h2 { margin: 0; font-size: clamp(22px, 3vw, 28px); }
    .note { margin: 0; font-size: 14px; color: var(--muted); }
    .chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
    .chips a, .chip {
      display: inline-flex; align-items: baseline; gap: 10px; min-height: 40px; padding: 9px 12px; border: 1px solid var(--line-strong);
      border-radius: 6px; background: var(--surface); color: var(--green); text-decoration: none; font-size: 14px; line-height: 1.35;
      transition: border-color .15s, box-shadow .15s;
    }
    .chips a:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .n { color: var(--ink); }
    /* Zero votes: not a link, so tinted and borderless. */
    .chip.off { color: var(--muted); background: var(--band); border-color: transparent; }
    .chip.off .n { color: var(--muted); }
    .name { overflow-wrap: anywhere; }
    .n { font-weight: 600; font-variant-numeric: tabular-nums; }
  `
})
export class HomeThemesComponent {
  readonly themes = input.required<ThemeCount[]>();
  /** How the list was made, and the check that it adds up. */
  readonly src = input.required<SourceRef>();

  readonly noTheme = NO_THEME;

  /** The list's rule first, then every count with its own rule. */
  readonly items = computed<ReceiptItem[]>(() => {
    const list = this.themes();
    const named = list.filter(t => t.id);
    const sum = list.reduce((n, t) => n + t.count.value, 0);
    return [
      { label: 'Temas e soma das votações', value: `${list.length} temas · soma ${sum}`, src: this.src() },
      ...(named.length ? [{ label: 'Nomes das comissões', value: named.map(t => (t.name ?? '').trim()).join('\n'), src: named[0].src }] : []),
      ...list.map(t => ({ label: (t.name ?? NO_THEME).trim(), value: String(t.count.value), src: t.count.src }))
    ];
  });
}
