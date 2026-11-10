import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { BudgetService } from '../../core/budget.service';
import { DerivedService } from '../../core/derived.service';
import { InfoComponent } from '../../core/info.component';
import { BudgetYear } from '../../core/models/budget.models';
import { pageTitle } from '../../core/page-title';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { areaColor, areaTheme } from '../../core/themes';
import { AREA_SHORT, eurS } from '../financas/fin-format';
import { NotFoundComponent } from '../not-found/not-found.component';
import { nf } from '../barometro/barometro.util';
import { MONTHS, areaMinistries, areaPace, areaParts, eurM, partsLine, pctOf, shareText } from './budget-area.util';

/** "SERVIÇOS GERAIS DAS ADMINISTRAÇÕES PÚBLICAS " → "Serviços gerais das administrações públicas". */
const sentence = (s: string): string => { const t = s.trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };
/** Bodies shown under each ministry. */
const BODIES = 5;

/**
 * /orcamento/area/:code?ano= (level 3 of an Orçamento area, docs/design.md §7.3): one area of the State Budget on its own page.
 * Its numbers for the chosen year → every budget year (approved, the spent tick) → month by month against the year before → every
 * part it includes (Eurostat), each opening in place to its years (?parte=) → the ministries that run it and their biggest bodies.
 * The row on /orcamento (level 1) and its opened part (level 2, ?area=) lead here. Arithmetic on budget.json and tutelas.json only.
 */
