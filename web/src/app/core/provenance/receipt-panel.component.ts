import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, ElementRef, HostListener, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { ArchiveService } from './archive.service';
import { ProvenanceService } from './provenance.service';

/** The receipt: each value with its source, then each official file with its fingerprint. */
@Component({
  selector: 'vp-receipt-panel',
  standalone: true,
  imports: [DatePipe, DecimalPipe, RouterLink],
  template: `
    @if (provenance.receipt(); as r) {
      <div class="backdrop" (click)="provenance.close()"></div>
      <aside #panel class="panel" role="dialog" aria-modal="true" aria-labelledby="receipt-title" tabindex="-1" (keydown)="trapFocus($event)">
        <header>
          <span class="eyebrow">De onde vem</span>
          <button type="button" class="close" (click)="provenance.close()" aria-label="Fechar">✕</button>
        </header>
        <h2 id="receipt-title">{{ r.title }}</h2>

        <ul class="items">
          @for (item of r.items; track $index) {
            <li class="item">
              <span class="label">{{ item.label }}</span>
              <span class="value">{{ item.value }}</span>
              @if (provenance.sourceOf(item.src.source); as s) {
                <span class="from">Fonte: <a [href]="s.page" target="_blank" rel="noopener">{{ s.name }} ↗</a></span>
              }
              <span class="field">Campo <code>{{ item.src.field }}</code></span>
              @if (item.src.rule) { <span class="rule">{{ item.src.rule }}</span> }
              @if (item.verifyUrl) {
                <a class="verify" [href]="item.verifyUrl" target="_blank" rel="noopener">Ver no site oficial ↗</a>
              }
            </li>
          }
        </ul>

        <section class="files">
          <h3>{{ provenance.receiptSources().length === 1 ? 'Ficheiro oficial usado' : 'Ficheiros oficiais usados' }}</h3>
          @for (s of provenance.receiptSources(); track s.id) {
            <div class="file">
              <strong>{{ s.name }}</strong>
              <span><code>{{ s.fileName }}</code> · {{ s.bytes | number:'1.0-0':'pt' }} bytes ·
                verificado a {{ s.fetchedAt | date:'dd-MM-y, HH:mm':'':'pt' }}
                @if (archive.rule() && s.copiedAt && s.copiedAt !== s.fetchedAt) { · cópia de {{ s.copiedAt | date:'dd-MM-y, HH:mm':'':'pt' }} }</span>
              <span class="hash-label">Impressão digital (SHA-256)</span>
              <span class="hash">
                <code>{{ s.sha256 }}</code>
                <button type="button" class="copy" (click)="copy(s.sha256)">{{ copied() === s.sha256 ? 'Copiado' : 'Copiar' }}</button>
              </span>
              @if (s.note) { <span class="note">{{ s.note }}</span> }
              <span class="links">
                <a [href]="s.url" target="_blank" rel="noopener">Ficheiro oficial ↗</a>
                @if (archive.urlOf(s.sha256); as copyUrl) { <a [href]="copyUrl" target="_blank" rel="noopener">A nossa cópia ↗</a> }
              </span>
            </div>
          }
        </section>

        <details>
          <summary>Como confirmar que não foi alterado</summary>
          <ol>
            <li>Descarrega o ficheiro oficial@if (archive.rule()) { ou a nossa cópia}.</li>
            <li>Calcula a impressão digital:<br>
              Windows <code>certutil -hashfile NOME SHA256</code><br>
              Mac / Linux <code>shasum -a 256 NOME</code></li>
            <li>Tem de dar exatamente o valor acima.</li>
          </ol>
          <p>Se o ficheiro oficial de hoje der outro valor, ou é uma versão nova, ou mudaram partes que não usamos
             (nas páginas HTML, partes técnicas da página). Para saber qual, compara o conteúdo.@if (archive.rule()) { A nossa cópia é a versão que produziu os dados desta página.}</p>
        </details>

        <a class="all" routerLink="/sobre" fragment="fontes" (click)="provenance.close()">Todas as fontes e regras →</a>
      </aside>
    }
  `,
  styles: `
    /* White sheet, soft shadow, sentence-case headings: the same calm look as the pages */
    .backdrop { position: fixed; inset: 0; background: rgb(20 30 25 / .22); z-index: 40; }
    .panel {
      position: fixed; z-index: 41; background: var(--surface); color: var(--ink);
      display: grid; gap: 18px; align-content: start; overflow-y: auto;
      padding: 20px 22px calc(24px + env(safe-area-inset-bottom, 0px));
      right: 0; top: 0; bottom: 0; width: min(460px, 100%);
      border-left: 1px solid var(--line); box-shadow: -10px 0 32px rgb(20 30 25 / .10);
    }
    .panel:focus { outline: none; } /* focused on open so the keyboard starts inside; its own controls show focus */
    @media (max-width: 640px) {
      .panel { top: auto; left: 0; width: 100%; max-height: 88vh; border-left: 0; padding: 16px 16px calc(24px + env(safe-area-inset-bottom, 0px));
               border-top: 1px solid var(--line); border-radius: var(--radius) var(--radius) 0 0; box-shadow: 0 -10px 32px rgb(20 30 25 / .12); }
    }
    /* Phones: the sheet of the app (rounded top, a handle, above the tab bar); its items are sections split by hairlines, not cards in a sheet. */
    @media (max-width: 560px) {
      .backdrop { z-index: 1000; background: rgb(16 24 20 / .38); }
      .panel { z-index: 1001; border: 0; border-radius: 18px 18px 0 0; padding-top: 24px; gap: 14px; }
      .panel::before { content: ''; position: absolute; top: 9px; left: 50%; width: 38px; height: 4px; margin-left: -19px; border-radius: 2px; background: var(--line-strong); }
      .panel .items { gap: 0; border-top: 1px solid var(--line); }
      .items .item { padding: 14px 0; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; }
      .item .value { font-size: 17px; }
      .item .rule { font-size: 13px; }
    }
    header { display: flex; justify-content: space-between; align-items: center; }
    .eyebrow { font: 600 12px/1.2 var(--sans); color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
    .close {
      display: grid; place-items: center; min-width: 40px; min-height: 40px; margin: -8px -8px -8px 0;
      border: 0; border-radius: 6px; background: none; font-size: 16px; cursor: pointer; color: var(--muted);
    }
    .close:hover { background: var(--band); color: var(--ink); }
    h2 { margin: -8px 0 0; font-size: 22px; font-weight: 600; letter-spacing: -.01em; line-height: 1.2; }
    .items { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    .item { display: grid; gap: 4px; padding: 14px 16px; border: 1px solid var(--line); border-radius: var(--radius); }
    .label { font-size: 12px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .06em; }
    .value { font-size: 18px; font-weight: 600; line-height: 1.3; word-break: break-word; white-space: pre-line; }
    .from, .field, .rule { font-size: 13.5px; }
    .from a { color: var(--green); }
    .field { color: var(--muted); }
    .rule { color: var(--ink); background: var(--band); border-radius: 6px; padding: 8px 10px; margin-top: 4px; }
    .verify {
      justify-self: start; display: inline-flex; align-items: center; min-height: 40px; margin-top: 6px; padding: 0 14px;
      font-size: 14px; font-weight: 600; color: #fff; background: var(--green); border-radius: 6px; text-decoration: none;
    }
    .verify:hover { background: var(--green-2); }
    code { font-family: var(--mono); font-size: 12px; background: var(--band); padding: 1px 5px; border-radius: 4px; }
    .files h3 { margin: 0 0 6px; font-size: 15px; font-weight: 600; color: var(--ink); letter-spacing: 0; }
    .file { display: grid; gap: 4px; font-size: 13px; padding: 12px 0; border-top: 1px solid var(--line); }
    .hash-label { color: var(--muted); font-size: 13px; font-weight: 600; margin-top: 4px; }
    .hash { display: flex; gap: 8px; align-items: flex-start; }
    .hash code { word-break: break-all; flex: 1; }
    .copy { font: 600 12.5px var(--sans); color: var(--ink); border: 1px solid var(--line-strong); background: var(--surface); border-radius: 6px; padding: 5px 10px; cursor: pointer; }
    .copy:hover { border-color: var(--green); }
    .note { color: var(--muted); font-size: 12.5px; }
    .links { display: flex; gap: 12px; flex-wrap: wrap; }
    .links a { color: var(--green); }
    details { font-size: 13.5px; background: var(--band); border-radius: var(--radius); padding: 12px 14px; }
    summary { cursor: pointer; font-weight: 600; }
    details ol { padding-left: 18px; display: grid; gap: 6px; }
    details p { color: var(--muted); margin: 8px 0 0; }
    .all { font-size: 14px; font-weight: 600; color: var(--green); }
  `
})
export class ReceiptPanelComponent {
  readonly provenance = inject(ProvenanceService);
  readonly archive = inject(ArchiveService);
  readonly copied = signal<string | null>(null);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  /** The control that opened the receipt: focus goes back to it on close. */
  private opener: HTMLElement | null = null;

