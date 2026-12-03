import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Params, RouterLink } from '@angular/router';
import { BudgetService } from '../../core/data/budget.service';
import { DerivedService } from '../../core/data/derived.service';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { IconComponent } from '../../core/ui/icon.component';
import { InfluenceService } from '../../core/data/influence.service';
import { pageTitle } from '../../core/site/page-title';
import { partyColor } from '../../core/site/party-colors';
import { SECTIONS, SectionKey } from '../../core/site/sections';
import { THEMES, ThemeFilter, readThemeFilter, subColor, subIcon, subsOf, themeOf } from '../../core/site/themes';
import { VotesService } from '../../core/data/votes.service';
import { MiniViz, MiniVizComponent } from '../../shared/mini-viz.component';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { L3Fact, L3FactsComponent } from '../../shared/l3/l3-facts.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { eurS, shortName as firmName } from '../financas/fin-format';
import { nf, shortName, todayIso } from '../influencia/influencia.util';
import { MONTH_SHORT, ThemeSlice, dmy, monthLabel, themeSlice } from './tema-slice';

/** A card's small chart: the shared mini chart, a few titles, a split bar of stages, or the budget's areas with the spent tick. */
type CardViz =
  | { kind: 'mini'; viz: MiniViz; label: string }
  | { kind: 'list'; items: string[]; empty?: string }
  | { kind: 'strip'; parts: { label: string; n: number; color: string }[] }
  | { kind: 'budget'; rows: { label: string; color: string; pct: number; tick: number | null }[] }
  | { kind: 'none' };

interface Card {
  /** The screen's key (core/site/sections.ts, core/ui/icon.component.ts) and its name on this page. */
  key: string; label: string;
  link: string[]; query: Params | null;
  n: string; small: string; zero: boolean;
  viz: CardViz; about: string;
}

/** Who spoke, by GROUP_RULE (influencia.json `g`), in a few words. */
const GROUP: Record<string, string> = { governo: 'Governo', peticao: 'Petições', outros: 'Organizações e pessoas', externo: 'Estrangeiros' };
/** The stages of an initiative on its way, in the split bar: the site's greens, then neutral greys (never a theme, never a party). */
const STAGE_TONES = ['var(--green)', 'var(--green-2)', 'var(--kind-1)', 'var(--pos-a)'];
/** "Aprovada na generalidade" → "Generalidade", "Em especialidade" → "Especialidade": a stage in a chart's key. */
const stageShort = (l: string): string => { const s = l.replace(/^Aprovada na /, '').replace(/^Em /, ''); return s.charAt(0).toUpperCase() + s.slice(1); };

/**
 * A theme page (/tema/:key, docs/design.md §6.5 "A theme page", §6.6; approved mock docs/design-tema-subtemas-page.html, option A):
 * a landing page, cards only. The theme strip on top (the six themes, in the shell: SectionNavComponent), the identity (theme square, name, Seguir), the sub-theme tabs (?sub=), the "Agora" band
 * (at most three rows by a fixed rule: open consultations by end date, then laws approved in the final vote, then what is in
 * committee detail), then three groups of three cards, one per section: Parlamento · Influência · Finanças. Each card opens its
 * screen with the theme fixed (/tema/:key/<screen>?sub=), except Quem propõe, whose screen cannot be filtered yet (Partidos).
 * Every number is counted here from the files those screens load (tema-slice.ts); nothing comes from a file of its own.
 */
