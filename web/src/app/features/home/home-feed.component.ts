import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { InfluenceService } from '../../core/data/influence.service';
import { ExplicacoesService } from '../../core/data/explicacoes.service';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { SummaryService } from '../../core/data/summary.service';
import { todayIso } from '../influencia/influencia.util';
import { ptDate } from '../votes/vote-receipts';

type Kind = 'aberta' | 'aprovada';
interface Item { kind: Kind; key: string; when: string; title: string; ini: string; note: string; }

/** Whole days from today to an ISO date (0 = today). */
const daysTo = (iso: string, today: string): number => Math.round((Date.parse(iso) - Date.parse(today)) / 864e5);

/**
 * "Hoje no Parlamento": what the reader can act on now, then what just passed. Laws open to public comment today
 * (influencia.json, closing soonest first) and the laws approved most recently in the final overall vote (summary.json).
 * Each row opens the initiative's page. A missing Influência file just leaves its rows out.
 */
@Component({
  selector: 'vp-home-feed',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  template: `
    <div class="section-head">
      <h2 id="feed-title">Hoje no Parlamento</h2>
      @if (items().length) { <vp-src [items]="receipts()" title="Hoje no Parlamento" /> }
    </div>
    <div class="tabs" role="group" aria-label="Mostrar">
      @for (t of tabs(); track t.id) {
        <button type="button" [attr.aria-pressed]="tab() === t.id" (click)="tab.set(t.id)">{{ t.label }}</button>
      }
    </div>
    @if (anyPlain()) { <p class="legend"><span class="plain-mark" title="Explicado com IA a partir do texto oficial. Pode conter erros: só o texto oficial faz fé.">✦ Em palavras simples</span> O título oficial está em cada lei.</p> }
    <ol class="feed">
      @for (i of shown(); track i.key) {
        <li>
          <a class="row" [routerLink]="['/iniciativa', i.ini]">
            <span class="ic" [class.aberta]="i.kind === 'aberta'" [class.aprovada]="i.kind === 'aprovada'" aria-hidden="true">{{ i.kind === 'aberta' ? '✎' : '✓' }}</span>
            <span class="tx">
              <span class="when" [class.soon]="i.kind === 'aberta' && i.note">{{ i.when }}</span>
              @if (plain()[i.ini]; as p) { <b [attr.title]="'Título oficial: ' + i.title"><span class="sp" aria-label="Em palavras simples">✦</span> {{ p }}</b> } @else { <b>{{ i.title }}</b> }
              @if (i.note) { <span class="note">{{ i.note }}</span> }
            </span>
          </a>
        </li>
      } @empty {
        <li class="empty">Nada para mostrar hoje.</li>
      }
    </ol>
    <p class="links">
      @if (tab() !== 'aprovada' && open().length) { <a routerLink="/influencia">Todas as consultas e audições ›</a> }
      @if (tab() !== 'aberta') { <a routerLink="/iniciativas" [queryParams]="{ tipo: 'leis', resultado: 'final-aprovado' }">Todas as leis aprovadas ›</a> }
    </p>
  `,
  styles: `
    :host { display: grid; gap: 10px; align-content: start; min-width: 0; }
    .tabs { display: flex; gap: 6px; overflow-x: auto; }
    .tabs button { flex: none; min-height: 34px; padding: 0 14px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface);
      font: 600 13.5px var(--sans); color: var(--ink); cursor: pointer; }
    .tabs button[aria-pressed=true] { background: var(--ink); border-color: var(--ink); color: #fff; }
    .feed { list-style: none; margin: 0; padding: 0; }
    .feed li { border-bottom: 1px solid var(--line); }
    .row { display: grid; grid-template-columns: 40px 1fr; gap: 12px; padding: 12px 0; color: var(--ink); text-decoration: none; }
    .row:hover b { color: var(--green); text-decoration: underline; text-underline-offset: 3px; }
    .ic { width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; font-size: 17px; border: 1px solid var(--line); }
    .ic.aberta { background: var(--warn-soft); border-color: var(--warn-line); color: var(--warn); }
    .ic.aprovada { background: var(--green-soft); border-color: var(--green-line); color: var(--green); }
    .tx { display: grid; gap: 2px; min-width: 0; }
    .when { font-size: 12.5px; color: var(--muted); }
    .when.soon { color: var(--warn); font-weight: 600; }
    b { font-size: 15.5px; line-height: 1.32; font-weight: 600; }
    .note { font-size: 13.5px; color: var(--muted); }
    .sp { color: var(--green); font-size: 13px; }
    .legend { margin: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; font-size: 13px; color: var(--muted); }
    .empty { padding: 14px 0; color: var(--muted); }
    .links { display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 4px 0 0; font-weight: 600; }
  `
})
export class HomeFeedComponent {
  private readonly summary = toSignal(inject(SummaryService).file$);
  private readonly influence = toSignal(inject(InfluenceService).optional$);
  private readonly today = todayIso();

