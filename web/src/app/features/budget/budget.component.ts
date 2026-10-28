import { Component, computed, effect, inject, input } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BudgetService } from '../../core/budget.service';
import { AmendmentsService } from '../../core/amendments.service';
import { DerivedService } from '../../core/derived.service';
import { BudgetYear } from '../../core/models/budget.models';
import { PartiesService } from '../../core/parties.service';
import { InfoComponent } from '../../core/info.component';
import { pageTitle } from '../../core/page-title';
import { PARTY_COLOR_RULE, partyColor } from '../../core/party-colors';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { FinHeadComponent } from '../financas/fin-head.component';
import { FinNextComponent } from '../financas/fin-next.component';
import { FinCount, FinCountsComponent } from '../financas/fin-counts.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { POSITION_LABEL, ptDate } from '../votes/vote-receipts';
import { RevealDirective } from '../../shared/reveal.directive';
import { BudgetAmendmentsComponent } from './budget-amendments.component';
import { FlowComponent, FlowLink, FlowNode, FlowPick } from '../../shared/viz/flow.component';
import { MonthItem, MonthStackComponent } from '../../shared/viz/month-stack.component';
import { MiniViz, MiniVizComponent } from '../../shared/mini-viz.component';
import { AREA_SHORT } from '../financas/fin-format';

type Pos = 'F' | 'A' | 'C' | 'M' | null;

/**
 * Which ministry of the Government runs each area (COFOG division), so an area leads to that ministry's contracts on Contratos.
 * A fixed rule, by the ministries' remits; an area with no single ministry (06, housing and collective infrastructure) has none,
 * and a name is only linked when tutelas.json has that ministry.
 */
const AREA_MINISTRIES: Record<string, string[]> = {
  '01': ['Ministério das Finanças'], '02': ['Ministério da Defesa Nacional'], '03': ['Ministério da Administração Interna', 'Ministério da Justiça'],
  '04': ['Ministério da Economia e da Coesão Territorial'], '05': ['Ministério do Ambiente e Energia'], '07': ['Ministério da Saúde'],
  '08': ['Ministério da Cultura, Juventude e Desporto'], '09': ['Ministério da Educação, Ciência e Inovação'], '10': ['Ministério do Trabalho, Solidariedade e Segurança Social']
};

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "26665.3" (millions) → "26,7 mil M€"; under a thousand millions → "874 M€". */
export const eur = (m: number): string => Math.abs(m) >= 1000
  ? `${(m / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil M€`
  : `${Math.round(m).toLocaleString('pt-PT')} M€`;

/** "SERVIÇOS GERAIS DAS ADMINISTRAÇÕES PÚBLICAS " → "Serviços gerais das administrações públicas" (the file writes them in capitals). */
const sentence = (s: string): string => { const t = s.trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };

/**
 * Orçamento do Estado (Finanças): each year's money by area (approved and spent) first, then how each group voted that budget,
 * and the amendments folded under it. The public contracts are their own screen (Contratos), not repeated here.
 */
@Component({
  selector: 'vp-budget',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, FinHeadComponent, FinNextComponent, FinCountsComponent, InfoComponent, BudgetAmendmentsComponent, RevealDirective, FlowComponent, MonthStackComponent, MiniVizComponent],
  templateUrl: './budget.component.html',
  styleUrl: './budget.component.css'
})
export class BudgetComponent {
  /** ?ano=2025, bound by withComponentInputBinding: the chosen year can be shared. */
  readonly ano = input<string>();

  private readonly router = inject(Router);
  readonly file = toSignal(inject(BudgetService).file$);
  private readonly partiesFile = toSignal(inject(PartiesService).file$);
  readonly checkedFiles = computed(() => [this.file()]);

  private readonly title = pageTitle(
    () => 'Orçamento do Estado',
    () => 'Para onde vai o dinheiro do Orçamento do Estado, área a área, e como cada partido votou cada Orçamento, com a fonte de cada número.'
  );

