import { Component, computed, inject, input, signal } from '@angular/core';
import { LIST_PAGE } from '../../core/list-page';
import { toSignal } from '@angular/core/rxjs-interop';
import { PlenarioService } from '../../core/plenario.service';
import { PlenaryElection, PlenaryMotion } from '../../core/models/plenario.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { partyColor } from '../../core/party-colors';
import { ptDate } from './vote-receipts';

/** Fixed words for the counts in a fold's title, one per type of the file (MOC, PRG, ITG). */
const KIND_WORDS: Record<string, [string, string]> = {
  MOC: ['moção', 'moções'], PRG: ['programa do Governo', 'programas do Governo'], ITG: ['interpelação ao Governo', 'interpelações ao Governo']
};

/** A vote line as text: the file's line breaks (<BR>) become lines, any other markup goes; the words stay as written. */
const lineText = (s: string) => s.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();

/**
 * Two folds at the end of /votacoes (docs/design.md §6.5), from plenario.json: the motions, the Government programme and the
 * interpelações, and who Parliament elected or designated to other bodies. As the Atividades file writes them; a party's
 * position only when the file has the vote line, as text. Without the file, nothing; under a theme, one line (no committee).
 */
@Component({
  selector: 'vp-plenary',
  standalone: true,
  imports: [SourceChipComponent],
  template: `
    @if (file(); as f) {
      @if (themed()) {
        <p class="section-note">Moções, interpelações e eleições do Parlamento não têm comissão: não entram num tema.</p>
      } @else {
        @if (f.motions.length) {
          <details class="fold" id="mocoes">
            <summary>Moções e programa do Governo <small>{{ motionCount() }}</small></summary>
            <div class="fold-body">
              <p class="section-note">Os grandes momentos do plenário com o Governo, como o ficheiro Atividades os regista. <vp-src [items]="motionItems()" title="Moções e programa do Governo" /></p>
              <ol class="items">
                @for (m of f.motions; track m.id) {
                  <li>
                    <div class="item-meta">
                      <span><b>{{ m.kind ?? m.type }}</b>@if (m.number) { n.º {{ m.number }} } · {{ date(m.date) }}</span>
                      @for (a of m.authors; track a) { <span class="ptag"><i [style.background]="color(a)"></i>{{ a }}</span> }
                      @if (m.authorType) { <span>{{ m.authorType }}</span> }
                    </div>
                    <p class="item-title">{{ m.subject ?? 'A fonte não indica o assunto' }}</p>
                    @for (v of m.votes; track $index) {
                      <p class="item-line">
                        @if (v.result) { <span class="result" [class.ok]="isOk(v.result)" [class.no]="isNo(v.result)">{{ v.result }}</span> }
                        @if (v.date) { <span>votação a {{ date(v.date) }}</span> }
                      </p>
                      @if (v.line) { <p class="line">{{ lineText(v.line) }}</p> }
                      @else { <p class="none">O ficheiro não traz a posição de cada partido nesta votação.</p> }
                    }
                    @if (m.url) { <p class="item-links"><a [href]="m.url" target="_blank" rel="noopener">Diário da Assembleia da República ↗</a></p> }
                  </li>
                }
              </ol>
            </div>
          </details>
        }
        @if (f.elections.length) {
          <details class="fold" id="eleicoes">
            <summary>Eleições e composições de órgãos <small>quem o Parlamento elegeu ou designou: {{ f.elections.length }} {{ f.elections.length === 1 ? 'registo' : 'registos' }}</small></summary>
            <div class="fold-body">
              <p class="section-note">Nomes e cargos como o ficheiro Atividades os escreve. <vp-src [items]="electionItems()" title="Eleições e composições de órgãos" /></p>
              <ol class="items">
                @for (e of f.elections.slice(0, limit()); track e.id) {
                  <li>
                    <div class="item-meta"><span>{{ date(e.date) }}</span>@if (e.body) { <span><b>{{ e.body }}</b></span> }</div>
                    <p class="item-title">{{ e.subject ?? e.body ?? '—' }}</p>
                    @if (e.elected.length) {
                      <ul class="elected">
                        @for (p of e.elected; track $index) { <li><span>{{ p.name }}</span>@if (p.role) { <small>{{ p.role }}</small> }</li> }
                      </ul>
                    } @else {
                      <p class="none">O ficheiro não traz os nomes.</p>
                    }
                    @if (e.note) { <p class="item-line">{{ e.note }}</p> }
                    @if (e.url) { <p class="item-links"><a [href]="e.url" target="_blank" rel="noopener">Publicação oficial ↗</a></p> }
                  </li>
                }
              </ol>
              @if (f.elections.length > limit()) {
                <button type="button" class="more" (click)="limit.set(limit() + page)">Mostrar mais ({{ f.elections.length - limit() }})</button>
              }
            </div>
          </details>
        }
      }
    }
  `,
  styles: `
    :host { display: grid; gap: 12px; }
    .items p { margin: 0; }
    .line { margin: 0; font-size: 13px; color: var(--ink); white-space: pre-line; }
    .none { margin: 0; font-size: 13px; color: var(--muted); }
    .elected { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 4px 20px; font-size: 14px; }
    .elected li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; min-width: 0; overflow-wrap: anywhere; }
    .elected small { font-size: 12.5px; color: var(--muted); }
    @media (max-width: 560px) { .elected { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class PlenaryComponent {
  /** A theme (or "no committee") is on: these records have no committee, so they are left out with one line. */
  readonly themed = input(false);
  readonly file = toSignal(inject(PlenarioService).file$);
  readonly page = LIST_PAGE;
  readonly limit = signal(LIST_PAGE);
  readonly date = (d: string | null) => d ? ptDate(d) : 'sem data no ficheiro';
  readonly color = partyColor;
  readonly lineText = lineText;
  isOk(r: string): boolean { return /^aprovad/i.test(r); }
  isNo(r: string): boolean { return /^rejeitad/i.test(r); }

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
