import { Component, DestroyRef, afterNextRender, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

/** One part of the explainer, read from its own index page. */
interface Part { href: string; n: string; title: string; text: string; scene: SafeHtml; }

/** The explainer lives outside Angular (public/explicador), as plain pages with their own art library. */
const BASE = '/explicador/';

/**
 * «Queres perceber o Parlamento?» on the home page (04-12-2026: no «histórias» in the wording): the explainer's four parts, each with its little looping scene.
 * Nothing is copied here: the cards (link, "Parte n", title, line, scene) are read from the explainer's own index.html,
 * and the scenes draw with its own art.js, loaded into this component's <defs id="defs"> (the id art.js writes into).
 * If the index cannot be read the band shows its heading and a plain link, never empty cards.
 */
@Component({
  selector: 'vp-home-explainer',
  standalone: true,
  template: `
    <svg width="0" height="0" class="defs" aria-hidden="true"><defs id="defs"></defs></svg>
    <div class="head">
      <div>
        <p class="kick">Vota tu · antes de votares, ou depois</p>
        <h2 id="explainer-title">Queres perceber o Parlamento?</h2>
        <p class="lede">Quatro animações curtas. Partidos e pessoas inventados; regras e números reais.</p>
      </div>
      <a class="go-all" [href]="base">Ver as quatro ›</a>
    </div>
    @if (parts().length) {
      <ul class="parts">
        @for (p of parts(); track p.href) {
          <li><a class="part" [href]="base + p.href">
            <span class="scene" [innerHTML]="p.scene"></span>
            <span class="n">{{ p.n }}</span>
            <b class="t">{{ p.title }}</b>
            <span class="d">{{ p.text }}</span>
            <span class="go" aria-hidden="true">Começar →</span>
          </a></li>
        }
      </ul>
    }
  `,
  styles: `
    :host { display: grid; gap: 18px; padding: 30px 28px 32px; border-radius: 22px; background: var(--paper); }
    .defs { position: absolute; }
    .head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 14px 24px; }
    .kick { margin: 0 0 4px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--green); }
    h2 { margin: 0; font-size: clamp(24px, 3vw, 32px); line-height: 1.08; letter-spacing: -.02em; text-wrap: balance; }
    .lede { margin: 8px 0 0; font-size: 15px; color: var(--muted); }
    .go-all { display: inline-flex; align-items: center; min-height: 46px; padding: 0 22px; border-radius: 999px; background: var(--green); color: #fff; font-weight: 700; text-decoration: none; }
    .go-all:hover { background: var(--game-2); }
    .parts { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
    .parts li { display: flex; }
    .part { flex: 1; display: flex; flex-direction: column; gap: 2px; padding: 12px 12px 18px; border-radius: 20px; background: #fff; color: var(--ink);
      text-decoration: none; box-shadow: 0 8px 28px rgba(28, 38, 33, .09); transition: transform .2s, box-shadow .2s; }
    .part:hover { transform: translateY(-4px); box-shadow: 0 18px 40px rgba(28, 38, 33, .13); }
    .part:focus-visible { outline: 2px solid var(--green); outline-offset: 3px; }
    .scene { display: block; margin-bottom: 12px; }
    .scene ::ng-deep svg { display: block; width: 100%; height: auto; aspect-ratio: 5 / 4; border-radius: 14px; }
    .n { margin: 0 6px; font-size: 12px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
    .t { margin: 0 6px; font-size: 22px; letter-spacing: -.02em; line-height: 1.15; }
    .d { margin: 2px 6px 0; font-size: 14px; color: var(--muted); line-height: 1.4; }
    .go { margin: auto 6px 0; padding-top: 10px; font-weight: 800; font-size: 14.5px; color: var(--green); }
    @media (prefers-reduced-motion: reduce) { .part, .part:hover { transition: none; transform: none; } }
    /* Phones: one row per part, the scene as a square on the left. */
    @media (max-width: 560px) {
      :host { padding: 24px 16px; border-radius: 18px; }
      .go-all { width: 100%; justify-content: center; }
      /* One swipe strip, not four stacked cards (testers, 28-11-2026: two screens before «Hoje no Parlamento»). */
      .parts { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; margin: 0 -16px; padding: 0 16px 6px; scrollbar-width: none; }
      .parts > li { flex: 0 0 62%; scroll-snap-align: start; }
      .part { height: 100%; padding: 10px; }
      .scene { margin: 0 0 6px; }
      .scene ::ng-deep svg { aspect-ratio: 16 / 10; border-radius: 12px; }
      .n, .t, .d, .go { margin-left: 0; margin-right: 0; }
      .d { display: none; }
      .t { font-size: 19px; }
      .go { padding-top: 4px; }
    }
  `
})
export class HomeExplainerComponent {
  readonly base = BASE;
  readonly parts = signal<Part[]>([]);

  private readonly sanitizer = inject(DomSanitizer);

  constructor() {
    inject(HttpClient).get(BASE + 'index.html', { responseType: 'text' }).subscribe({
      next: html => this.parts.set(this.read(html)),
      error: () => this.parts.set([])
    });
    // art.js appends its symbols to #defs when it runs, so it runs again each time this band is drawn (it is one cached file).
    const script = document.createElement('script');
    script.src = BASE + 'art.js';
    afterNextRender(() => document.body.appendChild(script));
    inject(DestroyRef).onDestroy(() => script.remove());
  }

  /** The index's `a.part` cards: href, "Parte n", h2, p and the scene svg (our own static file, so trusted as is). */
  private read(html: string): Part[] {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return Array.from(doc.querySelectorAll<HTMLAnchorElement>('a.part')).map(a => ({
      href: a.getAttribute('href') ?? '',
      n: a.querySelector('.n')?.textContent?.trim() ?? '',
      title: a.querySelector('h2')?.textContent?.trim() ?? '',
      text: a.querySelector('p')?.textContent?.trim() ?? '',
      scene: this.sanitizer.bypassSecurityTrustHtml(a.querySelector('svg')?.outerHTML ?? '')
    })).filter(p => p.href && p.title);
  }
}
