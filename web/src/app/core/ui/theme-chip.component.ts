import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from './icon.component';
import { committeeCode, themeChip, themeDoor } from '../site/themes';

/**
 * The theme label of a list row, one for every list (docs/design.md §4.4): the tinted `.theme-chip` (the theme's square or its
 * sub-theme symbol, and its name) with the committee in a second part beside it, in one outline. The chip is a door to the theme's
 * page (§6.6) unless `link` is off (a row that is itself a button). A row with no theme says why, in grey, and never wears a colour.
 *
 * A narrow column or a phone hides the committee, not the theme: the parent sets `--tc-com-display: none; --tc-duo: 0` on this element.
 */
@Component({
  selector: 'vp-theme-chip',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    @let c = chip();
    <span class="theme-duo" [class.none]="c.none" [class.solo]="!showCommittee() || !c.committee" [style.--tc]="c.color">
      @if (door(); as d) {
        <a class="theme-chip" [routerLink]="d.link" [queryParams]="d.query" [title]="'Ver o tema ' + c.label"><i aria-hidden="true">@if (c.icon; as ic) { <vp-icon [name]="ic" /> }</i><span class="sr-only">Tema: </span>{{ c.label }}</a>
      } @else {
        <span class="theme-chip" [class.none]="c.none"><i aria-hidden="true">@if (c.icon; as ic) { <vp-icon [name]="ic" /> }</i><span class="sr-only">Tema: </span>{{ c.label }}</span>
      }
      @if (showCommittee() && c.committee) { <span class="tc-com"><span class="sr-only">Comissão: </span>{{ c.committee }}</span> }
    </span>
  `,
  styles: `:host { display: inline-flex; min-width: 0; max-width: 100%; }`
})
export class ThemeChipComponent {
  /** The competent committee's official name (null: none named). */
  readonly committee = input<string | null | undefined>(null);
  /** Its code, when the list already has it (otherwise read from the name). */
  readonly code = input<string | null | undefined>(undefined);
  /** The row's life has ended: with no committee it says "Sem comissão", not "Ainda sem comissão". */
  readonly ended = input(true);
  /** The chip opens the theme's page. */
  readonly link = input(true);
  readonly showCommittee = input(true);

  private readonly resolved = computed(() => this.code() ?? committeeCode(this.committee()));
  readonly chip = computed(() => themeChip(this.committee(), this.ended(), this.resolved()));
  readonly door = computed(() => this.link() ? themeDoor(this.resolved()) : null);
}
