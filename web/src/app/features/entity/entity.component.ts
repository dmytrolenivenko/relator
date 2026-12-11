import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, effect, inject, input, signal, untracked, viewChild, ElementRef } from '@angular/core';
import { orgColor, sioeType } from '../../core/site/org-types';
import { areaTheme, ministryArea } from '../../core/site/themes';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { InfoComponent } from '../../core/ui/info.component';
import { fold } from '../../core/util/text';
import { combineLatest, map, of, startWith, switchMap } from 'rxjs';
import { AnalyticsService } from '../../core/site/analytics.service';
import { downloadCsv } from '../../core/util/csv';
import { BASE_URL } from '../financas/fin-format';
import { DerivedService } from '../../core/data/derived.service';
import { FollowService } from '../../core/reader/follow.service';
import { ContractRow, Counterpart, Entity, EntityEnding, EntityFunds, EntityShard, FundsTiming, GroundsView, PrrProject, Rule, SideView, TerminatedView } from '../../core/models/derived.models';
import { noIndex, pageTitle } from '../../core/site/page-title';
import { entityDescription } from '../../core/site/seo-text';
import { ReceiptItem, sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { L3Link, L3RelatedComponent } from '../../shared/l3/l3-related.component';
import { L3HeadComponent } from '../../shared/l3/l3-head.component';
import { StatCell, StatStripComponent } from '../../shared/ui/stat-strip.component';
import { L3PageComponent } from '../../shared/l3/l3-page.component';
import { SwitchComponent } from '../../shared/switch.component';
import { FLOW_REST, FlowComponent, FlowLink, FlowNode, FlowPick } from '../../shared/viz/flow.component';
import { PickOption } from '../../shared/pick.component';
import { RULE_END } from '../painel/agenda.rules';
import { CURRENT_YEAR, FRESH, baseId, dec, nf, ptDate } from '../barometro/barometro.util';
import { NgTemplateOutlet } from '@angular/common';
import { NotFoundComponent } from '../not-found/not-found.component';
import { PRIVACY_CONTACT } from '../privacy/privacy.contact';
import { eurCent, eurFull, eurShort, plural, today } from './entity.format';
import { LIST_PAGE } from '../../core/site/list-page';
import { MoreComponent } from '../../shared/ui/more.component';
import { RowListComponent } from '../../shared/list-row/row-list.component';
import { ListRow } from '../../shared/list-row/list-row';
import { erRow, nameFact } from '../financas/er-row';

type Side = 'supplier' | 'buyer';
/** The side in the address (?lado=), in the reader's words. */
const SIDE_PARAM: Record<Side, string> = { supplier: 'fornecedor', buyer: 'comprador' };

/** docs/dinheiro/build-spec.md §8, LICENCE: the publisher's label, not our legal claim. */
const LICENCE = 'Licença: Outra (Domínio Público), segundo dados.gov.pt (IMPIC). Contratos publicados no Portal BASE pelas entidades adjudicantes.';
/** D4: the funds' lists carry no licence on dados.gov.pt; said as it is. */
const FUNDS_LICENCE = 'Listas do PRR (Estrutura de Missão Recuperar Portugal) e do Portugal 2030 (AD&C) em dados.gov.pt: licença não indicada pelo publicador.';

/** A tile of the key numbers: a year, or one of the two buyer shares. */
interface Tile {
  key: string;
  head: string;
  big: string;
  lines: string[];
  items: ReceiptItem[];
  /** The technical words behind a plain head, in its (i). */
  info?: string;
}

/**
 * A company or public body (/entidade/:nif): what the Portal BASE contracts say, as supplier and/or buyer, with a receipt on every number.
 * Lists keep the file's order (by value); nothing here ranks, colours or scores a named entity. Blocks without data are not drawn.
 */
@Component({
  selector: 'vp-entity',
  standalone: true,
  imports: [SectionHeadComponent, MoreComponent, RowListComponent, RouterLink, NgTemplateOutlet, L3HeadComponent, StatStripComponent, L3PageComponent, L3RelatedComponent, SourceChipComponent, SwitchComponent, NotFoundComponent, FlowComponent, InfoComponent],
  templateUrl: './entity.component.html',
  styleUrl: './entity.component.css'
})
export class EntityComponent {
  /** :nif, bound by withComponentInputBinding. */
  readonly nif = input<string>();

  private readonly derived = inject(DerivedService);
  private readonly analytics = inject(AnalyticsService);
  private readonly follows = inject(FollowService);
  private readonly feedbackBox = viewChild<ElementRef<HTMLTextAreaElement>>('feedbackBox');

  /** undefined while loading; entity null when there is no page for the NIF (or its shard is missing). */
  private readonly loaded = toSignal(toObservable(this.nif).pipe(
    switchMap(n => n
      ? combineLatest([this.derived.entity$(n), this.derived.shard$(n)]).pipe(map(([entity, shard]) => ({ entity, shard })), startWith(undefined))
      : of({ entity: null, shard: null }))
  ));
  readonly entity = computed((): Entity | null => this.loaded()?.entity ?? null);
  readonly shard = computed((): EntityShard | null => this.loaded()?.shard ?? null);
  readonly notFound = computed(() => this.loaded() !== undefined && !this.entity());
  private readonly index = toSignal(this.derived.index$);
  /**
   * A public buyer's theme (docs/design.md §6.6, "every theme square is a door"): its NIF → its ministry (tutelas.json, SIOE) → the
   * budget area that ministry runs → the theme. Only a buyer with a SIOE type loads the map; a supplier or a body without one has none.
   */
  private readonly tutelas = toSignal(toObservable(computed(() => !!this.entity()?.buyerType)).pipe(switchMap(b => b ? this.derived.tutelas$ : of(null))));
  readonly theme = computed(() => {
    const e = this.entity(), t = this.tutelas(), i = e && t ? t.buyers[e.nif] : undefined;
    const area = i !== undefined ? ministryArea(t!.ministries[i].name) : null;
    return area ? areaTheme(area) : null;
  });

  private readonly robots = noIndex(() => this.notFound());
  private readonly title = pageTitle(
    () => this.entity()?.name,
    () => this.entity() && entityDescription(this.entity()!.name, this.entity()!.nif, !!this.entity()!.fundsOnly)
  );

  /** «Ligado a» (docs/design.md §7.9): the theme of a public buyer, the market its contracts end in, the list. */
  readonly related = computed((): L3Link[] => {
    const e = this.entity(), th = this.theme();
    if (!e) return [];
    return [
      ...(th ? [{ kicker: 'Tema', title: th.label, sub: 'O que se decide, quem é ouvido e quanto se gasta', link: ['/tema', th.key] as (string | number)[] }] : []),
      { kicker: 'Finanças', title: 'Contratos', sub: 'Quem gasta e em quê', link: '/contratos' },
      { kicker: 'Entidades', title: 'Todas as entidades', sub: 'Empresas e organismos', link: '/entidades' }
    ];
  });

  /* ---------- the two views */
  readonly sides = computed((): Side[] => {
    const e = this.entity();
    return e ? (['supplier', 'buyer'] as const).filter(s => !!e[s]) : [];
  });
  readonly tabOptions: PickOption[] = [{ key: 'supplier', label: 'Como fornecedor' }, { key: 'buyer', label: 'Como comprador' }];
  private readonly route = inject(ActivatedRoute);
  private readonly qp = toSignal(this.route.queryParamMap, { initialValue: null });
  private readonly picked = computed((): Side | null => {
    const v = this.qp()?.get('lado');
    return v === SIDE_PARAM.supplier ? 'supplier' : v === SIDE_PARAM.buyer ? 'buyer' : null;
  });
  readonly side = computed((): Side | null => {
    const p = this.picked(), s = this.sides();
    if (p && s.includes(p)) return p;
    // Open on the side with more money: a body that buys 3 000 M€ and sells 300 000 € is first a buyer.
    const e = this.entity(), sum = (k: Side) => e?.[k]?.perYear.reduce((t, y) => t + y.euros, 0) ?? 0;
    return s.length > 1 ? (sum('buyer') > sum('supplier') ? 'buyer' : 'supplier') : s[0] ?? null;
  });
  readonly view = computed((): SideView | null => { const e = this.entity(), s = this.side(); return e && s ? e[s] ?? null : null; });
  setSide(key: string): void { this.nav({ lado: SIDE_PARAM[key as Side] ?? null }); }
  private nav(q: Record<string, string | null>): void {
    void this.router.navigate([], { relativeTo: this.route, queryParams: q, queryParamsHandling: 'merge', replaceUrl: true });
  }


  /* ---------- wording that depends on the view */
  readonly heading = computed(() => this.side() === 'supplier' ? 'Quem lhe paga' : 'A quem paga');
  /** The years the totals cover, as every number names its period: "2025–26". */
  readonly period = computed((): string => {
    const ys = (this.view()?.perYear ?? []).map(p => p.year).sort((a, b) => a - b);
    if (!ys.length) return '';
    const a = ys[0], b = ys[ys.length - 1];
    return a === b ? `${a}` : `${a}–${String(b).slice(2)}`;
  });
  /** What the counterparts are called: the buyers of a supplier, the suppliers of a buyer. */
  readonly noun = computed(() => this.side() === 'supplier' ? 'compradores' : 'fornecedores');

  readonly eur = eurFull;
  readonly eurS = eurShort;
  readonly nf = nf;
  readonly plural = plural;
  /** Bar width in % of the first (largest) row; the bars only compare rows of one list. */
  share(v: number, max: number): number { return max > 0 ? Math.max(0, Math.min(100, 100 * v / max)) : 0; }
  /** A counterpart row's identity: its NIF, or its place when the NIF was removed. A method, not `c.nif ?? $index` in the template:
   *  Angular's compiler leaves the `??` temporary undefined inside a track function, and the whole page stopped drawing there. */
  cpKey(c: Counterpart, i: number): string { return c.nif ?? '#' + i; }
  /** "12 entidades diferentes". */
  /** None with a NIF (every contract with a person or a holder without one): said as such, not "0 entidades". */
  different(n: number): string { return n ? plural(n, 'entidade diferente', 'entidades diferentes') : 'nenhuma entidade com NIF'; }

  /* ---------- tiles */
  rule(src: Rule): { source: string; field: string; rule: string } {
    return { source: sourceKey(this.shard()?.sources, src.source), field: src.field, rule: src.rule };
  }

  readonly tiles = computed((): Tile[] => {
    const v = this.view();
    if (!v) return [];
    const tiles: Tile[] = v.perYear.map(p => {
      const src = this.rule(p.src), ano = p.year === CURRENT_YEAR ? `${p.year} (ano em curso)` : `${p.year}`;
      // Little text (28 Oct 2026): the number, the year, one line. The entity count stays in Fontes.
      return {
        key: `y${p.year}`,
        head: p.year === CURRENT_YEAR ? `${p.year} (até hoje)` : `${p.year}`,
        big: eurShort(p.euros),
        lines: [plural(p.contracts, 'contrato', 'contratos')],
        items: [
          { label: `Valor em ${ano}`, value: eurCent(p.euros), src },
          { label: `Contratos em ${ano}`, value: nf(p.contracts), src },
          { label: `Entidades diferentes em ${ano}`, value: nf(p.counterparts), src }
        ]
      };
    });
    const d = v.directAward;
    // As on the list: a buyer's share only (a seller does not choose how it is hired), and only from 30 contracts.
    if (d && this.side() === 'buyer' && d.ofContracts >= 30) {
      const share = `${Math.floor(100 * d.share)}%`, of = `${nf(d.contracts)} de ${nf(d.ofContracts)} contratos`;
      tiles.push({
        key: 'direct', head: 'Sem concurso', big: share, lines: [of],
        info: 'Contratos por ajuste direto, em proporção dos contratos que não foram feitos ao abrigo de um acordo-quadro.',
        items: [{ label: 'Contratos por ajuste direto, sem contar acordos-quadro', value: `${of} (${share})`, src: this.rule(d.src) }]
      });
    }
    // How its competitive contracts were awarded (TipoCriterioAdjudicacao): the share of their euros on price alone, from 30 contracts.
    const po = v.priceOnly;
    if (po && this.side() === 'buyer' && po.ofContracts >= 30 && po.ofEuros > 0) {
      const share = `${Math.floor(100 * po.euros / po.ofEuros)}%`, of = `${nf(po.contracts)} de ${nf(po.ofContracts)} contratos`;
      tiles.push({
        key: 'price', head: 'Só pelo preço', big: share, lines: [of],
        info: 'Parte do valor dos contratos adjudicados em concurso (sem ajuste direto, acordo-quadro, contratação excluída nem isenção dos setores especiais) adjudicada só pelo preço ou custo (critério monofator), entre os que indicam o critério. Os outros foram adjudicados por vários fatores.',
        items: [{ label: 'Valor adjudicado só pelo preço ou custo, nos contratos com concorrência que indicam o critério', value: `${eurCent(po.euros)} de ${eurCent(po.ofEuros)} (${share}); ${of}`, src: this.rule(po.src) }]
      });
    }
    const s = v.small;
    if (s && s.ofContracts > 0) {
      const share = `${Math.floor(100 * s.contracts / s.ofContracts)}%`, of = `${nf(s.contracts)} de ${nf(s.ofContracts)} contratos`;
      tiles.push({
        key: 'small', head: `Abaixo de ${eurFull(s.limit)}`, big: share, lines: [of],
        items: [{ label: `Contratos com valor abaixo de ${eurFull(s.limit)}`, value: `${of} (${share})`, src: this.rule(s.src) }]
      });
    }
    return tiles;
  });
  /** One receipt for the whole row of tiles: one Fontes per section head. */
  readonly tileItems = computed((): ReceiptItem[] => this.tiles().flatMap(t => t.items));
  /** The key numbers as the L3 facts strip (the same cells, one row under the head). */
  readonly facts = computed((): StatCell[] => this.tiles().map(t => ({ label: t.head, n: t.big, sub: t.lines.join(' · '), info: t.info })));
  /** The head's one Fonte: the buyer's type and every key number. */
  headItems(e: Entity): ReceiptItem[] { return [...(e.buyerType ? this.typeItems(e) : []), ...this.tileItems()]; }

  /* ---------- counterparts and the lines that make the list add up */
  /** Only the non-zero closing lines, worded neutrally. */
  readonly closing = computed((): string[] => {
    const c = this.view()?.closing;
    if (!c) return [];
    const noun = this.noun(), lines: string[] = [];
    if (c.more.contracts) lines.push(`Outros ${nf(c.more.entities)} ${noun} com página: ${plural(c.more.contracts, 'contrato', 'contratos')}, ${eurFull(c.more.euros)}.`);
    if (c.belowMinimum.contracts) lines.push(`Outros ${noun} sem página: ${plural(c.belowMinimum.contracts, 'contrato', 'contratos')}, ${eurFull(c.belowMinimum.euros)}.`);
    if (c.noNifSupplier.contracts) lines.push(`Contratos com fornecedor sem NIF: ${nf(c.noNifSupplier.contracts)}, ${eurFull(c.noNifSupplier.euros)}.`);
    if (c.nonPageRange.contracts) lines.push(`Contratos com entidades que não são empresas nem organismos públicos (não identificadas): ${nf(c.nonPageRange.contracts)}, ${eurFull(c.nonPageRange.euros)}.`);
    if (c.removed.contracts) lines.push(`${plural(c.removed.contracts, 'contrato', 'contratos')} com entidades removidas a pedido, ${eurFull(c.removed.euros)}.`);
    return lines;
  });

  /** The name of a counterpart as the page writes it. */
  private readonly router = inject(Router);
  readonly listOpen = signal(false);

  /** The money as a fan: the counterparts (by amount only, never coloured: names are not scored) on one side, this company on the other. */
  readonly fan = computed((): { left: FlowNode[]; right: FlowNode[]; links: FlowLink[]; leftCaption: string; rightCaption: string; height: number } | null => {
    const e = this.entity(), v = this.view(), s = this.side();
    if (!e || !v || !s) return null;
    // Every page with money gets its fan (user, 10 Nov 2026), even with one counterpart, or none that can be named (persons, no NIF).
    const list = v.counterparts.filter(c => !c.removed && c.euros > 0).slice(0, 8);
    // The entity's own bar is its whole total: what the 8 named counterparts do not hold goes to one grey "Todos os outros" node.
    const total = v.perYear.reduce((t, p) => t + p.euros, 0), rest = Math.max(0, total - list.reduce((t, c) => t + c.euros, 0));
    if (!list.length && rest < 1) return null;
    // Only a counterpart with a page is clickable; the entity itself and the rest are plain (passive) nodes.
    const me: FlowNode = { key: e.nif, label: e.name, value: total, text: eurShort(total), passive: true };
    const others = list.map((c, i): FlowNode => ({ key: c.nif ?? '#' + i, label: this.nameOf(c), value: c.euros, text: eurShort(c.euros), sub: plural(c.contracts, 'contrato', 'contratos') + (this.linkOf(c) || c.removed ? '' : ' · sem página'), passive: !this.linkOf(c) }));
    // No other counterpart with a NIF: the rest is persons and contracts without one, never named (R4, R19); the list's closing lines say so.
    const unnamedOnly = v.counterpartsCount <= list.length;
    if (rest >= 1) others.push({ key: '#outros', label: unnamedOnly ? 'Pessoas singulares e sem NIF' : `Todos os outros (${nf(v.counterpartsCount - list.length)})`, value: rest, text: eurShort(rest), color: FLOW_REST, passive: unnamedOnly });
    const links = others.map((c): FlowLink => ({ l: s === 'supplier' ? c.key : e.nif, r: s === 'supplier' ? e.nif : c.key, value: c.value, tone: 0, title: `${c.label}: ${c.text}`, color: c.key === '#outros' ? FLOW_REST : undefined }));
    const height = Math.min(460, 110 + 44 * list.length);
    return s === 'supplier'
      ? { left: others, right: [me], links, leftCaption: 'Quem lhe paga', rightCaption: '', height }
      : { left: [me], right: others, links, leftCaption: '', rightCaption: 'A quem paga', height };
  });
  /**
   * The EU funds as a fan, the same picture as the contracts' (user, 10 Nov 2026: every page has one): where the money comes from
   * on the left — the PRR as one node (contracted), the Portugal 2030 by programme (approved, the EU part), the programmes of its
   * biggest operations named and the rest as one grey node — and this entity on the right. Passive: there is no page to open.
   */
  readonly fundsFan = computed((): { left: FlowNode[]; right: FlowNode[]; links: FlowLink[]; height: number } | null => {
    const e = this.entity(), fu = e?.funds;
    if (!e || !fu) return null;
    const left: FlowNode[] = [];
    if (fu.prr && fu.prr.contracted >= 1) left.push({ key: '#prr', label: 'PRR', value: fu.prr.contracted, text: eurShort(fu.prr.contracted), sub: 'contratados · ' + plural(fu.prr.projects, 'projeto', 'projetos'), passive: true });
    if (fu.pt2030 && fu.pt2030.approved >= 1) {
      const by = new Map<string, { v: number; n: number }>();
      for (const x of fu.pt2030.top) { const g = by.get(x.programme) ?? { v: 0, n: 0 }; g.v += x.approved; g.n++; by.set(x.programme, g); }
      let named = 0, ops = 0;
      for (const [p, g] of [...by].sort((a, b) => b[1].v - a[1].v)) {
        if (g.v < 1) continue;
        named += g.v; ops += g.n;
        left.push({ key: '#pt-' + p, label: p, value: g.v, text: eurShort(g.v), sub: 'aprovados, Portugal 2030 · ' + plural(g.n, 'operação', 'operações'), passive: true });
      }
      const rest = fu.pt2030.approved - named;
      if (rest >= 1) left.push({ key: '#pt-rest', label: `Outras operações do Portugal 2030 (${nf(Math.max(0, fu.pt2030.operations - ops))})`, value: rest, text: eurShort(rest), color: FLOW_REST, passive: true });
    }
    if (!left.length) return null;
    const total = left.reduce((t, n) => t + n.value, 0);
    const me: FlowNode = { key: e.nif, label: e.name, value: total, text: eurShort(total), passive: true };
    return { left, right: [me], links: left.map(n => ({ l: n.key, r: e.nif, value: n.value, tone: 0, title: `${n.label}: ${n.text}`, color: n.color })), height: Math.min(460, 110 + 44 * left.length) };
  });
  /** A click on a counterpart that has a page opens it; the company's own node does nothing. */
  openFan(p: FlowPick): void {
    const e = this.entity();
    if (!e || p.key === e.nif) return;
    if (p.key === '#outros') { this.showRest(); return; }
    const c = this.view()?.counterparts.find(x => x.nif === p.key);
    const to = c ? this.linkOf(c) : null;
    if (to) void this.router.navigate(['/entidade', to]);
  }
  /* The grey «Todos os outros» opens the list of everyone the fan does not name: the rest of the stored counterparts (search + more),
     and the closing lines that count the ones below it. */
  private readonly doc = inject(DOCUMENT);
  /** Names in the fan (the rows before this one are the fan's own). */
  readonly FAN = 8;
  readonly cpQuery = signal('');
  readonly cpRest = signal(false);
  readonly cpShown = signal(LIST_PAGE);
  readonly listPage = LIST_PAGE;
  readonly cpRows = computed((): { all: number; rows: Counterpart[]; more: number } => {
    const list = this.view()?.counterparts ?? [], q = fold(this.cpQuery().trim());
    const base = this.cpRest() ? list.slice(this.FAN) : list;
    const hit = q ? base.filter(c => fold(this.nameOf(c)).includes(q)) : base;
    const rows = q ? hit : hit.slice(0, this.cpShown());
    return { all: hit.length, rows, more: hit.length - rows.length };
  });
  readonly cpOptions = computed((): PickOption[] => [{ key: 'all', label: 'Todas', count: this.view()?.counterparts.length ?? 0 }, { key: 'rest', label: 'Fora do desenho', count: this.restCount() }]);
  restCount(): number { return Math.max(0, (this.view()?.counterparts.length ?? 0) - this.FAN); }
  setRest(on: boolean): void { this.cpRest.set(on); this.cpShown.set(LIST_PAGE); }
  showRest(): void {
    this.listOpen.set(true); this.setRest(true);
    setTimeout(() => this.doc.getElementById('cp-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }
  /** The answer, said first: how much, from how many, and how much sits in the first. */
  /** D4: a page with the funds only (no contracts of its own in 2025–26). */
  readonly fundsOnly = computed(() => !!this.entity()?.fundsOnly && !!this.entity()?.funds);
  readonly answer = computed(() => {
    const e = this.entity();
    if (this.fundsOnly() && e?.funds) {
      const paid = (e.funds.prr?.paid ?? 0) + (e.funds.pt2030?.paid ?? 0), committed = (e.funds.prr?.contracted ?? 0) + (e.funds.pt2030?.approved ?? 0);
      return { big: eurShort(paid), text: `de fundos europeus já pagos, de ${eurShort(committed)} contratados ou aprovados (PRR e Portugal 2030).` };
    }
    const v = this.view(), s = this.side();
    if (!v || !s || !v.counterparts.length) return null;
    const total = v.perYear.reduce((t, y) => t + y.euros, 0), first = v.counterparts[0];
    if (total <= 0) return null;
    const share = Math.round(100 * first.euros / total);
    return { big: eurShort(total), text: `${s === 'supplier' ? 'recebidos de' : 'pagos a'} ${plural(v.counterpartsCount, 'entidade', 'entidades')} em ${this.period()}${share >= 20 && !first.removed ? `; ${share}% com ${this.nameOf(first).replace(/\.+$/, '')}` : ''}.` };
  });

  nameOf(c: Counterpart): string { return c.removed ? 'entidade removida a pedido' : c.name ?? ''; }
  /** The page of a counterpart, when it has one. */
  linkOf(c: Counterpart): string | null { return c.linked && c.nif && !c.removed ? c.nif : null; }

  /* ---------- biggest contracts */
  /** "e mais 2 fornecedores no mesmo contrato" (a buyer's supplier list); a supplier's own list says it from the supplier's side. */
  coSuppliers(b: ContractRow): string | null {
    const n = b.coSuppliers;
    if (!n) return null;
    const f = n === 1 ? 'fornecedor' : 'fornecedores';
    return this.side() === 'buyer' ? `e mais ${n} ${f} no mesmo contrato` : `Contrato com mais ${n} ${f}`;
  }
  meta(b: ContractRow): string[] {
    return [b.procedure, b.framework ? `ao abrigo do acordo-quadro ${b.framework}` : null, b.date ? ptDate(b.date) : null, b.cpvName].filter((x): x is string => !!x);
  }

  /** The lists' receipts: the same files and rules as the year totals (docs/dinheiro/build-spec.md R14). */
  listItems(v: SideView): ReceiptItem[] {
    return v.perYear.map(p => ({ label: `Contratos de ${p.year}`, value: `${nf(p.contracts)} contratos, ${eurCent(p.euros)}`, src: this.rule(p.src) }));
  }

  /* ---------- A terminar and the buyer's type */
  /** The type of organisation's colour (org-types.ts), as on the Entidades list. */
  typeColor(sioeKey: string): string { return orgColor(sioeType(sioeKey)); }
  /* ---------- the contract lists as rows of the shared list (vp-list-row) */
  private static readonly OMITTED = 'Objeto omitido (dados pessoais)';
  /** «A terminar»: the contract's page is ours, the day is when it ends. */
  endingRows(rows: EntityEnding['rows']): ListRow[] {
    return rows.map(r => erRow({
      key: r.id, title: r.object === 0 ? EntityComponent.OMITTED : r.object || 'Sem objeto publicado', link: ['/contrato', r.id],
      date: r.end, id: this.kindLabel(r.kind), parts: ['termina ' + this.endIn(r.end)], sub: r.other[1], euros: r.euros, word: 'valor',
      facts: [nameFact(this.side() === 'supplier' ? 'Comprador' : 'Fornecedor', r.other[1], r.other[2] ? r.other[0] : null)]
    }));
  }
  /** «Maiores contratos» and «Resolvidos ou anulados»: the object opens in place, the official page is BASE (and the tender documents). */
  contractRows(rows: ContractRow[], ended = false): ListRow[] {
    return rows.map(b => erRow({
      key: (ended ? 'x' : 'b') + b.id, title: b.objectOmitted ? EntityComponent.OMITTED : b.object || 'Sem objeto publicado',
      official: [{ href: b.url, label: 'Página oficial (BASE)' }, ...(b.documents ? [{ href: b.documents, label: 'Peças do procedimento' }] : [])],
      date: b.date, id: b.procedure, parts: [ended ? b.ended ?? '' : '', this.coSuppliers(b) ?? ''].filter(Boolean),
      sub: [this.nameOf(b.counterpart), ended ? b.ended : null].filter(Boolean).join(' · '), euros: b.euros, word: 'valor',
      text: b.modifications ? this.modText(b) : null,
      facts: [
        nameFact(this.side() === 'supplier' ? 'Comprador' : 'Fornecedor', this.nameOf(b.counterpart), this.linkOf(b.counterpart)),
        ...(b.frameworkName ? [{ label: 'Acordo-quadro ' + b.framework, value: b.frameworkName }] : [])
      ]
    }));
  }
  /** PRR projects: the amount contracted is the number; what was paid and the project's dates open with it. */
  prrRows(top: { code: string; name?: string | null; investment?: string | null; paid: number; contracted: number; project?: PrrProject }[]): ListRow[] {
    return top.map(x => erRow({
      key: 'prr-' + x.code, title: x.name || x.code, id: x.code,
      parts: [x.investment ? 'investimento ' + x.investment : '', x.project?.loan ? 'empréstimo' : ''].filter(Boolean),
      sub: 'pagos ' + eurShort(x.paid), euros: x.contracted, word: 'contratado', text: this.projectLine(x) || null, facts: [{ label: 'Pagos', value: eurShort(x.paid) }]
    }));
  }
  /** Portugal 2030 operations: the amount approved is the number. */
  pt2030Rows(top: { code: string; name?: string | null; programme: string; funds: string[]; state: string; execution?: number | null; paid: number; approved: number }[]): ListRow[] {
    return top.map(x => erRow({
      key: 'pt-' + x.code, title: x.name || x.code, id: x.programme,
      parts: [x.funds.length ? x.funds.join(' + ') : '', x.state, x.execution != null ? 'execução ' + this.pct(x.execution) : ''].filter(Boolean),
      sub: 'pagos ' + eurShort(x.paid), euros: x.approved, word: 'aprovado', facts: [{ label: 'Pagos', value: eurShort(x.paid) }]
    }));
  }
  kindLabel(k: number): string { return ['Concurso', 'Consulta prévia', 'Sem concurso', 'Outro tipo'][k] ?? ''; }
  /** "em 41 dias" / "em 5 meses (mar 2027)", from the reader's today. */
  endIn(iso: string): string {
    const d = Math.max(0, Math.round((Date.parse(iso) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000));
    const when = d <= 60 ? `em ${d} ${d === 1 ? 'dia' : 'dias'}` : `em ${Math.round(d / 30.4)} meses`;
    return `${when} (${ptDate(iso)})`;
  }
  /** Phone: "em 41 dias" without the date, so a contract's meta stays one line. */
  baseUrl(id: string): string { return `https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${encodeURIComponent(id)}`; }
  endingItems(v: SideView): ReceiptItem[] {
    const ix = this.index();
    if (!ix?.sources || !v.ending) return [];
    return ix.sources.filter(s => /^base-\d{4}/.test(baseId(s.id))).map(s => ({
      label: `Contratos a terminar (ficheiro ${baseId(s.id).slice(5)})`, value: plural(v.ending!.contracts, 'contrato', 'contratos'),
      src: { source: sourceKey(ix.sources, baseId(s.id)), field: 'dataCelebracaoContrato, prazoExecucao, cpv, adjudicante, adjudicatarios, tipoprocedimento', rule: RULE_END }
    }));
  }
  typeItems(e: Entity): ReceiptItem[] {
    const t = e.buyerType;
    if (!t) return [];
    return [{
      label: 'Tipo do comprador', value: t.label,
      src: { source: sourceKey(this.shard()?.sources, 'sioe'), field: 'Subsetor Contas Nacionais, Ministério/Secretaria Regional', rule: 'Tipo como o SIOE (DGAEP) classifica o organismo, pelo NIPC igual ao NIF; sem correspondência no SIOE: «Fora do SIOE». Detalhe em Empresas e organismos.' }
    }];
  }

  /* ---------- D4 Fundos europeus: PRR and PT2030 by this NIF */
  /** "15,2 M€ pagos de 30,1 M€", both programmes together, for the heading. */
  fundsLine(f: EntityFunds): string {
    const paid = (f.prr?.paid ?? 0) + (f.pt2030?.paid ?? 0), committed = (f.prr?.contracted ?? 0) + (f.pt2030?.approved ?? 0);
    return `${eurShort(paid)} pagos de ${eurShort(committed)}`;
  }
  /** F5 + F6 under a PRR project: its dates as a fact, and the whole project's money when it is not all this entity's. */
  projectLine(x: { contracted: number; project?: PrrProject }): string {
    const pr = x.project;
    if (!pr) return '';
    const parts: string[] = [];
    if (pr.late === 'late' && pr.days) parts.push(`concluído ${plural(pr.days, 'dia', 'dias')} depois do previsto`);
    if (pr.late === 'overdue' && pr.days) parts.push(`prazo previsto passou há ${plural(pr.days, 'dia', 'dias')}, sem data de conclusão na lista`);
    if (Math.abs(pr.approved - x.contracted) >= 1) parts.push(`projeto inteiro: ${eurShort(pr.approved)} aprovados, ${eurShort(pr.paid)} pagos`);
    return parts.join(' · ');
  }
  /** F5 over all the projects: only the parts that happened, with the day of the list ("Prazos (lista de 27-10-2026): 205 de 207 por concluir…"). */
  timingLine(t: FundsTiming & { asOf: string | null }): string {
    const parts = [
      t.late ? `${nf(t.late)} de ${plural(t.finished, 'concluído', 'concluídos')} depois do previsto` : '',
      t.overdue ? `${nf(t.overdue)} de ${nf(t.open)} sem data de conclusão na lista, com o prazo previsto passado` : ''
    ].filter(Boolean);
    return `Prazos${t.asOf ? ` (lista de ${ptDate(t.asOf)})` : ''}: ${parts.join(' · ')}. Só dos projetos que constam da lista de projetos.`;
  }
  /** F7: "31%"; one decimal under 10%. */
  pct(v: number): string { return (v > 0 && v < 10 ? dec(v) : nf(Math.round(v))) + '%'; }
  fundItems(e: Entity): ReceiptItem[] {
    const f = e.funds, items: ReceiptItem[] = [];
    if (f?.prr) {
      items.push({ label: 'PRR: contratado (beneficiário final ou direto)', value: eurCent(f.prr.contracted), src: f.prr.src });
      items.push({ label: 'PRR: pago', value: eurCent(f.prr.paid), src: f.prr.src });
      items.push({ label: 'PRR: nomes dos projetos', value: plural(f.prr.projects, 'projeto', 'projetos'), src: f.prr.names });
      const t = f.prr.timing;
      if (t && f.prr.dates) {
        items.push({ label: 'PRR: concluídos depois do previsto', value: `${nf(t.late)} de ${nf(t.finished)}`, src: f.prr.dates });
        items.push({ label: 'PRR: sem data de conclusão na lista, com o prazo previsto passado', value: `${nf(t.overdue)} de ${nf(t.open)}`, src: f.prr.dates });
      }
      if (f.prr.project) items.push({ label: 'PRR: aprovado e pago de cada projeto, empréstimo', value: plural(f.prr.top.length, 'projeto', 'projetos'), src: f.prr.project });
    }
    if (f?.pt2030) {
      const o = f.pt2030;
      items.push({ label: 'PT2030: fundo aprovado', value: eurCent(o.approved), src: o.src });
      items.push({ label: 'PT2030: fundo pago', value: eurCent(o.paid), src: o.src });
      if (o.exec && o.costApproved != null && o.costExecuted != null) {
        items.push({ label: 'PT2030: custo elegível executado, de aprovado', value: `${eurCent(o.costExecuted)} de ${eurCent(o.costApproved)}${o.execution != null ? ` (${this.pct(o.execution)})` : ''}`, src: o.exec });
      }
    }
    return items;
  }

  /* ---------- v1.1 Porque sem concurso */
  groundItems(g: GroundsView): ReceiptItem[] {
    const items = g.rows.map(r => ({ label: `«${r.text}»`, value: `${plural(r.contracts, 'contrato', 'contratos')}, ${eurCent(r.euros)}`, src: this.rule(g.src) }));
    if (g.others.contracts) items.push({ label: `Outros ${nf(g.others.kinds)} fundamentos`, value: `${plural(g.others.contracts, 'contrato', 'contratos')}, ${eurCent(g.others.euros)}`, src: this.rule(g.src) });
    return items;
  }

  /* ---------- Resolvidos ou anulados (tipoFimContrato) */
  terminatedItems(t: TerminatedView): ReceiptItem[] {
    return t.terms.map(x => ({ label: `«${x.term}»`, value: `${plural(x.contracts, 'contrato', 'contratos')}, ${eurCent(x.euros)}`, src: this.rule(t.src) }));
  }

  /* ---------- v1.2 Modificações (docs/dinheiro/build-spec.md §8, "Modifications": the exact template) */
  modText(b: ContractRow): string {
    const m = b.modifications;
    if (!m) return '';
    const vezes = m.count === 1 ? '1 vez' : `${nf(m.count)} vezes`;
    const when = m.date ? ` (${ptDate(m.date)})` : '';
    const ground = m.ground ? ` Fundamento indicado: «${m.ground}».` : '';
    return `Segundo o Portal BASE, este contrato foi modificado ${vezes}. Preço contratual inicial: ${eurFull(m.initial)}. Preço após a última modificação publicada${when}: ${eurFull(m.price)}.${ground}`;
  }
  modCount(v: SideView): number { return v.biggest.filter(b => b.modifications).length; }

  /* ---------- footer: freshness, citation, JSON */
  readonly date = ptDate;
  readonly fresh = FRESH;
  /** R18: the oldest publication day of the files behind the page. */
  readonly dataDay = computed((): string | null => {
    const e = this.entity(), idx = this.index();
    const days = e && idx ? e.sources.map(id => idx.sourceDates[baseId(id)]).filter((d): d is string => !!d) : [];
    if (!days.length && e) {
      for (const id of e.sources) { const d = this.shard()?.sources.find(s => s.id === id)?.publishedAt?.slice(0, 10); if (d) days.push(d); }
    }
    return days.sort()[0] ?? null;
  });
  readonly cite = computed(() => {
    const e = this.entity(), day = this.dataDay();
    if (e && day && e.fundsOnly) return `${e.name}, Relator.pt, https://relator.pt/entidade/${e.nif}, dados das listas do PRR e do Portugal 2030 publicados em ${ptDate(day)}, consultado em ${today()}.`;
    return e && day ? `${e.name}, Relator.pt, https://relator.pt/entidade/${e.nif}, dados do Portal BASE publicados em ${ptDate(day)}, consultado em ${today()}.` : null;
  });
  readonly copied = signal(false);
  copyCite(): void {
    const text = this.cite();
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => this.copied.set(true), () => { /* blocked: the text is on screen to copy by hand */ });
  }

  /** The open side's lists as one spreadsheet (a «Lista» column tells them apart), with the entity, the side and the sources in its header. */
  csv(): void {
    const e = this.entity(), sh = this.shard(), v = this.view(), side = this.side();
    if (!e || !sh || !v || !side) return;
    const rows: (string | number)[][] = [
      ...v.counterparts.filter(c => !c.removed).map(c => ['Contrapartes', c.nif ?? '', c.name ?? '', c.contracts, c.euros, '', '', '', '']),
      ...v.biggest.map(c => ['Maiores contratos', c.counterpart.nif ?? '', c.objectOmitted ? 'Objeto omitido (dados pessoais)' : c.object ?? '', 1, c.euros, c.date ?? '', c.procedure, c.cpv8 ? `${c.cpv8} ${c.cpvName ?? ''}`.trim() : '', c.url]),
      ...(v.ending?.rows ?? []).map(r => ['A terminar', r.other[0], r.object === 0 ? 'Objeto omitido (dados pessoais)' : r.object ?? '', 1, r.euros, r.end, this.kindLabel(r.kind), '', BASE_URL(r.id)]),
      ...(v.topCategories?.rows ?? []).map(c => ['Mercados', c.division, c.name, c.contracts, c.euros, '', '', '', ''])
    ];
    downloadCsv({
      screen: `${e.name} (NIF ${e.nif})`, url: `/entidade/${e.nif}${side ? '?lado=' + SIDE_PARAM[side] : ''}`,
      filters: [`Entidade: ${e.name} (NIF ${e.nif})`, `Lado: ${side === 'buyer' ? 'compra' : 'vende'}`, `Período: ${this.period()}`],
      sources: e.sources.map(id => sh.sources.find(x => x.id === id)).filter(x => !!x),
      head: ['Lista', 'NIF', 'Nome ou objeto', 'Contratos', 'Valor (€)', 'Data', 'Procedimento', 'Código CPV', 'Portal BASE'],
      rows
    });
    this.analytics.event('download', { path: this.path() });
  }

  /** The entity's own record, cut from the shard in the browser: what the page shows, each list with its receipt, the data day and the licence. */
  download(): void {
    const e = this.entity(), sh = this.shard();
    if (!e || !sh) return;
    const side = (v: SideView | undefined) => v && {
      perYear: v.perYear, counterpartsCount: v.counterpartsCount,
      counterparts: v.counterparts, closing: v.closing, biggest: v.biggest,
      ...(v.directAward ? { directAward: v.directAward } : {}), ...(v.small ? { small: v.small } : {}),
      ...(v.noTenderGrounds ? { noTenderGrounds: v.noTenderGrounds } : {}),
      ...(v.priceOnly ? { priceOnly: v.priceOnly } : {}), ...(v.terminated ? { terminated: v.terminated } : {}),
      // The lists are built from the same files as the totals: the receipts of the totals apply to them.
      listsReceipt: v.perYear.map(p => p.src)
    };
    const data = {
      nif: e.nif, name: e.name,
      ...(e.supplier ? { supplier: side(e.supplier) } : {}), ...(e.buyer ? { buyer: side(e.buyer) } : {}),
      ...(e.funds ? { funds: e.funds } : {}),
      fonte: {
        dataPublicacao: this.dataDay(),
        sources: e.sources.map(id => sh.sources.find(s => s.id === id)).filter(s => !!s),
        licence: e.fundsOnly ? FUNDS_LICENCE : LICENCE,
        ...(e.funds && !e.fundsOnly ? { fundsLicence: FUNDS_LICENCE } : {})
      }
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `relator-${e.nif}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.analytics.event('download', { path: this.path() });
  }

  /* ---------- feedback and the claim test */
  readonly contact = PRIVACY_CONTACT;
  /** On a phone the footer's tools (cite, download, feedback, claim) fold behind one "Mais" row. */
  readonly phone = typeof matchMedia === 'function' && matchMedia('(max-width: 560px)').matches;
  readonly footOpen = signal(false);
  readonly text = signal('');
  readonly sent = signal(false);
  readonly claimed = signal(false);
  private path(): string { return `/entidade/${this.entity()?.nif ?? this.nif() ?? ''}`; }

  send(): void {
    const t = this.text().trim();
    if (!t) return;
    this.analytics.feedback(this.path(), t);
    this.analytics.event('feedback', { path: this.path() });
    this.text.set('');
    this.sent.set(true);
  }
  claim(): void {
    if (!this.claimed()) this.analytics.event('claim', { path: this.path() });
    this.claimed.set(true);
  }
  focusFeedback(): void {
    const el = this.feedbackBox()?.nativeElement;
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  }

  /* ---------- Seguir */
  readonly following = computed(() => { const e = this.entity(); return !!e && this.follows.isFollowing(e.nif); });
  toggleFollow(): void { const e = this.entity(); if (e) this.follows.toggle(e.nif, e.name); }

  constructor() {
    // One count per page loaded (a different NIF in the same component is another page).
    effect(() => {
      const e = this.entity();
      if (e) untracked(() => this.analytics.event('view', { path: `/entidade/${e.nif}` }));
    });
  }
}