@Component({
  selector: 'vp-budget-area',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, InfoComponent, NotFoundComponent],
  template: `
    @if (a(); as a) {
      @let yr = y()!;
      <header class="head">
        <p class="kicker"><a routerLink="/orcamento" [queryParams]="{ ano: yr.year, area: a.code }">Orçamento do Estado</a> · área {{ a.code }}</p>
        <h1><i class="sq" aria-hidden="true" [style.background]="color(a.code)"></i>{{ a.short }}</h1>
        <!-- The official name only when the short one differs from it (Proteção social is both). -->
        @if (a.official !== a.short || a.code === '01') {
          <p class="official">@if (a.official !== a.short) { Nome oficial: {{ a.official }} }@if (a.official !== a.short && a.code === '01') { · }@if (a.code === '01') { inclui os juros da dívida pública }</p>
        }
        @if (partsLine(parts()); as w) { <p class="lead">{{ w }}</p> }
      </header>

      <section aria-labelledby="ar-y">
        <div class="section-head">
          <h2 id="ar-y">{{ yr.year }}</h2>
          <vp-src [items]="yearItems()" [title]="a.short + ' em ' + yr.year" />
        </div>
        <!-- Every budget year, its own line (five chips beside the heading pushed a phone's page wider than the screen). -->
        <nav class="years" aria-label="Ano">@for (o of years(); track o.year) { <a [routerLink]="[]" [queryParams]="{ ano: o.year }" queryParamsHandling="merge" [class.on]="o.year === yr.year" [attr.aria-current]="o.year === yr.year ? 'true' : null">{{ o.year }}</a> }</nav>
        <dl class="strip facts">
          @for (k of facts(); track k.label) { <div><dt class="strip-l">{{ k.label }}</dt><dd class="strip-n" [class.under]="k.under">{{ k.value }}</dd>@if (k.sub) { <dd class="strip-l">{{ k.sub }}</dd> }</div> }
        </dl>
      </section>

      <!-- Every budget year: the bar is what was approved (the area's theme colour), the ink tick what was spent. -->
      <section aria-labelledby="ar-years">
        <div class="section-head">
          <h2 id="ar-years">Ano a ano <small>aprovado e gasto, {{ years()[0].year }}–{{ years().at(-1)!.year }}</small></h2>
          <vp-info label="Sobre estes anos">Barra: o Orçamento aprovado para esta área nesse ano. Traço escuro: o gasto, na Conta Geral do Estado quando já existe, senão a execução até ao último mês publicado. Administração Central, contabilidade pública (Entidade Orçamental), sem a Segurança Social.</vp-info>
        </div>
        <ol class="yr">
          @for (r of yearRows(); track r.year) {
            <li [class.on]="r.year === yr.year">
              <span class="yr-y">{{ r.year }}</span>
              <span class="a-track"><i class="fill" [style.width.%]="r.bar" [style.--pc]="color(a.code)"></i>@if (r.tick !== null) { <i class="tick" [style.left]="'calc(' + r.tick + '% - 1.5px)'"></i> }</span>
              <span class="yr-n">{{ eur(r.plan) }}<small [class.under]="r.under">@if (r.pct !== null) { {{ r.pct }}% gasto{{ r.until ? ' até ' + r.until : '' }} } @else { sem gasto publicado }</small></span>
            </li>
          }
        </ol>
      </section>

      <!-- Month by month: this year's spent share (the bar) beside the same month of the year before (the tick), as .vs-bar. -->
      @if (monthRows(); as ms) { @if (ms.length) {
        <section aria-labelledby="ar-months">
          <div class="section-head">
            <h2 id="ar-months">Mês a mês <small>gasto acumulado em {{ yr.year }}, sobre o aprovado@if (prev()) { · traço: {{ prev()!.year }} }</small></h2>
            <vp-info label="Sobre os meses">Cada linha é o que esta área já tinha gasto do início do ano até ao fim desse mês, sobre o aprovado desse ano (Entidade Orçamental, execução orçamental). O traço escuro é o mesmo mês do ano anterior, sobre o aprovado desse ano. Um mês sem ficheiro publicado fica de fora.</vp-info>
          </div>
          <ol class="mo">
            @for (m of ms; track m.month) {
              <li>
                <span class="mo-m">{{ m.label }}</span>
                <span class="vs-bar"><i class="fill" [style.width.%]="m.pct"></i>@if (m.before !== null) { <i class="tick" [style.left]="'calc(' + m.before + '% - 1.5px)'"></i> }</span>
                <span class="mo-n">{{ m.pct }}%@if (m.before !== null) { <small>{{ prev()!.year }}: {{ m.before }}%</small> }</span>
              </li>
            }
          </ol>
        </section>
      } }

      <!-- Every part it includes: a row (level 1) opens in place (?parte=) to its euros year by year. -->
      <section aria-labelledby="ar-parts">
        <div class="section-head">
          <h2 id="ar-parts">O que inclui <small>{{ parts().length }} partes · peso em {{ gm().year }}</small></h2>
          <vp-info label="Sobre estas partes">As partes de cada área (grupos da classificação COFOG, nos nomes do regulamento europeu SEC 2010) e quanto custou cada uma nas contas nacionais da administração central (Eurostat). É outra contabilidade que a do Orçamento acima: serve para ver de que é feita a área e como cada parte mudou, não para somar euros. «n.e.» = não especificado noutro grupo; «sem valor» = o Eurostat não publica esse número.</vp-info>
          <vp-src [items]="partItems()" [title]="a.short + ': o que inclui'" />
        </div>
        <ol class="parts">
          @for (p of parts(); track p.i) {
            <li [class.open]="parte() === p.i">
              <button type="button" class="part" [attr.aria-expanded]="parte() === p.i" [attr.aria-controls]="'pt-' + p.i" (click)="togglePart(p.i)" [disabled]="!p.years.length">
                <span class="pt-name">{{ p.name }}</span>
                <span class="hbar-track"><i [style.width.%]="p.bar"></i></span>
                <span class="pt-n">@if (p.v !== null) { {{ shareText(p.share) }}<small>{{ eur(p.v) }}</small> } @else { <small>sem valor</small> }</span>
                <span class="caret lrow-chev" aria-hidden="true"></span>
              </button>
              @if (parte() === p.i) {
                <div class="od pt-open" [id]="'pt-' + p.i">
                  @if (trend(p); as t) { <p class="od-what">{{ t }}</p> }
                  <dl class="od-facts">
                    @for (x of p.years; track x.year) { <div><dt>{{ x.year }}</dt><dd>@if (x.v !== null) { {{ eur(x.v) }} } @else { <span class="none">sem valor</span> }</dd></div> }
                  </dl>
                </div>
              }
            </li>
          }
        </ol>
      </section>

      <!-- Who spends it: the ministries that run the area (themes.ts), each with its biggest bodies by contracts. -->
      @if (ministries().length) {
        <section aria-labelledby="ar-who">
          <div class="section-head">
            <h2 id="ar-who">Quem gasta <small>ministérios e os seus maiores organismos, contratos de {{ ministries()[0].year }}</small></h2>
            <vp-info label="Sobre estes ministérios">Os ministérios que gerem esta área e, de cada um, os organismos que mais contrataram (Portal BASE, organismos ligados ao ministério pelo SIOE). São contratos públicos, não toda a despesa: salários e pensões, por exemplo, não passam por contratos.</vp-info>
          </div>
          <div class="who">
            @for (m of ministries(); track m.name) {
              <div class="min">
                <a class="od-card" routerLink="/contratos" [queryParams]="{ abrir: m.name }" fragment="lista"><small>{{ nf(m.contracts) }} contratos · {{ eurE(m.euros) }}</small><b>{{ m.name }} ›</b></a>
                <ol class="bodies">
                  @for (b of m.bodies.slice(0, bodiesN); track b.nif) {
                    <li>@if (b.linked) { <a [routerLink]="['/entidade', b.nif]">{{ b.name }}</a> } @else { <span>{{ b.name }}</span> }<span class="b-n">{{ eurE(b.euros ?? 0) }}</span></li>
                  }
                </ol>
              </div>
            }
          </div>
        </section>
      }

      <p class="acts">
        <a class="lrow-go" routerLink="/orcamento" [queryParams]="{ ano: yr.year, area: a.code }">Todas as áreas ›</a>
        @if (theme(); as t) { <a class="od-btn" [routerLink]="['/tema', t.key]">Ver o tema {{ t.label }} ›</a> }
      </p>
    } @else if (file() === undefined) {
      <p class="hint" data-loading>A carregar…</p>
    } @else {
      <vp-not-found />
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; min-width: 0; }
    section { display: grid; gap: 12px; min-width: 0; }
    .head { display: grid; gap: 6px; padding-top: 8px; }
    .kicker { margin: 0; font-size: 14px; color: var(--muted); } .kicker a { font-weight: 600; }
    h1 { display: flex; align-items: baseline; gap: 10px; margin: 0; font-size: clamp(26px, 3.8vw, 38px); font-weight: 600; line-height: 1.15; letter-spacing: -.015em; }
    h1 .sq { flex: none; width: 14px; height: 14px; border-radius: 3px; transform: translateY(-2px); }
    .official { margin: 0; font-size: 14px; color: var(--muted); }
    .lead { margin: 4px 0 0; font-size: 17px; line-height: 1.45; max-width: 70ch; }
    .section-head h2 small { font-size: 13.5px; font-weight: 400; color: var(--muted); margin-left: 6px; }
    .years { display: flex; flex-wrap: wrap; gap: 6px; }
    .years a { padding: 4px 10px; border: 1px solid var(--line-strong); border-radius: 999px; font-size: 13px; font-weight: 600; text-decoration: none; color: var(--ink); }
    .years a:hover { border-color: var(--green); box-shadow: var(--hover-ring); }
    .years a.on { background: var(--green-soft); border-color: var(--green); color: var(--green); }
    .strip-n.under { color: var(--warn); }
    /* Ano a ano: the area row's own bar and tick (budget.component.css), one row per year on one scale. */
    .yr, .mo, .parts { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line); }
    .yr li { display: grid; grid-template-columns: 4em minmax(0, 1fr) 11em; gap: 14px; align-items: center; padding: 10px 4px; border-bottom: 1px solid var(--line); }
    .yr li.on { background: var(--green-soft); }
    .yr-y { font-weight: 600; }
    .a-track { position: relative; display: block; height: 12px; background: var(--band); border-radius: 2px; }
    .a-track .fill { position: absolute; inset: 0 auto 0 0; border-radius: 2px; background: var(--pc, var(--amount)); min-width: 2px; }
    .a-track .tick, .vs-bar .tick { position: absolute; top: -5px; width: 3px; height: 22px; background: var(--ink); border-radius: 1px; }
    .yr-n, .mo-n, .pt-n { display: grid; justify-items: end; text-align: right; font-weight: 600; white-space: nowrap; }
    :is(.yr-n, .mo-n, .pt-n) small { font-size: 12px; font-weight: 400; color: var(--muted); }
    .yr-n small.under { color: var(--warn); font-weight: 600; }
    .mo li { display: grid; grid-template-columns: 6em minmax(0, 1fr) 8em; gap: 14px; align-items: center; padding: 8px 4px; border-bottom: 1px solid var(--line); }
    .mo-m { font-size: 14px; }
    /* O que inclui: each part a row that opens in place (the chevron in the last column). */
    .parts > li { border-bottom: 1px solid var(--line); }
    .part { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(60px, 1fr) 7em 36px; gap: 14px; align-items: center; width: 100%; padding: 8px 4px;
      border: 0; background: none; font: inherit; font-size: 14.5px; text-align: left; color: var(--ink); cursor: pointer; }
    .part:hover:not(:disabled), .parts > li.open > .part { background: var(--green-soft); }
    .part:disabled { cursor: default; } .part:disabled .lrow-chev { visibility: hidden; }
    .part .lrow-chev { pointer-events: none; }
    .part[aria-expanded="true"] .lrow-chev::after { transform: translateY(1px) rotate(-135deg); }
    .part .hbar-track { display: block; height: 8px; border-radius: 3px; background: var(--band); overflow: hidden; }
    .part .hbar-track i { display: block; height: 100%; min-width: 2px; background: var(--amount); }
    .pt-open { padding: 12px 16px 16px; background: var(--band); box-shadow: inset 0 1px 0 var(--line); }
    .pt-open .none { font-size: 13px; font-weight: 400; color: var(--muted); }
    /* Quem gasta: each ministry a card, its biggest bodies under it. */
    .who { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; }
    .min { display: grid; gap: 6px; align-content: start; }
    .bodies { list-style: none; margin: 0; padding: 0; }
    .bodies li { display: flex; justify-content: space-between; gap: 12px; padding: 6px 2px; border-bottom: 1px solid var(--line); font-size: 13.5px; }
    .bodies a { font-weight: 600; } .b-n { white-space: nowrap; color: var(--muted); }
    .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin: 0; }
    @media (max-width: 560px) {
      .yr li { grid-template-columns: 3.4em minmax(0, 1fr); } .yr-n { grid-column: 1 / -1; justify-items: start; text-align: left; }
      .mo li { grid-template-columns: 4.6em minmax(0, 1fr) auto; gap: 10px; }
      .part { grid-template-columns: minmax(0, 1fr) auto 44px; } .part .hbar-track { grid-column: 1 / 3; grid-row: 2; }
      .part .lrow-chev { grid-row: 1 / 3; grid-column: 3; width: 44px; height: 44px; }
      .acts .lrow-go { flex: 1 1 100%; justify-content: center; }
    }
  `
})
export class BudgetAreaComponent {
  private readonly router = inject(Router);
  /** :code, ?ano= and ?parte= (withComponentInputBinding). */
  readonly code = input<string>();
  readonly ano = input<string>();
  readonly parteQ = input<string | undefined>(undefined, { alias: 'parte' });

