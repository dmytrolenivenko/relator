import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Source } from '../models/party.models';

/**
 * "Verificado na fonte a …": when the official files behind a page were last checked.
 * Several files → the oldest check, so the date never claims more than every file supports.
 * Not "atualizado": a check does not mean the source changed (that is "cópia de" in Fontes).
 */
@Component({
  selector: 'vp-checked',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    @if (oldest(); as t) {
      <a class="checked" routerLink="/sobre" fragment="fontes"
         title="Última verificação dos ficheiros oficiais desta página (a mais antiga, se forem vários). Ver todas as fontes.">
        Verificado na fonte a {{ t | date:'dd-MM-y, HH:mm':'':'pt' }}
      </a>
      @if (daysOld() > 2) {
        <p class="stale" role="status">Atenção: a última verificação destes dados foi há {{ daysOld() }} dias.</p>
      }
    }
  `,
  styles: `
    :host { display: block; }
    /* A calm tag: grey band, green rule on the left */
    .checked {
      display: inline-block; font-size: 13px; line-height: 1.4; color: var(--muted); text-decoration: none;
      background: var(--band); border-left: 3px solid var(--green); border-radius: 0 4px 4px 0; padding: 4px 10px;
    }
    .checked:hover { color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
    /* Old data says so in words: the date alone is easy to miss. */
    .stale { margin: 6px 0 0; font-size: 13px; color: var(--ink); max-width: 60ch; }
    .checked:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; }
  `
})
export class CheckedTagComponent {
  /** The data files the page shows; ones still loading (or absent) are skipped. */
  readonly files = input<({ sources: Source[] } | null | undefined)[]>([]);

  readonly oldest = computed(() => {
    const times = this.files().flatMap(f => f?.sources ?? []).map(s => s.fetchedAt).filter(Boolean);
    return times.length ? times.reduce((a, b) => (b < a ? b : a)) : null;
  });

  /** Whole days since that check, by the reader's clock. */
  readonly daysOld = computed(() => {
    const t = this.oldest();
    return t ? Math.floor((Date.now() - new Date(t).getTime()) / 86_400_000) : 0;
  });
}
