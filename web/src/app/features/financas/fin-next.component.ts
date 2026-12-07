import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SECTIONS, SectionKey } from '../../core/site/sections';
import { THEME_SCREENS, themeFromRoute } from '../../core/site/theme-route';
import { themeFilterOn, themeFilterParams } from '../../core/site/themes';

/** A link to another screen's view (with its query), said as the question it answers. */
export interface FinLink { label: string; link: string; query?: Record<string, string>; fragment?: string }

/**
 * The end of every Finanças screen, the same on all four: the other screens as the questions they answer (from core/site/sections.ts),
 * plus the few links this screen has into another one's view (`extra`, e.g. this category's contracts ending), then the sources
 * line. So the four screens read as one connected thing: from any answer, the next question is one click away. The theme travels
 * (docs/design.md §6.6, as the strip's `carry`): ?tema=&sub= go with every link, and inside a theme page (/tema/:key/<screen>) a
 * screen the theme page also has opens there, so a reader who chose Saúde stays in Saúde.
 */
@Component({
  selector: 'vp-fin-next',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="hub-also" aria-label="Próximas perguntas">
      @for (x of extra(); track x.label) {
        <a [routerLink]="to(x.link)" [queryParams]="withTheme(x.query)" [fragment]="x.fragment">{{ x.label }}<span class="arr" aria-hidden="true"> ›</span></a>
      }
      @for (s of others(); track s.key) {
        <a [routerLink]="to(s.link)" [queryParams]="withTheme()">{{ s.label }}<span class="arr" aria-hidden="true"> ›</span></a>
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

  /* ---------- the theme travels with the links */
  private readonly route = inject(ActivatedRoute);
  private readonly qp = toSignal(this.route.queryParamMap);
  private readonly pm = toSignal(this.route.paramMap);
  private readonly theme = computed(() => { this.qp(); this.pm(); const t = themeFromRoute(this.route); return themeFilterOn(t.filter) ? { ...t, key: t.filter.theme } : null; });
  /** /orcamento inside /tema/social/… → /tema/social/orcamento (a screen the theme page has); any other link as it is. */
  to(link: string): string | string[] {
    const t = this.theme(), path = link.replace(/^\//, '');
    return t?.fixed && t.key && (THEME_SCREENS as readonly string[]).includes(path) ? ['/tema', t.key, path] : link;
  }
  /** A link's own query plus ?tema=&sub= (only ?sub= inside a theme page, where the path holds the theme). */
  withTheme(q?: Record<string, string>): Record<string, string | null> | null {
    const t = this.theme();
    if (!t) return q ?? null;
    const p = themeFilterParams(t.filter);
    return { ...(q ?? {}), ...(t.fixed ? { sub: p.sub } : p) };
  }
}
