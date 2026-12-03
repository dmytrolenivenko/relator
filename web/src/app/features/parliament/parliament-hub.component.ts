import { Component, computed, inject } from '@angular/core';
import { IconComponent } from '../../core/ui/icon.component';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { ThemeChipComponent } from '../../core/ui/theme-chip.component';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { pageTitle } from '../../core/site/page-title';
import { PartiesService } from '../../core/data/parties.service';
import { PARTY_COLOR_RULE, partyColor } from '../../core/site/party-colors';
import { SECTIONS } from '../../core/site/sections';
import { SummaryService } from '../../core/data/summary.service';
import { GovernoService } from '../../core/data/governo.service';
import { THEMES, THEME_GREY, committeeThemeByName, themeKey } from '../../core/site/themes';
import { RevealDirective } from '../../shared/reveal.directive';
import { ptDate } from '../votes/vote-receipts';

const nf = (n: number): string => n.toLocaleString('pt-PT');

/**
 * Parlamento: the landing page of the section, one card per screen (Partidos, Deputados, Votações, Iniciativas, Governo), each with
 * its number and a small chart from the data behind it: the seats as one bar, the deputies as dots, the votes per committee,
 * the laws approved last, the ministers heard last. Only the small files (parties.json, summary.json, governo.json).
 */
@Component({
  selector: 'vp-parliament-hub',
  standalone: true,
  host: { '[style.--sec]': 'tint' },
  imports: [RouterLink, IconComponent, ThemeChipComponent, RevealDirective, CheckedTagComponent],
  template: `
    <div class="hub">
      <vp-checked [files]="[summary(), parties()]" />
      <header class="hub-head">
        <h1 style="view-transition-name: vt-sec-parlamento">Parlamento</h1>
        <p class="lede">Quem lá está, como vota e o que propõe, lido dos ficheiros oficiais da Assembleia da República. Cada número mostra de onde veio.</p>
      </header>

      <ul class="hub-cards five" vpReveal>
        <!-- Partidos: the seats as one bar, in the official order of the groups -->
        <li><a class="hub-card" routerLink="/partidos">
          <span class="hub-k"><vp-icon name="partidos" />{{ screen('partidos').label }}</span>
          <p class="hub-n">@if (groups().length) { <b>{{ groups().length }}</b> grupos parlamentares }</p>
          <div class="hub-viz">
            <div class="mv-strip" role="img" [attr.aria-label]="seatsText()">
              @for (g of groups(); track g.code; let i = $index) { <i class="grow-x" [style.flex-grow]="g.seats" [style.background]="g.color" [style.--i]="i"></i> }
            </div>
            <span class="tags">
              @for (g of groups(); track g.code; let i = $index) { <span class="ptag fade" [style.--i]="i"><i [style.background]="g.color"></i>{{ g.code }} <small>{{ g.seats }}</small></span> }
            </span>
          </div>
        </a></li>

        <!-- Deputados: one dot per seat, coloured by group -->
        <li><a class="hub-card" routerLink="/deputados">
          <span class="hub-k"><vp-icon name="deputados" />{{ screen('deputados').label }}</span>
          <p class="hub-n">@if (seats(); as s) { <b>{{ nf(s) }}</b> lugares }</p>
          <div class="hub-viz">
            <div class="mv-dots" role="img" [attr.aria-label]="seatsText()">
              @for (d of dots(); track $index) { <i class="pop" [style.background]="d" [style.--i]="$index"></i> }
            </div>
          </div>
        </a></li>

        <!-- Votações: how many votes each committee had -->
        <li><a class="hub-card" routerLink="/votacoes">
          <span class="hub-k"><vp-icon name="votacoes" />{{ screen('votacoes').label }}</span>
          <p class="hub-n">@if (summary(); as s) { <b>{{ nf(s.numbers.votes.value) }}</b> votações na generalidade }</p>
          <div class="hub-viz">
            <div class="mv-cols" role="img" [attr.aria-label]="themesText()">
              @for (t of themes(); track t.key; let i = $index) { <i class="grow-y c" [style.--mv-c]="t.color" [style.height.%]="t.h" [style.--i]="i" [attr.title]="t.name + ': ' + t.n"></i> }
            </div>
            <div class="mv-axis"><span>Por comissão, agrupadas por tema</span>@if (themes().length) { <span>a maior: {{ topTheme() }}</span> }</div>
            <span class="mv-key" aria-hidden="true">@for (k of themesKey(); track k.label) { <span><i [style.background]="k.color"></i>{{ k.label }}</span> }</span>
          </div>
        </a></li>

        <!-- Iniciativas: the laws approved last -->
        <li><a class="hub-card" routerLink="/iniciativas" [queryParams]="{ resultado: 'final-aprovado' }">
          <span class="hub-k"><vp-icon name="iniciativas" />{{ screen('iniciativas').label }}</span>
          <p class="hub-n">@if (summary(); as s) { <b>{{ nf(s.numbers.approved.value) }}</b> leis aprovadas na votação final global }</p>
          <div class="hub-viz">
            <ol class="latest">
              @for (a of approved(); track a.iniId; let i = $index) {
                <li class="fade" [style.--i]="i"><span class="d">{{ date(a.finalDate.value) }}</span><span class="t">{{ a.title.value }}</span>
                  @if (a.theme; as th) { <vp-theme-chip [committee]="th.name" [link]="false" [showCommittee]="false" /> }
                </li>
              }
            </ol>
          </div>
        </a></li>

        <!-- Governo: the ministers heard last in a committee (governo.json) -->
        <li><a class="hub-card" routerLink="/governo">
          <span class="hub-k"><vp-icon name="governo" />{{ screen('governo').label }}</span>
          <p class="hub-n">@if (governo(); as g) { <b>{{ g.ministries.length }}</b> ministérios · {{ answeredPct() }} das perguntas respondidas }</p>
          <div class="hub-viz">
            <ol class="latest">
              @for (h of heard(); track h.id; let i = $index) {
                <li class="fade" [style.--i]="i"><span class="d">{{ date(h.date) }}</span><span class="t">{{ h.post }} {{ h.heard }} em comissão</span></li>
              }
            </ol>
          </div>
        </a></li>
      </ul>

      <p class="hub-also">
        <span>O Orçamento do Estado também se vota aqui.</span>
        <a routerLink="/orcamento" fragment="quem-aprovou">Quem aprovou o Orçamento ›</a>
        <a routerLink="/vota-tu">Vota tu: e tu, como votavas? ›</a>
      </p>
      <p class="note">{{ colorRule }}</p>
    </div>
  `,
  styles: `
    :host { display: block; }
    .tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 10px; }
    .tags small { font-weight: 400; color: var(--muted); }
    .latest { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
    .latest li { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 10px; align-items: baseline; font-size: 13.5px; line-height: 1.35; }
    .latest .d { font-size: 12px; color: var(--muted); }
    .latest .t { color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* Each law's theme (themes.ts themeChip), as on the Iniciativas list: the label in the third column. */
    .latest li:has(vp-theme-chip) { grid-template-columns: auto minmax(0, 1fr) auto; }
        .note { margin: 0; font-size: 12.5px; color: var(--muted); }
    /* Phones: compact cards. The seat bar without its legend of tags (Partidos below has them), the two newest laws
       in full instead of four cut mid-word. */
    @media (max-width: 560px) {
      .hub-head h1 { font-size: 28px; }
      .tags { display: none; }
      .latest li:nth-child(n + 3) { display: none; }
      .latest li, .latest li:has(vp-theme-chip) { grid-template-columns: minmax(0, 1fr); gap: 0; font-size: 14px; }
      .latest vp-theme-chip { justify-self: start; margin-top: 4px; }
      .latest .t { white-space: normal; }
      .note { font-size: 13px; }
    }
  `
})
export class ParliamentHubComponent {
  /** The section's colour for the symbols on its cards (sections.ts). */
  readonly tint = SECTIONS.parlamento.tint;
  private readonly title = pageTitle(
    () => 'Parlamento',
    () => 'Partidos, deputados, votações e iniciativas da Assembleia da República, lidos dos ficheiros oficiais, com a fonte de cada número.'
  );
  readonly summary = toSignal(inject(SummaryService).file$);
  readonly parties = toSignal(inject(PartiesService).file$);
  readonly nf = nf;
  readonly date = ptDate;
  readonly colorRule = PARTY_COLOR_RULE;

