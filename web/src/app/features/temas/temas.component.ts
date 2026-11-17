import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { BudgetService } from '../../core/data/budget.service';
import { InfluenceService } from '../../core/data/influence.service';
import { pageTitle } from '../../core/site/page-title';
import { THEMES } from '../../core/site/themes';
import { VotesService } from '../../core/data/votes.service';
import { RevealDirective } from '../../shared/reveal.directive';
import { eurS } from '../financas/fin-format';
import { nf, todayIso } from '../influencia/influencia.util';
import { MONTH_SHORT, themeSlice } from './tema-slice';

/**
 * Temas: the way into the six themes (docs/design.md §4.4, §6.1, §6.5). Not a fourth data section: it holds no data of its own, only
 * the other sections seen through one filter (§6.6). One card per theme, as the section landing pages (.hub-card): the theme's square
 * and name, one number (the laws approved and the votes of its committees), the year's budget for its areas as one bar in their shades
 * with the spent tick, and one line on what is open today. The whole card opens /tema/:key. Numbers from the files the theme pages read
 * (tema-slice.ts), never a file of their own.
 */
@Component({
  selector: 'vp-temas',
  standalone: true,
  imports: [RouterLink, RevealDirective],
  template: `
    <div class="hub">
      <header class="hub-head">
        <h1>Temas</h1>
        <p class="lede">Um assunto de cada vez: o que o Parlamento vota, quem é ouvido e quanto o Estado gasta, juntos. Cada tema é um filtro
          sobre as outras páginas.</p>
      </header>

      <ul class="hub-cards six" vpReveal>
        @for (c of cards(); track c.key) {
          <li><a class="hub-card" [routerLink]="['/tema', c.key]" [style.--th]="c.color">
            <span class="hub-k"><span class="nm"><i class="sq" aria-hidden="true"></i>{{ c.label }}</span></span>
            @if (c.loaded) {
              <p class="hub-n"><b [class.zero]="!c.laws">{{ nf(c.laws) }}</b> {{ c.laws === 1 ? 'lei aprovada' : 'leis aprovadas' }} · {{ nf(c.votes) }} votações</p>
            } @else { <p class="hub-n"><b class="zero">—</b></p> }
            <div class="hub-viz">
              @if (c.budget; as b) {
                <!-- The year's budget of the theme's areas as one bar, each area in its shade; the tick is what was spent so far. -->
                <div class="mv-rows" role="img" [attr.aria-label]="b.text">
                  <span class="mv-row"><span>Orçamento {{ b.year }}</span>
                    <span class="mv-track bt"><i class="grow-x st" [style.width.%]="b.pct">
                      @for (a of b.areas; track a.code) { <span [style.flex-grow]="a.share" [style.background]="a.color"></span> }
                    </i>@if (b.tick !== null) { <s class="tk" [style.left.%]="b.tick"></s> }</span>
                    <b>{{ b.total }}</b></span>
                </div>
                <span class="mv-key" aria-hidden="true">@for (a of b.areas; track a.code) { <span><i [style.background]="a.color"></i>{{ a.name }}</span> }<span><s class="tk-k"></s>gasto até {{ b.month }}</span></span>
              }
            </div>
            <p class="hub-about">@if (c.loaded) { @if (c.open) { <b>{{ nf(c.open) }}</b> em consulta pública agora } @else { Nenhuma consulta pública aberta hoje. } } @else { A carregar… }</p>
          </a></li>
        }
      </ul>

      <p class="hub-also"><span><b>Como se junta:</b> cada tema reúne comissões do Parlamento, as áreas do Orçamento que as cobrem (COFOG) e os
        ministérios dessas áreas. Saiba mais em <a routerLink="/sobre" fragment="metodo">Sobre › Método</a>.</span></p>
    </div>
  `,
  styles: `
    :host { display: block; }
    /* Each card is the theme's door: its title, hover and focus wear the theme's own colour, as a section's hub wears the section's. */
    .hub-card { --sec: var(--th); }
    .sq { display: inline-block; flex: none; width: 14px; height: 14px; border-radius: 3px; background: var(--th); }
    .nm { display: inline-flex; align-items: center; gap: 10px; min-width: 0; }
    .six { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .hub-n b.zero { color: var(--muted); }
    .hub-about b { color: var(--ink); font-weight: 600; }
    .mv-rows { grid-template-columns: auto minmax(48px, 1fr) auto; }
    /* The budget bar keeps its tick visible above and below it; its parts are the theme's areas. */
    .mv-track.bt { position: relative; overflow: visible; }
    .mv-track.bt > i { border-radius: 4px; overflow: hidden; }
    .tk { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--ink); }
    .tk-k { display: inline-block; width: 2px; height: 10px; background: var(--ink); }
    @media (max-width: 920px) { .six { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 560px) { .six { grid-template-columns: minmax(0, 1fr); } }
  `
})
export class TemasComponent {
  readonly nf = nf;
  private readonly votes = toSignal(inject(VotesService).file$);
  private readonly inf = toSignal(inject(InfluenceService).file$);
  private readonly budget = toSignal(inject(BudgetService).file$);
  private readonly today = todayIso();

  private readonly title = pageTitle(
    () => 'Temas',
    () => 'Seis temas da vida pública (Saúde e social, Educação e cultura, Economia e infraestruturas, Segurança e justiça, Ambiente, Estado e finanças): as votações, as leis, quem foi ouvido, o Orçamento e os contratos de cada um, com a fonte de cada número.'
  );

  /** One card per theme. The budget bars share one scale (the biggest theme's), so the six can be compared. */
  readonly cards = computed(() => {
    const files = { votes: this.votes(), inf: this.inf(), budget: this.budget() };
    const rows = THEMES.map(t => ({ t, s: themeSlice(files, { theme: t.key, sub: null }, this.today) }));
    const plan = (r: (typeof rows)[number]) => r.s.areas.reduce((a, b) => a + b.plan, 0);
    const top = Math.max(1, ...rows.map(plan));
    return rows.map(r => {
      const { t, s } = r, total = plan(r), spent = s.areas.reduce((a, b) => a + (b.spent ?? 0), 0), hasSpent = s.areas.some(a => a.spent !== null);
      const month = s.spentUntil ? MONTH_SHORT[s.spentUntil - 1] : '—';
      return {
        key: t.key, label: t.label, color: t.color, loaded: !!files.votes && !!files.inf,
        laws: s.counts.laws, votes: s.counts.votes, open: s.counts.open,
        budget: s.areas.length && total > 0 ? {
          year: s.budgetYear, total: eurS(total * 1e6), month, pct: 100 * total / top, tick: hasSpent ? 100 * spent / top : null,
          areas: s.areas.map(a => ({ code: a.code, name: a.name, color: a.color, share: a.plan / total })),
          text: `Orçamento ${s.budgetYear}: ${eurS(total * 1e6)} aprovados${hasSpent ? `, ${eurS(spent * 1e6)} gastos até ${month}` : ''}`
        } : null
      };
    });
  });
}
