import { Component, computed, inject, input, output } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { combineLatest, of, switchMap } from 'rxjs';
import { DeputyActivityService } from '../../core/data/deputy-activity.service';
import { CountedList, DeputyCounts } from '../../core/models/deputy-activity.models';
import { DeputyProfile } from '../../core/models/deputy.models';
import { ReceiptItem } from '../../core/provenance/provenance.service';
import { SourceChipComponent } from '../../core/provenance/source-chip.component';
import { POSITION_LABEL } from '../votes/vote-receipts';

const LONG = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const long = (iso: string) => `${+iso.slice(8, 10)} de ${LONG[+iso.slice(5, 7) - 1]}` + (iso.slice(0, 4) !== new Date().toISOString().slice(0, 4) ? ' de ' + iso.slice(0, 4) : '');

/** "Ministra da Saúde" → "Saúde": the area, so a minister and a ministra of the same ministry count together. */
const area = (name: string) => name.replace(/^Ministr[oa] (de Estado e )?(da |do |das |dos |de )?/, '').replace(/^\w/, c => c.toUpperCase());

/**
 * A few plain lines under a deputy's row in /deputados, answering what readers ask (the row above already has the
 * counts): who their questions go to, where they voted differently from their party and on what, when they were
 * last active, how many questions were answered. Everything else is on the deputy's page. Facts only: no score.
 */
@Component({
  selector: 'vp-deputy-card',
  standalone: true,
  imports: [RouterLink, SourceChipComponent],
  template: `
    @if (deputy(); as d) {
      <section class="card" [attr.aria-label]="'Resumo de ' + d.name.value">
        @if (files()) {
          <dl>
            @if (topics().length) {
              <div>
                <dt>Perguntas sobretudo a</dt>
                <dd>@for (t of topics(); track t.name) { <span [title]="t.full">{{ t.name }} <b>{{ t.n }}</b></span> }</dd>
              </div>
            }
            @if (themes().length) {
              <div>
                <dt>Iniciativas sobretudo sobre</dt>
                <dd>@for (t of themes(); track t.name) { <span [title]="t.full">{{ t.short }} <b>{{ t.n }}</b></span> }</dd>
              </div>
            }
            <div>
              <dt>Votou diferente do seu partido ({{ d.party.value }})</dt>
              <dd>
                @if (dissent().length) {
                  <span class="lead">{{ dissent().length === 1 ? '1 vez' : dissent().length + ' vezes' }}</span>
                  <ul>
                    @for (v of dissent().slice(0, 3); track v.voteId) {
                      <li><a [href]="v.url" target="_blank" rel="noopener">{{ v.title }}</a>
                        <span class="sub">{{ label(v.position) }}@if (v.groupPosition) {; o partido: {{ label(v.groupPosition) }}}</span></li>
                    }
                  </ul>
                  @if (dissent().length > 3) { <span class="sub">e mais {{ dissent().length - 3 }} na página do deputado</span> }
                } @else {
                  <span class="muted">Nenhuma vez registada nesta legislatura</span>
                }
              </dd>
            </div>
            @if (latest().length) {
              <div>
                <dt>Última atividade</dt>
                <dd class="sep">@for (l of latest(); track l.what) { <span>{{ l.what }} a {{ l.when }}</span> }</dd>
              </div>
            }
            @if (answered(); as a) {
              <div>
                <dt>Perguntas com resposta</dt>
                <dd><span><b>{{ a.yes }}</b> de {{ a.of }}</span></dd>
              </div>
            }
            @if (committees().length) {
              <div>
                <dt>Comissões</dt>
                <dd class="stack">@for (c of committees(); track c.name) { <span>{{ c.name }}@if (c.role) { <b class="role">{{ c.role }}</b> }</span> }</dd>
              </div>
            }
            @if (lastReport(); as r) {
              <div>
                <dt>Último relatório</dt>
                <dd class="stack"><span><a [href]="r.url" target="_blank" rel="noopener">{{ r.title ?? 'A fonte não indica o título' }}</a></span>
                  <span class="sub">{{ r.type }} {{ r.number }}@if (r.date) { · {{ long(r.date) }} }</span></dd>
              </div>
            }
            @if (files()![0]; as a) {
              @if (a.hearings.length || a.trips.length) {
                <div>
                  <dt>Audições e deslocações</dt>
                  <dd class="sep">
                    @if (a.hearings.length) { <span><b>{{ a.hearings.length }}</b> {{ a.hearings.length === 1 ? 'audição ou audiência' : 'audições e audiências' }}</span> }
                    @if (a.trips.length) { <span><b>{{ a.trips.length }}</b> {{ a.trips.length === 1 ? 'deslocação' : 'deslocações' }}</span> }
                  </dd>
                </div>
              }
            }
          </dl>
        } @else {
          <p class="muted">A carregar…</p>
        }
        <div class="foot">
          @if (files()) { <vp-src class="src" [items]="cardItems()" [title]="'Resumo de ' + d.name.value" /> }
          <a [routerLink]="['/deputado', d.id]">Ver tudo na página do deputado ›</a>
          <button type="button" class="x" (click)="close.emit()">Fechar</button>
        </div>
      </section>
    }
  `,
  styles: `
    /* No frame of its own: it sits inside the open row's frame. */
    .card { display: grid; gap: 12px; padding: 0 8px 8px; }
    dl { margin: 0; display: grid; }
    dl > div { display: grid; grid-template-columns: 190px minmax(0, 1fr); gap: 4px 16px; align-items: baseline; padding: 9px 0; border-bottom: 1px solid var(--line); }
    dt { font-size: 13px; color: var(--muted); }
    dd { margin: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 14px; color: var(--ink); min-width: 0; }
    dd b { font-weight: 600; margin-left: 2px; }
    dd ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; flex-basis: 100%; }
    dd li { display: grid; gap: 1px; }
    dd a { color: var(--ink); text-decoration: underline; text-decoration-color: var(--line-strong); text-underline-offset: 3px; }
    dd a:hover { color: var(--green); text-decoration-color: var(--green); }
    .lead { font-weight: 600; }
    dd.stack { display: grid; gap: 2px; }
    dd.sep { gap: 4px 0; }
    dd.sep span + span::before { content: '·'; margin: 0 8px; color: var(--muted); }
    .role { margin-left: 8px; padding: 0 6px; border: 1px solid var(--line-strong); border-radius: 4px; font-size: 11px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: .04em; }
    .sub { font-size: 12.5px; color: var(--muted); }
    .muted { margin: 0; color: var(--muted); }
    .foot { display: flex; justify-content: flex-end; gap: 18px; align-items: baseline; font-size: 14px; }
    .foot a { color: var(--green); font-weight: 600; }
    .foot .src { margin-right: auto; }
    .x { font: inherit; color: var(--green); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    /* Phones: the label goes above its value. */
    @media (max-width: 720px) {
      dl > div { grid-template-columns: minmax(0, 1fr); }
    }
  `
})
export class DeputyCardComponent {
  readonly deputy = input<DeputyProfile | null>(null);
  readonly counts = input.required<DeputyCounts>();
  readonly close = output<void>();
  private readonly activity = inject(DeputyActivityService);