@Component({
  selector: 'vp-tema',
  standalone: true,
  imports: [RouterLink, IconComponent, MiniVizComponent, RevealDirective, L3HeadComponent, L3FactsComponent, L3PageComponent, L3RelatedComponent],
  template: `
    @let t = theme();
    <vp-l3-page [style.--th]="t.color">
      <ng-container top>
        <vp-l3-head [trail]="{ label: 'Temas', link: '/temas' }" [kind]="t.label" [meta]="[sub()?.label]" [title]="t.label" [path]="path()">
          <i mark class="sq mk" aria-hidden="true"></i>
          <ng-container chips>
            <p class="lede">@if (sub(); as s) { {{ committeesOf(s.key) }} } @else { O que se decide, quem é ouvido e quanto se gasta, assunto a assunto. }</p>
            <!-- The sub-themes as tabs, each with its shade; the choice is in the address (?sub=) and travels to every card. -->
            @if (subs().length > 1) {
              <nav class="view-tabs subtabs" aria-label="Subtemas">
                <a [routerLink]="[]" [queryParams]="{ sub: null }" queryParamsHandling="merge" [class.on]="!sub()" [attr.aria-current]="!sub() ? 'page' : null">Tudo</a>
                @for (s of subs(); track s.key) {
                  <a [routerLink]="[]" [queryParams]="{ sub: s.key }" queryParamsHandling="merge" [class.on]="sub()?.key === s.key" [attr.aria-current]="sub()?.key === s.key ? 'page' : null">
                    <i class="sq ic" [style.background]="s.color" aria-hidden="true"><vp-icon [name]="s.icon" /></i>{{ s.label }}</a>
                }
              </nav>
            }
          </ng-container>
        </vp-l3-head>
        <vp-l3-facts [facts]="facts()" />
      </ng-container>

      @if (now().length) {
        <section class="now" aria-labelledby="agora">
          <div class="section-head"><h2 id="agora">Agora</h2></div>
          <p class="section-note">Até três linhas: consultas abertas, leis aprovadas e o que está em especialidade neste assunto.</p>
          <ul class="go-rows">
            @for (r of now(); track $index) {
              <li><a class="go-row" [routerLink]="r.link" [attr.title]="r.hint"><span class="go-t">@if (r.hint) { <span class="lr-sp" aria-label="Em palavras simples">✦</span> }{{ r.title }}<span class="go" aria-hidden="true">›</span></span><small>{{ r.why }}</small></a></li>
            }
          </ul>
        </section>
      }

      @for (g of groups(); track g.key) {
        <section class="group" [attr.aria-labelledby]="'g-' + g.key">
          <div class="section-head"><h2 id="g-{{ g.key }}" class="glabel"><vp-icon [name]="g.key" [style.color]="g.tint" />{{ g.label }}</h2></div>
          <p class="section-note">{{ g.note }}</p>
          <ul class="hub-cards tg" vpReveal>
            @for (c of g.cards; track c.key) {
              <li><a class="hub-card" [routerLink]="c.link" [queryParams]="c.query" [title]="'Abrir ' + c.label + (c.link[0] === '/tema' ? ', só ' + filterLabel() : '')">
                <span class="hub-k"><vp-icon [name]="c.key" [style.color]="g.tint" />{{ c.label }}</span>
                <p class="hub-n"><b [class.zero]="c.zero">{{ c.n }}</b> {{ c.small }}</p>
                <div class="hub-viz">
                  @switch (c.viz.kind) {
                    @case ('mini') { @if (c.viz.kind === 'mini') { <vp-mini-viz [viz]="c.viz.viz" [label]="c.viz.label" /> } }
                    @case ('list') { @if (c.viz.kind === 'list') {
                      @if (c.viz.items.length) { <ul class="tl">@for (x of c.viz.items; track $index) { <li class="fade" [style.--i]="$index">{{ x }}</li> }</ul> }
                      @else if (c.viz.empty) { <p class="tl-none">{{ c.viz.empty }}</p> }
                    } }
                    @case ('strip') { @if (c.viz.kind === 'strip') {
                      <div class="mv-strip" role="img" [attr.aria-label]="stripText(c.viz.parts)">
                        @for (p of c.viz.parts; track p.label; let i = $index) { <i class="grow-x" [style.flex-grow]="p.n" [style.background]="p.color" [style.--i]="i"></i> }
                      </div>
                      <span class="mv-key" aria-hidden="true">@for (p of c.viz.parts; track p.label) { <span><i [style.background]="p.color"></i>{{ p.label }} {{ p.n }}</span> }</span>
                    } }
                    @case ('budget') { @if (c.viz.kind === 'budget') {
                      <!-- Each area of the theme: the approved budget as the bar, what was spent so far as the dark tick (docs/design.md §8, value vs reference). -->
                      <div class="mv-rows" role="img" [attr.aria-label]="budgetText()">
                        @for (r of c.viz.rows; track r.label; let i = $index) {
                          <span class="mv-row"><span>{{ r.label }}</span>
                            <span class="mv-track bt"><i class="grow-x c" [style.--mv-c]="r.color" [style.width.%]="r.pct" [style.--i]="i"></i>
                              @if (r.tick !== null) { <s class="tk" [style.left.%]="r.tick"></s> }</span><b></b></span>
                        }
                      </div>
                      <span class="mv-key" aria-hidden="true"><span><i class="ap"></i>Aprovado</span><span><s class="tk-k"></s>Gasto até {{ spentMonth() }}</span></span>
                    } }
                  }
                </div>
                <p class="hub-about">{{ c.about }}</p>
              </a></li>
            }
          </ul>
        </section>
      }

      <vp-l3-related [links]="related()" />

      <p class="hub-also foot"><span><b>Como se junta:</b> cada subtema é uma comissão do Parlamento, ligada à área do Orçamento que a cobre (COFOG) e aos
        ministérios dessa área (SIOE). Deputados, Registo UE, Lei do lobby e Concorrência não dizem o assunto nos ficheiros oficiais, por isso
        não entram; Partidos entra mais tarde.</span></p>
    </vp-l3-page>
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; }
    .sq { display: inline-block; flex: none; width: 10px; height: 10px; border-radius: 2px; }
    /* The theme's colour square before its name in the h1 (the head's [mark] slot). */
    .sq.mk { width: .55em; height: .55em; margin-right: .3em; border-radius: 4px; background: var(--th); vertical-align: .05em; }
    .lede { flex: 1 1 100%; margin: 0; max-width: 62ch; font-size: 15px; line-height: 1.5; color: var(--muted); }
    /* The sub-theme tabs: .view-tabs, each with its shade square. */
    .subtabs { flex: 1 1 100%; min-width: 0; margin: 0; }
    .subtabs > a { gap: 7px; font-size: 15px; }

    /* A section: heading, one line, then its content (the go-rows or the cards). */
    .now, .group { display: grid; gap: 12px; min-width: 0; align-content: start; }
    .now .go-rows { border-top: 0; }

    /* A group's symbol sits in the section's tint (navigation only). */
    .glabel { display: flex; align-items: center; gap: 8px; }
    .glabel vp-icon { font-size: 22px; }

    /* Three cards in a row; two under 920px, the third the full width (never two and one alone, docs/design.md §6.5). */
    .tg { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
    .tg .hub-card { padding: 14px 16px 12px; gap: 8px; }
    .tg .hub-k { font-size: 18px; }
    .tg .hub-k vp-icon { font-size: 21px; }
    .tg .hub-n b { font-size: 30px; }
    .tg .hub-n b.zero { color: var(--muted); }
    .tg .hub-about { font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .tg ::ng-deep .mv-cols { height: 52px; }
    .tg ::ng-deep .mv-rows { grid-template-columns: minmax(0, 1.6fr) minmax(40px, 1fr) auto; }
    .tg ::ng-deep .mv-row > span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* A few titles (laws, open consultations): one line each. */
    .tl { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: 12.5px; line-height: 1.3; }
    .tl li { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tl li::before { content: ''; display: inline-block; width: 6px; height: 6px; margin-right: 7px; border-radius: 1px; background: var(--green-2); vertical-align: 1px; }
    .tl-none { margin: 0; font-size: 12.5px; color: var(--muted); }
    /* The budget bar keeps its tick visible above and below it. */
    .mv-track.bt { position: relative; overflow: visible; }
    .mv-track.bt > i { border-radius: 4px; }
    .tk { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: var(--ink); }
    .mv-key .ap { background: var(--muted); }
    .tk-k { display: inline-block; width: 2px; height: 10px; background: var(--ink); }
    .foot { font-size: 13.5px; }
    .foot b { color: var(--ink); }

    /* The page's own width decides (the index takes 200px of it): two cards a row, the third the full width (never two and one alone, docs/design.md §6.5). */
    @container (max-width: 980px) {
      .tg { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .tg > li:nth-child(3):last-child { grid-column: 1 / -1; }
    }
    /* Phone (docs/design.md §10): pills that slide, the band edge to edge, cards two to a row and smaller. */
    @media (max-width: 560px) {
      .subtabs { flex-wrap: nowrap; overflow-x: auto; gap: 6px; margin: 0; padding: 0 0 2px; border: 0; scrollbar-width: none; }
      .subtabs::-webkit-scrollbar { display: none; }
      .subtabs > a { flex: none; min-height: 38px; margin: 0; padding: 6px 12px; border: 1px solid var(--line-strong); border-radius: 999px; background: var(--surface); font-size: 14px; }
      .subtabs > a.on { border-color: var(--green); background: var(--green-soft); }
    }
    @container (max-width: 600px) {
      .tg { gap: 8px; }
      .tg .hub-card { padding: 12px 12px 10px; gap: 6px; }
      .tg .hub-k { font-size: 14.5px; gap: 6px; }
      .tg .hub-k::after { font-size: 18px; }
      .tg .hub-k vp-icon { font-size: 18px; }
      .tg .hub-n { font-size: 12px; }
      .tg .hub-n b { font-size: 22px; flex-basis: 100%; }
      .tg .hub-about { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-size: 11.5px; }
      .tg ::ng-deep .mv-cols { height: 36px; }
      .tg ::ng-deep .mv-rows { grid-template-columns: minmax(0, 1.4fr) minmax(24px, 1fr) auto; gap: 4px 6px; }
      .tg ::ng-deep .mv-row { gap: 6px; font-size: 11.5px; }
      .tg ::ng-deep .mv-row > span:first-child { display: block; white-space: nowrap; }
      .tl { font-size: 11.5px; }
    }
  `
})
export class TemaComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly today = todayIso();

  private readonly params = toSignal(this.route.paramMap, { initialValue: this.route.snapshot.paramMap });
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  /** The theme and sub-theme of the address; the route only opens with a known theme (app.routes.ts). */
  readonly filter = computed((): ThemeFilter => {
    const f = readThemeFilter(this.params().get('key'), this.query().get('sub'));
    return f.theme ? f : { theme: THEMES[0].key, sub: null };
  });
  readonly theme = computed(() => themeOf(this.filter().theme!));
  readonly subs = computed(() => subsOf(this.theme().key).map(s => ({ ...s, color: subColor(s), icon: subIcon(s)! })));
  readonly sub = computed(() => this.subs().find(s => s.key === this.filter().sub) ?? null);
  /** The page's own path for «Copiar ligação»: the theme and, when chosen, the sub-theme. */
  readonly path = computed(() => `/tema/${this.theme().key}${this.sub() ? `?sub=${this.sub()!.key}` : ''}`);
  readonly filterLabel = computed(() => this.sub()?.label ?? this.theme().label);

  private readonly votes = toSignal(inject(VotesService).file$);
  private readonly inf = toSignal(inject(InfluenceService).file$);
  private readonly budget = toSignal(inject(BudgetService).file$);
  private readonly tutelas = toSignal(inject(DerivedService).tutelas$);
  private readonly committeeNames = computed(() => this.inf()?.committees ?? {});
  /** Simple titles of the laws with an explanation package (ia/titulos.json, the list rows' file); {} keeps the official titles. */
  private readonly simpleTitles = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  private titleOf(iniId: string | number | null | undefined, official: string): string {
    return (iniId != null ? this.simpleTitles()[String(iniId)] : undefined) ?? official;
  }

  readonly slice = computed((): ThemeSlice => themeSlice({ votes: this.votes(), inf: this.inf(), budget: this.budget(), tutelas: this.tutelas() }, this.filter(), this.today));

  private readonly title = pageTitle(
    () => this.sub() ? `${this.sub()!.label} · ${this.theme().label}` : this.theme().label,
    () => `${this.filterLabel()}: as votações, as leis, quem foi ouvido, o Orçamento e os contratos públicos deste assunto, juntos numa página, com a fonte de cada número.`
  );

  /** A sub-theme's committees, by their official names (the lede under the name). */
  committeesOf(key: string): string {
    const s = this.subs().find(x => x.key === key), names = this.committeeNames();
    return s ? s.committees.map(c => names[c] ?? c).join(' · ') : '';
  }

  /** "Agora": open consultations by end date, then laws approved in the final vote, then the newest in committee detail; three at most. */
  readonly now = computed(() => {
    const s = this.slice();
    const detail = s.moving.filter(x => /especialidade/i.test(x.stage!.label));
    const row = (why: string, id: string, official: string) => {
      const simple = this.simpleTitles()[String(id)];
      return { why, title: simple ?? official, hint: simple ? 'Título oficial: ' + official : null, link: ['/iniciativa', id] };
    };
    return [
      ...s.open.map(c => row(`Consulta até ${dmy(c.to)}`, c.ini, c.title)),
      ...s.laws.slice(0, 2).map(x => row('Lei aprovada', x.iniId, x.title.value.trim())),
      ...detail.slice(0, 1).map(x => row('Na especialidade', x.iniId, x.title.value.trim()))
    ].slice(0, 3);
  });

  readonly spentMonth = computed(() => { const m = this.slice().spentUntil; return m ? MONTH_SHORT[m - 1] : '—'; });
  readonly budgetText = computed(() => this.slice().areas.map(a => `${a.name}: ${eurS(a.plan * 1e6)} aprovados${a.spent !== null ? `, ${eurS(a.spent * 1e6)} gastos` : ''}`).join('; '));
  stripText(parts: { label: string; n: number }[]): string { return parts.map(p => `${p.label}: ${p.n}`).join('; '); }

  /** The theme's headline numbers, from the slice: what a card below also shows, said once at the top. */
  readonly facts = computed((): L3Fact[] => {
    const s = this.slice(), out: L3Fact[] = [];
    if (this.votes()) {
      out.push({ label: 'Leis aprovadas', value: nf(s.counts.laws), sub: 'na votação final global' });
      out.push({ label: 'Votações', value: nf(s.counts.votes), sub: `${nf(s.counts.approved)} aprovadas na generalidade` });
    }
    const plan = s.areas.reduce((a, b) => a + b.plan, 0);
    if (this.budget() && s.areas.length && plan > 0) out.push({ label: 'Orçamento', value: eurS(plan * 1e6), sub: `aprovados para ${s.budgetYear}` });
    if (this.inf()) out.push({ label: 'Consultas abertas', value: nf(s.counts.open), sub: `${nf(s.counts.consultations)} consultas · ${nf(s.counts.opinions)} pareceres` });
    return out;
  });

  /** «Ligado a»: the theme's own screens, each with the theme fixed and the sub-theme kept. */
  readonly related = computed((): L3Link[] => {
    const key = this.theme().key, sub = this.sub()?.key, query = sub ? { sub } : undefined, name = this.filterLabel();
    const to = (kicker: string, screen: string, title: string, sub2: string, extra: Record<string, string> = {}): L3Link =>
      ({ kicker, title, sub: sub2, link: ['/tema', key, screen], query: { ...query, ...extra } });
    return [
      to('Parlamento', 'votacoes', 'Votações', `Só ${name}`),
      to('Parlamento', 'iniciativas', 'Iniciativas', 'O que está a andar'),
      to('Influência', 'leis', 'Leis publicadas', 'E quem foi ouvido'),
      to('Influência', 'em-discussao', 'Em discussão', 'Consultas e pareceres'),
      to('Influência', 'audicoes', 'Audições', 'Quem foi ouvido'),
      to('Finanças', 'orcamento', 'Orçamento', 'Aprovado e gasto'),
      to('Finanças', 'contratos', 'Contratos', 'Dos ministérios desta área', { lista: 'ministerios' }),
      to('Finanças', 'entidades', 'Quem recebe', 'Os maiores fornecedores'),
      { kicker: 'Temas', title: 'Todos os temas', sub: 'Os outros assuntos', link: '/temas' }
    ];
  });

  /** The nine cards, in three groups (one per section), each opening its screen with the theme fixed and the sub-theme kept. */
  readonly groups = computed(() => {
    const s = this.slice(), key = this.theme().key, sub = this.sub()?.key ?? null;
    const to = (screen: string, extra: Params = {}) => ({ link: ['/tema', key, screen], query: { sub, ...extra } });
    const loaded = { votes: !!this.votes(), inf: !!this.inf(), budget: !!this.budget(), tutelas: this.tutelas() !== undefined };
    const wait = (on: boolean, c: Card): Card => on ? c : { ...c, n: '—', small: '', zero: true, viz: { kind: 'none' }, about: 'A carregar…' };
    const money = (e: number) => eurS(e);
    const max = (xs: number[]) => Math.max(1, ...xs);

    // Parlamento
    const mMax = max(s.months.map(m => m.a + m.r));
    const votacoes: Card = { key: 'votacoes', label: 'Votações', ...to('votacoes'), n: nf(s.counts.votes), small: s.counts.votes === 1 ? 'votação' : 'votações', zero: !s.counts.votes,
      about: `${nf(s.counts.approved)} aprovadas na generalidade`,
      viz: s.months.length ? { kind: 'mini', label: 'Votações por mês, aprovadas e rejeitadas', viz: { kind: 'cols',
        cols: s.months.map((m, i) => ({ h: 100 * (m.a + m.r) / mMax, tone: i === s.months.length - 1 ? 'hi' : undefined, title: `${monthLabel(m.m)}: ${m.a} aprovadas, ${m.r} rejeitadas`,
          segs: [{ share: m.a / Math.max(1, m.a + m.r), color: 'var(--pos-f)' }, { share: m.r / Math.max(1, m.a + m.r), color: 'var(--pos-c)' }] })),
        axis: [monthLabel(s.months[0].m), monthLabel(s.months.at(-1)!.m)],
        key: [{ label: 'Aprovadas', color: 'var(--pos-f)' }, { label: 'Rejeitadas', color: 'var(--pos-c)' }] } } : { kind: 'none' } };
    const iniciativas: Card = { key: 'iniciativas', label: 'Iniciativas', ...to('iniciativas'), n: nf(s.counts.moving), small: 'a andar', zero: !s.counts.moving,
      about: s.moving[0] ? this.titleOf(s.moving[0].iniId, s.moving[0].title.value.trim()) : 'Nenhuma a andar.',
      viz: s.stages.length ? { kind: 'strip', parts: s.stages.slice(0, 4).map(([l, n], i) => ({ label: stageShort(l), n, color: STAGE_TONES[i] })) } : { kind: 'none' } };
    const top = s.authors[0], aMax = max(s.authors.slice(0, 3).map(a => a.n));
    const partidos: Card = { key: 'partidos', label: 'Quem propõe', link: ['/partidos'], query: null,
      n: top ? top.party : '—', small: top ? `propôs mais (${nf(top.n)})` : 'sem propostas', zero: !top,
      about: 'Cores dos partidos indicativas. Abre Partidos, sem tema.',
      viz: top ? { kind: 'mini', label: 'Os grupos que mais propuseram neste assunto', viz: { kind: 'rows',
        rows: s.authors.slice(0, 3).map(a => ({ label: a.party, pct: 100 * a.n / aMax, text: nf(a.n), color: partyColor(a.party) })) } } : { kind: 'none' } };

    // Influência
    const leis: Card = { key: 'leis', label: 'Leis publicadas', ...to('leis'), n: nf(s.counts.laws), small: s.counts.laws === 1 ? 'aprovada' : 'aprovadas', zero: !s.counts.laws,
      about: s.laws[0] ? `Última a ${dmy(s.laws[0].dates.finalGlobal)}` : 'Nenhuma ainda nesta legislatura.',
      viz: { kind: 'list', items: s.laws.slice(0, 2).map(x => this.titleOf(x.iniId, x.title.value.trim())) } };
    const discussao: Card = { key: 'em-discussao', label: 'Em discussão', ...to('em-discussao'), n: nf(s.counts.open), small: s.counts.open === 1 ? 'consulta aberta' : 'consultas abertas', zero: !s.counts.open,
      about: `${nf(s.counts.opinions)} pareceres pedidos · ${nf(s.counts.consultations)} consultas`,
      viz: { kind: 'list', items: s.open.slice(0, 2).map(c => `até ${dmy(c.to).slice(0, 5)} · ${this.titleOf(c.ini, c.title)}`), empty: 'Nenhuma aberta hoje.' } };
    const groupRows = Object.entries(s.groups).sort((a, b) => b[1]! - a[1]!).slice(0, 3), gMax = max(groupRows.map(g => g[1]!));
    const last = [...s.hearings].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0];
    const audicoes: Card = { key: 'audicoes', label: 'Audições', ...to('audicoes'), n: nf(s.counts.hearings), small: 'audições e audiências', zero: !s.counts.hearings,
      about: last ? `Última: ${last.who.map(shortName).join(', ')}` : 'Nenhuma ainda.',
      viz: groupRows.length ? { kind: 'mini', label: 'Quem foi ouvido, por grupo', viz: { kind: 'rows',
        rows: groupRows.map(([g, n]) => ({ label: GROUP[g] ?? g, pct: 100 * n! / gMax, text: nf(n!) })) } } : { kind: 'none' } };

    // Finanças
    const plan = s.areas.reduce((a, b) => a + b.plan, 0), spent = s.areas.reduce((a, b) => a + (b.spent ?? 0), 0), pMax = max(s.areas.map(a => a.plan));
    const orcamento: Card = s.areas.length
      ? { key: 'orcamento', label: 'Orçamento', ...to('orcamento'), n: money(plan * 1e6), small: `aprovados para ${s.budgetYear}`, zero: !plan,
        about: s.spentUntil ? `Gasto até ${this.spentMonth()}: ${money(spent * 1e6)}` : 'Ainda sem gasto publicado.',
        viz: { kind: 'budget', rows: s.areas.map(a => ({ label: a.name, color: a.color, pct: 100 * a.plan / pMax, tick: a.spent !== null ? 100 * a.spent / pMax : null })) } }
      : { key: 'orcamento', label: 'Orçamento', ...to('orcamento'), n: '—', small: 'sem área própria', zero: true, about: 'O Orçamento não separa este assunto.', viz: { kind: 'none' } };
    const euros = s.ministries.reduce((a, b) => a + b.euros, 0), mxMax = max(s.ministries.map(m => m.euros));
    const contratos: Card = s.ministries.length
      ? { key: 'contratos', label: 'Contratos', ...to('contratos', { lista: 'ministerios' }), n: money(euros), small: `dos ministérios em ${s.contractsYear}`, zero: !euros,
        about: s.divisions[0] ? `Mais em: ${s.divisions[0].name}` : '',
        viz: { kind: 'mini', label: 'Os ministérios deste assunto e o que gastaram em contratos', viz: { kind: 'rows',
          rows: s.ministries.map(m => ({ label: m.name.replace(/^Ministério d[aeo]s? /, ''), pct: 100 * m.euros / mxMax, text: money(m.euros), color: m.color })) } } }
      : { key: 'contratos', label: 'Contratos', ...to('contratos', { lista: 'ministerios' }), n: '—', small: 'sem ministério ligado', zero: true, about: 'O Orçamento não separa este assunto.', viz: { kind: 'none' } };
    const sMax = max(s.suppliers.map(x => x.euros));
    const entidades: Card = s.suppliers.length
      ? { key: 'entidades', label: 'Quem recebe', ...to('entidades'), n: money(s.suppliers[0].euros), small: 'o maior fornecedor', zero: false,
        about: s.bodies[0] ? `Quem mais compra: ${firmName(s.bodies[0].name)}` : '',
        viz: { kind: 'mini', label: 'Os fornecedores que mais receberam destes ministérios', viz: { kind: 'rows',
          rows: s.suppliers.map(x => ({ label: firmName(x.name), pct: 100 * x.euros / sMax, text: money(x.euros) })) } } }
      : { key: 'entidades', label: 'Quem recebe', ...to('entidades'), n: '—', small: 'sem contratos ligados', zero: true, about: 'O Orçamento não separa este assunto.', viz: { kind: 'none' } };

    const group = (k: SectionKey, note: string, cards: Card[]) => ({ key: k, label: SECTIONS[k].label, tint: SECTIONS[k].tint, hub: SECTIONS[k].hub, note, cards });
    return [
      group('parlamento', 'O que se vota neste assunto, o que está a andar e quem propõe.', [wait(loaded.votes, votacoes), wait(loaded.votes, iniciativas), wait(loaded.votes, partidos)]),
      group('influencia', 'As leis aprovadas, as consultas abertas e quem foi ouvido.', [wait(loaded.votes, leis), wait(loaded.inf, discussao), wait(loaded.inf, audicoes)]),
      group('financas', 'O Orçamento das áreas deste assunto e o que os ministérios gastam em contratos.', [wait(loaded.budget, orcamento), wait(loaded.tutelas, contratos), wait(loaded.tutelas, entidades)])
    ];
  });
}
