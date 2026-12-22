import { Component, effect, inject, input, output, untracked, ElementRef } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PageScroll } from '../../core/site/list-page';
import { rowToggles } from '../list-row/list-row';

/**
 * vp-orow: the shell of every row that opens in place outside the seven lists (docs/design.md §3 and §7.3, `.orow` in styles.css).
 * The list brings its own columns and its own opened part; the shell owns what has to be the same everywhere: the click (a link or a
 * control inside the row does its own thing), the tint of the open row, the address-driven scroll, and (through vp-orow-name) the chevron
 * at the end of the row's name column (before the numbers), with its aria-expanded / aria-controls / label.
 *
 *   <ol class="orows">
 *     <li vp-orow [open]="abrir() === r.key" [key]="r.key" [label]="r.name" (toggle)="toggle(r.key)">
 *       <div class="my-grid"><vp-orow-name [link]="['/entidade', r.nif]">{{ r.name }}</vp-orow-name> … the list's columns … </div>
 *       @if (abrir() === r.key) { <div orow-open class="od"> … </div> }
 *     </li>
 *   </ol>
 *
 * `opens` false: a row that sometimes has nothing to open (no chevron, no click).
 */
@Component({
  selector: 'li[vp-orow]',
  standalone: true,
  host: { class: 'orow', '[class.open]': 'open()' },
  template: `
    <div class="orow-h" [class.static]="!opens()" (click)="head($event)"><ng-content /></div>
    <div class="orow-o" [id]="'orow-' + key()"><ng-content select="[orow-open]" /></div>
  `
})
export class OrowComponent {
  readonly open = input(false);
  /** Unique on its page: the id of the opened part (aria-controls). */
  readonly key = input.required<string>();
  /** The row's name in words, for the chevron's «Abrir: …». */
  readonly label = input('');
  readonly opens = input(true);
  readonly toggle = output<void>();

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, scroll = inject(PageScroll);
    let done = false;
    // The row a shared link opened scrolls to the top of the screen once, like vpOpenRow (shared/open-row.directive.ts).
    effect(() => {
      if (done || !this.open()) return;
      done = true;
      untracked(() => { if (scroll.mayReveal()) scroll.reveal(el); });
    });
  }

  head(e: MouseEvent): void {
    if (this.opens() && rowToggles(e)) this.toggle.emit();
  }
}

/**
 * vp-orow-name: the name of a row that opens, and its chevron (which stands at the end of the name column, before the numbers, in one fixed place). With `link` the name is a link to the row's own page
 * (ink, green and underlined on hover); without, plain ink. Never a «›» after it: the chevron stands there (docs/design.md §3).
 */
@Component({
  selector: 'vp-orow-name',
  standalone: true,
  imports: [RouterLink, NgTemplateOutlet],
  host: { class: 'orow-nm' },
  template: `
    <!-- One projection point: <ng-content> in two branches would fill only the last one and leave the linked name empty. -->
    <ng-template #nm><ng-content /></ng-template>
    @if (link(); as l) { <a class="orow-n" [routerLink]="l" [queryParams]="query()"><ng-container [ngTemplateOutlet]="nm" /></a> } @else { <span class="orow-n"><ng-container [ngTemplateOutlet]="nm" /></span> }
    @if (row.opens()) {
      <button type="button" class="caret lrow-chev" [attr.aria-expanded]="row.open()" [attr.aria-controls]="'orow-' + row.key()"
              [attr.aria-label]="(row.open() ? 'Fechar: ' : 'Abrir: ') + row.label()" (click)="row.toggle.emit()"></button>
    }
  `
})
export class OrowNameComponent {
  protected readonly row = inject(OrowComponent);
  /** Our own page of it; null when the row has none (the name is then plain text). */
  readonly link = input<unknown[] | null>(null);
  readonly query = input<Record<string, string | null> | undefined>(undefined);
}
