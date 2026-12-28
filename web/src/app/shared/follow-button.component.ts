import { Component, computed, inject, input } from '@angular/core';
import { FollowKind, FollowService } from '../core/reader/follow.service';

/**
 * «Seguir» / «A seguir» on the head of a party, law, theme, company or body page (`[acts]` of vp-l3-head, at most one there). One tap,
 * this browser only, no email: the list is FollowService's, and /seguir shows what is new. The look is `.follow-btn` in styles.css.
 */
@Component({
  selector: 'vp-follow',
  standalone: true,
  template: `
    <button type="button" class="follow-btn" [attr.aria-pressed]="on()" (click)="follow.flip(kind(), ref(), name())"
      [attr.title]="on() ? 'As novidades aparecem em Seguir (só neste aparelho)' : null">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
      {{ on() ? 'A seguir' : 'Seguir' }}
    </button>
  `,
  styles: `:host { display: inline-flex; }`
})
export class FollowButtonComponent {
  readonly follow = inject(FollowService);
  readonly kind = input.required<FollowKind>();
  readonly ref = input.required<string>();
  /** The name the list shows. */
  readonly name = input.required<string>();
  readonly on = computed(() => this.follow.has(this.kind(), this.ref()));
}