  readonly file = toSignal(inject(BudgetService).file$);
  private readonly tutelas = toSignal(inject(DerivedService).tutelas$);

  readonly years = computed(() => this.file()?.years ?? []);
  readonly y = computed((): BudgetYear | null => { const ys = this.years(); return ys.find(x => String(x.year) === this.ano()) ?? ys.at(-1) ?? null; });
  readonly prev = computed(() => { const y = this.y(); return y ? this.years().find(x => x.year === y.year - 1) ?? null : null; });
  readonly gm = computed(() => this.file()!.groupMoney);

  /** The area, or null for a code budget.json does not have (the not-found page). */
  readonly a = computed(() => {
    const f = this.file(), c = this.code() ?? '', x = f?.areas.find(z => z.code === c);
    return x && this.y() ? { code: x.code, short: AREA_SHORT[x.code] ?? sentence(x.name.value), official: sentence(x.name.value), includes: x.includes.value, nameSrc: x.name.src } : null;
  });
  readonly parts = computed(() => { const f = this.file(), a = this.a(); return f && a ? areaParts(f, a.code, a.includes) : []; });
  readonly ministries = computed(() => { const a = this.a(); return a ? areaMinistries(this.tutelas(), a.code) : []; });
  readonly theme = computed(() => { const a = this.a(); return a ? areaTheme(a.code) : null; });