  /** Laws open to public comment today, one row per law (its latest window), closing soonest first. */
  readonly open = computed<Item[]>(() => {
    const f = this.influence();
    if (!f) return [];
    const byIni = new Map<string, string>();
    for (const c of f.consultations) {
      if (!c.from || !c.to || c.from > this.today || this.today > c.to) continue;
      if (!byIni.has(c.ini) || c.to > byIni.get(c.ini)!) byIni.set(c.ini, c.to);
    }
    return [...byIni.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([ini, to]) => {
      const d = daysTo(to, this.today), law = f.initiatives[ini];
      return {
        kind: 'aberta' as const, key: 'c' + ini, ini, title: law?.title ?? `Iniciativa ${ini}`,
        when: d === 0 ? 'Último dia para dares a tua opinião' : `Faltam ${d} ${d === 1 ? 'dia' : 'dias'} · aberta à tua opinião até ${ptDate(to)}`,
        note: d <= 7 ? 'Consulta pública: o Parlamento recebe contributos escritos' : ''
      };
    });
  });

  /** Approved in the final overall vote, newest first (summary.json keeps the few most recent). */
  readonly approved = computed<Item[]>(() => (this.summary()?.recentlyApproved ?? []).map(a => ({
    kind: 'aprovada' as const, key: 'a' + a.iniId, ini: a.iniId, title: a.title.value,
    when: `${ptDate(a.finalDate.value)} · aprovada na votação final global`,
    note: a.authors.names.length ? `Proposta por ${a.authors.names.join(', ')}` : ''
  })));

  readonly items = computed(() => [...this.open(), ...this.approved()]);

  /** «Em palavras simples»: initiative id → plain title (ia/titulos.json); a law without one keeps its official title. */
  readonly plain = toSignal(inject(ExplicacoesService).titles$, { initialValue: {} as Record<string, string> });
  readonly anyPlain = computed(() => this.shown().some(i => !!this.plain()[i.ini]));

  readonly tab = signal<'todos' | Kind>('todos');
  readonly tabs = computed(() => [
    { id: 'todos' as const, label: 'Tudo' },
    ...(this.open().length ? [{ id: 'aberta' as const, label: `Abertas à tua opinião · ${this.open().length}` }] : []),
    { id: 'aprovada' as const, label: 'Aprovadas' }
  ]);
  readonly shown = computed(() => {
    const t = this.tab();
    // 'Tudo': the two closing soonest and the two newest approved (28-11-2026, was three and three: the home got shorter); each tab shows its whole list.
    return t === 'todos' ? [...this.open().slice(0, 2), ...this.approved().slice(0, 2)] : t === 'aberta' ? this.open() : this.approved();
  });

  /** The two lists' rules: which consultations count as open, and which laws are shown as approved. */
  readonly receipts = computed<ReceiptItem[]>(() => {
    const out: ReceiptItem[] = [];
    const f = this.influence(), s = this.summary();
    if (f) out.push({ label: 'Abertas à tua opinião hoje', value: String(this.open().length), src: { ...f.src.consultations, rule: `Consultas públicas com data de início até hoje (${ptDate(this.today)}) e data de fim a partir de hoje; uma linha por iniciativa, a que fecha mais cedo primeiro.` } });
    if (s) out.push({ label: 'Aprovadas recentemente', value: String(s.recentlyApproved.length), src: s.recentlyApprovedSrc });
    return out;
  });
}
