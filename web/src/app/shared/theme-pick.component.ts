import { IconComponent } from '../core/ui/icon.component';
import { Component, computed, input, output } from '@angular/core';
import { PickComponent, PickOption } from './pick.component';
import { NO_THEME_FILTER, THEMES, THEME_FILTER_OFF, ThemeFilter, subColor, subIcon, subOfCommittee, subsOf, themeFilterLabel } from '../core/site/themes';

/**
 * The theme filter, the same on every screen (docs/design.md §6.6, §7.2): "Todos os temas", the six themes and, under the chosen
 * theme, its sub-themes. A screen may add its own last options (`extras`, e.g. "Sem comissão"); choosing one emits its key in
 * `extra`. `off` = the screen cannot be filtered by theme: the control shows switched off, with the reason under it.
 */
@Component({
  selector: 'vp-theme-pick',
  standalone: true,
  imports: [PickComponent, IconComponent],
  template: `
    @if (off()) {
      <button type="button" class="drop-btn" disabled aria-disabled="true">Todos os temas</button>
      <span class="theme-off">{{ offText() }}</span>
    } @else {
      <vp-pick [options]="options()" [value]="key()" label="Tema" (pick)="choose($event)" />
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .drop-btn[disabled] { color: var(--muted); cursor: default; }
    .drop-btn[disabled]::after { border-color: var(--line-strong); }
    .theme-off { display: block; margin-top: 4px; font-size: 12.5px; color: var(--muted); }
  `
})
export class ThemePickComponent {
  readonly value = input<ThemeFilter>(NO_THEME_FILTER);
  /** A screen's own option that is chosen instead of a theme (e.g. 'none'); null when a theme or "all" is chosen. */
  readonly extraValue = input<string | null>(null);
  readonly extras = input<PickOption[]>([]);
  /** Counts per pick key ('social', 'social:saude', or an extra's key); a theme with 0 is still offered, muted. */
  readonly counts = input<ReadonlyMap<string, number> | null>(null);
  readonly off = input(false);
  readonly themeChange = output<ThemeFilter>();
  readonly extra = output<string>();
  /** The line under a switched-off control: by default "the files don't say the subject"; a screen waiting on the pipeline says so. */
  readonly offText = input(THEME_FILTER_OFF);

  readonly key = computed(() => this.extraValue() ?? (this.value().theme ? this.value().theme + (this.value().sub ? ':' + this.value().sub : '') : 'all'));

  readonly options = computed<PickOption[]>(() => {
    const c = this.counts(), chosen = this.value().theme;
    const n = (k: string) => c ? c.get(k) ?? 0 : null;
    const out: PickOption[] = [{ key: 'all', label: 'Todos os temas' }];
    for (const t of THEMES) {
      out.push({ key: t.key, label: t.label, color: t.color, square: true, count: n(t.key) });
      const subs = subsOf(t.key);
      if (t.key === chosen && subs.length > 1)
        for (const s of subs) out.push({ key: `${t.key}:${s.key}`, label: s.label, color: subColor(s), square: true, icon: subIcon(s), indent: true, count: n(`${t.key}:${s.key}`) });
    }
    return [...out, ...this.extras()];
  });

  choose(k: string): void {
    if (this.extras().some(e => e.key === k)) { this.extra.emit(k); return; }
    if (k === 'all') { this.themeChange.emit(NO_THEME_FILTER); return; }
    const [theme, sub] = k.split(':');
    this.themeChange.emit({ theme: theme as ThemeFilter['theme'], sub: sub ?? null });
  }
}

/** Counts per pick key for a list, from each row's committee code: 'social' and 'social:saude' both count a CS row. */
export function themePickCounts(codes: Iterable<string | null>): Map<string, number> {
  const m = new Map<string, number>();
  for (const code of codes) {
    const s = subOfCommittee(code);
    if (!s) continue;
    m.set(s.theme, (m.get(s.theme) ?? 0) + 1);
    m.set(`${s.theme}:${s.key}`, (m.get(`${s.theme}:${s.key}`) ?? 0) + 1);
  }
  return m;
}

/** "Só Saúde e social ✕" over a filtered list (docs/design.md §7.2 `.theme-active`): the ✕ drops the theme, keeps the rest. */
@Component({
  selector: 'vp-theme-active',
  standalone: true,
  imports: [IconComponent],
  template: `
    @if (extraLabel()) {
      <span class="theme-active"><i class="none"></i>Só {{ extraLabel() }}<button type="button" (click)="clear.emit()" [attr.aria-label]="'Tirar o filtro ' + extraLabel()">✕</button></span>
    } @else if (shown()) {
      @let s = shown()!;
      <span class="theme-active"><i [style.background]="s.color" [class.ic]="s.icon">@if (s.icon) { <vp-icon [name]="s.icon" /> }</i>Só {{ s.label }}<button type="button" (click)="clear.emit()" [attr.aria-label]="'Tirar o filtro ' + s.label">✕</button></span>
    }
  `,
  styles: `:host { display: inline; }`
})
export class ThemeActiveComponent {
  readonly value = input<ThemeFilter>(NO_THEME_FILTER);
  /** A screen's own option chosen instead of a theme ("outras comissões", in lower case): shown with the residual grey. */
  readonly extraLabel = input<string | null>(null);
  readonly clear = output<void>();
  readonly shown = computed(() => themeFilterLabel(this.value()));
}
