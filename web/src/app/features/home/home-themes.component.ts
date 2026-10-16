import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SourceRef } from '../../core/models/party.models';
import { ThemeCount } from '../../core/models/summary.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { NO_THEME } from '../votes/vote-receipts';

/**
 * "Explorar por tema": one bar per option of the /votacoes theme filter, most votes first (ties in the official
 * committee order), each opening /votacoes with that filter. Counts from summary.json.
 */
@Component({
  selector: 'vp-home-themes',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  template: `
    <div class="section-head">
      <h2 id="themes-title">Explorar por tema</h2>
      <vp-src [items]="items()" title="Votações por tema" />
    </div>
    <p class="section-note">Tema = a comissão parlamentar competente. Votações na generalidade de cada uma, da que tem mais para a que tem menos; as que não têm votações não aparecem (estão na fonte). Clica num tema para ver as votações.</p>
    <!-- The same ranked bars as a party's themes; each row opens /votacoes with that theme. -->
    <ul class="hbars">
      @for (t of ranked(); track t.id) {
        <li>
          <a class="hbar" routerLink="/votacoes" [queryParams]="{ tema: t.id ?? 'none' }" [class.none]="!t.id">
            <span class="hbar-label">{{ t.name ?? noTheme }}</span>
            <span class="hbar-track"><i [style.width.%]="100 * t.count.value / max()"></i></span>
            <span class="hbar-n">{{ t.count.value }}<span class="sr-only"> {{ t.count.value === 1 ? 'votação' : 'votações' }}</span></span>
          </a>
        </li>
      }
    </ul>
  `,
  styles: `
    :host { display: grid; gap: 10px; min-width: 0; align-content: start; }
    .none .hbar-label { color: var(--muted); }
    /* Full width on a PC: the same list as a party's themes, in two columns (down the first, then the second). */
    @media (min-width: 900px) { .hbars { display: block; columns: 2; column-gap: 48px; } .hbars li { break-inside: avoid; padding-bottom: 2px; } }
  `
})
export class HomeThemesComponent {
  readonly themes = input.required<ThemeCount[]>();
  /** How the list was made, and the check that it adds up. */
  readonly src = input.required<SourceRef>();

  readonly noTheme = NO_THEME;

  /** Themes with votes, most first ("no committee" last); a tie keeps the official order (a stable sort). */
  readonly ranked = computed(() => this.themes().filter(t => t.count.value).sort((a, b) => (a.id ? 0 : 1) - (b.id ? 0 : 1) || b.count.value - a.count.value));
  readonly max = computed(() => Math.max(1, ...this.ranked().map(t => t.count.value)));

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