  /** The chosen year's key numbers: approved, spent so far (against the months gone by), its share of the Budget, against the year before. */
  readonly facts = computed(() => {
    const a = this.a(), y = this.y(), p = this.prev();
    if (!a || !y) return [];
    const plan = y.plan.byArea[a.code] ?? 0, out: { label: string; value: string; sub?: string; under?: boolean }[] = [];
    out.push({ label: `Aprovado para ${y.year}`, value: eurM(plan) });
    // A year still running (its spent is the latest month): the pace against the months gone by; a closed year: its account.
    const last = y.months?.length ? Math.max(...y.months.map(m => m.month)) : null;
    const ap = y.spent?.untilMonth ? areaPace(y, p, last, a.code) : null;
    if (ap) {
      out.push({ label: `Gasto até ${ap.month}`, value: `${ap.pct}%`, sub: ap.even !== null ? `ao ritmo do ano: ${ap.even}%` : eurM(ap.spent), under: ap.under });
    } else if (y.spent) {
      const s = y.spent.byArea[a.code] ?? 0;
      out.push({ label: y.spent.untilMonth ? `Gasto até ${MONTHS[y.spent.untilMonth - 1]}` : 'Gasto (Conta Geral)', value: `${pctOf(s, plan)}%`, sub: eurM(s) });
    }
    out.push({ label: 'Peso no Orçamento', value: `${pctOf(plan, y.plan.total)}%`, sub: `de ${eurM(y.plan.total)}` });
    if (p) {
      const before = p.plan.byArea[a.code] ?? 0, d = plan - before;
      out.push({ label: `Face a ${p.year}`, value: (d >= 0 ? '+' : '−') + eurM(Math.abs(d)), sub: before > 0 ? `${d >= 0 ? '+' : '−'}${Math.abs(pctOf(d, before))}%` : undefined });
    }
    return out;
  });

