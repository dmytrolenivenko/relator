import { Component, ElementRef, HostListener, computed, inject, input, signal } from '@angular/core';
import { GLOSSARY_URL, GlossaryService } from './glossary.service';

/**
 * A parliamentary term with the official definition on hover (desktop) or tap (phone).
 *
 *   <vp-term t="Votação na Generalidade">generalidade</vp-term>
 *
 * `t` must be the term exactly as the official glossary writes it. If the glossary
 * does not have it, the word is shown plain — no explanation of our own.
 *
 * `passive`: hover only, for words inside a button or link (no nested controls, no link in
 * the pop-up). The page must then show the definition with its link somewhere reachable.
 */
@Component({
  selector: 'vp-term',
  standalone: true,
  // One <ng-content> only: Angular projects content once, so the word is always inside
  // the same span and only becomes interactive when the glossary has the term.
  template: `
    <span class="word" [class.term]="!!entry()"
          [attr.role]="entry() && !passive() ? 'button' : null" [attr.tabindex]="entry() && !passive() ? 0 : null" [attr.aria-expanded]="entry() && !passive() ? open() : null"
          (click)="toggle($event)" (keydown.enter)="toggle($event)"
          (mouseenter)="hover(true)" (mouseleave)="hover(false)" (focus)="hover(true)" (blur)="hover(false)"><ng-content /></span>
    @if (open() && entry(); as e) {
      <span class="pop" role="tooltip" (mouseenter)="open.set(true)" (mouseleave)="open.set(false)">
        <strong>{{ e.term }}</strong>
        <span class="def">{{ e.definition }}</span>
        @for (s of e.seeAlso ?? []; track s) { <span class="see">V. {{ s }}</span> }
        @if (passive()) {
          <span class="from">Glossário oficial da Assembleia da República</span>
        } @else {
          <a [href]="glossaryUrl" target="_blank" rel="noopener" (click)="$event.stopPropagation()">Glossário oficial da Assembleia da República ↗</a>
        }
      </span>
    }
  `,
  styles: `
    :host { position: relative; display: inline; }
    .term {
      cursor: help;
      text-decoration: underline dotted var(--green); text-decoration-thickness: 1.5px; text-underline-offset: 3px;
    }
    .term:focus-visible { outline: 2px solid var(--green); outline-offset: 2px; border-radius: 2px; }
    .pop {
      position: absolute; z-index: 30; left: 0; top: calc(100% + 6px); width: min(320px, 80vw);
      display: grid; gap: 6px; padding: 12px 14px; text-align: left;
      background: var(--surface); color: var(--ink); border: 1px solid var(--line); border-top: 3px solid var(--green);
      border-radius: 10px; box-shadow: 0 10px 30px rgb(20 30 25 / .14);
      font: 400 13.5px/1.5 var(--sans); letter-spacing: 0; text-transform: none; white-space: normal;
    }
    .pop strong { font-size: 13px; }
    .pop .def { white-space: pre-line; }
    .pop .see { font-size: 12.5px; color: var(--muted); }
    .pop a { font-size: 12px; color: var(--green); }
    .pop .from { font-size: 12px; color: var(--muted); }
  `
})
export class TermComponent {
  private readonly glossary = inject(GlossaryService);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly t = input.required<string>();
  readonly passive = input(false);
  readonly entry = computed(() => this.glossary.lookup(this.t()));
  readonly open = signal(false);
  readonly glossaryUrl = GLOSSARY_URL;

  toggle(event: Event): void {
    if (!this.entry() || this.passive()) return;
    event.stopPropagation();
    event.preventDefault();
    this.open.update(v => !v);
  }

  hover(on: boolean): void {
    if (this.entry()) this.open.set(on);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (!this.host.nativeElement.contains(event.target as Node)) this.open.set(false);
  }
}
