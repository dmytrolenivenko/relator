import { Component, computed, inject, input, output, signal } from '@angular/core';
import { LIST_PAGE } from '../../core/site/list-page';
import { toSignal } from '@angular/core/rxjs-interop';
import { PlenarioService } from '../../core/data/plenario.service';
import { PlenaryElection, PlenaryMotion } from '../../core/models/plenario.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { ListRowComponent } from '../../shared/list-row/list-row.component';
import { ListRow } from '../../shared/list-row/list-row';
import { OpenRowDirective } from '../../shared/open-row.directive';
import { electionRow, motionRow } from './plenary-row';
import { ptDate } from './vote-receipts';

/** Fixed words for the counts in a fold's title, one per type of the file (MOC, PRG, ITG). */
const KIND_WORDS: Record<string, [string, string]> = {
  MOC: ['moção', 'moções'], PRG: ['programa do Governo', 'programas do Governo'], ITG: ['interpelação ao Governo', 'interpelações ao Governo']
};

/**
 * Two folds at the end of /votacoes (docs/design.md §6.5), from plenario.json: the motions, the Government programme and the
 * interpelações, and who Parliament elected or designated to other bodies. Each entry is the shared row (vp-list-row) that opens in
 * place and has no page of its own; its key (`m:<id>`, `e:<id>`) is the page's `?abrir=`, so a fold opens by itself when its row is
 * the open one. A party's position only when the file has the vote line, as text. Without the file, nothing; under a theme, one line.
 */
@Component({
  selector: 'vp-plenary',
  standalone: true,
  imports: [SourceChipComponent, ListRowComponent, OpenRowDirective],
  template: `
    @if (file(); as f) {
      @if (themed()) {
        <p class="section-note">Moções, interpelações e eleições do Parlamento não têm comissão: não entram num tema.</p>
      } @else {
        @if (f.motions.length) {
          <details class="fold" id="mocoes" [open]="motionsOpen()">
            <summary (click)="foldClick($event, 'm:')">Moções e programa do Governo <small>{{ motionCount() }}</small></summary>
            <div class="fold-body">
              <p class="section-note">Os grandes momentos do plenário com o Governo, como o ficheiro Atividades os regista. <vp-src [items]="motionItems()" title="Moções e programa do Governo" /></p>
              <div class="ltab">
                <ol class="lrows">
                  @for (r of motionRows(); track r.key) {
                    <li [vpOpenRow]="abrir() === r.key"><vp-list-row [row]="r" [open]="abrir() === r.key" (toggle)="toggle.emit(r.key)" /></li>
                  }
                </ol>
              </div>
            </div>
          </details>
        }
        @if (f.elections.length) {
          <details class="fold" id="eleicoes" [open]="electionsOpen()">
            <summary (click)="foldClick($event, 'e:')">Eleições e composições de órgãos <small>quem o Parlamento elegeu ou designou: {{ f.elections.length }} {{ f.elections.length === 1 ? 'registo' : 'registos' }}</small></summary>
            <div class="fold-body">
              <p class="section-note">Nomes e cargos como o ficheiro Atividades os escreve. <vp-src [items]="electionItems()" title="Eleições e composições de órgãos" /></p>
              <div class="ltab">
                <ol class="lrows">
                  @for (r of shownElections(); track r.key) {
                    <li [vpOpenRow]="abrir() === r.key"><vp-list-row [row]="r" [open]="abrir() === r.key" (toggle)="toggle.emit(r.key)" /></li>
                  }
                </ol>
              </div>
              @if (f.elections.length > shown()) {
                <button type="button" class="more" (click)="limit.set(shown() + page)">Mostrar mais ({{ f.elections.length - shown() }})</button>
              }
            </div>
          </details>
        }
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 12px; }
  `
})
export class PlenaryComponent {
  /** A theme (or "no committee") is on: these records have no committee, so they are left out with one line. */
  readonly themed = input(false);
  /** The page's open row (?abrir=): a `m:`/`e:` key is one of ours. */
  readonly abrir = input<string | null>(null);
  /** A click on a row asks the page to open or close it (its key). */
  readonly toggle = output<string>();

  readonly file = toSignal(inject(PlenarioService).file$);
  readonly page = LIST_PAGE;
  readonly limit = signal(LIST_PAGE);
  readonly date = (d: string | null) => d ? ptDate(d) : 'sem data no ficheiro';

  readonly motionRows = computed((): ListRow[] => (this.file()?.motions ?? []).map(motionRow));
  private readonly electionRows = computed((): ListRow[] => (this.file()?.elections ?? []).map(electionRow));
  /** How many elections are drawn: the page asked for, or as many as it takes to reach the open one (derived, never written). */
  readonly shown = computed(() => {
    const at = this.electionRows().findIndex(r => r.key === this.abrir());
    return Math.max(this.limit(), at + 1);
  });
  readonly shownElections = computed(() => this.electionRows().slice(0, this.shown()));

  /** Each fold: open when the reader opened it, or while its row is the open one. */
  private readonly picked = signal<{ 'm:': boolean; 'e:': boolean }>({ 'm:': false, 'e:': false });
  private readonly holds = (p: 'm:' | 'e:') => (this.abrir() ?? '').startsWith(p);
  readonly motionsOpen = computed(() => this.picked()['m:'] || this.holds('m:'));
  readonly electionsOpen = computed(() => this.picked()['e:'] || this.holds('e:'));

  /** The summary's click is ours (not the browser's), so closing a fold also closes the row open inside it. */
  foldClick(e: Event, p: 'm:' | 'e:'): void {
    e.preventDefault();
    const isOpen = p === 'm:' ? this.motionsOpen() : this.electionsOpen();
    this.picked.update(s => ({ ...s, [p]: !isOpen }));
    const key = this.abrir();
    if (isOpen && key && key.startsWith(p)) this.toggle.emit(key);
  }

  /** "2 moções, 1 programa do Governo, 6 interpelações ao Governo", in the file's order of types. */
  readonly motionCount = computed(() => {
    const n = new Map<string, number>();
    for (const m of this.file()?.motions ?? []) n.set(m.type, (n.get(m.type) ?? 0) + 1);
    return ['MOC', 'PRG', 'ITG'].filter(t => n.get(t)).map(t => `${n.get(t)} ${n.get(t) === 1 ? KIND_WORDS[t][0] : KIND_WORDS[t][1]}`).join(', ');
  });

  readonly motionItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? f.motions.map((m: PlenaryMotion) => ({
      label: `${m.kind ?? m.type}${m.number ? ' n.º ' + m.number : ''}, ${this.date(m.date)}`,
      value: [m.subject, ...m.votes.map(v => v.result)].filter(Boolean).join(' · '), src: f.src.motions
    })) : [];
  });
  readonly electionItems = computed((): ReceiptItem[] => {
    const f = this.file();
    return f ? f.elections.map((e: PlenaryElection) => ({
      label: `${e.body ?? '—'}, ${this.date(e.date)}`,
      value: e.elected.length ? e.elected.map(p => p.name).join('; ') : 'sem nomes no ficheiro', src: f.src.elections
    })) : [];
  });
}