  /** Only the last two budgets: last year and this year. */
  readonly years = computed(() => (this.file()?.years ?? []).slice(-2));
  /** The chosen year: ?ano= if it exists, otherwise the newest budget. */
  readonly y = computed((): BudgetYear | null => {
    const ys = this.years();
    return ys.find(x => String(x.year) === this.ano()) ?? ys.at(-1) ?? null;
  });
  readonly prev = computed(() => { const ys = this.file()?.years ?? [], y = this.y(); return y ? ys.find(x => x.year === y.year - 1) ?? null : null; });
  setYear(year: number | string): void { this.go({ ano: String(year) }); }

  /** #quem-aprovou and #contratos (linked from the landing pages): the router does not scroll there by itself, so once the page is drawn, go. */
  private readonly doc = inject(DOCUMENT);
  private readonly fragment = toSignal(inject(ActivatedRoute).fragment);
  private readonly jump = effect(() => {
    const f = this.fragment(), y = this.y();
    if (f && y) setTimeout(() => this.doc.getElementById(f)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  });
  private go(q: Record<string, string | null>): void {
    this.router.navigate([], { queryParams: q, queryParamsHandling: 'merge', replaceUrl: true, preserveFragment: true });
  }

  /* ---------- votes */
  pos(y: BudgetYear, party: string): Pos { return y.vote?.positions[party] ?? null; }
  posLabel(p: Pos): string { return p ? POSITION_LABEL[p] : 'Fora da votação'; }
  /** Groups by column of the official line, in the order of the party list. */
  columnsOf(y: BudgetYear | null) {
    const parties = this.file()?.parties ?? [];
    if (!y?.vote) return [];
    const of = (k: Pos) => parties.filter(p => this.pos(y, p) === k);
    return [
      { key: 'F', label: 'A favor', parties: of('F') },
      { key: 'A', label: 'Abstenção', parties: of('A') },
      { key: 'C', label: 'Contra', parties: of('C') },
      { key: 'M', label: 'Em mais de uma coluna', parties: of('M') },
      { key: 'X', label: 'Fora da votação', parties: parties.filter(p => !this.pos(y, p)) }
    ].filter(c => c.parties.length);
  }
  /**
   * The chosen year's vote: the deputies as one bar (for · abstaining · against), the count of each column, and the
   * parties only where they made it pass (for and abstaining); the group whose vote decided the result is outlined.
   */
  readonly voteCard = computed(() => {
    const x = this.y();
    if (!x?.vote) return null;
    const v = x.vote, d = this.decided(x);
    const cols = this.columnsOf(x).filter(c => c.key !== 'X').map(c => ({
      key: c.key, label: c.label,
      n: c.parties.reduce((t, p) => t + (v.seats?.value[p] ?? 0), 0),
      parties: c.parties.map(p => ({ code: p, slug: this.slugOf(p), seats: v.seats?.value[p] ?? null, decided: d.includes(p) }))
    }));
    return { v, cols, against: cols.find(c => c.key === 'C')?.parties.map(p => p.code) ?? [], verdict: this.verdict(x) };
  });
  /** Groups whose vote decided the result: one group with a majority of its own, or the abstention that let it pass. */
  decided(y: BudgetYear): string[] {
    const t = y.vote?.tally;
    if (!t) return [];
    if (t.majorityAlone) { const f = this.columnsOf(y).find(c => c.key === 'F')?.parties ?? []; return f.length === 1 ? f : []; }
    return t.decisive;
  }
  /* ---------- money */
  /** The spending the areas are read against: the month picked in «Mês a mês» (?mes=), else the latest published (or the year's account). */
  private readonly spentAt = computed(() => {
    const y = this.y(), mes = this.mes(), m = mes ? y?.months?.find(x => String(x.month) === mes) : null;
    return m ? { byArea: m.byArea, total: m.total, untilMonth: m.month } : y?.spent ?? null;
  });
  readonly until = computed(() => { const m = this.spentAt()?.untilMonth; return m ? MONTHS[m - 1] : null; });
  readonly spentPct = computed(() => { const y = this.y(), s = this.spentAt(); return y && s ? Math.round(100 * s.total / y.plan.total) : null; });

  /** The ten areas of the chosen year, largest approved first; bar = approved, tick = spent, on one scale. */
  readonly rows = computed(() => {
    const f = this.file(), y = this.y(), prev = this.prev();
    if (!f || !y) return [];
    const at = this.spentAt();
    const max = Math.max(...f.areas.map(a => Math.max(y.plan.byArea[a.code], at && !at.untilMonth ? at.byArea[a.code] : 0)));
    return f.areas.map(a => {
      const plan = y.plan.byArea[a.code], spent = at ? at.byArea[a.code] ?? null : null;
      const pct = spent === null ? null : Math.round(100 * spent / plan);
      // Below 90% or above 110% of the approved money; for the current year, well behind the months gone by.
      const pace = at?.untilMonth ? at.untilMonth / 12 : 1;
      const flag = pct === null ? null : pct < 100 * pace - 10 ? 'under' : !at?.untilMonth && pct > 110 ? 'over' : null;
      return {
        code: a.code, name: sentence(a.name.value), includes: a.includes, plan, spent, pct, flag,
        change: prev ? plan - prev.plan.byArea[a.code] : null,
        bar: 100 * plan / max, tick: spent === null ? null : Math.min(100, 100 * spent / max)
      };
    }).sort((a, b) => b.plan - a.plan);
  });

  /** The chosen year as one flow: the total at the left, one ribbon per area (all ten), as wide as the approved money. */
  readonly flow = computed(() => {
    const f = this.file(), y = this.y();
    if (!f || !y || !(y.plan.total > 0)) return null;
    const areas = f.areas.map(a => ({ code: a.code, name: AREA_SHORT[a.code] ?? sentence(a.name.value), v: y.plan.byArea[a.code] ?? 0 })).filter(a => a.v > 0).sort((a, b) => b.v - a.v);
    const right: FlowNode[] = areas.map(a => ({ key: a.code, label: a.name, value: a.v, text: eur(a.v) }));
    const total = areas.reduce((t, a) => t + a.v, 0);
    return {
      left: [{ key: 'total', label: `Orçamento ${y.year}`, value: total, text: eur(y.plan.total) }] as FlowNode[], right,
      links: areas.map((a): FlowLink => ({ l: 'total', r: a.code, value: a.v, title: `${a.name}: ${eur(a.v)}` })),
      height: Math.max(360, 44 * areas.length)
    };
  });
  /* ---------- month by month (D6) */
  /** ?mes=5, bound like ?ano=: the month compared with the same month of the year before. */
  readonly mes = input<string>();
  /** The chosen year's columns: January to its last month published (all twelve once the year is over); a month without a file stays empty. */
  readonly pace = computed(() => {
    const y = this.y(), ms = y?.months ?? [];
    if (!y || ms.length < 2) return null;
    const last = Math.max(...ms.map(m => m.month));
    const months: MonthItem[] = Array.from({ length: last }, (_, i) => {
      const m = ms.find(x => x.month === i + 1);
      return { key: String(i + 1), label: MONTHS[i].slice(0, 3), values: [m?.total ?? 0], text: m ? `${this.pctOf(m.total, y.plan.total)}%` : 'sem dados' };
    });
    const sel = ms.find(m => String(m.month) === this.mes()) ?? ms.at(-1)!;
    const before = this.prev()?.months?.find(m => m.month === sel.month);
    const name = MONTHS[sel.month - 1];
    const sentence = `Até ao fim de ${name}: ${this.pctOf(sel.total, y.plan.total)}% do aprovado (${eur(sel.total)}).`
      + (before && this.prev() ? ` Em ${this.prev()!.year}, no fim de ${name}: ${this.pctOf(before.total, this.prev()!.plan.total)}%.` : '');
    return { months, sel: { key: String(sel.month), month: sel.month }, sentence };
  });
  /** A month picked redraws «Para onde vai o dinheiro» as spent by the end of it, and goes there; the second click lets it go. */
  setMonth(key: string): void {
    const on = this.mes() !== key;
    // The section is already on the page: start moving at the click, not after the navigation (that read as a pause, then a jump).
    if (on) this.doc.getElementById('para-onde')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    this.go({ mes: on ? key : null });
  }
  /** An opened area's months, as the landing cards' small columns: accumulated spending over the area's approved money; the chosen month stands out. */
  areaPace(code: string, plan: number): MiniViz | null {
    const p = this.pace(), ms = this.y()?.months ?? [];
    if (!p || !(plan > 0)) return null;
    return {
      kind: 'cols', axis: [p.months[0].label, p.months.at(-1)!.label],
      cols: p.months.map(c => {
        const m = ms.find(x => String(x.month) === c.key), v = m ? m.byArea[code] ?? 0 : null;
        return v === null ? { h: 0, tone: 'dim' as const, title: `${c.label}: sem dados` }
          : { h: Math.min(100, 100 * v / plan), tone: c.key === p.sel.key ? 'hi' as const : undefined, title: `${c.label}: ${this.pctOf(v, plan)}% (${eur(v)})` };
      })
    };
  }
  monthItems(y: BudgetYear): ReceiptItem[] {
    return (y.months ?? []).map(m => ({ label: `Gasto em ${y.year} até ao fim de ${MONTHS[m.month - 1]}`, value: `${eur(m.total)} · ${this.pctOf(m.total, y.plan.total)}% do aprovado`, src: m.src }));
  }

  /** An area of the flow opens its row in the list below. */
  openFlow(p: FlowPick): void { if (p.key !== 'total') this.go({ area: p.key }); this.scrollTo('para-onde'); }
  private scrollTo(id: string): void { setTimeout(() => this.doc.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }

  /** The year's key numbers, as Deputados has them: approved, spent so far, against the year before. */
  readonly findings = computed((): FinCount[] => {
    const y = this.y(), p = this.prev(), spent = this.spentPct();
    if (!y) return [];
    const out: FinCount[] = [{ n: eur(y.plan.total), label: `Aprovados para ${y.year}`, info: 'O Orçamento do Estado aprovado pela Assembleia da República, sem a Segurança Social (que tem orçamento próprio).' }];
    if (spent !== null) out.push({ n: spent + '%', label: this.until() ? `Gasto até ${this.until()}` : 'Gasto', info: 'Quanto do dinheiro aprovado já foi gasto (Entidade Orçamental). Cada área abaixo mostra o seu.' });
    if (p) { const d = y.plan.total - p.plan.total; out.push({ n: (d >= 0 ? '+' : '−') + eur(Math.abs(d)), label: `Face a ${p.year}` }); }
    return out;
  });

  /** The budget years that have the amendments by party (the fold is shown only for those). */
  private readonly amendments = toSignal(inject(AmendmentsService).file$);
  readonly amendmentYears = computed(() => (this.amendments()?.budgets ?? []).map(b => b.year));

  /** The area opened under its row (?area=01): what it includes. */
  readonly area = input<string>();
  readonly open = computed(() => this.area() ?? null);
  toggle(code: string): void { this.go({ area: this.open() === code ? null : code }); }
  /** The share of the area's known cost that one group is. */
  share(code: string, v: number | null): number | null {
    const vals = this.file()?.groupMoney.byArea[code] ?? [], total = vals.reduce((t: number, x) => t + (x ?? 0), 0);
    return v === null || total <= 0 ? null : Math.round(100 * v / total);
  }
  private readonly tutelas = toSignal(inject(DerivedService).tutelas$);
  /** The ministries that run an area, as they are named on Contratos (only those it has). */
  ministries(code: string): { name: string; short: string }[] {
    const known = new Set((this.tutelas()?.ministries ?? []).map(m => m.name));
    return (AREA_MINISTRIES[code] ?? []).filter(n => known.has(n)).map(name => ({ name, short: name.replace(/^Ministério d[aeo]s? /, '') }));
  }
  /** The area's groups with what each cost (Eurostat), most money first; groups without a value last. */
  groups(code: string, includes: string[]) {
    const gm = this.file()?.groupMoney, vals = gm?.byArea[code] ?? [];
    const total = vals.reduce((t: number, v) => t + (v ?? 0), 0);
    return includes.map((name, i) => ({ name, v: vals[i] ?? null, bar: total > 0 ? 100 * (vals[i] ?? 0) / total : 0 }))
      .sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
  }
  groupItems(code: string, name: string, includes: string[]): ReceiptItem[] {
    const gm = this.file()?.groupMoney;
    if (!gm) return [];
    return [{ label: `${name}: quanto custou cada grupo em ${gm.year} (Eurostat)`, value: this.groups(code, includes).map(g => `${g.name}: ${g.v === null ? 'sem valor' : eur(g.v)}`).join('; '), src: gm.src }];
  }

  /* ---------- receipts */
  moneyItems(y: BudgetYear): ReceiptItem[] {
    const items: ReceiptItem[] = [{ label: `Orçamento aprovado de ${y.year}`, value: eur(y.plan.total), src: y.plan.src }];
    if (y.spent) items.push({ label: y.spent.untilMonth ? `Gasto em ${y.year} até ao fim de ${MONTHS[y.spent.untilMonth - 1]}` : `Gasto em ${y.year} (Conta Geral do Estado)`, value: eur(y.spent.total), src: y.spent.src });
    return items;
  }
  /**
   * Who decided the result, from the seats: one group with a majority of its own, or the group whose abstention
   * let it pass (voting against, it would have sunk it). Only arithmetic on the official counts.
   */
  verdict(y: BudgetYear): string {
    const v = y.vote;
    if (!v?.tally) return '';
    const t = v.tally, d = this.decided(y);
    if (t.majorityAlone) return d.length
      ? `${d[0]} tinha maioria absoluta (${t.for} de ${t.total}) e aprovou sozinho.`
      : `Aprovado com maioria absoluta (${t.for} de ${t.total}).`;
    if (d.length) {
      const p = this.list2(d), n = d.reduce((s, c) => s + (v.seats.value[c] ?? 0), 0), many = d.length > 1;
      return `Passou porque ${p} se ${many ? 'abstiveram' : 'absteve'}. Se ${many ? 'votassem' : 'votasse'} contra, chumbava: ${t.for} a favor, ${t.against + n} contra.`;
    }
    return t.for > t.against ? `Aprovado: ${t.for} a favor, ${t.against} contra.` : `Chumbado: ${t.for} a favor, ${t.against} contra.`;
  }
  private list2(xs: string[]): string { return xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`; }

  voteItems(y: BudgetYear): ReceiptItem[] {
    const v = y.vote;
    if (!v) return [];
    return [
      { label: 'Lei do Orçamento', value: v.law.value, src: v.law.src, verifyUrl: v.url },
      { label: 'Votação final global', value: `${ptDate(v.date.value)} · ${v.result.value}`, src: v.date.src, verifyUrl: v.url },
      { label: 'Linha de votação oficial', value: v.line.value, src: v.line.src, verifyUrl: v.url },
      ...(v.seats ? [{ label: `Deputados de cada partido a ${ptDate(v.date.value)}`, value: Object.entries(v.seats.value).map(([p, n]) => `${p} ${n}`).join(', '), src: v.seats.src },
        { label: 'Quem decidiu', value: this.verdict(y), src: v.seats.src }] : [])
    ];
  }

  readonly eur = eur;
  pctOf(a: number, b: number): number { return b > 0 ? Math.round(100 * a / b) : 0; }
  readonly date = ptDate;
  readonly color = partyColor;
  readonly colorRule = PARTY_COLOR_RULE;
  slugOf(code: string): string | null { return this.partiesFile()?.parties.find(p => p.code === code)?.slug ?? null; }
  sign(n: number): string { return n > 0 ? '+' : n < 0 ? '−' : ''; }
  abs = Math.abs;
  /** "2022, 2023 e 2024". */
  list(ys: number[]): string { return ys.length < 2 ? (ys.length ? String(ys[0]) : '—') : `${ys.slice(0, -1).join(', ')} e ${ys.at(-1)}`; }
  /** What the tick on each bar is, for the note above the areas. */
  readonly tickNote = computed(() => this.until() ? `gasto até ao fim de ${this.until()}` : 'gasto de facto (Conta Geral do Estado)');
}
