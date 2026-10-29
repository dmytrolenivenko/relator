import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ResumosService } from '../../core/resumos.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

/**
 * A law's plain-language summary (E3), under its official title on /iniciativa/:id and /votacao/:id: a closed fold (details.fold,
 * styles.css) that opens in place. Each sentence links to the PDF page it cites; the label says it is AI and that only the
 * official text counts; the receipt carries the model, the prompt version, the exact prompt and the PDF's fingerprint.
 * A text over the page limit gets one line instead, and so does a law Parliament has published no text for (`noText`), so the gap
 * does not read as a bug. Any other case without a summary (not made yet, or failed the checks): nothing, never an empty fold.
 */
@Component({
  selector: 'vp-resumo',
  standalone: true,
  imports: [SourceChipComponent],
  template: `
    @if (entry(); as e) {
      @if (e.sentences?.length) {
        <details class="fold resumo">
          <summary>Resumo em linguagem simples <small>feito por IA</small></summary>
          <div class="fold-body">
            <p class="txt">
              @for (s of e.sentences; track $index) {
                {{ keepNumbers(s.text) }} <a class="pg" [href]="pageUrl(e.link, s.pages[0])" target="_blank" rel="noopener"
                  [attr.aria-label]="'Página ' + s.pages.join(', ') + ' do texto oficial'">pág. {{ s.pages.join(', ') }}</a>
              }
            </p>
            <p class="label">Resumo automático, feito por IA ({{ e.modelLabel }}). Pode conter erros. Só o texto oficial faz fé.</p>
            <p class="links">
              <a [href]="e.link" target="_blank" rel="noopener">Ler o texto oficial ↗</a>
              <vp-src [items]="items()" title="Resumo automático desta iniciativa" />
            </p>
          </div>
        </details>
      } @else if (e.tooLong) {
        <p class="long">Texto demasiado longo para resumir ({{ e.pages }} páginas).
          <a [href]="e.link" target="_blank" rel="noopener">Ler o texto oficial ↗</a></p>
      }
    } @else if (noText()) {
      <p class="long">Sem resumo: o Parlamento ainda não publicou o texto desta iniciativa.</p>
    }
  `,
  styles: `
    :host { display: block; }
    :host:empty { display: none; }
    .txt { margin: 0; font-size: 17px; line-height: 1.6; }
    .pg { font-size: 13px; color: var(--muted); white-space: nowrap; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    .pg:hover { color: var(--green); }
    .label { margin: 0; font-size: 13.5px; color: var(--muted); }
    .links { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 16px; margin: 0; font-size: 14px; }
    .long { margin: 0; font-size: 14px; color: var(--muted); }
  `
})
export class ResumoComponent {
  /** The initiative (official IniId). */
  readonly iniId = input.required<string>();

  private readonly file = toSignal(inject(ResumosService).optional$, { initialValue: null });

  readonly entry = computed(() => {
    const e = this.file()?.items[this.iniId()];
    return e && (e.sentences?.length || e.tooLong) ? e : null;
  });

  /** A law Parliament has published no text for: one line saying why there is no summary. */
  readonly noText = computed(() => this.file()?.noText?.includes(this.iniId()) ?? false);

  /** "10 000" never breaks across two lines: a no-break space between digit groups. */
  keepNumbers(text: string): string {
    return text.replace(/(\d) (?=\d{3}(?!\d))/g, '$1 ');
  }

  /** A PDF viewer opens at #page=N. */
  pageUrl(link: string, page: number): string {
    return `${link}#page=${page}`;
  }

  readonly items = computed<ReceiptItem[]>(() => {
    const f = this.file(), e = this.entry();
    if (!f || !e?.src || !e.sentences) return [];
    const source = e.src.source;
    const prompt = f.prompts[e.promptVersion ?? ''];
    return [
      {
        label: 'Resumo automático',
        value: e.sentences.map(s => `${s.text} (pág. ${s.pages.join(', ')})`).join('\n'),
        src: { source, field: 'IniLinkTexto (o PDF oficial; cada frase cita a sua página)', rule: f.src.items.rule },
        verifyUrl: e.link
      },
      {
        label: 'Modelo e versão do prompt',
        value: `${e.modelLabel} (${e.model}) · prompt ${e.promptVersion} · feito em ${e.checkedAt.slice(0, 10)}`,
        src: { source, field: 'O PDF lido pelo modelo: a impressão digital (SHA-256) e a cópia arquivada estão abaixo' }
      },
      {
        label: 'Prompt enviado ao modelo',
        value: prompt ? `${prompt.system}\n\n${e.instruction ?? ''}` : '—',
        src: { source, field: 'Pedido', rule: 'O PDF vai primeiro, com as citações ligadas; depois estas instruções, iguais para todos os textos, e o pedido deste texto (páginas e tamanho).' }
      }
    ];
  });
}
