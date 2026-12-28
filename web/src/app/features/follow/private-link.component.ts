import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { pageLink } from '../../core/reader/avisos-rules';

/** The private link, to keep: the address in full, «Copiar o link», and (off the page itself) «Abrir a minha página». */
@Component({
  selector: 'vp-private-link',
  standalone: true,
  imports: [RouterLink],
  template: `
    <div class="pl">
      <input class="pl-u" type="text" readonly [value]="url()" aria-label="O link da sua página" (focus)="$any($event.target).select()" />
      <p class="pl-acts">
        <button type="button" class="od-btn" (click)="copy()">{{ copied() ? 'Copiado' : 'Copiar o link' }}</button>
        @if (open()) { <a class="go-t" [routerLink]="['/eu', token()]">Abrir a minha página<span class="go" aria-hidden="true">›</span></a> }
      </p>
      <p class="hint">Quem tiver este link vê a sua página: não o reencaminhe. Vai também em cada email.</p>
    </div>
  `,
  styles: `
    .pl { display: grid; gap: 10px; min-width: 0; }
    .pl-u { width: 100%; font-family: var(--mono, ui-monospace, monospace); font-size: 13px; }
    .pl-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; margin: 0; }
    .pl-acts .go-t { font-weight: 600; }
    .hint { margin: 0; font-size: 14px; color: var(--muted); }
  `
})
export class PrivateLinkComponent {
  readonly token = input.required<string>();
  /** Show «Abrir a minha página» (not on the page itself). */
  readonly open = input(true);
  readonly url = computed(() => pageLink(this.token()));
  readonly copied = signal(false);

  copy(): void {
    void navigator.clipboard?.writeText(this.url()).then(() => { this.copied.set(true); setTimeout(() => this.copied.set(false), 2000); }).catch(() => { /* the field stays selectable */ });
  }
}
