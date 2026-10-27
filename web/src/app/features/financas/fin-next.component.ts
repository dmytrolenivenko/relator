import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SECTIONS, SectionKey } from '../../core/sections';

/** A link to another screen's view (with its query), said as the question it answers. */
export interface FinLink { label: string; link: string; query?: Record<string, string>; fragment?: string }

/**
 * The end of every Finanças screen, the same on all four: the other screens as the questions they answer (from core/sections.ts),
 * plus the few links this screen has into another one's view (`extra`, e.g. this category's contracts ending), then the sources
 * line. So the four screens read as one connected thing: from any answer, the next question is one click away.
 */
@Component({
  selector: 'vp-fin-next',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="hub-also" aria-label="Próximas perguntas">
      @for (x of extra(); track x.label) {
        <a [routerLink]="x.link" [queryParams]="x.query ?? null" [fragment]="x.fragment">{{ x.label }}<span class="arr" aria-hidden="true"> ›</span></a>
      }
      @for (s of others(); track s.key) {
        <a [routerLink]="s.link">{{ s.ask }}<span class="arr" aria-hidden="true"> ›</span></a>
      }
    </nav>
    <p class="updated"><ng-content />{{ ' ' }}<a routerLink="/sobre" fragment="fontes">Ver todas as fontes</a></p>
  `,
  styles: `
    :host { display: grid; gap: 12px; }
    /* Phone: the next questions as an app's list of links, one per row between hairlines, the chevron in its own column. */
    @media (max-width: 560px) {
      .hub-also { display: grid; gap: 0; margin: 0 -16px; padding: 0; border-radius: 0; background: none; border-top: 1px solid var(--line); }
      .hub-also a { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 52px; padding: 12px 16px;
        border-bottom: 1px solid var(--line); font-size: 16px; line-height: 1.35; color: var(--green); text-decoration: none; }
      .hub-also .arr { flex: none; font-size: 24px; font-weight: 400; line-height: 1; color: var(--muted); }
    }
  `
})
export class FinNextComponent {
  /** The section of the screen: Finanças, or Influência (same skeleton). */
  readonly section = input<SectionKey>('financas');
  /** The screen this ends: orcamento | contratos | concorrencia | oportunidades (or an Influência screen). */
  readonly screen = input.required<string>();
  readonly extra = input<FinLink[]>([]);
  readonly others = computed(() => SECTIONS[this.section()].screens.filter(s => s.key !== this.screen()));
}
