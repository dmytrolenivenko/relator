import { Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { Router, RouterLink } from '@angular/router';
import { BudgetService } from '../../core/budget.service';
import { ContractsService } from '../../core/contracts.service';
import { ContractsYear } from '../../core/models/contracts.models';
import { BudgetYear } from '../../core/models/budget.models';
import { PartiesService } from '../../core/parties.service';
import { InfoComponent } from '../../core/info.component';
import { PickComponent, PickOption } from '../../shared/pick.component';
import { pageTitle } from '../../core/page-title';
import { PARTY_COLOR_RULE, partyColor } from '../../core/party-colors';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { CheckedTagComponent } from '../../core/provenance/checked-tag.component';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { POSITION_LABEL, ptDate } from '../votes/vote-receipts';

type Pos = 'F' | 'A' | 'C' | 'M' | null;
type ContractTab = 'bodies' | 'what' | 'places' | 'suppliers' | 'noTenderBodies' | 'singleBidderBodies' | 'smeSuppliers' | 'biggest';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "26665.3" (millions) → "26,7 mil M€"; under a thousand millions → "874 M€". */
export const eur = (m: number): string => Math.abs(m) >= 1000
  ? `${(m / 1000).toLocaleString('pt-PT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil M€`
  : `${Math.round(m).toLocaleString('pt-PT')} M€`;

/** "SERVIÇOS GERAIS DAS ADMINISTRAÇÕES PÚBLICAS " → "Serviços gerais das administrações públicas" (the file writes them in capitals). */
const sentence = (s: string): string => { const t = s.trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); };

/**
 * Orçamento do Estado: each year's money by area (approved and spent), and how each group voted that budget.
 * Same building blocks as the party page: key numbers, ranked bars that open in place, party tags in their colours.
 */
@Component({
  selector: 'vp-budget',
  standalone: true,
  imports: [RouterLink, DatePipe, SourceChipComponent, CheckedTagComponent, PickComponent, InfoComponent],
  templateUrl: './budget.component.html',
  styleUrl: './budget.component.css'
})
export class BudgetComponent {
  /** ?ano=2025, bound by withComponentInputBinding: the chosen year can be shared. */
  readonly ano = input<string>();

  private readonly router = inject(Router);
  readonly file = toSignal(inject(BudgetService).file$);
  private readonly partiesFile = toSignal(inject(PartiesService).file$);
  // The contracts too: the page's date is the oldest check of what it shows, and they refresh only monthly.
  readonly checkedFiles = computed(() => [this.file(), this.contracts()]);

  private readonly title = pageTitle(
    () => 'Orçamento do Estado',
    () => 'Para onde vai o dinheiro do Orçamento do Estado, área a área, e como cada partido votou cada Orçamento, com a fonte de cada número.'
  );

  /** Only the last two budgets: last year and this year (the same two years as the contracts). */
  readonly years = computed(() => (this.file()?.years ?? []).slice(-2));
  /** The chosen year: ?ano= if it exists, otherwise the newest budget. */
  readonly y = computed((): BudgetYear | null => {
    const ys = this.years();
    return ys.find(x => String(x.year) === this.ano()) ?? ys.at(-1) ?? null;
  });
  readonly prev = computed(() => { const ys = this.file()?.years ?? [], y = this.y(); return y ? ys.find(x => x.year === y.year - 1) ?? null : null; });
  setYear(year: number | string): void { this.go({ ano: String(year) }); }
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
  readonly until = computed(() => { const m = this.y()?.spent?.untilMonth; return m ? MONTHS[m - 1] : null; });
  readonly spentPct = computed(() => { const y = this.y(); return y?.spent ? Math.round(100 * y.spent.total / y.plan.total) : null; });

  /** The ten areas of the chosen year, largest approved first; bar = approved, tick = spent, on one scale. */
  readonly rows = computed(() => {
    const f = this.file(), y = this.y(), prev = this.prev();
    if (!f || !y) return [];
    const max = Math.max(...f.areas.map(a => Math.max(y.plan.byArea[a.code], y.spent && !y.spent.untilMonth ? y.spent.byArea[a.code] : 0)));
    return f.areas.map(a => {
      const plan = y.plan.byArea[a.code], spent = y.spent?.byArea[a.code] ?? null;
      const pct = spent === null ? null : Math.round(100 * spent / plan);
      // Below 90% or above 110% of the approved money; for the current year, well behind the months gone by.
      const pace = y.spent?.untilMonth ? y.spent.untilMonth / 12 : 1;
      const flag = pct === null ? null : pct < 100 * pace - 10 ? 'under' : !y.spent?.untilMonth && pct > 110 ? 'over' : null;
      return {
        code: a.code, name: sentence(a.name.value), includes: a.includes, plan, spent, pct, flag,
        change: prev ? plan - prev.plan.byArea[a.code] : null,
        bar: 100 * plan / max, tick: spent === null ? null : Math.min(100, 100 * spent / max)
      };
    }).sort((a, b) => b.plan - a.plan);
  });

  /** The area opened under its row (?area=01): what it includes. */
  readonly area = input<string>();
  readonly open = computed(() => this.area() ?? null);
  toggle(code: string): void { this.go({ area: this.open() === code ? null : code }); }
  /** The area's groups with what each cost (Eurostat), most money first; groups without a value last. */
  groups(code: string, includes: string[]) {
    const gm = this.file()?.groupMoney, vals = gm?.byArea[code] ?? [];
    const max = Math.max(1, ...vals.map(v => v ?? 0));
    return includes.map((name, i) => ({ name, v: vals[i] ?? null, bar: 100 * (vals[i] ?? 0) / max }))
      .sort((a, b) => (b.v ?? -1) - (a.v ?? -1));
  }
  groupItems(code: string, name: string, includes: string[]): ReceiptItem[] {
    const gm = this.file()?.groupMoney;
    if (!gm) return [];
    return [{ label: `${name}: quanto custou cada grupo em ${gm.year} (Eurostat)`, value: this.groups(code, includes).map(g => `${g.name}: ${g.v === null ? 'sem valor' : eur(g.v)}`).join('; '), src: gm.src }];
  }

