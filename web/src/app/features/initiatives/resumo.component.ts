import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { ResumosService } from '../../core/data/resumos.service';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { ResumosFile } from '../../core/models/resumos.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';

/**
 * A law's explanation (tools/explicacoes.mjs: simple title, card text, six sections) when it has one, with its page-cited summary folded
 * underneath as «Resumo do texto, com páginas»; otherwise the summary alone, as before.
 *
 * A law's plain-language summary (E3), under its official title on /iniciativa/:id and /votacao/:id: a closed fold (details.fold,
 * styles.css) that opens in place. Each sentence links to the PDF page it cites; the label says it is AI and that only the
 * official text counts; the receipt carries the model, the prompt version, the exact prompt and the PDF's fingerprint.
 * A text over the page limit gets one line instead, and so does a law Parliament has published no text for (`noText`), so the gap
 * does not read as a bug. Every other case says why too (failed the checks, not made yet, or outside the
 * current legislature's initiatives the summaries cover); only a page whose file did not load shows nothing, never an empty fold.
 */
@Component({
  selector: 'vp-resumo',
  standalone: true,
  imports: [SourceChipComponent],
  template: `
    @if (expl(); as x) {
      <section class="expl" aria-label="Explicação feita por IA">
        <span class="ai">✦ Explicado com IA</span>
        @if (x.tituloSimples) { <p class="tit">{{ x.tituloSimples }}</p> }
        <p class="lead">{{ keepNumbers(x.cardText) }}</p>
        <div class="secs">
          <div><h3>O que mudaria</h3>
            @if (x.oQueMudaria.length > 1) { <ul>@for (m of x.oQueMudaria; track $index) { <li>{{ keepNumbers(m) }}</li> }</ul> }
            @else { <p>{{ keepNumbers(x.oQueMudaria[0]) }}</p> }
          </div>
          <!-- «Na prática» in the open (03-12-2026): one concrete case is what makes a law real; it used to be folded under «Explicação completa». -->
          @if (x.naPratica) { <div><h3>Na prática</h3>@for (l of x.naPratica.split('\n'); track $index) { <p>{{ keepNumbers(l) }}</p> }</div> }
        </div>
        <details class="fold resumo inner">
          <summary>Explicação completa <small>hoje, quem, porquê, quando</small></summary>
          <div class="fold-body secs">
            <div><h3>Hoje</h3><p>{{ keepNumbers(x.hoje) }}</p></div>
            <div><h3>Quem seria afetado</h3><p>{{ keepNumbers(x.quemSeriaAfetado) }}</p></div>
            <div><h3>Porquê, segundo quem propõe</h3><p>{{ keepNumbers(x.porque) }}</p></div>
            <div><h3>Quando</h3><p>{{ keepNumbers(x.quando) }}</p></div>
            @if (!x.naPratica && x.oQueOTextoNaoDiz) { <div><h3>O que o texto não diz</h3><p>{{ keepNumbers(x.oQueOTextoNaoDiz) }}</p></div> }
          </div>
        </details>
        <p class="label">{{ explLabel() }} Pode conter erros. Só o texto oficial faz fé.</p>
        @if (entry(); as e) {
          @if (e.sentences?.length) {
            <details class="fold resumo inner">
              <summary>Resumo do texto, com páginas</summary>
              <div class="fold-body">
                <p class="txt">
                  @for (s of e.sentences; track $index) {
                    {{ keepNumbers(s.text) }} <a class="pg" [href]="pageUrl(e.link, s.pages[0])" target="_blank" rel="noopener"
                      [attr.aria-label]="'Página ' + s.pages.join(', ') + ' do texto oficial'">pág. {{ s.pages.join(', ') }}</a>
                  }
                </p>
                <p class="label">Resumo automático, feito por IA ({{ e.modelLabel }}): cada frase indica a página do texto oficial.</p>
                <p class="links"><vp-src [items]="items()" title="Resumo automático desta iniciativa" /></p>
              </div>
            </details>
          }
          <p class="links"><a [href]="e.link" target="_blank" rel="noopener">Ler o texto oficial ↗</a></p>
        }
      </section>
    } @else {
    @if (entry(); as e) {
      @if (e.sentences?.length) {
        <details class="fold resumo">
          <summary><span class="ai">✦ Resumo por IA</span>Resumo em linguagem simples <small>feito por IA</small></summary>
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
      <p class="long"><span class="ai">✦ Resumo por IA</span>Sem resumo: o Parlamento ainda não publicou o texto desta iniciativa.</p>
    } @else if (failed()) {
      <p class="long"><span class="ai">✦ Resumo por IA</span>{{ failedText() }}
        <a [href]="failed()!.link" target="_blank" rel="noopener">Ler o texto oficial ↗</a></p>
    } @else if (waiting()) {
      <p class="long"><span class="ai">✦ Resumo por IA</span>Ainda não feito: é preparado nas próximas atualizações diárias.</p>
    } @else if (outside()) {
      <p class="long"><span class="ai">✦ Resumo por IA</span>Sem resumo: só resumimos as iniciativas da legislatura em curso.</p>
    }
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
    /* Not a button: a tinted card (--green-soft, --green-line) with a ✦ tag, so the one AI feature reads as its own thing. */
    .ai { display: inline-block; margin-right: 10px; padding: 2px 9px; border-radius: 999px; background: var(--green); color: #fff; font-size: 12.5px; font-weight: 600; letter-spacing: .02em; white-space: nowrap; }
    details.fold.resumo { margin: 0; border: 1px solid var(--green-line); border-radius: var(--radius); background: var(--green-soft); }
    details.fold.resumo > summary { align-items: center; }
    details.fold.resumo[open] > summary { background: none; }
    p.long { padding: 12px 14px; border: 1px dashed var(--green-line); border-radius: var(--radius); background: var(--green-soft); }
    /* The explanation: the same tinted card as the summary fold, open, with the summary folded inside it. */
    .expl { display: grid; gap: 12px; padding: 16px 18px; border: 1px solid var(--green-line); border-radius: var(--radius); background: var(--green-soft); }
    .expl .ai { justify-self: start; }
    .tit { margin: 0; font-size: 19px; font-weight: 700; line-height: 1.3; text-wrap: balance; }
    .lead { margin: 0; font-size: 17px; line-height: 1.55; font-weight: 500; }
    .secs { display: grid; gap: 12px; }
    .secs h3 { margin: 0 0 2px; font-size: 14px; font-weight: 700; }
    .secs p { margin: 0; font-size: 16px; line-height: 1.55; }
    .secs ul { margin: 0; padding-left: 20px; display: grid; gap: 6px; font-size: 16px; line-height: 1.55; }
    details.fold.resumo.inner { background: var(--surface); }
    details.fold.resumo.inner > summary { font-size: 15px; padding: 10px 14px; }
  `
})
export class ResumoComponent {
  /** The initiative (official IniId). */
  readonly iniId = input.required<string>();