  /** Every budget year on one scale: approved (bar) and spent (tick), the spent from the year's account or its latest month. */
  readonly yearRows = computed(() => {
    const a = this.a();
    if (!a) return [];
    const rows = this.years().map(y => {
      const plan = y.plan.byArea[a.code] ?? 0, s = y.spent ? y.spent.byArea[a.code] ?? null : null;
      const until = y.spent?.untilMonth ? MONTHS[y.spent.untilMonth - 1] : null, pct = s === null || !(plan > 0) ? null : pctOf(s, plan);
      const pace = y.spent?.untilMonth ? y.spent.untilMonth / 12 : 1;
      return { year: y.year, plan, spent: s, pct, until, under: pct !== null && pct < 100 * pace - 10 };
    });
    const max = Math.max(1, ...rows.map(r => Math.max(r.plan, r.until ? 0 : r.spent ?? 0)));
    return rows.map(r => ({ ...r, bar: 100 * r.plan / max, tick: r.spent === null ? null : Math.min(100, 100 * r.spent / max) }));
  });

  /** The chosen year's months: spent so far over the approved, beside the same month of the year before. */
  readonly monthRows = computed(() => {
    const a = this.a(), y = this.y(), p = this.prev();
    if (!a || !y?.months?.length) return [];
    const plan = y.plan.byArea[a.code] ?? 0, pPlan = p?.plan.byArea[a.code] ?? 0;
    return [...y.months].sort((m1, m2) => m1.month - m2.month).map(m => {
      const b = p?.months?.find(x => x.month === m.month);
      return { month: m.month, label: MONTHS[m.month - 1], pct: Math.min(100, pctOf(m.byArea[a.code] ?? 0, plan)), before: b && pPlan > 0 ? Math.min(100, pctOf(b.byArea[a.code] ?? 0, pPlan)) : null };
    });
  });

