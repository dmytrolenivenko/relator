import { Component, DestroyRef, computed, effect, inject, input } from '@angular/core';
import { Source } from '../models/party.models';
import { PageCheckedService } from './page-checked.service';

/**
 * "Verificado na fonte a …": when the official files behind a page were last checked.
 * Several files → the oldest check, so the date never claims more than every file supports.
 * Not "atualizado": a check does not mean the source changed (that is "cópia de" in Fontes).
 * Draws nothing itself: the date goes to the line at the top of the page (app component), next to "Nota sobre os dados".
 */
@Component({
  selector: 'vp-checked',
  standalone: true,
  template: '',
  styles: ':host { display: none; }'
})
export class CheckedTagComponent {
  /** The data files the page shows; ones still loading (or absent) are skipped. */
  readonly files = input<({ sources: Source[] } | null | undefined)[]>([]);

  readonly oldest = computed(() => {
    const times = this.files().flatMap(f => f?.sources ?? []).map(s => s.fetchedAt).filter(Boolean);
    return times.length ? times.reduce((a, b) => (b < a ? b : a)) : null;
  });

  private readonly page = inject(PageCheckedService);
  private readonly report = effect(() => this.page.at.set(this.oldest()), { allowSignalWrites: true });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.page.at.set(null));
  }
}
