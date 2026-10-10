import { Component, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ActivityFile } from '../../core/models/activity.models';
import { SourceRef } from '../../core/models/party.models';
import { Vote, VotesFile } from '../../core/models/vote.models';
import { PartiesService } from '../../core/parties.service';
import { partyColor } from '../../core/party-colors';
import { sourceKey } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { SwitchComponent } from '../../shared/switch.component';

const DAY = 864e5;
const LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const long = (iso: string) => `${+iso.slice(8, 10)} de ${LONG[+iso.slice(5, 7) - 1]}`;
type View = 'own' | 'how' | 'new';
const POS = [
  { key: 'F', label: 'a favor' },
  { key: 'A', label: 'abstenção' },
  { key: 'C', label: 'contra' }
] as const;
const decided = (v: Vote) => v.result.value === 'Aprovado' || v.result.value === 'Rejeitado';
/** Segment colours for "Novas propostas": laws, resolutions, the rest hatched (.wk-seg classes). */
const TYPE_CLASS: Record<string, string> = { 'Projeto de Lei': 'ok', 'Projeto de Resolução': 'no' };

interface Seg { key: string; cls: string; n: number; title: string; route: string; query: Record<string, string> }
interface Col { code: string; total: number; top: string; h: number; title: string; route: string; query: Record<string, string>; fragment?: string; segs: Seg[] }

/**
 * /partidos, under the title: each party in the latest voting week (the 7 days up to the newest vote in the file,
 * as "Esta semana" on /votacoes). Three views:
 * - Propostas: its own proposals voted that week (aprovadas / rejeitadas);
 * - Como votou: its position in the week's votes (a favor / abstenção / contra; votes marked unanimous left out, as the
 *   party page's "Como vota");
 * - Novas propostas: the initiatives it submitted those days, by type.
 * Every count is the target list's own filter, so each bar opens exactly its number there.
 */
