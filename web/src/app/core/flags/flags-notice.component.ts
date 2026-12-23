import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DataFlag, FlagsService } from './flags.service';
import { FLAGS, FLAG_GROUPS, FlagGroup } from './flag-catalog';
import { FlagSegment, flagSegments, flagVars } from './flag-text';
import { FlagTextComponent } from './flag-text.component';

/**
 * The note on the data while the last run published values the official files may have wrong. It has no toggle of its own:
 * app.component puts it inside the footer (i) pop-up, beside the collection date, so it is only seen when someone opens that.
 * Every sentence comes from flags/flag-catalog.ts, filled with the values in flags.json.
 */
@Component({
  selector: 'vp-flags-notice',
  standalone: true,
  imports: [RouterLink, FlagTextComponent],
  template: `
    @if (flags.items().length) {
      <div class="flags" id="flags-panel">
        @for (g of flags.groups(); track g) {
          <p class="lead"><vp-flag-text [segments]="text(groups[g].lead)" /></p>
          <ul>
            @for (f of flags.general(g); track $index) {
              @if (line(f); as s) { <li><vp-flag-text [segments]="s" [href]="f.url ?? 'https://www.parlamento.pt'" /></li> }
            }
            @if (g === 'changed') {
              @for (l of flags.deputyLists(); track l.list) {
                @if (listLine(l); as s) {
                  <li><vp-flag-text [segments]="s" />
                    <details class="names">
                      <summary>Ver deputados ({{ l.deputies.length }})</summary>
                      @for (d of l.deputies; track d.id; let last = $last) { <a [routerLink]="['/deputado', d.id]">{{ d.name }}</a>@if (!last) {, } }
                    </details>
                  </li>
                }
              }
            }
          </ul>
          <p><vp-flag-text [segments]="text(groups[g].close)" /></p>
        }
      </div>
    }
  `,
  styles: `
    /* Lives inside the footer (i) pop-up: a quiet block under the "how to verify" text, set off by a rule. */
    :host { display: contents; }
    .flags { margin: 10px 0 0; padding: 10px 0 0; border-top: 1px solid var(--line); font-size: 13px; color: var(--muted); }
    .lead:first-child { margin-top: 0; }
    ul { margin: 8px 0; padding-left: 20px; display: grid; gap: 4px; }
    p { margin: 0; }
    .lead { margin-top: 6px; color: var(--ink); }
    .lead + ul + p + .lead { margin-top: 12px; }
    .names { margin-top: 2px; }
    .names summary { display: inline; padding: 0; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
    .names[open] summary { display: block; margin-bottom: 2px; }
  `
})
export class FlagsNoticeComponent {
  readonly flags = inject(FlagsService);
  readonly groups: Record<FlagGroup, { lead: string; close: string }> = FLAG_GROUPS;

  text(template: string): FlagSegment[] {
    return flagSegments(template, {}) ?? [];
  }

  /** null when the catalogue has no entry or the flag lacks a value its sentence needs: the line is left out. */
  line(f: DataFlag): FlagSegment[] | null {
    const entry = FLAGS[f.kind];
    return entry ? flagSegments(entry.notice, flagVars({ ...f })) : null;
  }

  /** One activity list's line: how many deputies' counts went down and up. */
  listLine(l: Record<string, unknown>): FlagSegment[] | null {
    return flagSegments(FLAGS.deputy.notice, l);
  }
}