  screen(key: string) { return SECTIONS.parlamento.screens.find(s => s.key === key)!; }

  /** Groups with seats, in the official order of the file. */
  readonly groups = computed(() => (this.parties()?.parties ?? [])
    .filter(p => p.inParliament && p.seats.value > 0)
    .map(p => ({ code: p.code, seats: p.seats.value, color: partyColor(p.code) })));
  readonly seats = computed(() => this.groups().reduce((t, g) => t + g.seats, 0) || null);
  readonly dots = computed(() => this.groups().flatMap(g => Array<string>(g.seats).fill(g.color)));
  readonly seatsText = computed(() => this.groups().map(g => `${g.code} ${g.seats}`).join(', ') + ' lugares');

  readonly themes = computed(() => {
    const ts = (this.summary()?.themes ?? []).filter(t => t.count.value > 0);
    const max = Math.max(1, ...ts.map(t => t.count.value));
    // Each committee in its theme's colour (themes.ts), grouped by theme in the legend's order, biggest first; no theme last.
    const rank = (n: string | null) => { const t = committeeThemeByName(n); return t ? THEMES.indexOf(t) : THEMES.length; };
    return [...ts].sort((a, b) => rank(a.name) - rank(b.name) || b.count.value - a.count.value).map((t, i) => {
      const th = committeeThemeByName(t.name);
      return { key: t.id ?? 'none-' + i, name: (t.name ?? 'Sem comissão').trim(), n: t.count.value, h: 100 * t.count.value / max, theme: th, color: th?.color ?? THEME_GREY };
    });
  });
  readonly themesKey = computed(() => themeKey(this.themes().map(t => t.theme)));
  readonly topTheme = computed(() => { const t = [...this.themes()].sort((a, b) => b.n - a.n)[0]; return t ? nf(t.n) : ''; });
  readonly themesText = computed(() => 'Votações por comissão: ' + this.themes().map(t => `${t.name} ${t.n}`).join('; '));

  readonly approved = computed(() => (this.summary()?.recentlyApproved ?? []).slice(0, 4));

  readonly governo = toSignal(inject(GovernoService).optional$);
  /** The Government's answers to the deputies (ministries and Prime Minister), as on /governo. */
  readonly answeredPct = computed(() => {
    const g = this.governo();
    const all = [...(g?.ministries.map(m => m.answers) ?? []), g?.primeMinister.answers].filter(a => !!a);
    const due = all.reduce((n, a) => n + a!.due, 0), ok = all.reduce((n, a) => n + a!.answered, 0);
    return due ? Math.round(100 * ok / due) + '%' : '—';
  });
  /** The four newest committee hearings of a minister, newest first. */
  readonly heard = computed(() => (this.governo()?.ministries ?? [])
    .flatMap(m => m.hearings.last.map(h => ({ ...h, post: m.post, heard: /^Ministra/.test(m.post) ? 'ouvida' : 'ouvido' })))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4));
}