  /** A part's years in one line: from the first year with a value to the last, in euros and per cent. */
  trend(p: { years: { year: number; v: number | null }[] }): string {
    const ks = p.years.filter(x => x.v !== null);
    if (ks.length < 2) return ks.length ? `Só ${ks[0].year} tem valor publicado.` : 'O Eurostat não publica valores desta parte.';
    const f = ks[0], l = ks.at(-1)!, d = l.v! - f.v!;
    const pc = f.v! > 0 ? ` (${d >= 0 ? '+' : '−'}${Math.abs(Math.round(100 * d / f.v!))}%)` : '';
    return `De ${f.year} a ${l.year}: ${d >= 0 ? '+' : '−'}${eurM(Math.abs(d))}${pc}.`;
  }
  readonly parte = computed(() => { const v = this.parteQ(); return v != null && v !== '' && /^\d+$/.test(v) ? Number(v) : null; });
  togglePart(i: number): void {
    void this.router.navigate([], { queryParams: { parte: this.parte() === i ? null : i }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /* ---------- receipts */
  readonly yearItems = computed((): ReceiptItem[] => {
    const a = this.a(), y = this.y();
    if (!a || !y) return [];
    const items: ReceiptItem[] = [{ label: `${a.short}: aprovado para ${y.year}`, value: eurM(y.plan.byArea[a.code] ?? 0), src: y.plan.src }];
    if (y.spent) items.push({ label: `${a.short}: gasto em ${y.year}${y.spent.untilMonth ? ' até ao fim de ' + MONTHS[y.spent.untilMonth - 1] : ' (Conta Geral do Estado)'}`, value: eurM(y.spent.byArea[a.code] ?? 0), src: y.spent.src });
    for (const m of y.months ?? []) items.push({ label: `${a.short}: gasto até ao fim de ${MONTHS[m.month - 1]} de ${y.year}`, value: eurM(m.byArea[a.code] ?? 0), src: m.src });
    return items;
  });
  readonly partItems = computed((): ReceiptItem[] => {
    const gm = this.file()?.groupMoney, a = this.a();
    if (!gm || !a) return [];
    return [{ label: `${a.short}: quanto custou cada parte, ${(gm.years ?? [gm.year]).join(', ')} (Eurostat)`,
      value: this.parts().map(p => `${p.name}: ${p.years.length ? p.years.map(x => `${x.year} ${x.v === null ? 'sem valor' : eurM(x.v)}`).join(', ') : p.v === null ? 'sem valor' : eurM(p.v)}`).join('; '),
      src: gm.historySrc ?? gm.src }];
  });

  readonly eur = eurM;
  readonly eurE = eurS;
  readonly color = areaColor;
  readonly partsLine = partsLine;
  readonly shareText = shareText;
  readonly bodiesN = BODIES;
  readonly nf = nf;

  private readonly title = pageTitle(
    () => { const a = this.a(), y = this.y(); return a && y ? `${a.short} no Orçamento de ${y.year}` : 'Orçamento do Estado'; },
    () => { const a = this.a(), y = this.y(); return a && y ? `${eurM(y.plan.byArea[a.code] ?? 0)} aprovados para ${a.short} em ${y.year}. ${partsLine(this.parts())}`.trim() : ''; }
  );
}
