import { Component, computed, inject, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { RouterLink } from '@angular/router';
import { OrgChipComponent } from '../../core/ui/org-chip.component';
import { ThemeChipComponent } from '../../core/ui/theme-chip.component';
import { VoteBarComponent } from '../../features/votes/vote-bar.component';
import { ptDate } from '../../features/votes/vote-receipts';
import { nf } from '../../core/format';
import { ListRow, cutTitle, rowToggles } from './list-row';
import { ROW_WORDS, RowWord, rowMoneyText } from './row-num';
import { ListRowOpenComponent } from './list-row-open.component';

/**
 * One row of the seven lists (docs/design.md §7.3, `.ltab` / `.lrow` in styles.css): the date, the kicker (id · state), the title with its
 * chevron right after it, one label chip and one number; and, while it is open, its opened part (vp-list-row-open).
 * The title is the link to our page; a click anywhere else on the row (or the chevron, the keyboard's way in) opens or closes it.
 * It draws no source chip: a row repeats by the hundred, the sources are on the page it opens.
 */
@Component({
  selector: 'vp-list-row',
  standalone: true,
  imports: [RouterLink, ThemeChipComponent, OrgChipComponent, VoteBarComponent, ListRowOpenComponent],
  host: { class: 'lrow-host' },
  template: `
    @let r = row();
    <div class="lrow" [class.open]="open()">
      <div class="lh" (click)="head($event)">
        <div class="lr-date">@if (r.date) { <b>{{ day() }}</b><span>{{ year() }}</span> }@if (state(); as s) { <span class="lr-st" [class]="s.tone"><i aria-hidden="true">{{ s.sym }}</i>{{ s.text }}</span> }</div>
        <div class="lr-main">
          @if (r.label; as l) {
            <div class="lr-chip">
              @if (l.kind === 'theme') { <vp-theme-chip [committee]="l.committee" [ended]="l.ended" [link]="false" [showCommittee]="false" /> }
              @else { <vp-org-chip [category]="l.category" /> }
            </div>
          }
          <!-- The id and state line only when the row is open (owner, 07-12-2026): closed, a row is the title, the date and the number. -->
          @if (open()) {
          <div class="lr-kick"><b>@if (r.kicker.idTitle) { <abbr [title]="r.kicker.idTitle">{{ r.kicker.id }}</abbr> } @else { {{ r.kicker.id }} }</b>@if (r.kicker.hook; as h) { · <span class="lhook" [title]="h.why">{{ h.text }}</span> }@for (p of r.kicker.parts; track $index) { · {{ p }} }@if (r.kicker.flag) { · <span class="lflag">{{ r.kicker.flag }}</span> }@if (r.date) { <span class="lr-pdate"> · <span class="nw">{{ ptDate(r.date) }}</span></span> }</div>
          }
          <p class="lr-t">@if (simple() && !open()) { <span class="lr-sp" aria-label="Em palavras simples" title="Em palavras simples: explicado com IA a partir do texto oficial">✦</span> }@if (r.link) { <a class="ltitle" [routerLink]="r.link" [attr.title]="hint()">{{ title() }}</a> } @else { <span class="ltitle" [attr.title]="hint()">{{ title() }}</span> }@if (r.more) { <span class="lr-more"> e mais {{ r.more }}</span> }<button type="button" class="caret lrow-chev" [attr.aria-expanded]="open()" [attr.aria-controls]="'lr-' + r.key"
                [attr.aria-label]="(open() ? 'Fechar: ' : 'Abrir: ') + r.title" (click)="toggle.emit()"></button></p>
          @if (r.sub && !open()) { <p class="lr-sub">{{ r.sub }}</p> }
        </div>
        <div class="lnum">
          @switch (r.num.kind) {
            @case ('vote') {
              @if (voteBar()) { <vp-vote-bar variant="bar" [vote]="r.num.vote" [parties]="parties()" /> }
              <small class="dup" [class]="r.num.tone">{{ r.num.label }}</small>
            }
            @case ('step') {
              @if (r.num.stage; as s) {
                <b>{{ s.i + 1 }}<span>/{{ s.n }}</span></b><small class="dup" [class]="s.end === 'publicada' ? 'ok' : s.end === 'rejeitada' ? 'no' : ''">{{ s.end === 'publicada' ? 'publicada' : s.end === 'rejeitada' ? 'rejeitada' : 'etapa' }}</small>
              } @else { <b class="zero">—</b> }
            }
            @case ('count') { <b [class.zero]="!r.num.n" [class.go]="r.num.word === 'dia'">{{ nf(r.num.n) }}</b><small>{{ word(r.num.n, r.num.word) }}</small> }
            @case ('result') { <b class="sm" [class]="r.num.tone">{{ r.num.text }}</b> }
            @case ('money') { <b class="sm" [class.zero]="!r.num.amount">{{ money(r.num.amount) }}</b><small>{{ r.num.word }}</small> }
          }
        </div>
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
  /** Closed: cut at a word, so the chevron sits after the last one. Opened: whole. */
  /**
   * An initiative's simple title (its explanation package, ia/titulos.json) while the row is closed; the official title, whole, once it is
   * open, and always as the closed title's tooltip, so the official wording is never more than a hover or a tap away.
   */
  private readonly simpleTitles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  readonly simple = computed(() => { const o = this.row().open; return o.kind === 'initiative' ? this.simpleTitles()[String(o.iniId)] ?? null : null; });
  readonly title = computed(() => this.open() ? this.row().title : cutTitle(this.simple() ?? this.row().title));
  readonly hint = computed(() => !this.open() && this.simple() ? 'Título oficial: ' + this.row().title : null);
  readonly day = computed(() => ptDate(this.row().date).slice(0, 5));
  readonly year = computed(() => (this.row().date ?? '').slice(0, 4));
  /** A vote marked unanimous (or with no line) has no positions to draw: only its word. */
  readonly voteBar = computed(() => {
    const n = this.row().num;
    return n.kind === 'vote' && !n.vote.unanimous && !!n.vote.vote.positions && this.parties().length > 0;
  });
  /**
   * The state of the row under its date (PC; on a phone the date column is gone and the number keeps its own word): the vote's result,
   * where an initiative ended, or an open consultation. Rows of other kinds (hearings, organisations, plenary sittings) have none.
   */
  readonly state = computed<{ text: string; tone: '' | 'ok' | 'no' | 'go'; sym: string } | null>(() => {
    const n = this.row().num;
    const mark = (tone: '' | 'ok' | 'no' | 'go') => tone === 'ok' ? '✓' : tone === 'no' ? '✕' : '●';
    switch (n.kind) {
      case 'vote': return { text: n.label, tone: n.tone, sym: mark(n.tone) };
      case 'step': {
        if (!n.stage) return null;
        const tone = n.stage.end === 'publicada' ? 'ok' : n.stage.end === 'rejeitada' ? 'no' : '';
        return { text: tone === 'ok' ? 'Publicada' : tone === 'no' ? 'Rejeitada' : 'Em curso', tone, sym: mark(tone) };
      }
      case 'count': return n.word === 'dia' ? { text: 'Consulta aberta', tone: 'go', sym: mark('go') } : null;
      default: return null;
    }
  });
  readonly nf = nf;
  readonly money = rowMoneyText;
  /** «ouvido» / «ouvidos»: the word of a count, from the fixed vocabulary (row-num.ts). */
  word(n: number, w: RowWord): string { return ROW_WORDS[w][n === 1 ? 0 : 1]; }

  /** A click on the row toggles it, unless it landed on a link or a button (those do their own thing). */
  head(e: MouseEvent): void {
    if (rowToggles(e)) this.toggle.emit();
  }
}