  constructor() {
    // Focus into the dialog when it opens, back to the opener when it closes.
    effect(() => {
      const open = !!this.provenance.receipt();
      const panel = this.panel()?.nativeElement;
      untracked(() => {
        if (open && !this.opener) this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (open && panel && !panel.contains(document.activeElement)) panel.focus();
        if (!open && this.opener) {
          const back = this.opener;
          this.opener = null;
          if (back.isConnected) back.focus();
        }
      });
    });
    // Back/forward or any link: the receipt belongs to the page it was opened on.
    inject(Router).events.pipe(filter(e => e instanceof NavigationStart), takeUntilDestroyed())
      .subscribe(() => this.provenance.close());
  }

  /** Tab and Shift+Tab stay inside the dialog while it is open. */
  trapFocus(event: KeyboardEvent): void {
    const panel = this.panel()?.nativeElement;
    if (event.key !== 'Tab' || !panel) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'))
      .filter(el => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    const at = document.activeElement;
    if (event.shiftKey && (at === first || at === panel)) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && at === last) { event.preventDefault(); first.focus(); }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.provenance.close();
  }

  copy(text: string): void {
    navigator.clipboard?.writeText(text).then(
      () => { this.copied.set(text); setTimeout(() => this.copied.set(null), 1500); },
      () => undefined
    );
  }
}
