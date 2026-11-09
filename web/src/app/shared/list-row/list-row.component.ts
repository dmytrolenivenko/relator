import { Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ThemeChipComponent } from '../../core/theme-chip.component';
import { VoteBarComponent } from '../../features/votes/vote-bar.component';
import { ptDate } from '../../features/votes/vote-receipts';
import { StageLineComponent } from '../stage-line.component';
import { ListRow, shortKind, spineColor } from './list-row';
import { ListRowOpenComponent } from './list-row-open.component';

/**
 * One row of the initiative and vote lists (docs/design.md §7.3, `.ltab` / `.lrow` in styles.css): the row (spine in the theme's colour,
 * Estado block, id and title, theme chip, one number, chevron) and, while it is open, its opened part (vp-list-row-open).
 * The title is the link to our page; a click anywhere else on the row (or the chevron, the keyboard's way in) opens or closes it.
 * It draws no source chip: a row repeats by the hundred, the sources are on the page it opens.
 */
@Component({
  selector: 'vp-list-row',
  standalone: true,
  imports: [RouterLink, ThemeChipComponent, StageLineComponent, VoteBarComponent, ListRowOpenComponent],
  host: { class: 'lrow-host' },
  template: `
    @let r = row();
    <div class="lrow" [class.open]="open()" [style.--tc]="color()">
      <div class="lh" (click)="head($event)">
        <span class="lspine" aria-hidden="true"></span>
        <div class="lmeta"><b>{{ kind().full }} {{ r.number }}</b> · {{ r.stageNote ?? r.state.label }}@if (r.date) { · <span class="nw">{{ ptDate(r.date) }}</span> }@if (r.flag) { · <span class="lflag">{{ r.flag }}</span> }</div>
        <div class="lblk">
          <b [class]="r.state.tone">{{ r.state.label }}</b>
          @if (r.stage) { <vp-stage-line variant="rail" [stage]="r.stage" /> }
          @if (r.flag) { <em>{{ r.flag }}</em> } @else if (r.date) { <span>{{ ptDate(r.date) }}</span> }
        </div>
        <div class="lcell lc-title">
          <div class="lid"><b><abbr [title]="kind().full">{{ kind().short }}</abbr> {{ r.number }}</b>@if (r.idExtra) { · {{ r.idExtra }} }@if (r.stageNote) { · {{ r.stageNote }} }</div>
          <a class="ltitle" [routerLink]="r.link">{{ r.title }}</a>
        </div>
        <div class="lcell lc-tema"><vp-theme-chip [committee]="r.committee" [ended]="r.ended" [showCommittee]="false" /></div>
        <div class="lnum">
          @switch (r.num.kind) {
            @case ('count') { <b [class.zero]="!r.num.n">{{ r.num.n }}</b><small>{{ r.num.n === 1 ? r.num.one : r.num.many }}</small> }
            @case ('step') { @if (r.num.stage; as s) { <b>{{ s.i + 1 }}<span>/{{ s.n }}</span></b><small>etapa</small> } @else { <b class="zero">—</b> } }
            @case ('vote') {
              @if (voteBar()) { <vp-vote-bar variant="bar" [vote]="r.vote!" [parties]="parties()" /> }
              <small [class]="r.state.tone">{{ r.state.label }}</small>
            }
          }
        </div>
        <button type="button" class="caret lrow-chev" [attr.aria-expanded]="open()" [attr.aria-controls]="'lr-' + r.key"
                [attr.aria-label]="(open() ? 'Fechar: ' : 'Abrir: ') + r.title" (click)="toggle.emit()"></button>
      </div>
      @if (open()) { <vp-list-row-open [id]="'lr-' + r.key" [row]="r" [parties]="parties()" /> }
    </div>
  `
})
export class ListRowComponent {
  readonly row = input.required<ListRow>();
  readonly open = input(false);
  /** The parliamentary groups in the official order (the vote bar). */
  readonly parties = input<string[]>([]);
  readonly toggle = output<void>();

  readonly ptDate = ptDate;
  readonly kind = computed(() => shortKind(this.row().type));
  readonly color = computed(() => spineColor(this.row()));
  /** A vote marked unanimous (or with no line) has no positions to draw: only its word. */
  readonly voteBar = computed(() => { const v = this.row().vote; return !!v && !v.unanimous && !!v.vote.positions && this.parties().length > 0; });

  /** A click on the row toggles it, unless it landed on a link or a button (those do their own thing). */
  head(e: MouseEvent): void {
    if (!(e.target as HTMLElement).closest('a, button')) this.toggle.emit();
  }
}
