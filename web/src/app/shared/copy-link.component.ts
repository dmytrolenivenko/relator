import { Component, computed, input, signal } from '@angular/core';

/**
 * "Copiar ligação": copies the address of a vote or an initiative page (one per row, and on the page itself), so it can
 * be shared without opening the page. No clipboard (an old browser, no permission): the address shows in a field, selected.
 */
@Component({
  selector: 'vp-copy-link',
  standalone: true,
  template: `
    @if (failed()) {
      <input class="field" type="text" readonly [value]="url()" aria-label="Ligação" (focus)="$any($event.target).select()" autofocus>
    } @else {
      <button type="button" class="copy" (click)="copy()">{{ copied() ? 'Ligação copiada' : 'Copiar ligação' }}</button>
    }
  `,
  styles: `
    :host { display: inline-flex; }
    /* The look of the links next to it (.item-links): green, semibold, underlined. */
    .copy { padding: 0; font: 600 13px var(--sans); color: var(--green); background: none; border: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .field { min-height: 32px; width: min(340px, 70vw); padding: 4px 8px; font-size: 13px; }
  `
})
export class CopyLinkComponent {
  /** The page's path, e.g. /votacao/123. */
  readonly path = input.required<string>();
  /** Without ?voltar=: a shared link opens the page, not the sharer's way back through the site. */
  readonly url = computed(() => (typeof location === 'undefined' ? '' : location.origin) + withoutVoltar(this.path()));
  readonly copied = signal(false);
  readonly failed = signal(false);

  copy(): void {
    const done = () => { this.copied.set(true); setTimeout(() => this.copied.set(false), 2500); };
    if (!navigator.clipboard) { this.failed.set(true); return; }
    navigator.clipboard.writeText(this.url()).then(done, () => this.failed.set(true));
  }
}

/** The path with its ?voltar= (BackService) taken out, every other parameter and the #fragment kept. */
function withoutVoltar(path: string): string {
  const [rest, hash = ''] = path.split('#');
  const [base, query = ''] = rest.split('?');
  const q = query.split('&').filter(p => p && !p.startsWith('voltar=')).join('&');
  return base + (q ? '?' + q : '') + (hash ? '#' + hash : '');
}
