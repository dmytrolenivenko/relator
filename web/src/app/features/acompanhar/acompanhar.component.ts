import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FollowService } from '../../core/reader/follow.service';
import { IconComponent } from '../../core/ui/icon.component';
import { pageTitle } from '../../core/site/page-title';
import { SECTIONS } from '../../core/site/sections';
import { THEMES } from '../../core/site/themes';

/**
 * Acompanhar: the landing page of the branch that holds everything to follow (docs/design.md §6.1). It is the map of the branch,
 * the same one the header's Acompanhar panel opens (23-12-2026, owner: «we need a better menu here»; the three number cards repeated
 * the home and named no screen): one card per section, its symbol and name on its band (a link to its landing page), then every
 * screen as a line with its symbol in the section's tint and its few-word note; Temas last, its six themes each with its square.
 * Seguidos under them, one quiet line. The numbers live on the home and on each section's landing page, not here.
 */
const ASK: Record<string, string> = { parlamento: 'Quem decide', financas: 'Quem paga', influencia: 'Quem influencia' };

@Component({
  selector: 'vp-acompanhar',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <div class="hub">
      <header class="hub-head">
        <h1>Acompanhar</h1>
      </header>

      <nav class="map" aria-label="Tudo o que se pode acompanhar">
        @for (s of sections; track s.key) {
          <section class="col" [style.--sec]="s.tint" [style.--band]="s.band" [attr.aria-labelledby]="'m-' + s.key">
            <h2 [id]="'m-' + s.key"><a class="head" [routerLink]="s.hub">
              <vp-icon [name]="s.key" />
              <span><b>{{ s.label }}</b><small>{{ ask[s.key] }}</small></span>
            </a></h2>
            <ul>
              @for (x of s.screens; track x.key) {
                <li><a [routerLink]="x.link"><vp-icon [name]="x.key" /><span><b>{{ x.label }}</b><small>{{ x.note }}</small></span></a></li>
              }
            </ul>
          </section>
        }
        <section class="col" style="--sec: var(--green-2); --band: var(--green-soft)" aria-labelledby="m-temas">
          <h2 id="m-temas"><a class="head" routerLink="/temas">
            <vp-icon name="temas" />
            <span><b>Temas</b><small>Um assunto de cada vez</small></span>
          </a></h2>
          <ul>
            @for (t of themes; track t.key) {
              <li><a [routerLink]="['/tema', t.key]" [style.--sec]="t.color"><i class="sq" aria-hidden="true"></i><span><b>{{ t.label }}</b></span></a></li>
            }
          </ul>
        </section>
      </nav>

      <a class="follow" routerLink="/seguir">
        <vp-icon name="seguir" />
        <b>Seguidos</b>
        <span>{{ following() ? following() + (following() === 1 ? ' empresa ou organismo' : ' empresas e organismos') : 'O que é novo no que segues' }}</span>
      </a>
    </div>
  `,
  styles: `
    :host { display: block; }
    .map { display: grid; gap: 16px; grid-template-columns: repeat(4, minmax(0, 1fr)); align-items: stretch; }
    h2 { margin: 0; font: inherit; }
    .col { min-width: 0; border: 1px solid color-mix(in srgb, var(--sec) 22%, #fff); border-radius: 16px; overflow: hidden; background: var(--surface, #fff); }
    /* The section's band: its symbol in a filled circle, its name, and the question it answers. */
    .head { display: flex; align-items: center; gap: 12px; padding: 16px 16px 14px; background: var(--band); color: var(--ink); text-decoration: none; }
    .head vp-icon { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--sec); color: #fff; font-size: 20px; }
    .head span { display: grid; min-width: 0; flex: 1; }
    .head b { font-size: 18px; font-weight: 700; line-height: 1.2; color: var(--sec); }
    .head small { font-size: 13px; color: var(--muted); }
    .head::after { content: '›'; font-size: 22px; line-height: 1; color: var(--sec); transition: transform .25s var(--ease-move); }
    .head:hover::after { transform: translateX(4px); }
    ul { list-style: none; margin: 0; padding: 6px; display: grid; }
    li a { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 6px 10px; border-radius: 10px; color: var(--ink); text-decoration: none; transition: background .15s; }
    li a:hover { background: color-mix(in srgb, var(--sec) 9%, transparent); }
    li vp-icon { flex: none; font-size: 20px; color: var(--sec); }
    li span { display: grid; min-width: 0; }
    li b { font-size: 15px; font-weight: 600; line-height: 1.25; }
    li small { font-size: 13px; line-height: 1.3; color: var(--muted); }
    .sq { flex: none; width: 14px; height: 14px; margin: 0 3px; border-radius: 3px; background: var(--sec); }
    :is(.head, li a, .follow):focus-visible { outline: 2px solid var(--sec, var(--green)); outline-offset: -2px; }
    /* Seguidos: the reader's own list, one line under the map. */
    .follow { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 16px; padding: 14px 16px; border: 1px solid var(--line); border-radius: 14px; color: var(--ink); text-decoration: none; }
    .follow vp-icon { font-size: 20px; color: #8A6D2F; }
    .follow b { font-size: 16px; }
    .follow span { font-size: 14px; color: var(--muted); }
    .follow::after { content: '›'; margin-left: auto; font-size: 22px; line-height: 1; color: var(--green); }
    .follow:hover { border-color: var(--green); }
    @media (max-width: 1000px) { .map { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 560px) {
      .map { grid-template-columns: minmax(0, 1fr); gap: 12px; }
      .head { padding: 12px 14px; }
      /* Phone: the screens two to a row, name only (the note is the strip's job once inside). */
      ul { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px; }
      li small { display: none; }
      li a { min-height: 44px; padding: 6px 8px; }
    }
  `
})
export class AcompanharComponent {
  private readonly title = pageTitle(
    () => 'Acompanhar',
    () => 'Tudo o que se pode acompanhar: o que o Parlamento decide, para onde vai o dinheiro público, quem é ouvido nas leis, os temas e o que segue.'
  );
  readonly sections = Object.values(SECTIONS);
  readonly ask = ASK;
  readonly themes = THEMES;
  private readonly follow = inject(FollowService);
  readonly following = computed(() => this.follow.follows().length);
}