  private readonly resumos = inject(ResumosService);
  private readonly file = toSignal(toObservable(this.iniId).pipe(switchMap(id => this.resumos.for$(id))), { initialValue: null });
  private readonly explicacoes = inject(ExplicacoesService);
  private readonly explFile = toSignal(toObservable(this.iniId).pipe(switchMap(id => this.explicacoes.for$(id))), { initialValue: null });

  /** The law's explanation package, or null (the summary shows alone, as before). */
  readonly expl = computed(() => this.explFile()?.items[this.iniId()] ?? null);

  /** How it was made, in one line: the model that wrote it and, for the laws reviewed before 2026-11-18, who reviewed it. */
  readonly explLabel = computed(() => {
    const x = this.expl(), labels = this.explFile()?.modelLabels ?? {};
    if (!x) return '';
    const by = labels[x.made.by] ?? x.made.by, rev = x.made.reviewedBy ? labels[x.made.reviewedBy] ?? x.made.reviewedBy : null;
    return `Explicação feita por IA (${by}${rev ? `, revista por ${rev}` : ''}) a partir do texto oficial.`;
  });

  readonly entry = computed(() => {
    const e = this.file()?.items[this.iniId()];
    return e && (e.sentences?.length || e.tooLong) ? e : null;
  });

  /** A law Parliament has published no text for: one line saying why there is no summary. */
  readonly noText = computed(() => this.file()?.noText?.includes(this.iniId()) ?? false);

  /** A text whose summary failed the checks (or whose PDF could not be read): the reason, never silence. */
  readonly failed = computed(() => {
    const e = this.file()?.items[this.iniId()];
    // "Tried again" only when the pipeline put it on its waiting list (tools/resumos.mjs decides, with isSettled), never guessed here.
    return e?.failed?.length ? { link: e.link, model: !!e.model, retry: this.waiting() } : null;
  });

  readonly failedText = computed(() => {
    const f = this.failed();
    if (!f) return '';
    if (f.retry) return 'Sem resumo por agora: o resumo feito por IA não passou na verificação automática. Pode ser tentado outra vez nas próximas atualizações.';
    return f.model
      ? 'Sem resumo: o resumo feito por IA não passou na verificação automática, mesmo depois de várias tentativas.'
      : 'Sem resumo: o endereço do texto oficial não devolveu um documento que se possa ler.';
  });

  /** A text the next run will try: not made yet, or a failure with tries left. */
  readonly waiting = computed(() => {
    const f = this.file();
    if (!f || !this.iniId()) return false;
    return f.waiting ? f.waiting.includes(this.iniId()) : !f.noText?.includes(this.iniId());
  });

  /**
   * Everything else once the file is loaded: initiatives of an earlier legislature. A file with no `waiting` list is from before the
   * pipeline covered every initiative, so there "not in the file" means "not made yet", never "out of scope".
   */
  readonly outside = computed(() => !!this.file()?.waiting && !!this.iniId());

  /** "10 000" never breaks across two lines: a no-break space between digit groups. */
  keepNumbers(text: string): string {
    return keepNumbers(text);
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
        src: { source, field: 'O PDF lido pelo modelo: a impressão digital (SHA-256) e a ligação oficial estão abaixo' }
      },
      {
        label: 'Prompt enviado ao modelo',
        value: prompt ? `${prompt.system}\n\n${e.instruction ?? ''}` : '—',
        src: { source, field: 'Pedido', rule: 'O PDF vai primeiro, com as citações ligadas; depois estas instruções, iguais para todos os textos, e o pedido deste texto (páginas e tamanho).' }
      }
    ];
  });
}

/** "10 000" never breaks across two lines: a no-break space between digit groups (a summary's sentence, anywhere it is shown). */
export function keepNumbers(text: string): string {
  return text.replace(/(\d) (?=\d{3}(?!\d))/g, '$1 ');
}

/** The first sentences of a law's checked summary (E3), for a list row's opened part; null when there is none to show. */
export function resumoSentences(file: ResumosFile | null | undefined, iniId: string, max = 2): string | null {
  const s = file?.items[iniId]?.sentences;
  return s?.length ? s.slice(0, max).map(x => keepNumbers(x.text)).join(' ') : null;
}