  label(p: keyof typeof POSITION_LABEL): string {
    return POSITION_LABEL[p].toLowerCase();
  }

  /** The deputy's own file and the shared questions, loaded when the card opens. */
  readonly files = toSignal(toObservable(this.deputy).pipe(
    switchMap(d => d ? combineLatest([this.activity.get(d.id), this.activity.shared$]) : of(null))
  ), { initialValue: null });

  private readonly questions = computed(() => {
    const f = this.files();
    return f ? f[0].questions.map(id => f[1].questions[id]).filter(q => !!q) : [];
  });

  /** The 3 recipients the deputy's questions went to most, by area (a question to two ministries counts for both). */
  readonly topics = computed(() => {
    const by = new Map<string, { n: number; full: Set<string> }>();
    for (const q of this.questions()) {
      for (const r of new Set(q.recipients.map(x => x.name).filter((x): x is string => !!x))) {
        const k = area(r), e = by.get(k) ?? { n: 0, full: new Set<string>() };
        e.n++; e.full.add(r); by.set(k, e);
      }
    }
    return [...by].sort((a, b) => b[1].n - a[1].n).slice(0, 3).map(([name, e]) => ({ name, n: e.n, full: [...e.full].join(' / ') }));
  });

  /** The 3 committees their initiatives went to most, shortened ("Comissão de Saúde" → "Saúde"; full name on hover). */
  readonly themes = computed(() => {
    const d = this.deputy();
    return (d ? this.counts().themes?.[d.id] ?? [] : []).map(t => ({
      ...t, full: t.name,
      short: t.name.replace(/^Comissão (Parlamentar )?(de |da |do |das |dos |para a |para o )?/, '').replace(/^\w/, c => c.toUpperCase())
    }));
  });
  readonly themesSrc = computed(() => {
    const s = this.counts().src.initiatives, r = this.counts().themesRule;
    return r ? { ...s, rule: s.rule + ' ' + r } : s;
  });