@Component({
  selector: 'vp-party-week',
  standalone: true,
  imports: [RouterLink, SourceChipComponent, SwitchComponent],
  template: `
    @if (week(); as w) {
      <section class="pweek" aria-labelledby="pweek-title">
        <div class="section-head">
          <h2 id="pweek-title">A semana de cada partido</h2>
          <vp-src [src]="src()" label="Votações da semana" [value]="w.votes.length" />
        </div>
        <vp-switch label="Ver" [options]="views" [value]="view()" (pick)="view.set($any($event))" />
        <p class="wk-sum">
          <span>{{ w.label }}@if (w.ago) { · {{ w.ago }} }</span>
          @if (view() === 'new') {
            <a class="link" routerLink="/iniciativas" [queryParams]="{ desde: w.from, ate: w.to }"><b>{{ newTotal() }}</b> novas iniciativas</a>
          } @else {
            <a class="link" routerLink="/votacoes" [queryParams]="{ desde: w.from, ate: w.to }"><b>{{ w.votes.length }}</b> votações</a>
          }
        </p>

        <!-- The site's weekly chart (.wk-*, styles.css), one column per party, its colour by the code. -->
        <div class="wk-chart solid" role="group" [attr.aria-label]="ariaLabel()">
          @for (c of cols(); track c.code) {
            <div class="wk-col">
              <span class="wk-n">{{ c.top }}</span>
              <div class="wk-stack" [style.height.%]="c.h">
                @for (s of c.segs; track s.key) {
                  @if (s.n) {
                    <a [class]="'wk-seg ' + s.cls" [style.flex-grow]="s.n" [routerLink]="s.route" [queryParams]="s.query"
                       [title]="c.code + ': ' + s.title + '. Clica para ver a lista.'" [attr.aria-label]="c.code + ': ' + s.title"></a>
                  }
                }
              </div>
              <a class="wk-day who" [routerLink]="c.route" [queryParams]="c.query" [fragment]="c.fragment" [title]="c.title"><i [style.background]="color(c.code)"></i>{{ c.code }}</a>
            </div>
          }
        </div>
        <ul class="wk-legend">
          @switch (view()) {
            @case ('own') { <li><i class="approved"></i>Aprovadas</li><li><i class="rejected"></i>Rejeitadas</li> }
            @case ('how') { <li><i class="F"></i>A favor</li><li><i class="A"></i>Abstenção</li><li><i class="C"></i>Contra</li> }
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
    .wk-sum a.link { color: var(--green); }
    .who { display: inline-flex; align-items: center; gap: 4px; font-weight: 600; color: var(--ink); }
    .who i { width: 8px; height: 8px; border-radius: 50%; flex: none; }
    .wk-n { color: var(--ink); }
    .hint { margin: 0; font-size: 13px; color: var(--muted); }
    @media (max-width: 560px) { .who { font-size: 10px; } .who i { display: none; } }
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
    { key: 'new', label: 'Novas propostas' }
  ];

  readonly week = computed(() => {
    const dated = this.votes().votes.filter(v => v.dates.generalidade);
    if (!dated.length) return null;
    const to = dated.map(v => v.dates.generalidade!).sort().at(-1)!;
    const from = new Date(Date.parse(to) - 6 * DAY).toISOString().slice(0, 10);
    const votes = dated.filter(v => v.dates.generalidade! >= from && v.dates.generalidade! <= to);
    const days = [...new Set(votes.map(v => v.dates.generalidade!))].sort();
    const age = Math.floor((Date.now() - Date.parse(to)) / DAY);
    return {
      from, to, votes,
      label: 'Votações de ' + (days.length === 1 ? long(days[0]) : days.slice(0, -1).map(long).join(', ') + ' e ' + long(days.at(-1)!)),
      ago: age <= 0 ? '' : age === 1 ? 'há 1 dia' : `há ${age} dias`
    };
  });

  /** Initiatives entered in the week's days (for "Novas propostas"). */
  private readonly newIni = computed(() => {
    const w = this.week(), act = this.activity();
    return w && act ? Object.values(act.initiatives).filter(i => i.entrada >= w.from && i.entrada <= w.to) : [];
  });
  readonly newTotal = computed(() => this.newIni().length);

  readonly cols = computed<Col[]>(() => {
    const w = this.week();
    if (!w) return [];
    const base = { desde: w.from, ate: w.to };
    const scale = (rows: Omit<Col, 'h'>[], byTotal = true) => {
      const max = Math.max(1, ...rows.map(r => r.total));
      return rows.map(r => ({ ...r, h: byTotal ? (100 * r.total) / max : (r.total ? 100 : 0) }));
    };

    switch (this.view()) {
      case 'own': {
        const rows = this.votes().parties.map(code => {
          const own = w.votes.filter(v => v.authors.names.includes(code) && decided(v));
          const ok = own.filter(v => v.result.value === 'Aprovado').length;
          return {
            code, total: own.length, top: own.length ? `${ok}/${own.length}` : '0', okN: ok,
            title: `${code}: propostas votadas nesta semana: ${own.length}`, route: '/votacoes', query: { ...base, autor: code },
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
        const counted = w.votes.filter(v => !v.unanimous && !v.duplicateOf && v.vote.positions);
        const rows = this.votes().parties.map(code => {
          const n = (k: string) => counted.filter(v => v.vote.positions![code] === k).length;
          const segs = POS.map(p => ({ key: p.key, cls: p.key, n: n(p.key), title: `${n(p.key)} ${p.label}`, route: '/votacoes', query: { ...base, partido: code, posicao: p.key } }));
          const total = segs.reduce((s, x) => s + x.n, 0);
          const pct = total ? Math.round((100 * segs[0].n) / total) : 0;
          return { code, total, pct, top: total ? `${pct}%` : '—', title: `${code}: como vota, na página do partido`, route: '/partido/' + this.slugOf(code), query: {}, fragment: 'como-vota', segs };
        }).sort((a, b) => b.pct - a.pct || b.total - a.total);
        return scale(rows);
      }
      case 'new': {
        const ini = this.newIni();
        const rows = this.votes().parties.map(code => {
          const own = ini.filter(i => i.authors.groups.includes(code));
          const types = [...new Set(own.map(i => i.type))].sort((a, b) => (TYPE_CLASS[a] ? 0 : 1) - (TYPE_CLASS[b] ? 0 : 1) || a.localeCompare(b, 'pt'));
          return {
            code, total: own.length, top: String(own.length),
            title: `${code}: iniciativas entradas nesta semana: ${own.length}`, route: '/iniciativas', query: { ...base, partido: code },
            segs: types.map(t => {
              const n = own.filter(i => i.type === t).length;
              return { key: t, cls: TYPE_CLASS[t] ?? 'wait', n, title: `${n} ${n === 1 ? t.toLowerCase() : t.toLowerCase().replace(/^(\S+) de /, (_m: string, w: string) => w + 's de ')}`, route: '/iniciativas', query: { ...base, partido: code, tipo: t } };
            })
          };
        }).sort((a, b) => b.total - a.total);
        return scale(rows);
      }
    }
  });

  readonly ariaLabel = computed(() => ({
    own: 'Propostas de cada partido votadas na semana',
    how: 'Como votou cada partido nas votações da semana',
    new: 'Iniciativas que cada partido apresentou na semana'
  })[this.view()]);

  readonly hint = computed(() => ({
    own: 'Cada barra: as propostas desse partido votadas nesta semana. Clica para ver essas votações.',
    how: 'Cada barra: como o partido votou nas votações da semana (sem as unânimes). Clica numa cor para ver essas votações.',
    new: 'Cada barra: as iniciativas que o partido apresentou nestes dias, por tipo. Clica para ver essas iniciativas.'
  })[this.view()]);

  readonly src = computed<SourceRef>(() => ({
    source: sourceKey(this.votes().sources, 'ar-iniciativas'),
    field: 'IniEventos[] (Fase "Votação na generalidade").Votacao[] (data, resultado, detalhe), IniAutorGruposParlamentares, IniAutorOutros, IniDescTipo, data de entrada',
    rule: 'Votações na generalidade com data nos 7 dias até à votação mais recente do ficheiro, uma linha por votação registada (as mesmas linhas da lista de Votações). ' +
      'Propostas: votações de iniciativas de que o partido é autor, aprovadas e rejeitadas. ' +
      'Como votou: a posição de cada partido nas votações da semana, sem as marcadas como unânimes (a mesma regra de "Como vota" na página de cada partido); em cima, a percentagem a favor. ' +
      'Novas propostas: iniciativas com data de entrada nesses 7 dias de que o partido é autor, por tipo. '
  }));
}
