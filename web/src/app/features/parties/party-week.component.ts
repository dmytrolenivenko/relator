import { SectionHeadComponent } from '../../shared/ui/section-head.component';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ActivityFile } from '../../core/models/activity.models';
import { SourceRef } from '../../core/models/party.models';
import { Vote, VotesFile } from '../../core/models/vote.models';
import { dateLong, dateShort } from '../../core/format';
import { PartiesService } from '../../core/data/parties.service';
import { partyColor } from '../../core/site/party-colors';
import { sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { SwitchComponent } from '../../shared/switch.component';
import { RevealDirective } from '../../shared/reveal.directive';

const DAY = 864e5;
const long = (iso: string) => dateLong(iso, { year: false });
const short = (iso: string) => dateShort(iso, { year: 'never' });
/** A short date range, as on /votacoes: "30 set", "24–30 set", "28 ago – 3 set". */
const span = (a: string, b: string) => a === b ? short(a) : a.slice(0, 7) === b.slice(0, 7) ? `${+a.slice(8, 10)}–${short(b)}` : `${short(a)} – ${short(b)}`;
type View = 'own' | 'how' | 'with' | 'new';
type Period = 'week' | 'month';
const POS = [
  { key: 'F', label: 'a favor' },
  { key: 'A', label: 'abstenção' },
  { key: 'C', label: 'contra' },
  { key: 'other', label: 'sem posição única' }
] as const;
const decided = (v: Vote) => v.result.value === 'Aprovado' || v.result.value === 'Rejeitado';
const single = (x: unknown) => x === 'F' || x === 'A' || x === 'C';
/** Author "Governo" in the official file (IniAutorOutros), the party page's "Iniciativas do Governo". */
const isGov = (v: Vote) => v.authors.kind === 'outro' && v.authors.names.includes('Governo');
/** Segment colours for "Novas propostas": laws, resolutions, the rest hatched (.wk-seg classes). */
const TYPE_CLASS: Record<string, string> = { 'Projeto de Lei': 'ok', 'Projeto de Resolução': 'no' };

interface Seg { key: string; cls: string; n: number; title: string; route: string; query: Record<string, string> }
interface Col { code: string; total: number; top: string; h: number; title: string; route: string; query: Record<string, string>; fragment?: string; segs: Seg[] }

/**
 * /partidos, under the title: each party over a recent period (the last week or month up to the newest vote in the file;
 * the whole legislature is the "No Parlamento" list below, so it is not repeated here). Four views:
 * - Propostas: its own proposals voted in the period (aprovadas / rejeitadas);
 * - Como votou: its position in the period's votes (a favor / abstenção / contra; votes marked unanimous left out, as the
 *   party page's "Como vota");
 * - Com quem votou: how often each party voted the same way as the chosen one (both with a single position, as the
 *   party page's "Com quem vota");
 * - Novas propostas: the initiatives it submitted in the period, by type.
 * "Só iniciativas do Governo" narrows Como votou / Com quem votou to initiatives with author "Governo".
 * Every count is the target list's own filter, so each bar opens exactly its number there.
 */
@Component({
  selector: 'vp-party-week',
  standalone: true,
  imports: [SectionHeadComponent, RouterLink, SourceChipComponent, SwitchComponent, RevealDirective],
  template: `
    @if (week(); as w) {
      <section class="pweek" aria-labelledby="pweek-title">
        <vp-section-head id="pweek-title" title="O que fez cada partido" [src]="[{ label: 'Votações do período', value: '' + w.votes.length, src: src() }]" srcTitle="Votações do período" />
        <!-- The period first (it frames every view), then what to see. -->
        <div class="sw-row">
          <vp-switch label="Período" phone="sheet" [options]="periods" [value]="period()" (pick)="setPeriod($any($event))" />
          <vp-switch label="Ver" phone="sheet" [options]="views" [value]="view()" (pick)="view.set($any($event))" />
        </div>
        @if (view() === 'how' || view() === 'with') {
        <div class="pw-controls">
          @if (view() === 'with') {
            <vp-switch label="Comparar com" phone="sheet" [options]="refOptions()" [value]="refCode()" (pick)="ref.set($event)" />
          }
          <label class="pw-check"><input id="pw-gov" type="checkbox" [checked]="govOnly()" (change)="govOnly.set($any($event.target).checked)"> Só iniciativas do Governo</label>
        </div>
        }
        <!-- The count leads the short date line (as on /votacoes) and opens the list. -->
        <p class="wk-when">
          @if (view() === 'new') {
            <a class="count" routerLink="/iniciativas" [queryParams]="iniBase()" fragment="lista"><b>{{ newTotal() }}</b> {{ newTotal() === 1 ? 'nova iniciativa' : 'novas iniciativas' }}</a>
          } @else {
            <a class="count" routerLink="/votacoes" [queryParams]="voteBase()" fragment="lista"><b>{{ scoped().length }}</b> {{ scoped().length === 1 ? 'votação' : 'votações' }}</a>
          }
          · {{ w.when }}@if (w.ago) { · última {{ w.ago }}@if (w.stale) { (não há votações mais recentes no ficheiro) } }
        </p>

        <!-- The site's weekly chart (.wk-*, styles.css), one column per party, its colour by the code. -->
        <div class="wk-chart solid" vpReveal role="group" [attr.aria-label]="ariaLabel()">
          @for (c of cols(); track c.code; let i = $index) {
            <div class="wk-col">
              <span class="wk-n">{{ c.top }}</span>
              <div class="wk-stack grow-y" [style.height.%]="c.h" [style.--i]="i">
                @for (s of c.segs; track s.key) {
                  @if (s.n) {
                    <a [class]="'wk-seg ' + s.cls" [style.flex-grow]="s.n" [routerLink]="s.route" [queryParams]="s.query" fragment="lista"
                       [title]="c.code + ': ' + s.title + '. Clica para ver a lista.'" [attr.aria-label]="c.code + ': ' + s.title"></a>
                  }
                }
              </div>
              <a class="wk-day who" [routerLink]="c.route" [queryParams]="c.query" [fragment]="c.fragment ?? 'lista'" [title]="c.title"><i [style.background]="color(c.code)"></i>{{ c.code }}</a>
            </div>
          }
        </div>
        <!-- Phones: the same columns as rows (code, bar, count), so every code reads level and the bars get the width. -->
        <ol class="pw-rows" [attr.aria-label]="ariaLabel()">
          @for (c of cols(); track c.code) {
            <li><a [routerLink]="c.route" [queryParams]="c.query" [fragment]="c.fragment ?? 'lista'" [title]="c.title">
              <span class="pw-code"><i [style.background]="color(c.code)"></i>{{ c.code }}</span>
              <span class="pw-track"><span class="pw-bar" [style.width.%]="c.h">
                @for (s of c.segs; track s.key) { @if (s.n) { <i [class]="s.cls" [style.flex-grow]="s.n"></i> } }
              </span></span>
              <span class="pw-n">{{ c.top }}</span>
            </a></li>
          }
        </ol>
        <ul class="wk-legend">
          @switch (view()) {
            @case ('own') { <li><i class="approved"></i>Aprovadas</li><li><i class="rejected"></i>Rejeitadas</li> }
            @case ('how') { <li><i class="F"></i>A favor</li><li><i class="A"></i>Abstenção</li><li><i class="C"></i>Contra</li><li><i class="wait"></i>Sem posição única</li> }
            @case ('with') { <li><i class="ok"></i>Mesmo sentido que {{ refCode() }}</li><li><i class="no"></i>Sentido diferente</li> }
            @case ('new') { <li><i class="ok"></i>Projetos de lei</li><li><i class="no"></i>Projetos de resolução</li><li><i class="wait"></i>Outros tipos</li> }
          }
        </ul>
        <p class="hint">{{ hint() }}</p>
      </section>
    }
  `,
  styles: `
    /* Same chart as "Esta semana" on /votacoes, one column per party. */
    .pweek { display: grid; gap: 12px; }
    .who { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; color: var(--ink); }
    .who i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
    .wk-n { color: var(--ink); }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
    /* The count opens the list: green, underlined like the site's other text links. */
    .wk-when .count { color: var(--green); text-underline-offset: 3px; text-decoration-color: var(--line-strong); }
    .wk-when .count:hover { text-decoration-color: var(--green); }
    .wk-when .count b { color: var(--green); }
    /* Period, the party to compare with and the Government filter: one row, wrapping on phones. */
    .pw-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; }
    .pw-check { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 14px; color: var(--ink); cursor: pointer; }
    .pw-check input { width: 18px; height: 18px; accent-color: var(--green); }
    @media (max-width: 560px) { .who { font-size: 12px; } .who i { display: none; } }
    /* Phones: rows instead of columns (no rotated codes, no empty headroom); the whole row opens the party's list. */
    .pw-rows { display: none; list-style: none; margin: 0; padding: 0; }
    @media (max-width: 560px) {
      .wk-chart.solid, .hint { display: none; }
      .pw-rows { display: grid; border-top: 1px solid var(--line); }
      .pw-rows a { display: grid; grid-template-columns: 64px minmax(0, 1fr) 48px; align-items: center; gap: 10px; min-height: 44px;
        border-bottom: 1px solid var(--line); color: var(--ink); text-decoration: none; }
      .pw-code { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; white-space: nowrap; }
      .pw-code i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
      .pw-track { display: block; min-width: 0; }
      .pw-bar { display: flex; gap: 2px; height: 12px; min-width: 2px; border-radius: 3px; overflow: hidden; }
      .pw-bar i { min-width: 2px; background: var(--amount); }
      .pw-bar .approved, .pw-bar .F { background: var(--pos-f); }
      .pw-bar .rejected, .pw-bar .C { background: var(--pos-c); }
      .pw-bar .A { background: var(--pos-a); }
      .pw-bar .ok { background: var(--green-2); }
      .pw-bar .no { background: var(--rest); }
      .pw-bar .wait { background: repeating-linear-gradient(135deg, var(--rest) 0 3px, var(--surface) 3px 6px); }
      .pw-n { text-align: right; font-size: 14px; font-weight: 600; }
    }
  `
})
export class PartyWeekComponent {
  readonly votes = input.required<VotesFile>();
  /** For "Novas propostas" (initiative entry dates, authors, types). */
  readonly activity = input<ActivityFile | undefined>();
  private readonly parties = toSignal(inject(PartiesService).file$);
  /** A party's page address, by its slug in parties.json. */
  private slugOf(code: string): string {
    return this.parties()?.parties.find(p => p.code === code)?.slug ?? code.toLowerCase();
  }
  readonly color = partyColor;
  readonly view = signal<View>('own');
  readonly views: { key: View; label: string }[] = [
    { key: 'own', label: 'Propostas' },
    { key: 'how', label: 'Como votou' },
    { key: 'with', label: 'Com quem votou' },
    { key: 'new', label: 'Novas propostas' }
  ];
  /** ?periodo=semana keeps the week; the month is the default (23-12-2026: a quiet last week drew nine columns of zeros). */
  private readonly router = inject(Router);
  private readonly qp = toSignal(inject(ActivatedRoute).queryParamMap);
  readonly period = computed((): Period => this.qp()?.get('periodo') === 'semana' ? 'week' : 'month');
  setPeriod(p: Period): void { void this.router.navigate([], { queryParams: { periodo: p === 'week' ? 'semana' : null }, queryParamsHandling: 'merge', replaceUrl: true, preserveFragment: true }); }
  readonly periods: { key: Period; label: string }[] = [
    { key: 'month', label: 'Último mês' },
    { key: 'week', label: 'Última semana' }
  ];
  /** "Com quem votou": the party the others are compared with (default: the first in the official order). */
  readonly ref = signal('');
  readonly refCode = computed(() => this.ref() || this.votes().parties[0] || '');
  readonly refOptions = computed(() => this.votes().parties.map(p => ({ key: p, label: p })));
  readonly govOnly = signal(false);

  /** The period's first-reading votes: 7 or 30 days up to the newest vote in the file. */
  readonly week = computed(() => {
    const dated = this.votes().votes.filter(v => v.dates.generalidade);
    if (!dated.length) return null;
    const sorted = dated.map(v => v.dates.generalidade!).sort();
    const to = sorted.at(-1)!;
    const period = this.period();
    const from = new Date(Date.parse(to) - (period === 'week' ? 6 : 29) * DAY).toISOString().slice(0, 10);
    const votes = dated.filter(v => v.dates.generalidade! >= from && v.dates.generalidade! <= to);
    const days = [...new Set(votes.map(v => v.dates.generalidade!))].sort();
    const age = Math.floor((Date.now() - Date.parse(to)) / DAY);
    // The summary line's dates, after the count ("67 votações · 24–30 set"); the long form stays in titles.
    const label = 'Votações de ' + (days.length === 1 ? long(days[0]) : days.slice(0, -1).map(long).join(', ') + ' e ' + long(days.at(-1)!));
    return { from, to, votes, label, when: span(days[0] ?? from, to), ago: age <= 0 ? '' : age === 1 ? 'há 1 dia' : `há ${age} dias`, stale: age > 7 };
  });

  /** Words for the period in titles and hints. */
  private readonly when = computed(() => ({ week: 'nesta semana', month: 'no último mês' })[this.period()]);
  /** The Government filter applies to the two vote views only. */
  private readonly gov = computed(() => this.govOnly() && (this.view() === 'how' || this.view() === 'with'));
  /** The period's votes, narrowed to Government initiatives when that filter is on. */
  readonly scoped = computed(() => (this.week()?.votes ?? []).filter(v => !this.gov() || isGov(v)));
  /** /votacoes with the same period (and author "Governo"): every type, so the list holds what the chart counts. */
  readonly voteBase = computed<Record<string, string>>(() => {
    const w = this.week();
    return {
      tipo: 'todas',
      ...(w ? { desde: w.from, ate: w.to } : {}),
      ...(this.gov() ? { autor: 'Governo' } : {})
    };
  });
  /** /iniciativas with the same period (by entry date). */
  readonly iniBase = computed<Record<string, string>>(() => {
    const w = this.week(), out: Record<string, string> = {};
    if (w) { out['desde'] = w.from; out['ate'] = w.to; }
    return out;
  });

  /** Initiatives entered in the period (for "Novas propostas"). */
  private readonly newIni = computed(() => {
    const w = this.week(), act = this.activity();
    if (!w || !act) return [];
    const all = Object.values(act.initiatives);
    return all.filter(i => i.entrada >= w.from && i.entrada <= w.to);
  });
  readonly newTotal = computed(() => this.newIni().length);

  readonly cols = computed<Col[]>(() => {
    const w = this.week();
    if (!w) return [];
    const base = this.voteBase(), when = this.when(), votes = this.scoped();
    const scale = (rows: Omit<Col, 'h'>[], byTotal = true) => {
      const max = Math.max(1, ...rows.map(r => r.total));
      return rows.map(r => ({ ...r, h: byTotal ? (100 * r.total) / max : (r.total ? 100 : 0) }));
    };

    switch (this.view()) {
      case 'own': {
        const rows = this.votes().parties.map(code => {
          const own = votes.filter(v => v.authors.names.includes(code) && decided(v));
          const ok = own.filter(v => v.result.value === 'Aprovado').length;
          return {
            code, total: own.length, top: own.length ? `${ok}/${own.length}` : '0', okN: ok,
            title: `${code}: propostas votadas ${when}: ${own.length}`, route: '/votacoes', query: { ...base, autor: code },
            segs: [
              { key: 'ok', cls: 'approved', n: ok, title: `${ok} ${ok === 1 ? 'proposta aprovada' : 'propostas aprovadas'}`, route: '/votacoes', query: { ...base, autor: code, resultado: 'Aprovado' } },
              { key: 'no', cls: 'rejected', n: own.length - ok, title: `${own.length - ok} ${own.length - ok === 1 ? 'proposta rejeitada' : 'propostas rejeitadas'}`, route: '/votacoes', query: { ...base, autor: code, resultado: 'Rejeitado' } }
            ]
          };
        }).sort((a, b) => b.okN - a.okN || b.total - a.total);
        return scale(rows);
      }
      case 'how': {
        // Same rule as the party page's "Como vota" (and the /votacoes party filter): not marked unanimous, a single position.
        const counted = votes.filter(v => !v.unanimous && !v.duplicateOf && v.vote.positions);
        const rows = this.votes().parties.map(code => {
          // "Sem posição única" (absent, in more than one column, not in the line) counts in the total, as on the party page.
          const n = (k: string) => counted.filter(v => k === 'other' ? !single(v.vote.positions![code]) : v.vote.positions![code] === k).length;
          const segs = POS.map(p => ({ key: p.key, cls: p.key === 'other' ? 'wait' : p.key, n: n(p.key), title: `${n(p.key)} ${p.label}`, route: '/votacoes', query: { ...base, partido: code, posicao: p.key } }));
          const total = segs.reduce((s, x) => s + x.n, 0);
          const pct = total ? Math.round((100 * segs[0].n) / total) : 0;
          return { code, total, pct, top: total ? `${pct}%` : '—', title: `${code}: como vota, na página do partido`, route: '/partido/' + this.slugOf(code), query: {}, fragment: 'como-vota', segs };
        }).sort((a, b) => b.pct - a.pct || b.total - a.total);
        return scale(rows);
      }
      case 'with': {
        // Same rule as the party page's "Com quem vota" (and the /votacoes pair filter): not marked unanimous, both with a single position.
        const me = this.refCode();
        const counted = votes.filter(v => !v.unanimous && !v.duplicateOf && v.vote.positions && single(v.vote.positions[me]));
        const rows = this.votes().parties.filter(code => code !== me).map(code => {
          const both = counted.filter(v => single(v.vote.positions![code]));
          const same = both.filter(v => v.vote.positions![code] === v.vote.positions![me]).length;
          const pct = both.length ? Math.round((100 * same) / both.length) : 0;
          return {
            code, total: both.length, pct, top: both.length ? `${pct}%` : '—',
            title: `${code}: com quem vota, na página do partido`, route: '/partido/' + this.slugOf(code), query: {}, fragment: 'com-quem-vota',
            segs: [
              { key: 'ok', cls: 'ok', n: same, title: `${same} de ${both.length} no mesmo sentido que ${me}`, route: '/votacoes', query: { ...base, partido: me, com: code, sentido: 'mesmo' } },
              { key: 'no', cls: 'no', n: both.length - same, title: `${both.length - same} de ${both.length} em sentido diferente de ${me}`, route: '/votacoes', query: { ...base, partido: me, com: code, sentido: 'diferente' } }
            ]
          };
        }).sort((a, b) => b.pct - a.pct || b.total - a.total);
        return scale(rows, false);
      }
      case 'new': {
        const ini = this.newIni(), iniBase = this.iniBase();
        const rows = this.votes().parties.map(code => {
          const own = ini.filter(i => i.authors.groups.includes(code));
          const types = [...new Set(own.map(i => i.type))].sort((a, b) => (TYPE_CLASS[a] ? 0 : 1) - (TYPE_CLASS[b] ? 0 : 1) || a.localeCompare(b, 'pt'));
          return {
            code, total: own.length, top: String(own.length),
            title: `${code}: iniciativas entradas ${when}: ${own.length}`, route: '/iniciativas', query: { ...iniBase, partido: code },
            segs: types.map(t => {
              const n = own.filter(i => i.type === t).length;
              return { key: t, cls: TYPE_CLASS[t] ?? 'wait', n, title: `${n} ${n === 1 ? t.toLowerCase() : t.toLowerCase().replace(/^(\S+) de /, (_m: string, w: string) => w + 's de ')}`, route: '/iniciativas', query: { ...iniBase, partido: code, tipo: t } };
            })
          };
        }).sort((a, b) => b.total - a.total);
        return scale(rows);
      }
    }
  });

  readonly ariaLabel = computed(() => ({
    own: `Propostas de cada partido votadas ${this.when()}`,
    how: `Como votou cada partido ${this.when()}`,
    with: `Quantas vezes cada partido votou no mesmo sentido que ${this.refCode()} ${this.when()}`,
    new: `Iniciativas que cada partido apresentou ${this.when()}`
  })[this.view()]);

  readonly hint = computed(() => {
    const gov = this.gov() ? ', só de iniciativas do Governo' : '';
    return ({
      own: `Cada barra: as propostas desse partido votadas ${this.when()}. Clica para ver essas votações.`,
      how: `Cada barra: como o partido votou ${this.when()} (sem as unânimes${gov}). Clica numa cor para ver essas votações.`,
      with: `Cada barra: das votações ${this.when()} em que os dois partidos têm uma posição única (sem as unânimes${gov}), em quantas votou no mesmo sentido que ${this.refCode()}. Clica numa cor para ver essas votações.`,
      new: `Cada barra: as iniciativas que o partido apresentou ${this.when()}, por tipo. Clica para ver essas iniciativas.`
    })[this.view()];
  });

  readonly src = computed<SourceRef>(() => ({
    source: sourceKey(this.votes().sources, 'ar-iniciativas'),
    field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[] (data, resultado, detalhe), IniAutorGruposParlamentares, IniAutorOutros, IniDescTipo, data de entrada',
    rule: 'Período: última semana = votações na generalidade com data nos 7 dias até à votação mais recente do ficheiro; último mês = nos 30 dias até essa votação. ' +
      'Uma linha por votação registada (as mesmas linhas da lista de Votações). ' +
      'Propostas: votações de iniciativas de que o partido é autor, aprovadas e rejeitadas. ' +
      'Como votou: a posição de cada partido nas votações do período, sem as marcadas como unânimes (a mesma regra de "Como vota" na página de cada partido; ausente, em mais de uma coluna ou fora da linha = sem posição única); em cima, a percentagem a favor sobre todas. ' +
      'Com quem votou: votações do período sem as marcadas como unânimes em que os dois partidos têm uma posição única (a favor, contra ou abstenção); mesmo sentido = a mesma posição ' +
      '(a mesma regra de "Com quem vota" na página de cada partido); em cima, a percentagem no mesmo sentido. ' +
      'Só iniciativas do Governo: votações de iniciativas com autor "Governo" (IniAutorOutros). ' +
      'Novas propostas: iniciativas de que o partido é autor com data de entrada no período, por tipo.'
  }));
}