  /** Votes where the deputy's name is in another column than the party's, newest first. */
  readonly dissent = computed(() => [...(this.files()?.[0].dissent ?? [])].sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')));

  /** Questions with an answer, out of those already in the Perguntas e Requerimentos file. */
  readonly answered = computed(() => {
    const qs = this.questions().filter(q => q.answered !== null);
    return qs.length ? { yes: qs.filter(q => q.answered).length, of: qs.length } : null;
  });

  /** The latest date in each list, newest first. */
  readonly latest = computed(() => {
    const d = this.deputy(), last = d ? this.counts().last?.[d.id] ?? {} : {};
    const what: Partial<Record<CountedList, string>> = { questions: 'pergunta', speeches: 'intervenção', initiatives: 'iniciativa', rapporteur: 'relatório' };
    return (Object.keys(what) as CountedList[]).filter(k => last[k]).sort((a, b) => last[b]!.localeCompare(last[a]!))
      .map(k => ({ key: k, what: what[k]!, when: long(last[k]!) }));
  });
  /** The receipts of those dates: each list's source, plus the rule that picks its newest date. */
  readonly latestItems = computed((): ReceiptItem[] => {
    const c = this.counts(), rule = c.lastSrc ?? '';
    return this.latest().map(l => ({ label: (l.key === 'rapporteur' ? 'Último ' : 'Última ') + l.what, value: l.when, src: { ...c.src[l.key], rule: ((c.src[l.key].rule ?? '') + ' ' + rule).trim() } }));
  });

  readonly long = long;

  /** The committees the deputy sits on as a full member (or holds a role in), with the role, word for word from the biography. */
  readonly committees = computed(() => (this.deputy()?.bio?.committees?.value ?? [])
    .filter(o => o.membership === 'Efetivo' || o.roles.length)
    .map(o => ({ name: o.name, role: o.roles.join(', ') })));

  /** The newest report the deputy wrote on an initiative. */
  readonly lastReport = computed(() => [...(this.files()?.[0].rapporteur.initiatives ?? [])]
    .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? ''))[0] ?? null);

  /** One receipt for the whole card (docs/design.md §7.8): every line above, in the same order. */
  readonly cardItems = computed((): ReceiptItem[] => {
    const d = this.deputy(), f = this.files();
    if (!d || !f) return [];
    const c = this.counts(), a = f[0], items: ReceiptItem[] = [];
    if (this.topics().length) items.push({ label: 'Perguntas sobretudo a', value: this.topics().map(t => `${t.full} ${t.n}`).join('\n'), src: c.src.questions });
    if (this.themes().length) items.push({ label: 'Iniciativas sobretudo sobre', value: this.themes().map(t => `${t.full} ${t.n}`).join('\n'), src: this.themesSrc() });
    items.push({ label: `Votou diferente do seu partido (${d.party.value})`, value: String(this.dissent().length), src: c.src.dissent });
    items.push(...this.latestItems());
    const ans = this.answered();
    if (ans) items.push({ label: 'Perguntas com resposta', value: `${ans.yes} de ${ans.of}`, src: c.src.questions });
    if (this.committees().length) items.push({ label: 'Comissões', value: this.committees().map(x => x.role ? `${x.name} (${x.role})` : x.name).join('\n'), src: d.bio!.committees!.src });
    const r = this.lastReport();
    if (r) items.push({ label: 'Último relatório', value: `${r.title ?? 'A fonte não indica o título'}\n${r.type} ${r.number}`, src: c.src.rapporteur });
    if (a.hearings.length) items.push({ label: 'Audições e audiências', value: String(a.hearings.length), src: a.src.hearings });
    if (a.trips.length) items.push({ label: 'Deslocações', value: String(a.trips.length), src: a.src.trips });
    return items;
  });
}