  /* ---------- public contracts (Portal BASE) of the chosen year */
  private readonly contractsSvc = inject(ContractsService);
  readonly contracts = toSignal(toObservable(computed(() => this.y()?.year ?? null)).pipe(
    switchMap(y => y ? this.contractsSvc.year$(y) : of(null))
  ));
  readonly contractYears = toSignal(this.contractsSvc.years$, { initialValue: [] as number[] });
  readonly contractsLatest = computed(() => this.contractYears().at(-1) ?? null);
  /** When the Portal BASE file behind the contracts was last checked (tools/contracts.mjs runs once a month). */
  readonly contractsChecked = computed(() => this.contracts()?.sources.find(s => s.id.startsWith('base-'))?.fetchedAt ?? null);
  readonly tab = signal<ContractTab>('bodies');
  readonly tabs: { key: ContractTab; label: string }[] = [
    { key: 'bodies', label: 'Quem compra' }, { key: 'suppliers', label: 'Quem recebe' }, { key: 'what', label: 'O quê' },
    { key: 'places', label: 'Onde' }, { key: 'noTenderBodies', label: 'Sem concurso' },
    { key: 'singleBidderBodies', label: 'Um só concorrente' }, { key: 'smeSuppliers', label: 'PME' }, { key: 'biggest', label: 'Maiores' }
  ];
  /** The tabs, the three shares with their % (the same options feed the phone dropdown). */
  readonly tabOptions = computed((): PickOption[] => {
    const c = this.contracts();
    const pctOf: Partial<Record<ContractTab, number>> = c ? {
      noTenderBodies: this.pct(c.noTender.amount, c.total),
      singleBidderBodies: this.pct(c.singleBidder.count, c.singleBidder.of),
      smeSuppliers: this.pct(c.sme.amount, c.total)
    } : {};
    return this.tabs.map(t => ({ key: t.key, label: t.label, count: pctOf[t.key] != null ? `${pctOf[t.key]}%` : null }));
  });
  /** Over a share tab's list: what its percentage counts, in one line. */
  share(c: ContractsYear): { pct: string; text: string } | null {
    switch (this.tab()) {
      case 'noTenderBodies': return { pct: `${this.pct(c.noTender.amount, c.total)}%`, text: `do valor sem concurso (ajuste direto): ${this.eurE(c.noTender.amount)}. Quem mais contratou assim:` };
      case 'singleBidderBodies': return { pct: `${this.pct(c.singleBidder.count, c.singleBidder.of)}%`, text: `dos concursos tiveram um só concorrente (${c.singleBidder.count.toLocaleString('pt-PT')} de ${c.singleBidder.of.toLocaleString('pt-PT')}). Onde mais aconteceu:` };
      case 'smeSuppliers': return { pct: `${this.pct(c.sme.amount, c.total)}%`, text: `do valor foi para pequenas e médias empresas: ${this.eurE(c.sme.amount)}. As que mais receberam:` };
      default: return null;
    }
  }
  /** The bar lists (every tab but "Maiores"). */
  readonly contractList = computed(() => {
    const c = this.contracts(), t = this.tab();
    if (!c || t === 'biggest') return null;
    const list = c[t];
    // "Sem concelho indicado", "Vários concelhos", "Sem código CPV", "Entidade sem NIF": not a place or a thing, so they go last, grey, without a bar.
    const real = list.rows.filter(r => !r.key.startsWith('sem-')), missing = list.rows.filter(r => r.key.startsWith('sem-'));
    const max = Math.max(1, ...real.map(r => r.amount));
    return { list, rows: real.map(r => ({ ...r, bar: 100 * r.amount / max })), missing };
  });
  /** "16,4 mil M€" from euros. */
  eurE(v: number): string { return eur(v / 1e6); }
  pct(a: number, b: number): number { return b ? Math.round(100 * a / b) : 0; }
  contractItems(c: ContractsYear): ReceiptItem[] {
    const t = this.tab(), label = `${this.tabs.find(x => x.key === t)!.label}, ${c.year}`;
    const tabItem: ReceiptItem = t === 'biggest'
      ? { label, value: c.biggest.rows.map(b => `${b.what.slice(0, 60)}: ${this.eurE(b.price)}`).join('; '), src: c.biggest.src }
      : { label, value: c[t].rows.map(r => `${r.name}: ${this.eurE(r.amount)}`).join('; '), src: c[t].src };
    return [
      { label: `Contratos públicos de ${c.year}: total`, value: `${this.eurE(c.total)} em ${c.count.toLocaleString('pt-PT')} contratos`, src: c.totalSrc },
      { label: `Sem concurso (ajuste direto), ${c.year}`, value: `${this.eurE(c.noTender.amount)} em ${c.noTender.count.toLocaleString('pt-PT')} contratos`, src: c.noTender.src },
      { label: `Para PME, ${c.year}`, value: this.eurE(c.sme.amount), src: c.sme.src },
      { label: `Um só concorrente, ${c.year}`, value: `${c.singleBidder.count.toLocaleString('pt-PT')} de ${c.singleBidder.of.toLocaleString('pt-PT')} contratos`, src: c.singleBidder.src },
      tabItem,
      ...(this.tab() === 'what' ? [{ label: 'Nomes das divisões CPV', value: 'Lista oficial de códigos CPV', src: c.what.namesSrc }] : [])
    ];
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
